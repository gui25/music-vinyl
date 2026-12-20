using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;

namespace MediaBridge;

public sealed class WindowLayerService : IDisposable
{
    private static readonly IntPtr HwndTop = IntPtr.Zero;
    private static readonly IntPtr HwndBottom = new(1);
    private static readonly IntPtr HwndTopMost = new(-1);
    private static readonly IntPtr HwndNoTopMost = new(-2);

    private const uint SwpNoSize = 0x0001;
    private const uint SwpNoMove = 0x0002;
    private const uint SwpNoZOrder = 0x0004;
    private const uint SwpNoActivate = 0x0010;
    private const uint SwpFrameChanged = 0x0020;

    private const int SwHide = 0;
    private const int SwShowNoActivate = 4;
    private const uint GwHwndPrev = 3;
    private const int GwlStyle = -16;
    private const int GwlExStyle = -20;

    private const uint WsPopup = 0x80000000u;
    private const uint BadFrameStyles =
        0x00C00000u | // WS_CAPTION
        0x00040000u | // WS_THICKFRAME
        0x00080000u | // WS_SYSMENU
        0x00020000u | // WS_MINIMIZEBOX
        0x00010000u | // WS_MAXIMIZEBOX
        0x00400000u | // WS_DLGFRAME
        0x00800000u;  // WS_BORDER

    private const long WsExTopMost = 0x00000008L;
    private const long WsExTransparent = 0x00000020L;
    private const long WsExToolWindow = 0x00000080L;
    private const long WsExAppWindow = 0x00040000L;
    private const long WsExNoActivate = 0x08000000L;

    private const int DwmwaNcRenderingPolicy = 2;
    private const int DwmNcrpDisabled = 1;
    private const int DwmwaExtendedFrameBounds = 9;
    private const int DwmwaCloaked = 14;
    private const int DwmwaWindowCornerPreference = 33;
    private const int DwmwcpDoNotRound = 1;
    private const int DwmwaBorderColor = 34;
    private const int DwmwaColorNone = unchecked((int)0xFFFFFFFE);

    private enum MatchKind
    {
        WindowOnly,
        Substring,
        Exact
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct RECT
    {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MARGINS
    {
        public int LeftWidth;
        public int RightWidth;
        public int TopHeight;
        public int BottomHeight;
    }

    private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern bool IsWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool IsIconic(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

    [DllImport("user32.dll")]
    private static extern int GetWindowTextLength(IntPtr hWnd);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

    [DllImport("user32.dll")]
    private static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);

    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr FindWindowEx(IntPtr hWndParent, IntPtr hWndChildAfter, string lpszClass, string? lpszWindow);

    [DllImport("user32.dll")]
    private static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int x, int y, int cx, int cy, uint uFlags);

    [DllImport("user32.dll")]
    private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")]
    private static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int nIndex);

    [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")]
    private static extern IntPtr SetWindowLongPtr(IntPtr hWnd, int nIndex, IntPtr dwNewLong);

    [DllImport("dwmapi.dll")]
    private static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out int pvAttribute, int cbAttribute);

    [DllImport("dwmapi.dll")]
    private static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out RECT pvAttribute, int cbAttribute);

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr hwnd, int dwAttribute, ref int pvAttribute, int cbAttribute);

    [DllImport("dwmapi.dll")]
    private static extern int DwmExtendFrameIntoClientArea(IntPtr hWnd, ref MARGINS pMarInset);

    [DllImport("user32.dll")]
    private static extern bool RedrawWindow(IntPtr hWnd, IntPtr lprcUpdate, IntPtr hrgnUpdate, uint flags);

    public sealed record WindowInfo(string Hwnd, string Title);

    private readonly Action<object> _emit;
    private readonly object _lock = new();
    private Timer? _timer;
    private IntPtr _vinylHwnd = IntPtr.Zero;
    private IntPtr _dwmConfiguredHwnd = IntPtr.Zero;
    private string _mode = "top"; // "top" | "window" | "wallpaper"
    private IntPtr _targetHwnd = IntPtr.Zero;
    private uint _targetPid;
    private bool _lockPageTitle = true;
    private MatchKind _matchKind = MatchKind.WindowOnly;
    private string _matchPattern = string.Empty;
    private string _displayLabel = string.Empty;
    private string _lastEmittedTargetTitle = string.Empty;
    private int _tickRunning;
    private bool _disposed;

    public WindowLayerService(Action<object> emit)
    {
        _emit = emit;
        _timer = new Timer(_ => Tick(), null, TimeSpan.FromMilliseconds(90), TimeSpan.FromMilliseconds(30));
    }

    public void EnsureFrameless(string? vinylHwndStr)
    {
        if (!string.IsNullOrWhiteSpace(vinylHwndStr) && long.TryParse(vinylHwndStr, out var parsed))
        {
            var hwnd = new IntPtr(parsed);
            lock (_lock)
            {
                _vinylHwnd = hwnd;
            }
            EnsureFramelessInternal(hwnd);
        }
    }

    private void EnsureFramelessInternal(IntPtr hwnd)
    {
        if (hwnd == IntPtr.Zero || !IsWindow(hwnd)) return;

        try
        {
            uint style = unchecked((uint)GetWindowLongPtr(hwnd, GwlStyle).ToInt64());
            if ((style & BadFrameStyles) != 0 || (style & WsPopup) == 0)
            {
                uint clean = (style & ~BadFrameStyles) | WsPopup;
                SetWindowLongPtr(hwnd, GwlStyle, new IntPtr(unchecked((int)clean)));
                SetWindowPos(hwnd, IntPtr.Zero, 0, 0, 0, 0,
                    SwpNoMove | SwpNoSize | SwpNoZOrder | SwpNoActivate | SwpFrameChanged);
                _dwmConfiguredHwnd = IntPtr.Zero;
            }

            // Keep WS_EX_TOOLWINDOW (hidden from Alt+Tab/taskbar) without breaking clicks in top/window mode
            EnsureWidgetExStyles(hwnd);

            if (_dwmConfiguredHwnd != hwnd)
            {
                int ncDisabled = DwmNcrpDisabled;
                DwmSetWindowAttribute(hwnd, DwmwaNcRenderingPolicy, ref ncDisabled, sizeof(int));
                int doNotRound = DwmwcpDoNotRound;
                DwmSetWindowAttribute(hwnd, DwmwaWindowCornerPreference, ref doNotRound, sizeof(int));
                int noBorder = DwmwaColorNone;
                DwmSetWindowAttribute(hwnd, DwmwaBorderColor, ref noBorder, sizeof(int));
                var glass = new MARGINS { LeftWidth = -1, RightWidth = -1, TopHeight = -1, BottomHeight = -1 };
                DwmExtendFrameIntoClientArea(hwnd, ref glass);
                RedrawWindow(hwnd, IntPtr.Zero, IntPtr.Zero, 0x0001 | 0x0400);
                _dwmConfiguredHwnd = hwnd;
            }
        }
        catch
        {
            // Ignore DWM attribute errors on older Windows 10 builds.
        }
    }

    public void LockToBehind(string? vinylHwndStr, bool lockBrowserTab)
    {
        IntPtr vh;
        lock (_lock)
        {
            if (!string.IsNullOrWhiteSpace(vinylHwndStr) && long.TryParse(vinylHwndStr, out var parsed))
            {
                _vinylHwnd = new IntPtr(parsed);
            }
            vh = _vinylHwnd;
            _lockPageTitle = lockBrowserTab;
        }

        EnsureFramelessInternal(vh);

        IntPtr behind = DetectWindowBehindVinyl(vh);
        if (behind != IntPtr.Zero)
        {
            string title = GetTitle(behind);
            GetWindowThreadProcessId(behind, out uint pid);
            lock (_lock)
            {
                _mode = "window";
                _targetHwnd = behind;
                _targetPid = pid;
                ConfigurePageMatcherLocked(behind, title, lockBrowserTab);
            }
        }
        else
        {
            lock (_lock)
            {
                _mode = "wallpaper";
                _targetHwnd = IntPtr.Zero;
                _targetPid = 0;
                _matchKind = MatchKind.WindowOnly;
                _matchPattern = string.Empty;
                _displayLabel = "Wallpaper / Desktop";
            }
        }

        Tick();
        EmitLayerState();
    }

    public void SetLayerConfig(string? vinylHwndStr, string? mode, string? targetHwndStr, bool lockPageTitle, string? expectedTitle)
    {
        IntPtr vh;
        lock (_lock)
        {
            if (!string.IsNullOrWhiteSpace(vinylHwndStr) && long.TryParse(vinylHwndStr, out var parsedVh))
            {
                _vinylHwnd = new IntPtr(parsedVh);
            }
            vh = _vinylHwnd;

            _mode = mode is "window" or "wallpaper" ? mode : "top";
            _lockPageTitle = lockPageTitle;

            IntPtr parsedTarget = IntPtr.Zero;
            if (!string.IsNullOrWhiteSpace(targetHwndStr) && long.TryParse(targetHwndStr, out var th))
            {
                parsedTarget = new IntPtr(th);
            }

            if (_mode == "window")
            {
                if (parsedTarget == IntPtr.Zero || !IsWindow(parsedTarget))
                {
                    parsedTarget = DetectWindowBehindVinyl(_vinylHwnd);
                }

                if (parsedTarget != IntPtr.Zero)
                {
                    _targetHwnd = parsedTarget;
                    GetWindowThreadProcessId(parsedTarget, out _targetPid);
                    string liveTitle = !string.IsNullOrWhiteSpace(expectedTitle) ? expectedTitle : GetTitle(parsedTarget);
                    ConfigurePageMatcherLocked(parsedTarget, liveTitle, lockPageTitle);
                }
                else
                {
                    _mode = "wallpaper";
                    _targetHwnd = IntPtr.Zero;
                    _targetPid = 0;
                    _matchKind = MatchKind.WindowOnly;
                    _matchPattern = string.Empty;
                    _displayLabel = "Wallpaper / Desktop";
                }
            }
            else if (_mode == "wallpaper")
            {
                _targetHwnd = IntPtr.Zero;
                _targetPid = 0;
                _matchKind = MatchKind.WindowOnly;
                _matchPattern = string.Empty;
                _displayLabel = "Wallpaper / Desktop";
            }
            else
            {
                _targetHwnd = IntPtr.Zero;
                _targetPid = 0;
                _matchKind = MatchKind.WindowOnly;
                _matchPattern = string.Empty;
                _displayLabel = "Always on Top";
            }
        }

        EnsureFramelessInternal(vh);
        Tick();
        EmitLayerState();
    }

    private void ConfigurePageMatcherLocked(IntPtr targetHwnd, string rawTitle, bool lockBrowserTab)
    {
        bool isBrowser = IsBrowserWindow(targetHwnd);
        if (!isBrowser || !lockBrowserTab || string.IsNullOrWhiteSpace(rawTitle))
        {
            _matchKind = MatchKind.WindowOnly;
            _matchPattern = string.Empty;
            _displayLabel = TrimBrowserSuffix(rawTitle);
            return;
        }

        if (rawTitle.Contains(" - YouTube Music", StringComparison.OrdinalIgnoreCase))
        {
            _matchKind = MatchKind.Substring;
            _matchPattern = " - YouTube Music";
            _displayLabel = "YouTube Music";
        }
        else if (rawTitle.Contains(" - YouTube", StringComparison.OrdinalIgnoreCase))
        {
            _matchKind = MatchKind.Substring;
            _matchPattern = " - YouTube";
            _displayLabel = "YouTube";
        }
        else if (rawTitle.Contains("Spotify", StringComparison.OrdinalIgnoreCase))
        {
            _matchKind = MatchKind.Substring;
            _matchPattern = "Spotify";
            _displayLabel = "Spotify";
        }
        else if (rawTitle.Contains("SoundCloud", StringComparison.OrdinalIgnoreCase))
        {
            _matchKind = MatchKind.Substring;
            _matchPattern = "SoundCloud";
            _displayLabel = "SoundCloud";
        }
        else
        {
            _matchKind = MatchKind.Exact;
            _matchPattern = rawTitle;
            _displayLabel = TrimBrowserSuffix(rawTitle);
        }
    }

    private static bool IsBrowserWindow(IntPtr hwnd)
    {
        try
        {
            GetWindowThreadProcessId(hwnd, out uint pid);
            if (pid == 0) return false;
            using var proc = Process.GetProcessById((int)pid);
            var name = proc.ProcessName.ToLowerInvariant();
            return name is "chrome" or "msedge" or "brave" or "firefox" or "opera" or "vivaldi" or "arc" or "waterfox" or "zen";
        }
        catch
        {
            return false;
        }
    }

    private static string TrimBrowserSuffix(string title)
    {
        if (string.IsNullOrWhiteSpace(title)) return "Window";
        string[] suffixes =
        {
            " - Google Chrome",
            " - Microsoft Edge",
            " - Brave",
            " - Mozilla Firefox",
            " - Opera",
            " - Vivaldi"
        };
        foreach (var s in suffixes)
        {
            if (title.EndsWith(s, StringComparison.OrdinalIgnoreCase) && title.Length > s.Length)
            {
                return title[..^s.Length].Trim();
            }
        }
        return title.Trim();
    }

    public void EmitLayerState(bool includeWindows = true)
    {
        IntPtr vh;
        string mode;
        IntPtr th;
        bool lockPage;
        string targetTitle;
        string displayLabel;
        string expected;

        lock (_lock)
        {
            vh = _vinylHwnd;
            mode = _mode;
            th = _targetHwnd;
            lockPage = _lockPageTitle;
            targetTitle = th != IntPtr.Zero && IsWindow(th)
                ? GetTitle(th)
                : (mode == "wallpaper" ? "Wallpaper / Desktop" : string.Empty);
            displayLabel = !string.IsNullOrWhiteSpace(_displayLabel) ? _displayLabel : targetTitle;
            expected = _matchPattern;
            _lastEmittedTargetTitle = targetTitle;
        }

        object? windows = includeWindows
            ? EnumerateOpenWindows(vh).Select(w => new { hwnd = w.Hwnd, title = w.Title }).ToList()
            : null;
        _emit(new
        {
            type = "layer_state",
            mode,
            targetHwnd = th != IntPtr.Zero ? th.ToInt64().ToString() : null,
            targetTitle,
            displayLabel,
            lockPageTitle = lockPage,
            expectedTitle = expected,
            windows
        });
    }

    private void Tick()
    {
        if (_disposed) return;
        if (Interlocked.CompareExchange(ref _tickRunning, 1, 0) != 0) return;

        try
        {
            IntPtr vh;
            string mode;
            IntPtr th;
            uint targetPid;
            MatchKind matchKind;
            string matchPattern;

            lock (_lock)
            {
                vh = _vinylHwnd;
                mode = _mode;
                th = _targetHwnd;
                targetPid = _targetPid;
                matchKind = _matchKind;
                matchPattern = _matchPattern;
            }

            if (vh == IntPtr.Zero || !IsWindow(vh))
            {
                return;
            }

            EnsureFramelessInternal(vh);

            if (mode == "top")
            {
                SetNoActivate(vh, false);
                if (!IsWindowVisible(vh))
                {
                    ShowWindow(vh, SwShowNoActivate);
                    EnsureFramelessInternal(vh);
                }
                return;
            }

            if (mode == "wallpaper")
            {
                ClearTopMost(vh);
                SetNoActivate(vh, true);
                if (!IsWindowVisible(vh) || IsIconic(vh))
                {
                    ShowWindow(vh, SwShowNoActivate);
                    EnsureFramelessInternal(vh);
                }
                SetWindowPos(vh, HwndBottom, 0, 0, 0, 0, SwpNoMove | SwpNoSize | SwpNoActivate);
                return;
            }

            // mode == "window"
            SetNoActivate(vh, false);

            if (th == IntPtr.Zero || !IsWindow(th))
            {
                ClearTopMost(vh);
                if (IsWindowVisible(vh))
                {
                    ShowWindow(vh, SwHide);
                }
                return;
            }

            string curTitle = GetTitle(th);
            if (!string.Equals(curTitle, _lastEmittedTargetTitle, StringComparison.Ordinal))
            {
                _lastEmittedTargetTitle = curTitle;
                EmitLayerState(includeWindows: false);
            }

            bool hiddenByMinimize = IsIconic(th) || !IsWindowVisible(th);
            bool hiddenByPage = matchKind switch
            {
                MatchKind.Exact => !string.IsNullOrEmpty(matchPattern) &&
                                   !string.Equals(curTitle, matchPattern, StringComparison.Ordinal),
                MatchKind.Substring => !string.IsNullOrEmpty(matchPattern) &&
                                       !curTitle.Contains(matchPattern, StringComparison.OrdinalIgnoreCase),
                _ => false
            };

            if (hiddenByMinimize || hiddenByPage)
            {
                ClearTopMost(vh);
                if (IsWindowVisible(vh))
                {
                    ShowWindow(vh, SwHide);
                }
                return;
            }

            if (!IsWindowVisible(vh))
            {
                ShowWindow(vh, SwShowNoActivate);
                EnsureFramelessInternal(vh);
            }

            // Key Z-order fix:
            // When user is interacting with / clicking the locked Chrome window (or the vinyl itself),
            // promote vinyl to HWND_TOPMOST (with SWP_NOACTIVATE) so Chrome never covers it.
            // When user switches to a different app, demote vinyl and anchor it immediately above th!
            IntPtr fg = GetForegroundWindow();
            uint fgPid = 0;
            if (fg != IntPtr.Zero)
            {
                GetWindowThreadProcessId(fg, out fgPid);
            }

            bool targetIsActive = fg == th || fg == vh || (targetPid != 0 && fgPid == targetPid);
            if (targetIsActive)
            {
                if (!IsTopMost(vh))
                {
                    SetWindowPos(vh, HwndTopMost, 0, 0, 0, 0, SwpNoMove | SwpNoSize | SwpNoActivate);
                }
                return;
            }

            ClearTopMost(vh);
            IntPtr prevNormal = GetPreviousVisibleNormalWindow(th, vh);
            if (prevNormal == vh)
            {
                return;
            }

            if (prevNormal == IntPtr.Zero)
            {
                SetWindowPos(vh, HwndTop, 0, 0, 0, 0, SwpNoMove | SwpNoSize | SwpNoActivate);
            }
            else
            {
                SetWindowPos(vh, prevNormal, 0, 0, 0, 0, SwpNoMove | SwpNoSize | SwpNoActivate);
            }
        }
        catch
        {
            // Ignore transient Win32 errors during window teardown.
        }
        finally
        {
            Interlocked.Exchange(ref _tickRunning, 0);
        }
    }

    private static IntPtr DetectWindowBehindVinyl(IntPtr vinylHwnd)
    {
        if (vinylHwnd == IntPtr.Zero || !IsWindow(vinylHwnd))
        {
            return IntPtr.Zero;
        }

        if (!GetWindowRect(vinylHwnd, out RECT vr) || vr.Right <= vr.Left || vr.Bottom <= vr.Top)
        {
            return IntPtr.Zero;
        }

        int cx = vr.Left + (int)((vr.Right - vr.Left) * 0.415);
        int cy = vr.Top + (int)((vr.Bottom - vr.Top) * 0.48);
        GetWindowThreadProcessId(vinylHwnd, out uint vinylPid);

        IntPtr found = IntPtr.Zero;
        EnumWindows((hWnd, _) =>
        {
            if (hWnd == vinylHwnd) return true;
            GetWindowThreadProcessId(hWnd, out uint pid);
            if (vinylPid != 0 && pid == vinylPid) return true;
            if (!IsWindowVisible(hWnd) || IsIconic(hWnd) || IsCloaked(hWnd)) return true;

            var cls = GetWindowClass(hWnd);
            if (cls == "Progman" ||
                (cls == "WorkerW" && FindWindowEx(hWnd, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero))
            {
                // Reached actual desktop shell before any app window at (cx, cy)
                found = IntPtr.Zero;
                return false;
            }

            if (cls == "WorkerW" || IsShellOrIgnoredClass(cls)) return true;

            long ex = GetWindowLongPtr(hWnd, GwlExStyle).ToInt64();
            if ((ex & (WsExToolWindow | WsExTransparent | WsExTopMost)) != 0) return true;

            if (GetWindowTextLength(hWnd) <= 0) return true;
            if (!GetVisibleBounds(hWnd, out RECT wr)) return true;
            if (wr.Right - wr.Left < 40 || wr.Bottom - wr.Top < 40) return true;

            if (cx >= wr.Left && cx <= wr.Right && cy >= wr.Top && cy <= wr.Bottom)
            {
                found = hWnd;
                return false;
            }
            return true;
        }, IntPtr.Zero);

        return found;
    }

    private static bool IsShellOrIgnoredClass(string cls)
    {
        return cls is "Shell_TrayWnd" or "Shell_SecondaryTrayWnd" or "Windows.UI.Core.CoreWindow"
            or "DV2ControlHost" or "MsgrIMEWindowClass" or "SysShadow" or "TaskManagerWindow";
    }

    private static string GetWindowClass(IntPtr hwnd)
    {
        var sb = new StringBuilder(128);
        GetClassName(hwnd, sb, sb.Capacity);
        return sb.ToString();
    }

    private static bool GetVisibleBounds(IntPtr hwnd, out RECT rect)
    {
        if (DwmGetWindowAttribute(hwnd, DwmwaExtendedFrameBounds, out rect, Marshal.SizeOf<RECT>()) == 0)
        {
            return true;
        }
        return GetWindowRect(hwnd, out rect);
    }

    private static bool IsTopMost(IntPtr hwnd)
    {
        return (GetWindowLongPtr(hwnd, GwlExStyle).ToInt64() & WsExTopMost) != 0;
    }

    private static void ClearTopMost(IntPtr hwnd)
    {
        if (IsTopMost(hwnd))
        {
            SetWindowPos(hwnd, HwndNoTopMost, 0, 0, 0, 0, SwpNoMove | SwpNoSize | SwpNoActivate);
        }
    }

    private static void EnsureWidgetExStyles(IntPtr hwnd)
    {
        long ex = GetWindowLongPtr(hwnd, GwlExStyle).ToInt64();
        long desired = (ex | WsExToolWindow) & ~WsExAppWindow;
        if (desired != ex)
        {
            SetWindowLongPtr(hwnd, GwlExStyle, new IntPtr(desired));
        }
    }

    private static void SetNoActivate(IntPtr hwnd, bool enable)
    {
        long ex = GetWindowLongPtr(hwnd, GwlExStyle).ToInt64();
        long desired = enable
            ? (ex | WsExNoActivate | WsExToolWindow) & ~WsExAppWindow
            : (ex | WsExToolWindow) & ~(WsExNoActivate | WsExAppWindow);
        if (desired != ex)
        {
            SetWindowLongPtr(hwnd, GwlExStyle, new IntPtr(desired));
        }
    }

    private static IntPtr GetPreviousVisibleNormalWindow(IntPtr targetHwnd, IntPtr vinylHwnd)
    {
        IntPtr cur = GetWindow(targetHwnd, GwHwndPrev);
        while (cur != IntPtr.Zero)
        {
            if (cur == vinylHwnd)
            {
                return vinylHwnd;
            }
            if (IsWindowVisible(cur) && !IsCloaked(cur))
            {
                long ex = GetWindowLongPtr(cur, GwlExStyle).ToInt64();
                if ((ex & (WsExTopMost | WsExToolWindow)) == 0 && GetWindowTextLength(cur) > 0)
                {
                    return cur;
                }
            }
            cur = GetWindow(cur, GwHwndPrev);
        }
        return IntPtr.Zero;
    }

    public static List<WindowInfo> EnumerateOpenWindows(IntPtr excludeHwnd)
    {
        uint excludePid = 0;
        if (excludeHwnd != IntPtr.Zero)
        {
            GetWindowThreadProcessId(excludeHwnd, out excludePid);
        }

        var list = new List<WindowInfo>();
        EnumWindows((hWnd, _) =>
        {
            if (hWnd == excludeHwnd) return true;
            GetWindowThreadProcessId(hWnd, out uint pid);
            if (excludePid != 0 && pid == excludePid) return true;
            if (!IsWindowVisible(hWnd) || IsIconic(hWnd) || IsCloaked(hWnd)) return true;
            if (GetWindowTextLength(hWnd) <= 0) return true;

            var cls = GetWindowClass(hWnd);
            if (cls is "Progman" or "WorkerW" || IsShellOrIgnoredClass(cls)) return true;

            long ex = GetWindowLongPtr(hWnd, GwlExStyle).ToInt64();
            if ((ex & (WsExToolWindow | WsExTransparent | WsExTopMost)) != 0) return true;

            var title = GetTitle(hWnd);
            if (string.IsNullOrWhiteSpace(title)) return true;

            list.Add(new WindowInfo(hWnd.ToInt64().ToString(), title));
            return list.Count < 25;
        }, IntPtr.Zero);
        return list;
    }

    private static bool IsCloaked(IntPtr hwnd)
    {
        if (DwmGetWindowAttribute(hwnd, DwmwaCloaked, out int cloaked, sizeof(int)) == 0)
        {
            return cloaked != 0;
        }
        return false;
    }

    private static string GetTitle(IntPtr hwnd)
    {
        int len = GetWindowTextLength(hwnd);
        if (len <= 0) return string.Empty;
        var sb = new StringBuilder(len + 2);
        GetWindowText(hwnd, sb, sb.Capacity);
        return sb.ToString();
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        _timer?.Dispose();
    }
}
