(() => {
  const NORMAL_OMEGA = (33.333 * 2 * Math.PI) / 60; // ~3.49 rad/s
  const ART_MODES = ['picture', 'blend', 'classic'];
  const FALLBACK_THEME_IDS = [
    'gta6-vice-sunset',
    'gta6-leonida-ocean',
    'gta6-vice-gold',
    'gta6-midnight-flamingo',
    'obsidian-studio',
    'champagne-gold',
    'arctic-glass',
    'cyber-emerald',
    'sakura-lofi',
    'retro-amber',
    'crimson-vinyl',
    'ocean-breeze'
  ];

  const SVG_ICONS = {
    rewind: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 18V6l-8.5 6 8.5 6zm.5-6l8.5 6V6l-8.5 6z"/></svg>',
    forward: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z"/></svg>',
    dot: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="5"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    wallpaper: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 20h8"/><path d="M12 18v2"/></svg>',
    disc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/></svg>',
    music: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    palette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 9 9 3 3 0 0 1-3 3h-1a2 2 0 0 0-2 2 2 2 0 0 1-2 2z"/><circle cx="8" cy="10" r="1" fill="currentColor"/><circle cx="12" cy="7" r="1" fill="currentColor"/><circle cx="16" cy="10" r="1" fill="currentColor"/></svg>',
    warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>',
    play: '<path d="M8 5v14l11-7z"/>',
    pause: '<path d="M6 5h4v14H6zm8 0h4v14h-4z"/>'
  };

  let t = {
    toastFree: 'Free',
    toastAlwaysOnTop: 'Always on Top',
    toastLocked: 'Locked',
    toastWallpaper: 'Wallpaper',
    toastWindowFallback: 'Window',
    toastStyle: 'Style',
    toastTheme: 'Theme',
    toastVideoError: 'Video unavailable',
    toastBridgeOffline: 'Bridge disconnected',
    toastBridgeOnline: 'Bridge connected',
    shareCardSaved: 'Share card saved!',
    shareCardFailed: 'Could not export share card.',
    artPictureShort: 'Picture Disc',
    artBlendShort: 'Translucent Cover',
    artClassicShort: 'Classic Black'
  };

  const widgetEl = document.getElementById('widget');
  const canvas = document.getElementById('vinyl-canvas');
  const videoEl = document.getElementById('vinyl-video');
  const seekBadge = document.getElementById('seek-badge');
  const seekDir = document.getElementById('seek-dir');
  const seekDelta = document.getElementById('seek-delta');
  const seekSep = document.getElementById('seek-sep');
  const seekTime = document.getElementById('seek-time');
  const seekProgress = document.getElementById('seek-progress');
  const seekProgressFill = document.getElementById('seek-progress-fill');

  const miniHud = document.getElementById('mini-hud');
  const hudPrev = document.getElementById('hud-prev');
  const hudPlay = document.getElementById('hud-play');
  const hudPlayIcon = document.getElementById('hud-play-icon');
  const hudNext = document.getElementById('hud-next');
  const hudStudio = document.getElementById('hud-studio');

  const renderer = new VinylRenderer(canvas, videoEl);
  const scratchEngine = new ScratchEngine();
  const audioBands = new Float32Array(32);

  let settings = {
    size: 340,
    layerMode: 'top',
    lockPageTitle: true,
    pinned: false,
    clickThroughLock: false,
    artMode: 'picture',
    showTonearm: true,
    showTrackToast: true,
    showMiniControls: true,
    showVinylParticles: true,
    crackleLevel: 0.15,
    scratchSensitivity: 12.0,
    videoPath: null,
    videoRotate: false,
    themeId: 'obsidian-studio',
    themeOverrides: null,
    opacity: 1,
    trackTilt: 0,
    platterScale: 1.0,
    obsCleanMode: false,
    language: 'en'
  };

  let mediaState = {
    hasSession: false,
    title: '',
    artist: '',
    status: 'Stopped',
    positionSec: 0,
    durationSec: 0,
    playbackRate: 1,
    lastUpdatedUnixMs: Date.now(),
    thumbnailHash: '',
    sessions: []
  };

  // Interactive & animation state
  let isHoveringWidget = false;
  let isHoveringHud = false;
  let isHoveringTonearm = false;
  let isHoveringSwitch = false;
  let hudHideTimer = null;
  let audioLevel = 0;
  let bassLevel = 0;
  let platterVel = 0;
  let toastTimer = null;
  let lastTrackKey = '';
  let lastHudPlaying = null;
  let lastBridgeOnline = null;

  // Video error/stalled state (allows retry when re-selected)
  let videoFailedPath = null;
  let videoLoadToken = 0;
  let videoStallTimer = null;

  // Optimistic play/pause & theme cycle state
  let optimisticPlaying = null;
  let optimisticUntil = 0;
  let pendingThemeId = null;
  let themeCycleToken = 0;

  // Scratching state
  let isScratching = false;
  let scratchPointerId = null;
  let scratchTrackKey = '';
  let lastPointerAngle = 0;
  let lastPointerTime = 0;
  let accumulatedAngle = 0;
  let smoothedOmega = 0;
  let grabSongPos = 0;
  let wasPlayingBeforeScratch = false;
  let didLiveSeek = false;
  let lastLiveSeekTime = 0;
  let lastLiveSeekSec = -1;

  // Window drag & spindle double-click state
  let isDraggingWindow = false;
  let dragPointerId = null;
  let spindleDownPos = { x: 0, y: 0 };
  let spindleMoved = false;
  let lastSpindleTapTime = 0;

  // Tonearm & rotary switch click states (pointerId-guarded)
  let armClickCandidate = false;
  let armPointerId = null;
  let armDownPos = { x: 0, y: 0 };
  let switchClickCandidate = false;
  let switchPointerId = null;
  let switchDownPos = { x: 0, y: 0 };
  let lastRenderTime = 0;

  function buildThemeOverrides(s) {
    if (!s || typeof s !== 'object') return null;
    const ov = {};
    if (typeof s.customAccent === 'string' && s.customAccent.trim()) {
      ov.accentHex = s.customAccent.trim();
    }
    if (typeof s.customSecondary === 'string' && s.customSecondary.trim()) {
      ov.secondaryHex = s.customSecondary.trim();
    }
    if (typeof s.vinylMaterial === 'string' && s.vinylMaterial) {
      ov.vinylMaterial = s.vinylMaterial;
    }
    if (typeof s.tonearmFinish === 'string' && s.tonearmFinish) {
      ov.tonearmFinish = s.tonearmFinish;
    }
    if (typeof s.visualizerMode === 'string' && s.visualizerMode) {
      ov.visualizerMode = s.visualizerMode;
    }
    if (typeof s.spindleStyle === 'string' && s.spindleStyle) {
      ov.spindleStyle = s.spindleStyle;
    }
    if (typeof s.badgeStyle === 'string' && s.badgeStyle) {
      ov.badgeStyle = s.badgeStyle;
    }
    if (typeof s.showProgressRing === 'boolean') {
      ov.progressArcEnabled = s.showProgressRing;
    }
    if (typeof s.showVinylParticles === 'boolean') {
      ov.ambientParticles = s.showVinylParticles;
    }
    if (typeof s.glowIntensity === 'number' && Number.isFinite(s.glowIntensity)) {
      ov.glowIntensity = clamp(s.glowIntensity, 0, 1);
      ov.visualizerIntensity = clamp(0.4 + ov.glowIntensity * 1.1, 0.2, 1.5);
    }
    return Object.keys(ov).length > 0 ? ov : null;
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function wrapPi(angle) {
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    return angle;
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  function safeSetPointerCapture(pointerId) {
    try {
      canvas.setPointerCapture(pointerId);
    } catch {
      // Ignore invalid pointer state
    }
  }

  function safeReleasePointerCapture(pointerId) {
    if (pointerId === null || pointerId === undefined) return;
    try {
      if (canvas.hasPointerCapture(pointerId)) {
        canvas.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore
    }
  }

  function getTrackKey(state = mediaState) {
    if (!state || !state.hasSession) return '';
    return `${state.title || ''}|${state.artist || ''}`;
  }

  function isEffectivelyPlaying() {
    if (isScratching && optimisticPlaying !== null) {
      return optimisticPlaying;
    }
    if (optimisticPlaying !== null && performance.now() < optimisticUntil) {
      return optimisticPlaying;
    }
    return mediaState.status === 'Playing';
  }

  function getInterpolatedPosition() {
    let pos = mediaState.positionSec || 0;
    if (!isScratching && isEffectivelyPlaying() && mediaState.lastUpdatedUnixMs) {
      const elapsed = Math.max(0, (Date.now() - mediaState.lastUpdatedUnixMs) / 1000);
      pos += elapsed * (mediaState.playbackRate || 1);
    }
    if (mediaState.durationSec > 0) {
      pos = clamp(pos, 0, mediaState.durationSec);
    }
    return pos;
  }

  function syncThemeCssVars() {
    const theme = renderer.getTheme();
    const rootStyle = document.documentElement.style;
    const accent = theme.colors.accent || '#f2ead6';
    const secondary = theme.colors.secondary || '#9ab8d8';
    const ar = Math.round(renderer.themeAccentRgb[0]);
    const ag = Math.round(renderer.themeAccentRgb[1]);
    const ab = Math.round(renderer.themeAccentRgb[2]);

    rootStyle.setProperty('--accent', accent);
    rootStyle.setProperty('--accent-rgb', `${ar}, ${ag}, ${ab}`);
    rootStyle.setProperty('--accent-secondary', secondary);
    if (theme.ui) {
      if (theme.ui.badgeBg) rootStyle.setProperty('--badge-bg', theme.ui.badgeBg);
      if (theme.ui.badgeBorder) rootStyle.setProperty('--badge-border', theme.ui.badgeBorder);
      if (theme.ui.badgeText) rootStyle.setProperty('--badge-text', theme.ui.badgeText);
      if (theme.ui.badgeSub) rootStyle.setProperty('--badge-sub', theme.ui.badgeSub);
    }

    const badgeStyle = String((theme.ui && theme.ui.badgeStyle) || 'glass-pill').toLowerCase();
    const validStyles = ['glass-pill', 'neon-border', 'minimal', 'retro-label', 'hidden'];
    const resolvedStyle = validStyles.includes(badgeStyle) ? badgeStyle : 'glass-pill';
    seekBadge.classList.remove(...validStyles.map((s) => `badge-${s}`));
    seekBadge.classList.add(`badge-${resolvedStyle}`);

    const opacity = clamp(Number.isFinite(settings.opacity) ? settings.opacity : 1, 0.25, 1);
    rootStyle.setProperty('--widget-opacity', String(opacity));

    const tilt = Number.isFinite(settings.trackTilt) ? clamp(settings.trackTilt, -15, 15) : 0;
    rootStyle.setProperty('--track-tilt-y', `${tilt}deg`);
    rootStyle.setProperty('--track-tilt-x', `${(Math.abs(tilt) * 0.22).toFixed(2)}deg`);

    syncAnchorPositions();
  }

  function syncAnchorPositions() {
    const rootStyle = document.documentElement.style;
    const { cx, cy, R } = renderer.getDiscGeometry();
    const w = renderer.cssWidth || window.innerWidth || 456;
    const h = renderer.cssHeight || window.innerHeight || 401;
    const safeMin = Math.min(w * 0.5, 76);
    const clampedCx = clamp(cx, safeMin, Math.max(safeMin, w - safeMin));

    // Anchor both seek-badge and mini-hud closely to the disc rim regardless of size/platterScale
    const hudH = (miniHud && miniHud.offsetHeight) || 34;
    const badgeH = (seekBadge && seekBadge.offsetHeight) || 30;
    const hudTop = clamp(Math.round(cy + R + 8), 8, Math.max(8, h - hudH - 6));
    const badgeTop = clamp(Math.round(cy - R - badgeH - 8), 6, Math.max(6, h - badgeH - 8));

    rootStyle.setProperty('--badge-left', `${Math.round(clampedCx)}px`);
    rootStyle.setProperty('--badge-top', `${badgeTop}px`);
    rootStyle.setProperty('--hud-left', `${Math.round(clampedCx)}px`);
    rootStyle.setProperty('--hud-top', `${hudTop}px`);
  }

  function setBadgeIcon(iconKey) {
    seekDir.innerHTML = SVG_ICONS[iconKey] || SVG_ICONS.dot;
  }

  function setBadgeProgress(ratio, visible) {
    if (visible && Number.isFinite(ratio)) {
      document.documentElement.style.setProperty('--badge-progress', String(clamp(ratio, 0, 1)));
      seekProgress.classList.add('active');
    } else {
      seekProgress.classList.remove('active');
    }
  }

  function showToast(iconKey, title, detail = '', durationMs = 1750, progressRatio = null) {
    if (isScratching || settings.obsCleanMode) return;
    const badgeStyle = renderer.getTheme().ui.badgeStyle;
    if (badgeStyle === 'hidden') return;

    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }

    setBadgeIcon(iconKey);
    seekDelta.textContent = title;
    const hasDetail = Boolean(detail);
    seekTime.textContent = detail;
    seekTime.classList.toggle('hidden', !hasDetail);
    seekSep.classList.toggle('hidden', !hasDetail);
    setBadgeProgress(progressRatio, progressRatio !== null);
    syncAnchorPositions();
    seekBadge.classList.add('visible');
    seekBadge.setAttribute('aria-hidden', 'false');

    toastTimer = setTimeout(() => {
      if (!isScratching) {
        seekBadge.classList.remove('visible');
        seekBadge.setAttribute('aria-hidden', 'true');
      }
      toastTimer = null;
    }, durationMs);
  }

  function hideToast() {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    seekBadge.classList.remove('visible');
    seekBadge.setAttribute('aria-hidden', 'true');
  }

  function updateHudPlayButton(playing) {
    if (lastHudPlaying === playing) return;
    lastHudPlaying = playing;
    hudPlayIcon.innerHTML = playing ? SVG_ICONS.pause : SVG_ICONS.play;
    hudPlay.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  }

  function reportHudBounds(visible) {
    if (typeof window.vinylAPI.setHudBounds !== 'function') return;
    if (!visible || !miniHud) {
      window.vinylAPI.setHudBounds(null);
      return;
    }
    const r = miniHud.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      window.vinylAPI.setHudBounds({ x: r.left, y: r.top, width: r.width, height: r.height });
    }
  }

  function showMiniHud() {
    if (!miniHud) return;
    if (hudHideTimer) {
      clearTimeout(hudHideTimer);
      hudHideTimer = null;
    }
    if (!settings.showMiniControls || settings.clickThroughLock || settings.obsCleanMode || isScratching || isDraggingWindow) {
      miniHud.classList.remove('visible');
      miniHud.setAttribute('aria-hidden', 'true');
      reportHudBounds(false);
      return;
    }
    syncAnchorPositions();
    updateHudPlayButton(isEffectivelyPlaying());
    miniHud.classList.add('visible');
    miniHud.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => reportHudBounds(miniHud.classList.contains('visible')));
  }

  function scheduleHideMiniHud() {
    if (!miniHud) return;
    if (hudHideTimer) clearTimeout(hudHideTimer);
    hudHideTimer = setTimeout(() => {
      hudHideTimer = null;
      if (!isHoveringWidget && !isHoveringHud) {
        miniHud.classList.remove('visible');
        miniHud.setAttribute('aria-hidden', 'true');
        reportHudBounds(false);
      }
    }, 220);
  }

  function resetHoverAndCursor() {
    isHoveringTonearm = false;
    isHoveringSwitch = false;
    canvas.style.cursor = 'default';
  }

  function updateCursorAndHover(clientX, clientY) {
    if (settings.clickThroughLock) {
      resetHoverAndCursor();
      return;
    }

    const hit = renderer.hitTest(clientX, clientY);
    isHoveringTonearm = !isScratching && !isDraggingWindow && hit === 'tonearm';
    isHoveringSwitch = !isScratching && !isDraggingWindow && hit === 'switch';

    if (isDraggingWindow || isScratching) {
      canvas.style.cursor = 'grabbing';
    } else if (hit === 'tonearm' || hit === 'switch') {
      canvas.style.cursor = 'pointer';
    } else if (hit === 'spindle') {
      canvas.style.cursor = settings.pinned ? 'pointer' : 'move';
    } else if (hit === 'disc') {
      canvas.style.cursor = 'grab';
    } else {
      canvas.style.cursor = 'default';
    }
  }

  function clearVideoStallTimer() {
    if (videoStallTimer) {
      clearTimeout(videoStallTimer);
      videoStallTimer = null;
    }
  }

  function loadVideo(videoPath, forceRetry = false) {
    clearVideoStallTimer();
    if (!videoPath) {
      videoFailedPath = null;
      videoEl.pause();
      videoEl.removeAttribute('src');
      videoEl.load();
      return;
    }

    if (forceRetry) {
      videoFailedPath = null;
    } else if (videoFailedPath === videoPath) {
      return;
    }

    videoLoadToken += 1;
    const token = videoLoadToken;
    const mediaUrl = `vinyl-media://local?path=${encodeURIComponent(videoPath)}`;
    videoEl.dataset.loadToken = String(token);
    videoEl.src = mediaUrl;
    videoEl.muted = true;
    videoEl.loop = true;
    videoEl.play().catch(() => {
      // Autoplay/decode error handled via error listener if fatal
    });
  }

  videoEl.addEventListener('playing', () => {
    clearVideoStallTimer();
  });

  videoEl.addEventListener('error', () => {
    clearVideoStallTimer();
    if (settings.videoPath) {
      videoFailedPath = settings.videoPath;
      showToast('warning', t.toastVideoError || 'Video unavailable', '', 2000);
    }
  });

  videoEl.addEventListener('stalled', () => {
    clearVideoStallTimer();
    if (settings.videoPath && videoEl.readyState < 2) {
      // Attempt one gentle recovery if still attached
      const pathAtStall = settings.videoPath;
      videoStallTimer = setTimeout(() => {
        videoStallTimer = null;
        if (settings.videoPath === pathAtStall && videoEl.readyState < 2 && videoFailedPath !== pathAtStall) {
          videoEl.play().catch(() => {});
        }
      }, 1500);
    }
  });

  function applySettings(newSettings) {
    if (!newSettings || typeof newSettings !== 'object') return;
    const prevVideo = settings.videoPath;
    settings = { ...settings, ...newSettings };

    const platterScale = clamp(Number.isFinite(settings.platterScale) ? settings.platterScale : 1.0, 0.65, 1.35);
    settings.platterScale = platterScale;

    const obsClean = Boolean(settings.obsCleanMode);
    document.body.classList.toggle('obs-clean', obsClean);
    if (typeof renderer.setObsCleanMode === 'function') {
      renderer.setObsCleanMode(obsClean);
    }

    renderer.setTheme(settings.themeId || 'obsidian-studio', buildThemeOverrides(settings));
    renderer.resize(settings.size, platterScale);
    syncThemeCssVars();
    lastRenderTime = 0;

    if (typeof scratchEngine.setCrackleLevel === 'function') {
      scratchEngine.setCrackleLevel(settings.crackleLevel);
    }

    if (typeof scratchEngine.setVisualizerEnabled === 'function') {
      const vis = renderer.getTheme().visualizer;
      scratchEngine.setVisualizerEnabled(Boolean(vis.enabled && vis.style && vis.style !== 'off'));
    }

    if (settings.videoPath !== prevVideo) {
      loadVideo(settings.videoPath, true);
    } else if (!settings.videoPath && videoEl.hasAttribute('src')) {
      loadVideo(null);
    }

    if (obsClean || !settings.showMiniControls || settings.clickThroughLock) {
      miniHud.classList.remove('visible');
      miniHud.setAttribute('aria-hidden', 'true');
      reportHudBounds(false);
      if (obsClean) {
        hideToast();
      }
    } else if (isHoveringWidget || isHoveringHud) {
      showMiniHud();
    }
  }

  function togglePlayFromTonearm() {
    void scratchEngine.ensureResumed();
    const currentlyPlaying = isEffectivelyPlaying();

    if (currentlyPlaying) {
      optimisticPlaying = false;
      optimisticUntil = performance.now() + 1000;
      scratchEngine.playNeedleLift();
      scratchEngine.setPlayingState(false);
      updateHudPlayButton(false);
      window.vinylAPI.sendMediaCommand({ cmd: 'pause' });
    } else {
      optimisticPlaying = true;
      optimisticUntil = performance.now() + 1200;
      scratchEngine.setPlayingState(true);
      updateHudPlayButton(true);
      window.vinylAPI.sendMediaCommand({ cmd: 'play' });
    }
  }

  function seekRelative(deltaSec) {
    if (!mediaState.hasSession) return;
    void scratchEngine.ensureResumed();
    const cur = getInterpolatedPosition();
    const dur = mediaState.durationSec || 0;
    const target = dur > 0 ? clamp(cur + deltaSec, 0, dur) : Math.max(0, cur + deltaSec);
    mediaState.positionSec = target;
    mediaState.lastUpdatedUnixMs = Date.now();
    window.vinylAPI.sendMediaCommand({ cmd: 'seek', positionSec: target });
    const sign = deltaSec >= 0 ? '+' : '';
    const ratio = dur > 0 ? target / dur : null;
    showToast(deltaSec < 0 ? 'rewind' : 'forward', `${sign}${deltaSec.toFixed(0)}s`, formatTime(target), 1200, ratio);
  }

  async function handleSwitchClick() {
    void scratchEngine.ensureResumed();
    renderer.triggerSwitchPress();
    scratchEngine.playSwitchClick();
    const res = await window.vinylAPI.cycleLayerMode();
    if (!res) return;

    if (res.mode === 'top') {
      showToast('pin', t.toastFree || 'Free', t.toastAlwaysOnTop || 'Always on Top');
    } else if (res.mode === 'window') {
      const label = (res.displayLabel || res.targetTitle || t.toastWindowFallback || 'Window').slice(0, 22);
      showToast('lock', t.toastLocked || 'Locked', label);
    } else if (res.mode === 'wallpaper') {
      showToast('wallpaper', t.toastLocked || 'Locked', t.toastWallpaper || 'Wallpaper');
    }
  }

  async function cycleArtStyleFromSpindle() {
    const idx = ART_MODES.indexOf(settings.artMode);
    const nextMode = ART_MODES[(idx + 1) % ART_MODES.length];
    await window.vinylAPI.updateSettings({ artMode: nextMode });
    const artLabels = {
      picture: t.artPictureShort || 'Picture Disc',
      blend: t.artBlendShort || 'Translucent Cover',
      classic: t.artClassicShort || 'Classic Black'
    };
    showToast('disc', t.toastStyle || 'Style', artLabels[nextMode] || nextMode, 1500);
  }

  async function cycleTheme() {
    const ids = (typeof window.listVinylThemes === 'function')
      ? window.listVinylThemes().map((th) => th.id || th)
      : (Array.isArray(window.VINYL_THEMES)
        ? window.VINYL_THEMES.map((th) => th.id || th)
        : FALLBACK_THEME_IDS);
    if (!ids.length) return;
    const baseId = pendingThemeId || settings.themeId;
    const idx = ids.indexOf(baseId);
    const nextId = ids[(idx + 1) % ids.length];
    pendingThemeId = nextId;
    const token = ++themeCycleToken;

    const theme = renderer.setTheme(nextId, null);
    syncThemeCssVars();
    lastRenderTime = 0;
    showToast('palette', t.toastTheme || 'Theme', theme.name || nextId, 1500);

    try {
      if (typeof window.vinylAPI?.applyTheme === 'function') {
        await window.vinylAPI.applyTheme(nextId);
      } else {
        await window.vinylAPI.updateSettings({ themeId: nextId });
      }
    } catch {
      if (themeCycleToken === token) {
        pendingThemeId = null;
        renderer.setTheme(settings.themeId || 'obsidian-studio', buildThemeOverrides(settings));
        syncThemeCssVars();
        lastRenderTime = 0;
      }
      return;
    }
    if (themeCycleToken === token) {
      settings.themeId = nextId;
      pendingThemeId = null;
    }
  }

  function hexToRgba(hex, alpha, fallback = '242, 234, 214') {
    if (typeof hex !== 'string') return `rgba(${fallback}, ${alpha})`;
    const s = hex.trim();
    if (s.startsWith('#')) {
      const h = s.slice(1);
      if (h.length === 3) {
        const r = parseInt(h[0] + h[0], 16) || 0;
        const g = parseInt(h[1] + h[1], 16) || 0;
        const b = parseInt(h[2] + h[2], 16) || 0;
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
      }
      if (h.length >= 6) {
        const r = parseInt(h.slice(0, 2), 16) || 0;
        const g = parseInt(h.slice(2, 4), 16) || 0;
        const b = parseInt(h.slice(4, 6), 16) || 0;
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
      }
    }
    const m = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
    if (m) {
      return `rgba(${Math.round(Number(m[1]) || 0)}, ${Math.round(Number(m[2]) || 0)}, ${Math.round(Number(m[3]) || 0)}, ${alpha})`;
    }
    return `rgba(${fallback}, ${alpha})`;
  }

  function ellipsizeText(ctx, text, maxWidth) {
    const clean = String(text || '').trim();
    if (!clean) return '';
    if (ctx.measureText(clean).width <= maxWidth) return clean;
    const chars = Array.from(clean);
    const ellipsis = '…';
    if (ctx.measureText(ellipsis).width > maxWidth) return '';
    let low = 0;
    let high = chars.length;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      const candidate = chars.slice(0, mid).join('').trimEnd() + ellipsis;
      if (ctx.measureText(candidate).width <= maxWidth) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }
    return low > 0 ? chars.slice(0, low).join('').trimEnd() + ellipsis : ellipsis;
  }

  function buildShareCardFileName(title, artist) {
    const raw = [title, artist].filter(Boolean).join(' - ') || 'music-vinyl-now-playing';
    const safe = raw
      .replace(/[\\/:*?"<>|]+/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 64);
    return `${safe || 'music-vinyl'}-card.png`;
  }

  function drawShareCardSpindle(ctx, cx, cy, discR, accentHex, hwCfg) {
    const holeR = Math.max(9, discR * 0.044);
    const style = String((hwCfg && hwCfg.spindle) || 'classic-chrome').toLowerCase();
    const st = hwCfg && hwCfg.spindleTheme;

    ctx.save();
    ctx.fillStyle = (st && st.holeColor) || '#09090c';
    ctx.beginPath();
    ctx.arc(cx, cy, holeR * 1.48, 0, Math.PI * 2);
    ctx.fill();

    if (style === 'gold-cap') {
      const capGrad = ctx.createRadialGradient(cx - holeR * 0.35, cy - holeR * 0.35, holeR * 0.1, cx, cy, holeR * 1.25);
      capGrad.addColorStop(0, '#fff2b8');
      capGrad.addColorStop(0.55, '#d4a644');
      capGrad.addColorStop(1, '#5e4212');
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, holeR * 1.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'minimal-dot') {
      ctx.fillStyle = hexToRgba(accentHex, 0.94);
      ctx.beginPath();
      ctx.arc(cx, cy, holeR * 0.72, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'led-ring') {
      ctx.strokeStyle = hexToRgba(accentHex, 0.35);
      ctx.lineWidth = holeR * 0.72;
      ctx.beginPath();
      ctx.arc(cx, cy, holeR * 1.36, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(accentHex, 0.95);
      ctx.lineWidth = Math.max(2.2, holeR * 0.24);
      ctx.beginPath();
      ctx.arc(cx, cy, holeR * 1.32, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#18191e';
      ctx.beginPath();
      ctx.arc(cx, cy, holeR * 0.88, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'vinyl-core') {
      ctx.fillStyle = '#14151a';
      ctx.beginPath();
      ctx.arc(cx, cy, holeR * 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else if (style === 'diamond') {
      const s = holeR * 1.35;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI * 0.25);
      const dGrad = ctx.createLinearGradient(-s, -s, s, s);
      dGrad.addColorStop(0, '#ffffff');
      dGrad.addColorStop(0.48, hexToRgba(accentHex, 0.95));
      dGrad.addColorStop(1, '#5d6b8a');
      ctx.fillStyle = dGrad;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.85, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.85, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    } else {
      const pc = st && Array.isArray(st.pinColors) && st.pinColors.length >= 3
        ? st.pinColors
        : ['#f0f1f4', '#8c9099', '#32343a'];
      const pinGrad = ctx.createRadialGradient(cx - holeR * 0.35, cy - holeR * 0.35, holeR * 0.1, cx, cy, holeR);
      pinGrad.addColorStop(0, pc[0]);
      pinGrad.addColorStop(0.55, pc[1]);
      pinGrad.addColorStop(1, pc[2]);
      ctx.fillStyle = pinGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, holeR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawProceduralShareDisc(ctx, cx, cy, discR, accentHex, secondaryHex, theme, includeArt) {
    const discCfg = theme.disc || {};
    const hwCfg = theme.hardware || {};
    const style = String(discCfg.style || 'classic-black').toLowerCase();
    const baseHex = discCfg.baseColor || (theme.colors && theme.colors.platterBg) || '#0e0f14';
    const discSecHex = discCfg.secondaryColor || secondaryHex;
    const discAccHex = discCfg.accentColor || accentHex;
    const isLightDisc = (
      style === 'clear-crystal' ||
      style === 'clear' ||
      style === 'gold-foil' ||
      style === 'gold' ||
      style === 'holographic' ||
      style === 'chrome' ||
      discCfg.grooveTone === 'light'
    );
    const sheenOpacity = clamp(Number.isFinite(discCfg.sheenOpacity) ? discCfg.sheenOpacity : 0.85, 0, 1);
    const iridescence = clamp(Number.isFinite(discCfg.iridescence) ? discCfg.iridescence : 0, 0, 1);

    // Deterministic seeded PRNG for splatter/marble patterns
    let seed = 2166136261 >>> 0;
    const seedSrc = `${theme.id || 'vinyl'}|${style}`;
    for (let i = 0; i < seedSrc.length; i++) {
      seed ^= seedSrc.charCodeAt(i);
      seed = Math.imul(seed, 16777619);
    }
    const rand = () => {
      seed = (seed + 0x6D2B79F5) >>> 0;
      let tVal = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      tVal = (tVal + Math.imul(tVal ^ (tVal >>> 7), 61 | tVal)) ^ tVal;
      return ((tVal ^ (tVal >>> 14)) >>> 0) / 4294967296;
    };

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, discR, 0, Math.PI * 2);
    ctx.clip();

    // 1. Native-resolution theme material base
    if (style === 'clear-crystal' || style === 'clear') {
      const grad = ctx.createRadialGradient(cx - discR * 0.2, cy - discR * 0.2, discR * 0.08, cx, cy, discR);
      grad.addColorStop(0, 'rgba(244, 250, 255, 0.72)');
      grad.addColorStop(0.5, hexToRgba(discSecHex, 0.42, '200, 228, 255'));
      grad.addColorStop(0.86, hexToRgba(discAccHex, 0.56, '180, 218, 255'));
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.78)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);

      for (let i = 0; i < 6; i++) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.14 + rand() * 0.14).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, discR * (0.42 + i * 0.09), 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (style === 'gold-foil' || style === 'gold') {
      const grad = ctx.createRadialGradient(cx - discR * 0.16, cy - discR * 0.18, discR * 0.08, cx, cy, discR);
      grad.addColorStop(0, '#fff0ad');
      grad.addColorStop(0.42, '#d8aa4a');
      grad.addColorStop(0.78, '#9b7024');
      grad.addColorStop(1, '#5d3f10');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);

      if (typeof ctx.createConicGradient === 'function') {
        const conic = ctx.createConicGradient(0.45, cx, cy);
        conic.addColorStop(0.0, 'rgba(255, 248, 212, 0.30)');
        conic.addColorStop(0.2, 'rgba(82, 48, 10, 0.22)');
        conic.addColorStop(0.4, 'rgba(255, 232, 148, 0.34)');
        conic.addColorStop(0.65, 'rgba(92, 56, 12, 0.24)');
        conic.addColorStop(0.85, 'rgba(255, 242, 180, 0.30)');
        conic.addColorStop(1.0, 'rgba(255, 248, 212, 0.30)');
        ctx.fillStyle = conic;
        ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);
      }
    } else if (style === 'holographic' || style === 'chrome') {
      ctx.fillStyle = '#252836';
      ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);
      if (typeof ctx.createConicGradient === 'function') {
        const holo = ctx.createConicGradient(-0.3, cx, cy);
        holo.addColorStop(0.00, '#ff77c8');
        holo.addColorStop(0.16, '#ffd27a');
        holo.addColorStop(0.32, '#8effc1');
        holo.addColorStop(0.50, '#72d5ff');
        holo.addColorStop(0.68, '#b388ff');
        holo.addColorStop(0.84, '#ff7aa8');
        holo.addColorStop(1.00, '#ff77c8');
        ctx.save();
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = holo;
        ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);
        ctx.restore();
      }
      const depth = ctx.createRadialGradient(cx, cy, discR * 0.16, cx, cy, discR);
      depth.addColorStop(0, 'rgba(255, 255, 255, 0.38)');
      depth.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
      depth.addColorStop(1, 'rgba(18, 16, 30, 0.42)');
      ctx.fillStyle = depth;
      ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);
    } else if (style === 'marble-swirl' || style === 'marble') {
      ctx.fillStyle = baseHex;
      ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);
      for (let i = 0; i < 16; i++) {
        const a = rand() * Math.PI * 2;
        const rr = discR * (0.28 + rand() * 0.62);
        const mx = cx + Math.cos(a) * rr * 0.45;
        const my = cy + Math.sin(a) * rr * 0.45;
        const col = i % 3 === 0 ? discAccHex : discSecHex;
        const mGrad = ctx.createRadialGradient(mx, my, discR * 0.02, mx, my, discR * (0.36 + rand() * 0.32));
        mGrad.addColorStop(0, hexToRgba(col, 0.34 + rand() * 0.22));
        mGrad.addColorStop(0.55, hexToRgba(col, 0.12));
        mGrad.addColorStop(1, hexToRgba(col, 0));
        ctx.fillStyle = mGrad;
        ctx.beginPath();
        ctx.arc(mx, my, discR * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'neon-splatter' || style === 'splatter') {
      ctx.fillStyle = baseHex;
      ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);
      const palette = Array.isArray(discCfg.splatterColors) && discCfg.splatterColors.length
        ? discCfg.splatterColors
        : [discAccHex, discSecHex, '#ffffff'];
      ctx.lineCap = 'round';
      for (let i = 0; i < 36; i++) {
        const a = rand() * Math.PI * 2;
        const r0 = discR * (0.32 + rand() * 0.22);
        const r1 = discR * (0.60 + rand() * 0.38);
        ctx.strokeStyle = hexToRgba(palette[i % palette.length], 0.56 + rand() * 0.32);
        ctx.lineWidth = 2 + rand() * 7;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.stroke();
      }
      for (let i = 0; i < 64; i++) {
        const a = rand() * Math.PI * 2;
        const rr = discR * (0.36 + rand() * 0.60);
        ctx.fillStyle = hexToRgba(palette[i % palette.length], 0.60 + rand() * 0.30);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 2 + rand() * 7.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'translucent-smoke' || style === 'translucent') {
      const grad = ctx.createRadialGradient(cx - discR * 0.16, cy - discR * 0.18, discR * 0.08, cx, cy, discR);
      grad.addColorStop(0, hexToRgba(discAccHex, 0.34));
      grad.addColorStop(0.45, hexToRgba(baseHex, 0.88, '18, 19, 26'));
      grad.addColorStop(1, '#07070c');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);
      ctx.strokeStyle = hexToRgba(discAccHex, 0.24);
      ctx.lineWidth = discR * 0.06;
      ctx.beginPath();
      ctx.arc(cx, cy, discR * 0.74, 0, Math.PI * 2);
      ctx.stroke();
    } else if (style === 'gradient') {
      const grad = ctx.createLinearGradient(cx - discR, cy - discR, cx + discR, cy + discR);
      grad.addColorStop(0, baseHex);
      grad.addColorStop(0.52, discSecHex);
      grad.addColorStop(1, discAccHex);
      ctx.fillStyle = grad;
      ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);
    } else if (style === 'matte-obsidian' || style === 'matte') {
      const grad = ctx.createRadialGradient(cx - discR * 0.12, cy - discR * 0.14, discR * 0.06, cx, cy, discR);
      grad.addColorStop(0, '#22232a');
      grad.addColorStop(0.62, '#131419');
      grad.addColorStop(1, '#09090d');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);
    } else {
      const grad = ctx.createRadialGradient(cx - discR * 0.18, cy - discR * 0.18, discR * 0.08, cx, cy, discR);
      grad.addColorStop(0, '#282a36');
      grad.addColorStop(0.58, baseHex);
      grad.addColorStop(1, '#060609');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);
    }

    // 2. Live album artwork compositing (respects artMode, safe CORS/taint guard)
    const artMode = settings.artMode || 'picture';
    const labelR = discR * 0.365;
    let drewArt = false;

    if (includeArt && renderer.currentArtCanvas) {
      try {
        ctx.save();
        if (artMode === 'picture') {
          ctx.globalAlpha = isLightDisc ? 0.84 : 0.94;
          ctx.drawImage(renderer.currentArtCanvas, cx - discR, cy - discR, discR * 2, discR * 2);
          ctx.globalAlpha = 1;
          const vig = ctx.createRadialGradient(cx, cy, discR * 0.25, cx, cy, discR);
          vig.addColorStop(0, 'rgba(0, 0, 0, 0.04)');
          vig.addColorStop(0.75, 'rgba(0, 0, 0, 0.18)');
          vig.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
          ctx.fillStyle = vig;
          ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);
        } else if (artMode === 'blend') {
          ctx.globalAlpha = 0.44;
          ctx.drawImage(renderer.currentArtCanvas, cx - discR, cy - discR, discR * 2, discR * 2);
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        drewArt = true;
      } catch {
        drewArt = false;
      }
    }

    // 3. Concentric micro-grooves tuned to light vs dark disc material
    const grooveCount = 112;
    for (let i = 0; i < grooveCount; i++) {
      const ratio = 0.365 + (i / (grooveCount - 1)) * 0.608;
      const isTrackGap = i === 29 || i === 61 || i === 88;
      if (isTrackGap) {
        ctx.strokeStyle = isLightDisc ? 'rgba(0, 0, 0, 0.22)' : 'rgba(0, 0, 0, 0.46)';
        ctx.lineWidth = 2.1;
      } else if (i % 3 === 0) {
        ctx.strokeStyle = isLightDisc
          ? 'rgba(255, 255, 255, 0.14)'
          : (drewArt && artMode === 'picture' ? 'rgba(255, 255, 255, 0.068)' : 'rgba(255, 255, 255, 0.055)');
        ctx.lineWidth = 0.95;
      } else {
        ctx.strokeStyle = isLightDisc
          ? 'rgba(0, 0, 0, 0.10)'
          : (drewArt && artMode === 'picture' ? 'rgba(0, 0, 0, 0.19)' : 'rgba(0, 0, 0, 0.30)');
        ctx.lineWidth = 1.0;
      }
      ctx.beginPath();
      ctx.arc(cx, cy, discR * ratio, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Center label (artwork for classic/picture fallback, or themed gradient label)
    if (artMode === 'classic' || !drewArt) {
      let drewLabelArt = false;
      if (includeArt && renderer.currentArtCanvas && artMode === 'classic') {
        try {
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, labelR, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(renderer.currentArtCanvas, cx - labelR, cy - labelR, labelR * 2, labelR * 2);
          ctx.restore();
          drewLabelArt = true;
        } catch {
          drewLabelArt = false;
        }
      }

      if (!drewLabelArt) {
        const labelStops = Array.isArray(discCfg.labelColors) && discCfg.labelColors.length >= 2
          ? discCfg.labelColors
          : [discAccHex, discSecHex];
        const lblGrad = ctx.createLinearGradient(cx - labelR, cy - labelR, cx + labelR, cy + labelR);
        labelStops.forEach((col, idx) => {
          lblGrad.addColorStop(idx / (labelStops.length - 1), col);
        });
        ctx.fillStyle = lblGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, labelR, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, labelR * 0.84, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      // Subtle runout bezel ring around the center spindle area for picture/blend modes
      ctx.strokeStyle = isLightDisc ? 'rgba(255, 255, 255, 0.26)' : 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(cx, cy, labelR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. Anisotropic studio specular sheen + optional iridescence
    if (sheenOpacity > 0.02) {
      ctx.save();
      ctx.globalAlpha = Math.max(0.32, sheenOpacity);
      if (typeof ctx.createConicGradient === 'function') {
        const conic = ctx.createConicGradient(-0.72, cx, cy);
        conic.addColorStop(0.00, 'rgba(255, 255, 255, 0.0)');
        conic.addColorStop(0.07, iridescence > 0.1 ? `rgba(140, 224, 255, ${(0.08 + iridescence * 0.14).toFixed(3)})` : 'rgba(185, 215, 255, 0.05)');
        conic.addColorStop(0.13, 'rgba(255, 255, 255, 0.22)');
        conic.addColorStop(0.19, iridescence > 0.1 ? `rgba(255, 160, 226, ${(0.08 + iridescence * 0.14).toFixed(3)})` : 'rgba(255, 224, 185, 0.06)');
        conic.addColorStop(0.28, 'rgba(255, 255, 255, 0.0)');
        conic.addColorStop(0.50, 'rgba(255, 255, 255, 0.0)');
        conic.addColorStop(0.57, iridescence > 0.1 ? `rgba(165, 255, 212, ${(0.07 + iridescence * 0.12).toFixed(3)})` : 'rgba(185, 215, 255, 0.045)');
        conic.addColorStop(0.63, 'rgba(255, 255, 255, 0.19)');
        conic.addColorStop(0.69, iridescence > 0.1 ? `rgba(255, 214, 145, ${(0.07 + iridescence * 0.12).toFixed(3)})` : 'rgba(255, 224, 185, 0.05)');
        conic.addColorStop(0.78, 'rgba(255, 255, 255, 0.0)');
        conic.addColorStop(1.00, 'rgba(255, 255, 255, 0.0)');
        ctx.fillStyle = conic;
      } else {
        const sheenGrad = ctx.createLinearGradient(cx - discR, cy - discR, cx + discR, cy + discR);
        sheenGrad.addColorStop(0, 'rgba(255,255,255,0.16)');
        sheenGrad.addColorStop(0.45, 'rgba(255,255,255,0)');
        sheenGrad.addColorStop(0.55, 'rgba(255,255,255,0)');
        sheenGrad.addColorStop(1, 'rgba(255,255,255,0.12)');
        ctx.fillStyle = sheenGrad;
      }
      ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);
      ctx.restore();
    }

    ctx.restore();

    // 6. Subtle glowing outer rim ring
    ctx.save();
    ctx.strokeStyle = hexToRgba(accentHex, isLightDisc ? 0.24 : 0.16);
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, discR + 1, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = discCfg.edgeRingColor || hexToRgba(accentHex, isLightDisc ? 0.62 : 0.48);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, discR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 7. Optional delicate progress arc ring
    const arcCfg = discCfg.progressArc;
    const dur = mediaState.durationSec || 0;
    const progress = dur > 0 ? clamp(getInterpolatedPosition() / dur, 0, 1) : 0;
    if (arcCfg && arcCfg.enabled) {
      const arcR = discR + 14;
      const startAngle = -Math.PI * 0.5;
      const endAngle = startAngle + progress * Math.PI * 2;
      ctx.save();
      ctx.strokeStyle = arcCfg.trackColor || 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, 0, Math.PI * 2);
      ctx.stroke();

      if (progress > 0.004) {
        const arcGrad = ctx.createLinearGradient(cx - arcR, cy - arcR, cx + arcR, cy + arcR);
        arcGrad.addColorStop(0, arcCfg.colorStart || secondaryHex);
        arcGrad.addColorStop(1, arcCfg.color || accentHex);
        ctx.strokeStyle = arcGrad;
        ctx.lineWidth = 3.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, arcR, startAngle, endAngle);
        ctx.stroke();

        const hx = cx + Math.cos(endAngle) * arcR;
        const hy = cy + Math.sin(endAngle) * arcR;
        ctx.fillStyle = hexToRgba(arcCfg.color || accentHex, 0.35);
        ctx.beginPath();
        ctx.arc(hx, hy, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = arcCfg.headDotColor || '#ffffff';
        ctx.beginPath();
        ctx.arc(hx, hy, 3.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 8. Theme-matched center spindle
    drawShareCardSpindle(ctx, cx, cy, discR, accentHex, hwCfg);
  }

  function renderShareCardCanvas(includeArtwork = true) {
    const SIZE = 1080;
    const out = document.createElement('canvas');
    out.width = SIZE;
    out.height = SIZE;
    const ctx = out.getContext('2d');

    const theme = renderer.getTheme() || {};
    const accentHex = (theme.ui && theme.ui.accentHex) || (theme.colors && theme.colors.accent) || '#f2ead6';
    const secondaryHex = (theme.ui && theme.ui.secondaryHex) || (theme.colors && theme.colors.secondary) || '#9ab8d8';
    const themeName = theme.name || settings.themeId || 'Obsidian Studio';

    // 1. Deep theme-matched gradient backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, SIZE, SIZE);
    bgGrad.addColorStop(0, '#07070b');
    bgGrad.addColorStop(0.5, '#0d0e15');
    bgGrad.addColorStop(1, '#06070a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Subtle tinted ambient radial glows
    const discCX = SIZE * 0.5;
    const discCY = 446;
    const discTargetR = 258;

    const topGlow = ctx.createRadialGradient(discCX - 140, discCY - 180, 40, discCX, discCY, 620);
    topGlow.addColorStop(0, hexToRgba(accentHex, 0.28));
    topGlow.addColorStop(0.45, hexToRgba(accentHex, 0.08));
    topGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, SIZE, SIZE);

    const botGlow = ctx.createRadialGradient(SIZE * 0.82, SIZE * 0.84, 30, SIZE * 0.78, SIZE * 0.82, 580);
    botGlow.addColorStop(0, hexToRgba(secondaryHex, 0.24));
    botGlow.addColorStop(0.5, hexToRgba(secondaryHex, 0.07));
    botGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = botGlow;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Delicate editorial vinyl rings in backdrop
    ctx.save();
    for (let i = 1; i <= 3; i++) {
      ctx.strokeStyle = hexToRgba(i === 2 ? secondaryHex : accentHex, 0.055);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(discCX, discCY, discTargetR + 70 + i * 58, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Inner hairline card frame
    ctx.save();
    const pad = 42;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(pad, pad, SIZE - pad * 2, SIZE - pad * 2, 34);
    ctx.stroke();
    ctx.restore();

    // 2. Grounded drop shadow behind the vinyl disc
    const shGrad = ctx.createRadialGradient(discCX, discCY + 24, discTargetR * 0.55, discCX, discCY + 24, discTargetR * 1.38);
    shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    shGrad.addColorStop(0.58, 'rgba(0, 0, 0, 0.34)');
    shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.arc(discCX, discCY + 24, discTargetR * 1.38, 0, Math.PI * 2);
    ctx.fill();

    // 3. Procedural native-resolution vinyl disc (zero cropped hardware, razor-sharp at any widget size)
    drawProceduralShareDisc(ctx, discCX, discCY, discTargetR, accentHex, secondaryHex, theme, includeArtwork);

    // 4. Clean editorial typography
    const title = mediaState.title || 'Music Vinyl';
    const artist = mediaState.artist || (mediaState.hasSession ? 'Unknown Artist' : 'Now Spinning');
    const sourceLabel = mediaState.sourceAppName || mediaState.sourceName || mediaState.source || '';
    const pillText = sourceLabel
      ? `${String(sourceLabel).slice(0, 22)}  ·  ${String(themeName).slice(0, 26)}`
      : String(themeName).slice(0, 34);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Title
    ctx.fillStyle = '#f8f9fc';
    ctx.font = '700 46px -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif';
    ctx.fillText(ellipsizeText(ctx, title, 880), SIZE * 0.5, 804);

    // Artist
    ctx.fillStyle = 'rgba(226, 230, 242, 0.72)';
    ctx.font = '500 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif';
    ctx.fillText(ellipsizeText(ctx, artist, 820), SIZE * 0.5, 858);

    // Source / theme pill badge (preserves authentic brand casing)
    ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif';
    const pillLabel = ellipsizeText(ctx, pillText, 620);
    const textW = ctx.measureText(pillLabel).width;
    const pillW = Math.min(720, textW + 64);
    const pillH = 42;
    const pillX = (SIZE - pillW) * 0.5;
    const pillY = 910;

    ctx.save();
    ctx.fillStyle = hexToRgba(accentHex, 0.12);
    ctx.strokeStyle = hexToRgba(accentHex, 0.42);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 999);
    ctx.fill();
    ctx.stroke();

    // Glowing pill indicator dot
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(pillX + 22, pillY + pillH * 0.5, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(244, 246, 252, 0.90)';
    ctx.fillText(pillLabel, SIZE * 0.5 + 8, pillY + pillH * 0.5 + 0.5);
    ctx.restore();

    // Subtle "Music Vinyl" signature mark
    ctx.save();
    const sigY = 1000;
    const sigText = 'MUSIC VINYL';
    ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif';
    const sigW = ctx.measureText(sigText).width;
    const glyphR = 7;
    const totalSigW = glyphR * 2 + 10 + sigW;
    const startX = (SIZE - totalSigW) * 0.5;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.40)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(startX + glyphR, sigY, glyphR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(startX + glyphR, sigY, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.fillText(sigText, startX + glyphR * 2 + 10, sigY + 0.5);
    ctx.restore();

    return out;
  }

  async function exportShareCard() {
    let dataUrl = null;
    try {
      const cardCanvas = renderShareCardCanvas(true);
      dataUrl = cardCanvas.toDataURL('image/png');
    } catch {
      // Fallback cleanly if artwork canvas was tainted
      try {
        const fallbackCanvas = renderShareCardCanvas(false);
        dataUrl = fallbackCanvas.toDataURL('image/png');
      } catch {
        showToast('warning', t.shareCardFailed || 'Could not export share card.', '', 2000);
        return;
      }
    }

    const safeFileName = buildShareCardFileName(mediaState.title, mediaState.artist);
    if (typeof window.vinylAPI?.saveShareCard !== 'function') {
      showToast('warning', t.shareCardFailed || 'Could not export share card.', '', 2000);
      return;
    }

    try {
      const res = await window.vinylAPI.saveShareCard(dataUrl, safeFileName);
      if (res && (res.canceled || res.cancelled)) {
        return;
      }
      if (res === false || (res && (res.ok === false || res.saved === false || res.error))) {
        showToast('warning', t.shareCardFailed || 'Could not export share card.', '', 2000);
        return;
      }
      showToast('disc', t.shareCardSaved || 'Share card saved!', safeFileName.slice(0, 22), 2000);
    } catch {
      showToast('warning', t.shareCardFailed || 'Could not export share card.', '', 2000);
    }
  }

  function computeScratchTargetSec() {
    const deltaSec = (accumulatedAngle / (Math.PI * 2)) * settings.scratchSensitivity;
    const dur = mediaState.durationSec || 0;
    const targetSec = dur > 0
      ? clamp(grabSongPos + deltaSec, 0, dur)
      : Math.max(0, grabSongPos + deltaSec);
    return { deltaSec, targetSec };
  }

  function updateSeekBadge() {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    const { deltaSec, targetSec } = computeScratchTargetSec();
    setBadgeIcon(deltaSec < -0.05 ? 'rewind' : deltaSec > 0.05 ? 'forward' : 'dot');
    const sign = deltaSec >= 0 ? '+' : '';
    seekDelta.textContent = `${sign}${deltaSec.toFixed(1)}s`;
    seekTime.textContent = formatTime(targetSec);
    seekTime.classList.remove('hidden');
    seekSep.classList.remove('hidden');
    const dur = mediaState.durationSec || 0;
    setBadgeProgress(dur > 0 ? targetSec / dur : 0, dur > 0);
    syncAnchorPositions();
  }

  function clearAllActiveInteractions(abortScratch = false) {
    if (isDraggingWindow) {
      safeReleasePointerCapture(dragPointerId);
      isDraggingWindow = false;
      window.vinylAPI.setInteracting(false);
      window.vinylAPI.dragEnd();
    }
    dragPointerId = null;

    if (armClickCandidate) {
      safeReleasePointerCapture(armPointerId);
      armClickCandidate = false;
      armPointerId = null;
    }

    if (switchClickCandidate) {
      safeReleasePointerCapture(switchPointerId);
      switchClickCandidate = false;
      switchPointerId = null;
    }

    if (isScratching) {
      safeReleasePointerCapture(scratchPointerId);
      finishScratch(abortScratch);
    }

    resetHoverAndCursor();
  }

  function finishScratch(aborted = false) {
    if (!isScratching) return;
    isScratching = false;
    scratchPointerId = null;
    window.vinylAPI.setInteracting(false);
    hideToast();
    scratchEngine.endScratch();

    const trackChanged = scratchTrackKey && getTrackKey() !== scratchTrackKey;
    const { targetSec } = computeScratchTargetSec();
    const movedEnough = Math.abs(accumulatedAngle) > 0.03;

    if (trackChanged || aborted) {
      // Track changed mid-scratch or cancelled: do not seek the new/current track to stale position!
      optimisticPlaying = null;
      optimisticUntil = 0;
      if (aborted && didLiveSeek && mediaState.hasSession && !trackChanged) {
        mediaState.positionSec = grabSongPos;
        mediaState.lastUpdatedUnixMs = Date.now();
        window.vinylAPI.sendMediaCommand({
          cmd: wasPlayingBeforeScratch ? 'seek_and_resume' : 'seek',
          positionSec: grabSongPos,
          resume: wasPlayingBeforeScratch
        });
      } else if (aborted && wasPlayingBeforeScratch && !trackChanged) {
        optimisticPlaying = true;
        optimisticUntil = performance.now() + 950;
        window.vinylAPI.sendMediaCommand({ cmd: 'play' });
      }
    } else if (mediaState.hasSession && movedEnough) {
      mediaState.positionSec = targetSec;
      mediaState.lastUpdatedUnixMs = Date.now();
      if (wasPlayingBeforeScratch) {
        optimisticPlaying = true;
        optimisticUntil = performance.now() + 1000;
      } else {
        optimisticPlaying = false;
        optimisticUntil = performance.now() + 600;
      }
      window.vinylAPI.sendMediaCommand({
        cmd: 'seek_and_resume',
        positionSec: targetSec,
        resume: wasPlayingBeforeScratch
      });
    } else if (mediaState.hasSession && didLiveSeek) {
      // Released within |accumulatedAngle| <= 0.03 AFTER live-seeking: snap back to grabSongPos!
      mediaState.positionSec = grabSongPos;
      mediaState.lastUpdatedUnixMs = Date.now();
      if (wasPlayingBeforeScratch) {
        optimisticPlaying = true;
        optimisticUntil = performance.now() + 1000;
        window.vinylAPI.sendMediaCommand({
          cmd: 'seek_and_resume',
          positionSec: grabSongPos,
          resume: true
        });
      } else {
        optimisticPlaying = false;
        optimisticUntil = performance.now() + 600;
        window.vinylAPI.sendMediaCommand({ cmd: 'seek', positionSec: grabSongPos });
      }
    } else if (wasPlayingBeforeScratch) {
      optimisticPlaying = true;
      optimisticUntil = performance.now() + 950;
      window.vinylAPI.sendMediaCommand({ cmd: 'play' });
    } else {
      optimisticPlaying = null;
      optimisticUntil = 0;
    }

    didLiveSeek = false;
    scratchTrackKey = '';
    platterVel = clamp(smoothedOmega * 0.45, -18, 18);
  }

  // Mini HUD button event wiring (prevent canvas scratch/drag bubbling)
  if (miniHud) {
    miniHud.addEventListener('pointerenter', () => {
      isHoveringHud = true;
      showMiniHud();
    });
    miniHud.addEventListener('pointerleave', () => {
      isHoveringHud = false;
      scheduleHideMiniHud();
    });
    miniHud.addEventListener('pointerdown', (e) => e.stopPropagation());
    miniHud.addEventListener('mousedown', (e) => e.stopPropagation());
    miniHud.addEventListener('click', (e) => e.stopPropagation());

    hudPrev.addEventListener('click', () => {
      void scratchEngine.ensureResumed();
      window.vinylAPI.sendMediaCommand({ cmd: 'prev' });
    });
    hudPlay.addEventListener('click', () => {
      togglePlayFromTonearm();
    });
    hudNext.addEventListener('click', () => {
      void scratchEngine.ensureResumed();
      window.vinylAPI.sendMediaCommand({ cmd: 'next' });
    });
    hudStudio.addEventListener('click', () => {
      if (typeof window.vinylAPI.openCustomizer === 'function') {
        void window.vinylAPI.openCustomizer();
      } else if (typeof window.vinylAPI.showContextMenu === 'function') {
        window.vinylAPI.showContextMenu(mediaState);
      } else {
        void cycleTheme();
      }
    });
  }

  // Widget hover tracking for Mini HUD
  widgetEl.addEventListener('pointerenter', () => {
    isHoveringWidget = true;
    showMiniHud();
  });
  widgetEl.addEventListener('pointerleave', () => {
    isHoveringWidget = false;
    scheduleHideMiniHud();
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (settings.clickThroughLock) return;
    void scratchEngine.ensureResumed();

    if (e.button === 2) {
      // Right-click cleanly aborts any active drag/scratch/click candidates
      clearAllActiveInteractions(true);
      window.vinylAPI.showContextMenu(mediaState);
      return;
    }
    if (e.button !== 0) return;

    const hit = renderer.hitTest(e.clientX, e.clientY);

    if ((e.altKey && hit !== 'none') || hit === 'spindle') {
      spindleDownPos = { x: e.clientX, y: e.clientY };
      spindleMoved = false;
      dragPointerId = e.pointerId;
      safeSetPointerCapture(e.pointerId);

      if (!settings.pinned) {
        isDraggingWindow = true;
        window.vinylAPI.setInteracting(true);
        window.vinylAPI.dragStart();
        canvas.style.cursor = 'grabbing';
      } else if (e.altKey) {
        // Pinned + Alt: do not drag window, just ignore or guard cleanly
        safeReleasePointerCapture(e.pointerId);
        dragPointerId = null;
      }
      return;
    }

    if (hit === 'switch') {
      switchClickCandidate = true;
      switchPointerId = e.pointerId;
      switchDownPos = { x: e.clientX, y: e.clientY };
      safeSetPointerCapture(e.pointerId);
      return;
    }

    if (hit === 'tonearm') {
      armClickCandidate = true;
      armPointerId = e.pointerId;
      armDownPos = { x: e.clientX, y: e.clientY };
      safeSetPointerCapture(e.pointerId);
      return;
    }

    if (hit === 'disc') {
      const { cx, cy } = renderer.getDiscGeometry();
      isScratching = true;
      scratchPointerId = e.pointerId;
      scratchTrackKey = getTrackKey();
      safeSetPointerCapture(e.pointerId);
      window.vinylAPI.setInteracting(true);

      lastPointerAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
      lastPointerTime = performance.now();
      accumulatedAngle = 0;
      smoothedOmega = 0;
      grabSongPos = getInterpolatedPosition();
      wasPlayingBeforeScratch = isEffectivelyPlaying();
      didLiveSeek = false;
      lastLiveSeekTime = lastPointerTime;
      lastLiveSeekSec = grabSongPos;

      // Keep optimisticPlaying active for the ENTIRE scratch duration
      if (wasPlayingBeforeScratch) {
        optimisticPlaying = false;
        optimisticUntil = Infinity;
        window.vinylAPI.sendMediaCommand({ cmd: 'pause' });
      } else {
        optimisticPlaying = false;
        optimisticUntil = Infinity;
      }

      if (miniHud) {
        miniHud.classList.remove('visible');
        miniHud.setAttribute('aria-hidden', 'true');
        reportHudBounds(false);
      }

      void scratchEngine.startScratch();
      scratchEngine.playTouchBrake();
      updateSeekBadge();
      seekBadge.classList.add('visible');
      seekBadge.setAttribute('aria-hidden', 'false');
      canvas.style.cursor = 'grabbing';
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (isDraggingWindow) {
      if (e.pointerId !== dragPointerId) return;
      if (Math.hypot(e.clientX - spindleDownPos.x, e.clientY - spindleDownPos.y) > 5) {
        spindleMoved = true;
      }
      window.vinylAPI.dragMove();
      return;
    }

    if (switchClickCandidate && e.pointerId === switchPointerId) {
      const moveDist = Math.hypot(e.clientX - switchDownPos.x, e.clientY - switchDownPos.y);
      if (moveDist > 16) switchClickCandidate = false;
    }

    if (armClickCandidate && e.pointerId === armPointerId) {
      const moveDist = Math.hypot(e.clientX - armDownPos.x, e.clientY - armDownPos.y);
      if (moveDist > 22) armClickCandidate = false;
    }

    if (isScratching && e.pointerId === scratchPointerId) {
      const { cx, cy } = renderer.getDiscGeometry();
      const now = performance.now();
      const angle = Math.atan2(e.clientY - cy, e.clientX - cx);
      const dTheta = wrapPi(angle - lastPointerAngle);
      const dt = Math.max(0.002, (now - lastPointerTime) / 1000);

      lastPointerAngle = angle;
      lastPointerTime = now;

      renderer.platterAngle += dTheta;
      accumulatedAngle += dTheta;

      const instOmega = dTheta / dt;
      smoothedOmega = smoothedOmega * 0.42 + instOmega * 0.58;
      scratchEngine.updateScratchVelocity(smoothedOmega);
      updateSeekBadge();

      const trackChanged = scratchTrackKey && getTrackKey() !== scratchTrackKey;
      const { targetSec } = computeScratchTargetSec();
      if (
        !trackChanged &&
        mediaState.hasSession &&
        now - lastLiveSeekTime >= 180 &&
        Math.abs(targetSec - lastLiveSeekSec) >= 0.4
      ) {
        lastLiveSeekTime = now;
        lastLiveSeekSec = targetSec;
        didLiveSeek = true;
        mediaState.positionSec = targetSec;
        mediaState.lastUpdatedUnixMs = Date.now();
        window.vinylAPI.sendMediaCommand({ cmd: 'seek', positionSec: targetSec });
      }
      return;
    }

    updateCursorAndHover(e.clientX, e.clientY);
  });

  window.addEventListener('pointerup', (e) => {
    if ((isDraggingWindow || settings.pinned) && dragPointerId !== null && e.pointerId === dragPointerId) {
      safeReleasePointerCapture(dragPointerId);
      if (isDraggingWindow) {
        isDraggingWindow = false;
        window.vinylAPI.setInteracting(false);
        window.vinylAPI.dragEnd();
      }
      dragPointerId = null;

      if (!spindleMoved && renderer.hitTest(e.clientX, e.clientY) === 'spindle') {
        const now = performance.now();
        if (now - lastSpindleTapTime < 350) {
          lastSpindleTapTime = 0;
          void cycleArtStyleFromSpindle();
        } else {
          lastSpindleTapTime = now;
        }
      }
      updateCursorAndHover(e.clientX, e.clientY);
      return;
    }

    if (switchClickCandidate && e.pointerId === switchPointerId) {
      safeReleasePointerCapture(switchPointerId);
      switchClickCandidate = false;
      switchPointerId = null;
      const hit = renderer.hitTest(e.clientX, e.clientY);
      const dist = Math.hypot(e.clientX - switchDownPos.x, e.clientY - switchDownPos.y);
      if (hit === 'switch' || dist <= 16) {
        void handleSwitchClick();
      }
      updateCursorAndHover(e.clientX, e.clientY);
      return;
    }

    if (armClickCandidate && e.pointerId === armPointerId) {
      safeReleasePointerCapture(armPointerId);
      armClickCandidate = false;
      armPointerId = null;
      const hit = renderer.hitTest(e.clientX, e.clientY);
      const dist = Math.hypot(e.clientX - armDownPos.x, e.clientY - armDownPos.y);
      if (hit === 'tonearm' || dist <= 22) {
        togglePlayFromTonearm();
      }
      updateCursorAndHover(e.clientX, e.clientY);
      return;
    }

    if (isScratching && e.pointerId === scratchPointerId) {
      safeReleasePointerCapture(scratchPointerId);
      finishScratch(false);
      updateCursorAndHover(e.clientX, e.clientY);
    }
  });

  window.addEventListener('pointercancel', () => {
    clearAllActiveInteractions(true);
  });

  window.addEventListener('blur', () => {
    isHoveringWidget = false;
    isHoveringHud = false;
    scheduleHideMiniHud();
    resetHoverAndCursor();
  });

  // Prevent Alt+Drag from triggering OS/window menu bars on release
  window.addEventListener('keyup', (e) => {
    if (e.key === 'Alt' && isDraggingWindow) {
      e.preventDefault();
    }
  });

  window.addEventListener('wheel', (e) => {
    if (!e.ctrlKey || settings.pinned || settings.clickThroughLock) return;
    e.preventDefault();
    const step = e.deltaY < 0 ? 18 : -18;
    const nextSize = clamp(settings.size + step, 180, 680);
    if (nextSize !== settings.size) {
      void window.vinylAPI.resizeWidget(nextSize);
    }
  }, { passive: false });

  // Focused keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (settings.clickThroughLock) return;
    const target = e.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      togglePlayFromTonearm();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (e.shiftKey) {
        window.vinylAPI.sendMediaCommand({ cmd: 'prev' });
      } else {
        seekRelative(-5);
      }
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (e.shiftKey) {
        window.vinylAPI.sendMediaCommand({ cmd: 'next' });
      } else {
        seekRelative(5);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      clearAllActiveInteractions(true);
      hideToast();
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      void exportShareCard();
    } else if (e.key === 'l' || e.key === 'L') {
      if (settings.obsCleanMode) return;
      e.preventDefault();
      void handleSwitchClick();
    } else if (e.key === 's' || e.key === 'S') {
      e.preventDefault();
      void cycleArtStyleFromSpindle();
    } else if (e.key === 't' || e.key === 'T') {
      e.preventDefault();
      void cycleTheme();
    } else if (e.key === '+' || e.key === '=') {
      if (!settings.pinned) {
        e.preventDefault();
        const nextSize = clamp(settings.size + 18, 180, 680);
        if (nextSize !== settings.size) void window.vinylAPI.resizeWidget(nextSize);
      }
    } else if (e.key === '-' || e.key === '_') {
      if (!settings.pinned) {
        e.preventDefault();
        const nextSize = clamp(settings.size - 18, 180, 680);
        if (nextSize !== settings.size) void window.vinylAPI.resizeWidget(nextSize);
      }
    }
  });

  window.vinylAPI.onWindowHover((inside) => {
    isHoveringWidget = Boolean(inside);
    if (!inside) {
      resetHoverAndCursor();
      scheduleHideMiniHud();
    } else {
      showMiniHud();
    }
  });

  window.vinylAPI.onMediaState((nextState) => {
    if (!nextState) return;
    const prevKey = getTrackKey();
    mediaState = { ...mediaState, ...nextState };
    const nextKey = getTrackKey();

    // Guard against track change mid-scratch: cancel stale seek immediately
    if (isScratching && scratchTrackKey && nextKey !== scratchTrackKey) {
      safeReleasePointerCapture(scratchPointerId);
      finishScratch(true);
    }

    if (!isScratching && optimisticPlaying !== null && (nextState.status === 'Playing') === optimisticPlaying) {
      optimisticPlaying = null;
      optimisticUntil = 0;
    }

    if (Object.prototype.hasOwnProperty.call(nextState, 'thumbnail')) {
      void renderer.setArtwork(nextState.thumbnail, nextState.thumbnailHash);
    }

    if (nextState.hasSession && nextState.title && nextKey !== prevKey) {
      const hadPrev = lastTrackKey !== '';
      lastTrackKey = nextKey;
      if (hadPrev && settings.showTrackToast && !isScratching) {
        showToast('music', nextState.title, nextState.artist || '', 2200);
      }
    } else if (nextKey) {
      lastTrackKey = nextKey;
    }

    const playingNow = isEffectivelyPlaying();
    scratchEngine.setPlayingState(playingNow);
    updateHudPlayButton(playingNow);
  });

  window.vinylAPI.onAudioFormat((fmt) => {
    if (fmt && fmt.sampleRate) {
      scratchEngine.setSourceSampleRate(fmt.sampleRate);
    }
  });

  window.vinylAPI.onAudioPcm((chunk) => {
    scratchEngine.pushPcm(chunk);
  });

  window.vinylAPI.onSettingsChanged((updated) => {
    applySettings(updated, false);
  });

  if (typeof window.vinylAPI.onSettingsPreview === 'function') {
    window.vinylAPI.onSettingsPreview((preview) => {
      applySettings(preview, true);
    });
  }

  window.vinylAPI?.onTriggerShareCard?.(() => {
    void exportShareCard();
  });

  if (typeof window.vinylAPI.onBridgeStatus === 'function') {
    window.vinylAPI.onBridgeStatus((status) => {
      const online = Boolean(status && (status.connected || status.online || status === 'connected'));
      if (lastBridgeOnline !== null && lastBridgeOnline !== online) {
        showToast(
          online ? 'disc' : 'warning',
          online ? (t.toastBridgeOnline || 'Bridge connected') : (t.toastBridgeOffline || 'Bridge disconnected'),
          '',
          1800
        );
      }
      lastBridgeOnline = online;
    });
  }

  if (typeof window.vinylAPI.onLayerState === 'function') {
    window.vinylAPI.onLayerState((layerState) => {
      if (layerState && typeof layerState.mode === 'string') {
        settings.layerMode = layerState.mode;
      }
    });
  }

  window.vinylAPI.onTranslationsChanged((nextT) => {
    if (nextT && typeof nextT === 'object') {
      t = { ...t, ...nextT };
      if (typeof nextT._lang === 'string') {
        document.documentElement.lang = nextT._lang;
      } else if (typeof nextT.lang === 'string') {
        document.documentElement.lang = nextT.lang;
      }
    }
    if (settings.language) {
      document.documentElement.lang = settings.language;
    }
  });

  scratchEngine.onLevel(({ rms, bass }) => {
    audioLevel = clamp(rms * 3.2, 0, 1);
    bassLevel = clamp(bass * 4.0, 0, 1);
  });

  window.addEventListener('resize', () => {
    renderer.resize(settings.size, settings.platterScale);
    syncAnchorPositions();
  });

  let lastFrameTime = performance.now();
  lastRenderTime = 0;

  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    const engaged = isEffectivelyPlaying();
    const pos = getInterpolatedPosition();
    const dur = mediaState.durationSec || 0;
    const progress = dur > 0 ? clamp(pos / dur, 0, 1) : 0;

    if (!isScratching) {
      if (engaged) {
        platterVel += (NORMAL_OMEGA - platterVel) * (1 - Math.exp(-5.5 * dt));
      } else {
        platterVel += (0 - platterVel) * (1 - Math.exp(-4.2 * dt));
      }
      renderer.platterAngle = (renderer.platterAngle + platterVel * dt) % (Math.PI * 2);
    } else {
      if (now - lastPointerTime > 45) {
        smoothedOmega *= Math.exp(-18 * dt);
        scratchEngine.updateScratchVelocity(smoothedOmega);
      }
    }

    if (typeof scratchEngine.sampleSpectrum === 'function') {
      scratchEngine.sampleSpectrum(audioBands, dt);
    }

    renderer.updateTonearmAnimation(dt, {
      engaged,
      progress,
      isHoveringTonearm,
      layerMode: settings.layerMode,
      isHoveringSwitch,
      scratchSpeed: isScratching ? smoothedOmega : 0,
      onNeedleLand: () => scratchEngine.playNeedleDrop()
    });

    const hasVideoReady = Boolean(
      settings.videoPath &&
      videoEl &&
      videoEl.readyState >= 2 &&
      !videoEl.error
    );

    const idleState = {
      engaged,
      isScratching,
      isHovering: isHoveringTonearm || isHoveringSwitch,
      hasVideo: hasVideoReady,
      platterVel,
      showVinylParticles: settings.showVinylParticles !== false
    };

    const isIdle = renderer.isIdle(idleState);
    const ambientActive = isIdle && renderer.isAmbientActive(idleState);
    // Active: full FPS | Ambient idle: ~26 FPS cap | Deep idle: ~10 FPS cap
    const minIntervalMs = !isIdle ? 0 : ambientActive ? 38 : 95;

    if (minIntervalMs === 0 || now - lastRenderTime >= minIntervalMs) {
      lastRenderTime = now;
      renderer.render(dt, {
        artMode: settings.artMode,
        showTonearm: settings.showTonearm,
        showVinylParticles: settings.showVinylParticles !== false,
        obsCleanMode: Boolean(settings.obsCleanMode),
        layerMode: settings.layerMode,
        platterScale: settings.platterScale,
        hasVideo: hasVideoReady,
        videoRotate: settings.videoRotate,
        progress,
        audioLevel,
        bassLevel,
        audioBands,
        scratchSpeed: isScratching ? smoothedOmega : 0,
        engaged,
        title: mediaState.title,
        artist: mediaState.artist
      });
    }

    requestAnimationFrame(tick);
  }

  async function bootstrap() {
    const [initial, initialT] = await Promise.all([
      window.vinylAPI.getSettings(),
      window.vinylAPI.getTranslations()
    ]);
    if (initialT && typeof initialT === 'object') {
      t = { ...t, ...initialT };
    }
    if (initial && initial.language) {
      document.documentElement.lang = initial.language;
    }
    applySettings(initial, false);
    await scratchEngine.init();
    requestAnimationFrame(tick);
  }

  void bootstrap();
})();
