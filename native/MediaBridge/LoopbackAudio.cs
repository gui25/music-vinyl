using System.Buffers;
using System.Buffers.Binary;
using System.Net.Sockets;
using System.Threading.Channels;
using NAudio.CoreAudioApi;
using NAudio.Wave;

namespace MediaBridge;

public sealed class LoopbackAudio : IDisposable
{
    private static readonly Guid SubtypeIeeeFloat = new("00000003-0000-0010-8000-00aa00389b71");
    private static readonly Guid SubtypePcm = new("00000001-0000-0010-8000-00aa00389b71");

    private const int WriteQueueCapacity = 16;
    private const int DeviceCheckIntervalMs = 1000;
    private const int DeviceSwitchRetryDelayMs = 150;
    private const int ErrorRetryDelayMs = 2000;

    private const float CenterCoeff = 0.70710678f;
    private const float SurroundCoeff = 0.70710678f;
    private const float BackCenterCoeff = 0.5f;
    private const float Surround71Coeff = 0.5f;
    private const float SoftLimitKnee = 0.75f;

    private const int SpeakerFrontCenter = 0x0004;
    private const int SpeakerLowFrequency = 0x0008;

    private readonly record struct AudioChunk(byte[] Buffer, int Length);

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
        using var enumerator = new MMDeviceEnumerator();

        while (!ct.IsCancellationRequested)
        {
            MMDevice? activeDevice = null;
            string? activeDeviceId = null;
            TcpClient? tcp = null;
            WasapiLoopbackCapture? capture = null;
            CancellationTokenSource? sessionCts = null;
            Channel<AudioChunk>? channel = null;
            Task? writerTask = null;
            Task? deviceWatchTask = null;
            int deviceSwitched = 0;

            var stopSignal = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);

            try
            {
                (activeDevice, activeDeviceId) = TryGetDefaultRenderDevice(enumerator);
                if (activeDevice == null)
                {
                    await Task.Delay(ErrorRetryDelayMs, ct).ConfigureAwait(false);
                    continue;
                }

                tcp = new TcpClient
                {
                    NoDelay = true
                };
                await tcp.ConnectAsync("127.0.0.1", _audioPort, ct).ConfigureAwait(false);
                var stream = tcp.GetStream();

                capture = new WasapiLoopbackCapture(activeDevice);
                var wf = capture.WaveFormat;
                var isFloat = IsFloatFormat(wf);
                var channels = wf.Channels;
                var bitsPerSample = wf.BitsPerSample;
                var bytesPerSample = bitsPerSample / 8;
                var bytesPerFrame = wf.BlockAlign > 0 ? wf.BlockAlign : channels * bytesPerSample;
                var channelMask = GetChannelMask(wf);

                if (wf.SampleRate is < 8000 or > 192000 ||
                    bitsPerSample is not (16 or 24 or 32) ||
                    (isFloat && bitsPerSample != 32) ||
                    channels <= 0 ||
                    bytesPerFrame < channels * bytesPerSample)
                {
                    throw new NotSupportedException(
                        $"Unsupported loopback format: {wf.SampleRate}Hz, {channels}ch, {bitsPerSample}-bit, isFloat={isFloat}, blockAlign={wf.BlockAlign}");
                }

                sessionCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
                var sessionCt = sessionCts.Token;

                channel = Channel.CreateBounded<AudioChunk>(
                    new BoundedChannelOptions(WriteQueueCapacity)
                    {
                        FullMode = BoundedChannelFullMode.DropOldest,
                        SingleReader = true,
                        SingleWriter = false
                    },
                    static dropped => ArrayPool<byte>.Shared.Return(dropped.Buffer));

                var writerChannel = channel;
                writerTask = Task.Run(async () =>
                {
                    try
                    {
                        await foreach (var chunk in writerChannel.Reader.ReadAllAsync(sessionCt).ConfigureAwait(false))
                        {
                            try
                            {
                                await stream.WriteAsync(chunk.Buffer.AsMemory(0, chunk.Length), sessionCt)
                                    .ConfigureAwait(false);
                            }
                            finally
                            {
                                ArrayPool<byte>.Shared.Return(chunk.Buffer);
                            }
                        }
                    }
                    catch (OperationCanceledException)
                    {
                        // Normal session shutdown.
                    }
                    catch
                    {
                        stopSignal.TrySetResult(true);
                    }
                    finally
                    {
                        while (writerChannel.Reader.TryRead(out var leftover))
                        {
                            ArrayPool<byte>.Shared.Return(leftover.Buffer);
                        }
                    }
                });

                long silentAccumFrames = 0;
                long silentKeepAliveFrames = 0;
                long silenceHoldThreshold = Math.Max(1, (long)(wf.SampleRate * 1.5));
                long keepAliveInterval = Math.Max(1, (long)(wf.SampleRate * 0.4));

                capture.DataAvailable += (_, args) =>
                {
                    if (args.BytesRecorded <= 0 || sessionCt.IsCancellationRequested || bytesPerFrame <= 0)
                    {
                        return;
                    }

                    int frameCount = args.BytesRecorded / bytesPerFrame;
                    if (frameCount <= 0)
                    {
                        return;
                    }

                    int neededBytes = frameCount * 4; // 2 channels * Int16 (2 bytes)
                    byte[] outBuf = ArrayPool<byte>.Shared.Rent(neededBytes);
                    bool transferred = false;
                    try
                    {
                        int maxAbs = ConvertToStereoInt16(
                            args.Buffer,
                            frameCount,
                            channels,
                            bitsPerSample,
                            bytesPerFrame,
                            isFloat,
                            channelMask,
                            outBuf);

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

                        if (writerChannel.Writer.TryWrite(new AudioChunk(outBuf, neededBytes)))
                        {
                            transferred = true;
                        }
                    }
                    finally
                    {
                        if (!transferred)
                        {
                            ArrayPool<byte>.Shared.Return(outBuf);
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

                _emit(new
                {
                    type = "audio_format",
                    sampleRate = wf.SampleRate,
                    channels = 2,
                    sourceChannels = channels,
                    bitsPerSample,
                    isFloat
                });

                var capturedDeviceId = activeDeviceId;
                deviceWatchTask = Task.Run(async () =>
                {
                    using var watchEnumerator = new MMDeviceEnumerator();
                    using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(DeviceCheckIntervalMs));
                    try
                    {
                        while (await timer.WaitForNextTickAsync(sessionCt).ConfigureAwait(false))
                        {
                            var currentId = GetDefaultRenderDeviceId(watchEnumerator);
                            if (!string.IsNullOrEmpty(currentId) &&
                                !string.Equals(currentId, capturedDeviceId, StringComparison.OrdinalIgnoreCase))
                            {
                                Interlocked.Exchange(ref deviceSwitched, 1);
                                stopSignal.TrySetResult(true);
                                break;
                            }
                        }
                    }
                    catch (OperationCanceledException)
                    {
                        // Normal session shutdown.
                    }
                });

                using var reg = ct.Register(() => stopSignal.TrySetResult(true));
                await stopSignal.Task.ConfigureAwait(false);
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
                channel?.Writer.TryComplete();
                sessionCts?.Cancel();

                if (capture != null)
                {
                    try { capture.StopRecording(); } catch { }
                    try { capture.Dispose(); } catch { }
                }

                tcp?.Dispose();

                if (deviceWatchTask != null)
                {
                    try { await deviceWatchTask.ConfigureAwait(false); } catch { }
                }

                if (writerTask != null)
                {
                    try { await writerTask.ConfigureAwait(false); } catch { }
                }

                if (channel != null)
                {
                    while (channel.Reader.TryRead(out var leftover))
                    {
                        ArrayPool<byte>.Shared.Return(leftover.Buffer);
                    }
                }

                activeDevice?.Dispose();
                sessionCts?.Dispose();
            }

            if (!ct.IsCancellationRequested)
            {
                bool switched = Volatile.Read(ref deviceSwitched) != 0;
                if (!switched && activeDeviceId != null)
                {
                    var currentId = GetDefaultRenderDeviceId(enumerator);
                    if (!string.IsNullOrEmpty(currentId) &&
                        !string.Equals(currentId, activeDeviceId, StringComparison.OrdinalIgnoreCase))
                    {
                        switched = true;
                    }
                }

                try
                {
                    int delayMs = switched ? DeviceSwitchRetryDelayMs : ErrorRetryDelayMs;
                    await Task.Delay(delayMs, ct).ConfigureAwait(false);
                }
                catch (OperationCanceledException)
                {
                    break;
                }
            }
        }
    }

    private static (MMDevice? Device, string? Id) TryGetDefaultRenderDevice(MMDeviceEnumerator enumerator)
    {
        try
        {
            var device = enumerator.GetDefaultAudioEndpoint(DataFlow.Render, Role.Multimedia);
            return (device, device.ID);
        }
        catch
        {
            try
            {
                var device = enumerator.GetDefaultAudioEndpoint(DataFlow.Render, Role.Console);
                return (device, device.ID);
            }
            catch
            {
                return (null, null);
            }
        }
    }

    private static string? GetDefaultRenderDeviceId(MMDeviceEnumerator enumerator)
    {
        try
        {
            using var device = enumerator.GetDefaultAudioEndpoint(DataFlow.Render, Role.Multimedia);
            return device.ID;
        }
        catch
        {
            try
            {
                using var device = enumerator.GetDefaultAudioEndpoint(DataFlow.Render, Role.Console);
                return device.ID;
            }
            catch
            {
                return null;
            }
        }
    }

    private static int GetChannelMask(WaveFormat wf)
    {
        if (wf is not WaveFormatExtensible ext)
        {
            return 0;
        }

        // NAudio's WaveFormat.Serialize writes a 4-byte length prefix before the 40-byte
        // WAVEFORMATEXTENSIBLE header, placing dwChannelMask at offset 24.
        using var ms = new MemoryStream(44);
        using var bw = new BinaryWriter(ms);
        ext.Serialize(bw);
        if (ms.Length >= 44 && ms.TryGetBuffer(out var seg) && seg.Array != null)
        {
            return BinaryPrimitives.ReadInt32LittleEndian(seg.Array.AsSpan(seg.Offset + 24, 4));
        }
        return 0;
    }

    private static bool IsFloatFormat(WaveFormat wf)
    {
        if (wf.Encoding == WaveFormatEncoding.IeeeFloat)
        {
            return true;
        }
        if (wf.Encoding == WaveFormatEncoding.Pcm)
        {
            return false;
        }
        if (wf is WaveFormatExtensible ext)
        {
            if (ext.SubFormat == SubtypeIeeeFloat) return true;
            if (ext.SubFormat == SubtypePcm) return false;
            throw new NotSupportedException(
                $"Unsupported WaveFormatExtensible subtype: {ext.SubFormat} ({wf.BitsPerSample}-bit)");
        }
        throw new NotSupportedException(
            $"Unsupported loopback encoding: {wf.Encoding} ({wf.BitsPerSample}-bit)");
    }

    private static int ConvertToStereoInt16(
        byte[] src,
        int frameCount,
        int channels,
        int bitsPerSample,
        int bytesPerFrame,
        bool isFloat,
        int channelMask,
        byte[] dst)
    {
        int bytesPerSample = bitsPerSample / 8;
        bool hasLfeWithoutCenter =
            (channelMask & SpeakerLowFrequency) != 0 &&
            (channelMask & SpeakerFrontCenter) == 0;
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
                // Standard surround downmix with linked stereo C1 soft-knee limiting to preserve
                // stereo imaging and unity gain while preventing clipping when surround channels sum.
                float fl = ReadNormalizedSample(src, frameOffset, bitsPerSample, isFloat);
                float fr = ReadNormalizedSample(src, frameOffset + bytesPerSample, bitsPerSample, isFloat);

                if (channels == 3)
                {
                    if (hasLfeWithoutCenter)
                    {
                        // 2.1: FL, FR, LFE (omitted per ITU-R BS.775)
                        left = fl;
                        right = fr;
                    }
                    else
                    {
                        // 3.0: FL, FR, FC
                        float fc = ReadNormalizedSample(src, frameOffset + 2 * bytesPerSample, bitsPerSample, isFloat) * CenterCoeff;
                        left = fl + fc;
                        right = fr + fc;
                        SoftLimitStereo(ref left, ref right);
                    }
                }
                else if (channels == 4)
                {
                    // Quad: FL, FR, BL, BR
                    float bl = ReadNormalizedSample(src, frameOffset + 2 * bytesPerSample, bitsPerSample, isFloat) * SurroundCoeff;
                    float br = ReadNormalizedSample(src, frameOffset + 3 * bytesPerSample, bitsPerSample, isFloat) * SurroundCoeff;
                    left = fl + bl;
                    right = fr + br;
                    SoftLimitStereo(ref left, ref right);
                }
                else if (channels == 5)
                {
                    if (hasLfeWithoutCenter)
                    {
                        // 4.1: FL, FR, LFE (omitted), BL/SL, BR/SR
                        float bl = ReadNormalizedSample(src, frameOffset + 3 * bytesPerSample, bitsPerSample, isFloat) * SurroundCoeff;
                        float br = ReadNormalizedSample(src, frameOffset + 4 * bytesPerSample, bitsPerSample, isFloat) * SurroundCoeff;
                        left = fl + bl;
                        right = fr + br;
                    }
                    else
                    {
                        // 5.0: FL, FR, FC, BL, BR
                        float fc = ReadNormalizedSample(src, frameOffset + 2 * bytesPerSample, bitsPerSample, isFloat) * CenterCoeff;
                        float bl = ReadNormalizedSample(src, frameOffset + 3 * bytesPerSample, bitsPerSample, isFloat) * SurroundCoeff;
                        float br = ReadNormalizedSample(src, frameOffset + 4 * bytesPerSample, bitsPerSample, isFloat) * SurroundCoeff;
                        left = fl + fc + bl;
                        right = fr + fc + br;
                    }
                    SoftLimitStereo(ref left, ref right);
                }
                else if (channels == 6)
                {
                    // 5.1: FL, FR, FC, LFE (omitted per ITU-R BS.775), BL, BR
                    float fc = ReadNormalizedSample(src, frameOffset + 2 * bytesPerSample, bitsPerSample, isFloat) * CenterCoeff;
                    float bl = ReadNormalizedSample(src, frameOffset + 4 * bytesPerSample, bitsPerSample, isFloat) * SurroundCoeff;
                    float br = ReadNormalizedSample(src, frameOffset + 5 * bytesPerSample, bitsPerSample, isFloat) * SurroundCoeff;
                    left = fl + fc + bl;
                    right = fr + fc + br;
                    SoftLimitStereo(ref left, ref right);
                }
                else if (channels == 7)
                {
                    // 6.1: FL, FR, FC, LFE (omitted), BC, SL, SR
                    float fc = ReadNormalizedSample(src, frameOffset + 2 * bytesPerSample, bitsPerSample, isFloat) * CenterCoeff;
                    float bc = ReadNormalizedSample(src, frameOffset + 4 * bytesPerSample, bitsPerSample, isFloat) * BackCenterCoeff;
                    float sl = ReadNormalizedSample(src, frameOffset + 5 * bytesPerSample, bitsPerSample, isFloat) * SurroundCoeff;
                    float sr = ReadNormalizedSample(src, frameOffset + 6 * bytesPerSample, bitsPerSample, isFloat) * SurroundCoeff;
                    left = fl + fc + bc + sl;
                    right = fr + fc + bc + sr;
                    SoftLimitStereo(ref left, ref right);
                }
                else if (channels == 8)
                {
                    // 7.1: FL, FR, FC, LFE (omitted), BL, BR, SL, SR
                    // Pair weight 0.5 yields equal power per side: sqrt(0.5^2 + 0.5^2) ≈ 0.7071
                    float fc = ReadNormalizedSample(src, frameOffset + 2 * bytesPerSample, bitsPerSample, isFloat) * CenterCoeff;
                    float bl = ReadNormalizedSample(src, frameOffset + 4 * bytesPerSample, bitsPerSample, isFloat) * Surround71Coeff;
                    float br = ReadNormalizedSample(src, frameOffset + 5 * bytesPerSample, bitsPerSample, isFloat) * Surround71Coeff;
                    float sl = ReadNormalizedSample(src, frameOffset + 6 * bytesPerSample, bitsPerSample, isFloat) * Surround71Coeff;
                    float sr = ReadNormalizedSample(src, frameOffset + 7 * bytesPerSample, bitsPerSample, isFloat) * Surround71Coeff;
                    left = fl + fc + bl + sl;
                    right = fr + fc + br + sr;
                    SoftLimitStereo(ref left, ref right);
                }
                else
                {
                    // >8ch: FL, FR, FC, LFE (omitted), remaining interleaved L/R with equal-power scaling
                    float fc = ReadNormalizedSample(src, frameOffset + 2 * bytesPerSample, bitsPerSample, isFloat) * CenterCoeff;
                    int extraCount = channels - 4;
                    float extraWeight = 1f / MathF.Sqrt(extraCount);
                    float sl = 0f;
                    float sr = 0f;
                    for (int ch = 4; ch < channels; ch++)
                    {
                        float s = ReadNormalizedSample(src, frameOffset + ch * bytesPerSample, bitsPerSample, isFloat) * extraWeight;
                        if ((ch & 1) == 0) sl += s;
                        else sr += s;
                    }
                    left = fl + fc + sl;
                    right = fr + fc + sr;
                    SoftLimitStereo(ref left, ref right);
                }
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

    private static void SoftLimitStereo(ref float left, ref float right)
    {
        if (!float.IsFinite(left)) left = 0f;
        if (!float.IsFinite(right)) right = 0f;

        float peak = MathF.Max(MathF.Abs(left), MathF.Abs(right));
        if (peak <= SoftLimitKnee) return;

        const float range = 1f - SoftLimitKnee;
        float limitedPeak = SoftLimitKnee + range * MathF.Tanh((peak - SoftLimitKnee) / range);
        float gain = limitedPeak / peak;
        left *= gain;
        right *= gain;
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
        if (!float.IsFinite(sample)) return 0;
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
            _runnerTask?.Wait(1000);
        }
        catch
        {
            // Ignore shutdown wait errors.
        }
        if (_runnerTask == null || _runnerTask.IsCompleted)
        {
            _cts.Dispose();
        }
    }
}
