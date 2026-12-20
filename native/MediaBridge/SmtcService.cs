using System.Security.Cryptography;
using System.Text.Json;
using Windows.Media.Control;
using Windows.Storage.Streams;

namespace MediaBridge;

public sealed class SmtcService : IDisposable
{
    private readonly Action<object> _emit;
    private readonly SemaphoreSlim _metaLock = new(1, 1);
    private GlobalSystemMediaTransportControlsSessionManager? _manager;
    private GlobalSystemMediaTransportControlsSession? _activeSession;
    private Timer? _pollTimer;
    private string? _preferredAppId;

    private string _cachedTitle = string.Empty;
    private string _cachedArtist = string.Empty;
    private string _cachedAlbum = string.Empty;
    private string _lastThumbnailHash = string.Empty;
    private string? _pendingThumbnailOut;
    private bool _hasPendingThumbnail;
    private string _lastEmittedDigest = string.Empty;
    private List<object> _cachedSessions = new();
    private bool _disposed;

    public SmtcService(Action<object> emit)
    {
        _emit = emit;
    }

    public async Task StartAsync()
    {
        try
        {
            _manager = await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
            _manager.SessionsChanged += OnSessionsChanged;
            _manager.CurrentSessionChanged += OnCurrentSessionChanged;

            await RefreshActiveSessionAsync(forceThumbnail: true);

            // Fast synchronous timeline/playback poll (does not touch WinRT async media properties)
            _pollTimer = new Timer(_ =>
            {
                if (!_disposed)
                {
                    EmitFastState(forceEmit: false);
                }
            }, null, TimeSpan.FromMilliseconds(900), TimeSpan.FromMilliseconds(900));
        }
        catch (Exception ex)
        {
            _emit(new
            {
                type = "bridge_error",
                source = "smtc_init",
                message = ex.Message
            });
        }
    }

    public void SetPreferredApp(string? appId)
    {
        _preferredAppId = string.IsNullOrWhiteSpace(appId) ? null : appId;
        _ = Task.Run(() => RefreshActiveSessionAsync(forceThumbnail: true));
    }

    public async Task HandleCommandAsync(string cmd, JsonElement root)
    {
        var session = _activeSession ?? SelectBestSession();
        if (session == null)
        {
            return;
        }

        try
        {
            switch (cmd)
            {
                case "play":
                {
                    var status = GetStatus(session);
                    if (status != GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing)
                    {
                        bool ok = await session.TryPlayAsync();
                        if (!ok)
                        {
                            await session.TryTogglePlayPauseAsync();
                        }
                    }
                    break;
                }
                case "pause":
                {
                    var status = GetStatus(session);
                    if (status == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing)
                    {
                        bool ok = await session.TryPauseAsync();
                        if (!ok)
                        {
                            await session.TryTogglePlayPauseAsync();
                        }
                    }
                    break;
                }
                case "toggle":
                    await session.TryTogglePlayPauseAsync();
                    break;
                case "next":
                {
                    var controls = session.GetPlaybackInfo().Controls;
                    bool ok = controls.IsNextEnabled && await session.TrySkipNextAsync();
                    if (!ok)
                    {
                        await SeekRelativeAsync(session, +10.0);
                    }
                    break;
                }
                case "prev":
                {
                    var controls = session.GetPlaybackInfo().Controls;
                    bool ok = controls.IsPreviousEnabled && await session.TrySkipPreviousAsync();
                    if (!ok)
                    {
                        await SeekRelativeAsync(session, -10.0);
                    }
                    break;
                }
                case "seek":
                {
                    if (root.TryGetProperty("positionSec", out var posProp) && posProp.TryGetDouble(out var posSec))
                    {
                        await SeekAbsoluteAsync(session, posSec);
                    }
                    break;
                }
                case "seek_and_resume":
                {
                    if (root.TryGetProperty("positionSec", out var posProp) && posProp.TryGetDouble(out var posSec))
                    {
                        await SeekAbsoluteAsync(session, posSec);
                    }
                    bool resume = root.TryGetProperty("resume", out var resProp) && resProp.GetBoolean();
                    if (resume)
                    {
                        await Task.Delay(65);
                        if (GetStatus(session) != GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing)
                        {
                            bool ok = await session.TryPlayAsync();
                            if (!ok)
                            {
                                await session.TryTogglePlayPauseAsync();
                            }
                        }
                    }
                    break;
                }
            }

            _ = Task.Run(async () =>
            {
                await Task.Delay(70);
                EmitFastState(forceEmit: true);
            });
        }
        catch (Exception ex)
        {
            _emit(new
            {
                type = "bridge_error",
                source = $"cmd_{cmd}",
                message = ex.Message
            });
        }
    }

    private static async Task SeekAbsoluteAsync(GlobalSystemMediaTransportControlsSession session, double positionSec)
    {
        var timeline = session.GetTimelineProperties();
        double minSec = Math.Max(0, timeline.StartTime.TotalSeconds);
        double maxSec = timeline.EndTime.TotalSeconds;
        double target = Math.Max(minSec, positionSec);
        if (maxSec > minSec)
        {
            target = Math.Min(maxSec, target);
        }
        long ticks = (long)Math.Round(target * 10_000_000.0);
        await session.TryChangePlaybackPositionAsync(ticks);
    }

    private static async Task SeekRelativeAsync(GlobalSystemMediaTransportControlsSession session, double deltaSec)
    {
        var timeline = session.GetTimelineProperties();
        double basePos = timeline.Position.TotalSeconds;
        if (GetStatus(session) == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing &&
            timeline.LastUpdatedTime.Year >= 1970)
        {
            basePos += Math.Max(0, (DateTimeOffset.UtcNow - timeline.LastUpdatedTime).TotalSeconds);
        }
        await SeekAbsoluteAsync(session, basePos + deltaSec);
    }

    private void OnSessionsChanged(GlobalSystemMediaTransportControlsSessionManager sender, SessionsChangedEventArgs args)
    {
        _ = Task.Run(() => RefreshActiveSessionAsync(forceThumbnail: true));
    }

    private void OnCurrentSessionChanged(GlobalSystemMediaTransportControlsSessionManager sender, CurrentSessionChangedEventArgs args)
    {
        _ = Task.Run(() => RefreshActiveSessionAsync(forceThumbnail: true));
    }

    private void OnSessionMediaPropertiesChanged(GlobalSystemMediaTransportControlsSession sender, MediaPropertiesChangedEventArgs args)
    {
        _ = Task.Run(() => RefreshMetadataAsync(forceThumbnail: true));
    }

    private void OnSessionPlaybackInfoChanged(GlobalSystemMediaTransportControlsSession sender, PlaybackInfoChangedEventArgs args)
    {
        _ = Task.Run(() => RefreshActiveSessionAsync(forceThumbnail: false));
    }

    private void OnSessionTimelinePropertiesChanged(GlobalSystemMediaTransportControlsSession sender, TimelinePropertiesChangedEventArgs args)
    {
        EmitFastState(forceEmit: false);
    }

    private GlobalSystemMediaTransportControlsSession? SelectBestSession()
    {
        if (_manager == null) return null;

        IReadOnlyList<GlobalSystemMediaTransportControlsSession> sessions;
        try
        {
            sessions = _manager.GetSessions();
        }
        catch
        {
            return null;
        }

        if (sessions.Count == 0) return null;

        if (!string.IsNullOrWhiteSpace(_preferredAppId))
        {
            var preferred = sessions.FirstOrDefault(s =>
                string.Equals(s.SourceAppUserModelId, _preferredAppId, StringComparison.OrdinalIgnoreCase));
            if (preferred != null) return preferred;
        }

        var current = _manager.GetCurrentSession();
        if (current != null && GetStatus(current) == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing)
        {
            return current;
        }

        var playing = sessions.FirstOrDefault(s =>
            GetStatus(s) == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing);
        return playing ?? current ?? sessions[0];
    }

    private static GlobalSystemMediaTransportControlsSessionPlaybackStatus GetStatus(GlobalSystemMediaTransportControlsSession session)
    {
        try
        {
            return session.GetPlaybackInfo().PlaybackStatus;
        }
        catch
        {
            return GlobalSystemMediaTransportControlsSessionPlaybackStatus.Closed;
        }
    }

    private async Task RefreshActiveSessionAsync(bool forceThumbnail)
    {
        if (_disposed || _manager == null) return;

        bool switched = false;
        await _metaLock.WaitAsync();
        try
        {
            var next = SelectBestSession();
            if (!ReferenceEquals(next, _activeSession))
            {
                DetachSession(_activeSession);
                _activeSession = next;
                AttachSession(_activeSession);
                _lastThumbnailHash = string.Empty;
                _cachedTitle = string.Empty;
                _cachedArtist = string.Empty;
                _cachedAlbum = string.Empty;
                switched = true;
            }
        }
        finally
        {
            _metaLock.Release();
        }

        await RefreshMetadataAsync(forceThumbnail || switched);
    }

    private async Task RefreshMetadataAsync(bool forceThumbnail)
    {
        if (_disposed || _manager == null) return;

        await _metaLock.WaitAsync();
        try
        {
            var sessionList = new List<object>();
            IReadOnlyList<GlobalSystemMediaTransportControlsSession> allSessions;
            try
            {
                allSessions = _manager.GetSessions();
            }
            catch
            {
                allSessions = Array.Empty<GlobalSystemMediaTransportControlsSession>();
            }

            foreach (var s in allSessions)
            {
                string sTitle = string.Empty;
                string sArtist = string.Empty;
                try
                {
                    var p = await s.TryGetMediaPropertiesAsync();
                    sTitle = p?.Title ?? string.Empty;
                    sArtist = p?.Artist ?? string.Empty;
                }
                catch { }

                sessionList.Add(new
                {
                    appId = s.SourceAppUserModelId,
                    title = sTitle,
                    artist = sArtist,
                    status = GetStatus(s).ToString()
                });
            }
            _cachedSessions = sessionList;

            var session = _activeSession;
            if (session != null)
            {
                IRandomAccessStreamReference? thumbRef = null;
                try
                {
                    var props = await session.TryGetMediaPropertiesAsync();
                    if (props != null)
                    {
                        _cachedTitle = props.Title ?? string.Empty;
                        _cachedArtist = props.Artist ?? string.Empty;
                        _cachedAlbum = props.AlbumTitle ?? string.Empty;
                        thumbRef = props.Thumbnail;
                    }
                }
                catch { }

                if (thumbRef != null)
                {
                    try
                    {
                        using var ras = await thumbRef.OpenReadAsync();
                        var contentType = string.IsNullOrWhiteSpace(ras.ContentType) ? "image/png" : ras.ContentType;
                        using var stream = ras.AsStreamForRead();
                        using var ms = new MemoryStream();
                        await stream.CopyToAsync(ms);
                        var bytes = ms.ToArray();
                        if (bytes.Length > 0)
                        {
                            var newHash = Convert.ToHexString(SHA256.HashData(bytes));
                            if (newHash != _lastThumbnailHash || forceThumbnail)
                            {
                                _lastThumbnailHash = newHash;
                                _pendingThumbnailOut = $"data:{contentType};base64,{Convert.ToBase64String(bytes)}";
                                _hasPendingThumbnail = true;
                            }
                        }
                    }
                    catch { }
                }
                else if (!string.IsNullOrEmpty(_lastThumbnailHash))
                {
                    _lastThumbnailHash = string.Empty;
                    _pendingThumbnailOut = null;
                    _hasPendingThumbnail = true;
                }
            }
        }
        finally
        {
            _metaLock.Release();
        }

        EmitFastState(forceEmit: true);
    }

    private void EmitFastState(bool forceEmit)
    {
        if (_disposed || _manager == null) return;

        try
        {
            var session = _activeSession ?? SelectBestSession();
            if (session == null)
            {
                var emptyDigest = $"none|{_cachedSessions.Count}";
                if (emptyDigest != _lastEmittedDigest || forceEmit)
                {
                    _lastEmittedDigest = emptyDigest;
                    _emit(new
                    {
                        type = "media_state",
                        hasSession = false,
                        appId = (string?)null,
                        preferredAppId = _preferredAppId,
                        title = string.Empty,
                        artist = string.Empty,
                        album = string.Empty,
                        status = "Stopped",
                        positionSec = 0.0,
                        startSec = 0.0,
                        endSec = 0.0,
                        durationSec = 0.0,
                        playbackRate = 1.0,
                        lastUpdatedUnixMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
                        thumbnailHash = string.Empty,
                        thumbnail = (string?)null,
                        sessions = _cachedSessions
                    });
                }
                return;
            }

            var playbackInfo = session.GetPlaybackInfo();
            var status = playbackInfo.PlaybackStatus.ToString();
            var playbackRate = playbackInfo.PlaybackRate ?? 1.0;

            var timeline = session.GetTimelineProperties();
            var startSec = timeline.StartTime.TotalSeconds;
            var endSec = timeline.EndTime.TotalSeconds;
            var positionSec = timeline.Position.TotalSeconds;
            var durationSec = Math.Max(0.0, endSec - startSec);
            var lastUpdated = timeline.LastUpdatedTime;
            long lastUpdatedUnixMs = (lastUpdated.Year >= 1970)
                ? lastUpdated.ToUnixTimeMilliseconds()
                : DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

            bool includeThumb = _hasPendingThumbnail;
            string? thumbOut = _pendingThumbnailOut;
            if (includeThumb)
            {
                _hasPendingThumbnail = false;
            }

            var digest = $"{session.SourceAppUserModelId}|{status}|{_cachedTitle}|{_cachedArtist}|{Math.Round(positionSec, 1)}|{Math.Round(durationSec, 1)}|{lastUpdatedUnixMs}|{_lastThumbnailHash}|{_cachedSessions.Count}|{_preferredAppId}";
            if (digest == _lastEmittedDigest && !includeThumb && !forceEmit)
            {
                return;
            }
            _lastEmittedDigest = digest;

            if (includeThumb)
            {
                _emit(new
                {
                    type = "media_state",
                    hasSession = true,
                    appId = session.SourceAppUserModelId,
                    preferredAppId = _preferredAppId,
                    title = _cachedTitle,
                    artist = _cachedArtist,
                    album = _cachedAlbum,
                    status,
                    positionSec,
                    startSec,
                    endSec,
                    durationSec,
                    playbackRate,
                    lastUpdatedUnixMs,
                    thumbnailHash = _lastThumbnailHash,
                    thumbnail = thumbOut,
                    sessions = _cachedSessions
                });
            }
            else
            {
                _emit(new
                {
                    type = "media_state",
                    hasSession = true,
                    appId = session.SourceAppUserModelId,
                    preferredAppId = _preferredAppId,
                    title = _cachedTitle,
                    artist = _cachedArtist,
                    album = _cachedAlbum,
                    status,
                    positionSec,
                    startSec,
                    endSec,
                    durationSec,
                    playbackRate,
                    lastUpdatedUnixMs,
                    thumbnailHash = _lastThumbnailHash,
                    sessions = _cachedSessions
                });
            }
        }
        catch (Exception ex)
        {
            _emit(new
            {
                type = "bridge_error",
                source = "smtc_emit",
                message = ex.Message
            });
        }
    }

    private void AttachSession(GlobalSystemMediaTransportControlsSession? session)
    {
        if (session == null) return;
        session.MediaPropertiesChanged += OnSessionMediaPropertiesChanged;
        session.PlaybackInfoChanged += OnSessionPlaybackInfoChanged;
        session.TimelinePropertiesChanged += OnSessionTimelinePropertiesChanged;
    }

    private void DetachSession(GlobalSystemMediaTransportControlsSession? session)
    {
        if (session == null) return;
        try
        {
            session.MediaPropertiesChanged -= OnSessionMediaPropertiesChanged;
            session.PlaybackInfoChanged -= OnSessionPlaybackInfoChanged;
            session.TimelinePropertiesChanged -= OnSessionTimelinePropertiesChanged;
        }
        catch { }
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        _pollTimer?.Dispose();
        DetachSession(_activeSession);
        if (_manager != null)
        {
            try
            {
                _manager.SessionsChanged -= OnSessionsChanged;
                _manager.CurrentSessionChanged -= OnCurrentSessionChanged;
            }
            catch { }
        }
        _metaLock.Dispose();
    }
}
