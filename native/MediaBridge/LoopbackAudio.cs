using System.Buffers.Binary;
using System.Net.Sockets;
using NAudio.Wave;

namespace MediaBridge;

public sealed class LoopbackAudio : IDisposable
{
    private static readonly Guid SubtypeIeeeFloat = new("00000003-0000-0010-8000-00aa00389b71");
    private static readonly Guid SubtypePcm = new("00000001-0000-0010-8000-00aa00389b71");

    private readonly int _audioPort;
    private readonly Action<object> _emit;
    private readonly CancellationTokenSource _cts = new();
    private Task? _runnerTask;
    private bool _disposed;

    public LoopbackAudio(int audioPort, Action<object> emit)
    {
        _audioPort = audioPort;
        _emit = emit;
    }

    public void Start()
    {
        if (_audioPort <= 0)
        {
            return;
        }
        _runnerTask = Task.Run(() => RunLoopAsync(_cts.Token));
    }

    private async Task RunLoopAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            TcpClient? tcp = null;
            WasapiLoopbackCapture? capture = null;
            var stopSignal = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);

            try
            {
                tcp = new TcpClient
                {
                    NoDelay = true
                };
                await tcp.ConnectAsync("127.0.0.1", _audioPort, ct);
                var stream = tcp.GetStream();

                capture = new WasapiLoopbackCapture();
                var wf = capture.WaveFormat;
                var isFloat = IsFloatFormat(wf);
                var channels = wf.Channels;
                var bitsPerSample = wf.BitsPerSample;
                var bytesPerSample = bitsPerSample / 8;
                var bytesPerFrame = wf.BlockAlign > 0 ? wf.BlockAlign : channels * bytesPerSample;

                _emit(new
                {
                    type = "audio_format",
                    sampleRate = wf.SampleRate,
                    channels = 2,
                    sourceChannels = channels,
                    bitsPerSample,
                    isFloat
                });

                var outScratch = Array.Empty<byte>();
                var sendLock = new object();
                long silentAccumFrames = 0;
                long silentKeepAliveFrames = 0;
                long silenceHoldThreshold = Math.Max(1, (long)(wf.SampleRate * 1.5));
                long keepAliveInterval = Math.Max(1, (long)(wf.SampleRate * 0.4));

                capture.DataAvailable += (_, args) =>
                {
                    if (args.BytesRecorded <= 0 || ct.IsCancellationRequested || bytesPerFrame <= 0)
                    {
                        return;
                    }

                    int frameCount = args.BytesRecorded / bytesPerFrame;
                    if (frameCount <= 0)
                    {
                        return;
                    }

                    int neededBytes = frameCount * 4; // 2 channels * Int16 (2 bytes)
                    if (outScratch.Length < neededBytes)
                    {
                        outScratch = new byte[neededBytes];
                    }

                    int maxAbs = ConvertToStereoInt16(
                        args.Buffer,
                        frameCount,
                        channels,
                        bitsPerSample,
                        bytesPerFrame,
                        isFloat,
                        outScratch);

                    if (maxAbs == 0)
                    {
                        silentAccumFrames += frameCount;
                        if (silentAccumFrames > silenceHoldThreshold)
                        {
                            silentKeepAliveFrames += frameCount;
                            if (silentKeepAliveFrames < keepAliveInterval)
                            {
                                return;
                            }
                            silentKeepAliveFrames = 0;
                        }
                    }
                    else
                    {
                        silentAccumFrames = 0;
                        silentKeepAliveFrames = 0;
                    }

                    lock (sendLock)
                    {
                        try
                        {
                            stream.Write(outScratch, 0, neededBytes);
                        }
                        catch
                        {
                            stopSignal.TrySetResult(true);
                        }
                    }
                };

                capture.RecordingStopped += (_, args) =>
                {
                    if (args.Exception != null)
                    {
                        _emit(new
                        {
                            type = "bridge_error",
                            source = "wasapi_stopped",
                            message = args.Exception.Message
                        });
                    }
                    stopSignal.TrySetResult(true);
                };

                capture.StartRecording();

                using var reg = ct.Register(() => stopSignal.TrySetResult(true));
                await stopSignal.Task;
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch (Exception ex)
            {
                _emit(new
                {
                    type = "bridge_error",
                    source = "wasapi_loop",
                    message = ex.Message
                });
            }
            finally
            {
                if (capture != null)
                {
                    try { capture.StopRecording(); } catch { }
                    capture.Dispose();
                }
                tcp?.Dispose();
            }

            if (!ct.IsCancellationRequested)
            {
                try
                {
                    await Task.Delay(2000, ct);
                }
                catch (OperationCanceledException)
                {
                    break;
                }
            }
        }
    }

    private static bool IsFloatFormat(WaveFormat wf)
    {
        if (wf.Encoding == WaveFormatEncoding.IeeeFloat)
        {
            return true;
        }
        if (wf is WaveFormatExtensible ext)
        {
            if (ext.SubFormat == SubtypeIeeeFloat) return true;
            if (ext.SubFormat == SubtypePcm) return false;
        }
        return wf.BitsPerSample == 32;
    }

    private static int ConvertToStereoInt16(
        byte[] src,
        int frameCount,
        int channels,
        int bitsPerSample,
        int bytesPerFrame,
        bool isFloat,
        byte[] dst)
    {
        int bytesPerSample = bitsPerSample / 8;
        int maxAbs = 0;

        for (int f = 0; f < frameCount; f++)
        {
            int frameOffset = f * bytesPerFrame;
            float left;
            float right;

            if (channels == 1)
            {
                left = ReadNormalizedSample(src, frameOffset, bitsPerSample, isFloat);
                right = left;
            }
            else if (channels == 2)
            {
                left = ReadNormalizedSample(src, frameOffset, bitsPerSample, isFloat);
                right = ReadNormalizedSample(src, frameOffset + bytesPerSample, bitsPerSample, isFloat);
            }
            else
            {
                // Safe stereo downmix for 4/5.1/7.1 surround devices:
                // L/R get full weight, Center (ch 2) gets 0.707 to both, surrounds (ch 4+) get 0.5
                float fl = ReadNormalizedSample(src, frameOffset, bitsPerSample, isFloat);
                float fr = ReadNormalizedSample(src, frameOffset + bytesPerSample, bitsPerSample, isFloat);
                float fc = channels > 2
                    ? ReadNormalizedSample(src, frameOffset + 2 * bytesPerSample, bitsPerSample, isFloat) * 0.707f
                    : 0f;

                float sl = 0f;
                float sr = 0f;
                for (int ch = 4; ch < channels; ch++)
                {
                    float s = ReadNormalizedSample(src, frameOffset + ch * bytesPerSample, bitsPerSample, isFloat) * 0.5f;
                    if ((ch & 1) == 0) sl += s;
                    else sr += s;
                }

                left = fl + fc + sl;
                right = fr + fc + sr;
            }

            short l16 = FloatToInt16(left);
            short r16 = FloatToInt16(right);

            int absL = l16 == short.MinValue ? short.MaxValue : Math.Abs(l16);
            int absR = r16 == short.MinValue ? short.MaxValue : Math.Abs(r16);
            if (absL > maxAbs) maxAbs = absL;
            if (absR > maxAbs) maxAbs = absR;

            int dstOffset = f * 4;
            BinaryPrimitives.WriteInt16LittleEndian(dst.AsSpan(dstOffset, 2), l16);
            BinaryPrimitives.WriteInt16LittleEndian(dst.AsSpan(dstOffset + 2, 2), r16);
        }

        return maxAbs;
    }

    private static float ReadNormalizedSample(byte[] src, int offset, int bitsPerSample, bool isFloat)
    {
        if (isFloat && bitsPerSample == 32)
        {
            return BinaryPrimitives.ReadSingleLittleEndian(src.AsSpan(offset, 4));
        }
        if (bitsPerSample == 16)
        {
            return BinaryPrimitives.ReadInt16LittleEndian(src.AsSpan(offset, 2)) / 32768f;
        }
        if (bitsPerSample == 24)
        {
            int val = src[offset] | (src[offset + 1] << 8) | ((sbyte)src[offset + 2] << 16);
            return val / 8388608f;
        }
        if (bitsPerSample == 32)
        {
            return BinaryPrimitives.ReadInt32LittleEndian(src.AsSpan(offset, 4)) / 2147483648f;
        }
        return 0f;
    }

    private static short FloatToInt16(float sample)
    {
        if (sample >= 1f) return short.MaxValue;
        if (sample <= -1f) return short.MinValue;
        return (short)(sample * 32767f);
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        _cts.Cancel();
        try
        {
            _runnerTask?.Wait(500);
        }
        catch
        {
            // Ignore shutdown wait errors.
        }
        _cts.Dispose();
    }
}
