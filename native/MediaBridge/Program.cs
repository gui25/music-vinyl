using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;

namespace MediaBridge;

internal static class Program
{
    private static readonly object StdoutLock = new();
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    [DllImport("user32.dll")]
    private static extern bool SetProcessDpiAwarenessContext(IntPtr value);

    private static void WriteEvent(object payload)
    {
        var json = JsonSerializer.Serialize(payload, JsonOpts);
        lock (StdoutLock)
        {
            Console.Out.WriteLine(json);
            Console.Out.Flush();
        }
    }

    public static async Task<int> Main(string[] args)
    {
        try
        {
            // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = -4
            SetProcessDpiAwarenessContext(new IntPtr(-4));
        }
        catch
        {
            // Fallback on older Windows builds.
        }

        Console.InputEncoding = Encoding.UTF8;
        Console.OutputEncoding = Encoding.UTF8;

        int audioPort = 0;
        for (int i = 0; i < args.Length - 1; i++)
        {
            if (args[i] == "--audio-port" && int.TryParse(args[i + 1], out var parsed))
            {
                audioPort = parsed;
            }
        }

        using var smtc = new SmtcService(WriteEvent);
        using var loopback = new LoopbackAudio(audioPort, WriteEvent);
        using var layer = new WindowLayerService(WriteEvent);

        await smtc.StartAsync();
        loopback.Start();

        WriteEvent(new { type = "ready", audioPort });

        while (true)
        {
            var line = await Console.In.ReadLineAsync();
            if (line == null)
            {
                break;
            }
            if (string.IsNullOrWhiteSpace(line))
            {
                continue;
            }

            try
            {
                using var doc = JsonDocument.Parse(line);
                var root = doc.RootElement.Clone();
                if (!root.TryGetProperty("cmd", out var cmdProp))
                {
                    continue;
                }

                var cmd = cmdProp.GetString()?.ToLowerInvariant();
                if (string.IsNullOrEmpty(cmd))
                {
                    continue;
                }

                if (cmd == "quit")
                {
                    break;
                }
                if (cmd == "ping")
                {
                    WriteEvent(new { type = "pong", ts = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() });
                    continue;
                }
                if (cmd == "set_session")
                {
                    string? appId = root.TryGetProperty("appId", out var appProp) ? appProp.GetString() : null;
                    smtc.SetPreferredApp(appId);
                    continue;
                }
                if (cmd == "list_windows")
                {
                    layer.EmitLayerState();
                    continue;
                }
                if (cmd == "ensure_frameless")
                {
                    string? vinylHwnd = root.TryGetProperty("vinylHwnd", out var vh) ? vh.GetString() : null;
                    layer.EnsureFrameless(vinylHwnd);
                    continue;
                }
                if (cmd == "lock_behind")
                {
                    string? vinylHwnd = root.TryGetProperty("vinylHwnd", out var vh) ? vh.GetString() : null;
                    bool lockPage = !root.TryGetProperty("lockPageTitle", out var lp) || lp.GetBoolean();
                    layer.LockToBehind(vinylHwnd, lockPage);
                    continue;
                }
                if (cmd == "set_layer")
                {
                    string? vinylHwnd = root.TryGetProperty("vinylHwnd", out var vh) ? vh.GetString() : null;
                    string? mode = root.TryGetProperty("mode", out var m) ? m.GetString() : "top";
                    string? targetHwnd = root.TryGetProperty("targetHwnd", out var th) ? th.GetString() : null;
                    bool lockPage = root.TryGetProperty("lockPageTitle", out var lp) && lp.GetBoolean();
                    string? expectedTitle = root.TryGetProperty("expectedTitle", out var et) ? et.GetString() : null;
                    layer.SetLayerConfig(vinylHwnd, mode, targetHwnd, lockPage, expectedTitle);
                    continue;
                }

                _ = Task.Run(() => smtc.HandleCommandAsync(cmd, root));
            }
            catch (Exception ex)
            {
                WriteEvent(new
                {
                    type = "bridge_error",
                    source = "stdin_parse",
                    message = ex.Message
                });
            }
        }

        return 0;
    }
}
