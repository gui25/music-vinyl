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
    language: 'pt-BR'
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

  // Optimistic play/pause state during tonearm animation or scratch
  let optimisticPlaying = null;
  let optimisticUntil = 0;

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

    const tilt = Number.isFinite(settings.trackTilt) ? clamp(settings.trackTilt, -12, 12) : 0;
    rootStyle.setProperty('--track-tilt-y', `${tilt}deg`);
    rootStyle.setProperty('--track-tilt-x', `${(Math.abs(tilt) * 0.22).toFixed(2)}deg`);

    syncAnchorPositions();
  }

  function syncAnchorPositions() {
    const rootStyle = document.documentElement.style;
    const { cx } = renderer.getDiscGeometry();
    const w = renderer.cssWidth || window.innerWidth || 456;
    const safeMin = Math.min(w * 0.5, 76);
    const clampedCx = clamp(cx, safeMin, Math.max(safeMin, w - safeMin));
    rootStyle.setProperty('--badge-left', `${Math.round(clampedCx)}px`);
    rootStyle.setProperty('--hud-left', `${Math.round(clampedCx)}px`);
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
    if (isScratching) return;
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
    if (!settings.showMiniControls || settings.clickThroughLock || isScratching || isDraggingWindow) {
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

  function loadVideo(videoPath, forceRetry = false) {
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

  videoEl.addEventListener('error', () => {
    if (settings.videoPath) {
      videoFailedPath = settings.videoPath;
      showToast('warning', t.toastVideoError || 'Video unavailable', '', 2000);
    }
  });

  videoEl.addEventListener('stalled', () => {
    if (settings.videoPath && videoEl.readyState < 2) {
      // Attempt one gentle recovery if still attached
      const pathAtStall = settings.videoPath;
      setTimeout(() => {
        if (settings.videoPath === pathAtStall && videoEl.readyState < 2 && videoFailedPath !== pathAtStall) {
          videoEl.play().catch(() => {});
        }
      }, 1500);
    }
  });

  function applySettings(newSettings, isPreview = false) {
    if (!newSettings || typeof newSettings !== 'object') return;
    const prevVideo = settings.videoPath;
    const prevThemeKey = `${settings.themeId}|${JSON.stringify(settings.themeOverrides || null)}`;
    settings = { ...settings, ...newSettings };

    const platterScale = clamp(Number.isFinite(settings.platterScale) ? settings.platterScale : 1.0, 0.7, 1.2);
    settings.platterScale = platterScale;

    renderer.setTheme(settings.themeId || 'obsidian-studio', settings.themeOverrides || null);
    renderer.resize(settings.size, platterScale);
    syncThemeCssVars();

    if (typeof scratchEngine.setCrackleLevel === 'function') {
      scratchEngine.setCrackleLevel(settings.crackleLevel);
    }

    if (typeof scratchEngine.setVisualizerEnabled === 'function') {
      const vis = renderer.getTheme().visualizer;
      scratchEngine.setVisualizerEnabled(Boolean(vis.enabled && vis.style && vis.style !== 'off'));
    }

    const nextThemeKey = `${settings.themeId}|${JSON.stringify(settings.themeOverrides || null)}`;
    if (!isPreview && nextThemeKey !== prevThemeKey) {
      // Theme changed cleanly
    }

    if (settings.videoPath !== prevVideo) {
      loadVideo(settings.videoPath, true);
    } else if (!settings.videoPath && videoEl.hasAttribute('src')) {
      loadVideo(null);
    }

    if (!settings.showMiniControls || settings.clickThroughLock) {
      miniHud.classList.remove('visible');
      miniHud.setAttribute('aria-hidden', 'true');
      reportHudBounds(false);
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
    const idx = ids.indexOf(settings.themeId);
    const nextId = ids[(idx + 1) % ids.length];
    await window.vinylAPI.updateSettings({ themeId: nextId });
    const theme = renderer.setTheme(nextId, settings.themeOverrides);
    syncThemeCssVars();
    showToast('palette', t.toastTheme || 'Theme', theme.name || nextId, 1500);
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
    } else if (e.key === 'l' || e.key === 'L') {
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
  let lastRenderTime = 0;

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
