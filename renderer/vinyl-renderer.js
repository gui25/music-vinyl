const PARKED_ANGLE = 1.44;
const OUTER_GROOVE_ANGLE = 1.88;
const INNER_GROOVE_ANGLE = 2.38;

// Distinct 3-position rotary switch angles & indicator colors
const SWITCH_ANGLES = {
  top: -0.68,       // -39 deg: Free (Always on Top)
  window: 0.0,      //   0 deg: Locked to Window
  wallpaper: 0.68   // +39 deg: Locked to Wallpaper / Desktop
};

const SWITCH_COLORS = {
  top: [246, 240, 222],       // warm studio white
  window: [248, 198, 110],    // amber gold
  wallpaper: [122, 206, 250]  // ice cyan
};

const DEFAULT_ACCENT = [242, 234, 214];
const DEFAULT_SECONDARY = [154, 184, 216];
const BAND_COUNT = 32;

const DEFAULT_THEME = {
  id: 'obsidian-studio',
  name: 'Obsidian Studio',
  accentPolicy: 'album', // 'theme' | 'album' | 'blend'
  colors: {
    accent: '#f2ead6',
    secondary: '#9ab8d8',
    glow: '#f2ead6',
    platterBg: '#0b0b0e',
    rim: '#f2ead6'
  },
  disc: {
    style: 'classic-black',
    baseColor: '#0b0b0e',
    secondaryColor: '#1b1d24',
    accentColor: '#f2ead6',
    opacity: 1,
    grooveOpacity: 0.62,
    grooveTone: 'dark',
    sheenOpacity: 1,
    iridescence: 0,
    wowWobble: 0,
    progressArc: {
      enabled: false,
      color: null,
      width: 2.2,
      opacity: 0.85,
      glow: true
    }
  },
  hardware: {
    spindle: 'classic-chrome',
    tonearm: 'chrome',
    stylusLed: true,
    switchStyle: 'classic'
  },
  visualizer: {
    style: 'off',
    intensity: 0.85,
    color: null,
    secondaryColor: null
  },
  ambient: {
    backdropGlow: {
      enabled: false,
      intensity: 0.35,
      color: null,
      pulse: true
    },
    particles: {
      enabled: false,
      type: 'dust',
      count: 18,
      color: null,
      speed: 1
    }
  },
  ui: {
    badgeStyle: 'glass-pill'
  }
};

// Deterministic PRNG for procedural textures (zero flicker across rebuilds)
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutCubic(t) {
  const inv = 1 - clamp(t, 0, 1);
  return 1 - inv * inv * inv;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function parseColorToRgb(input, fallback = DEFAULT_ACCENT) {
  if (Array.isArray(input) && input.length >= 3) {
    return [
      clamp(Math.round(Number(input[0]) || 0), 0, 255),
      clamp(Math.round(Number(input[1]) || 0), 0, 255),
      clamp(Math.round(Number(input[2]) || 0), 0, 255)
    ];
  }
  if (typeof input !== 'string') return [...fallback];
  const s = input.trim();
  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      return [
        parseInt(hex[0] + hex[0], 16) || 0,
        parseInt(hex[1] + hex[1], 16) || 0,
        parseInt(hex[2] + hex[2], 16) || 0
      ];
    }
    if (hex.length >= 6) {
      return [
        parseInt(hex.slice(0, 2), 16) || 0,
        parseInt(hex.slice(2, 4), 16) || 0,
        parseInt(hex.slice(4, 6), 16) || 0
      ];
    }
  }
  const m = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (m) {
    return [
      clamp(Math.round(parseFloat(m[1]) || 0), 0, 255),
      clamp(Math.round(parseFloat(m[2]) || 0), 0, 255),
      clamp(Math.round(parseFloat(m[3]) || 0), 0, 255)
    ];
  }
  return [...fallback];
}

function rgbStr(rgb, alpha = 1) {
  const r = Math.round(rgb[0]);
  const g = Math.round(rgb[1]);
  const b = Math.round(rgb[2]);
  if (alpha >= 0.999) return `rgb(${r}, ${g}, ${b})`;
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}

function mixRgb(a, b, t) {
  return [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t))
  ];
}

function parseRgbaAlpha(input, fallback = 0.28) {
  if (typeof input !== 'string') return fallback;
  const m = input.match(/rgba\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*([\d.]+)\s*\)/i);
  if (m) return clamp(parseFloat(m[1]), 0, 1);
  return fallback;
}

function deepMergeTheme(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_THEME,
      colors: { ...DEFAULT_THEME.colors },
      disc: { ...DEFAULT_THEME.disc, progressArc: { ...DEFAULT_THEME.disc.progressArc } },
      hardware: { ...DEFAULT_THEME.hardware },
      visualizer: { ...DEFAULT_THEME.visualizer },
      ambient: {
        backdropGlow: { ...DEFAULT_THEME.ambient.backdropGlow },
        particles: { ...DEFAULT_THEME.ambient.particles }
      },
      ui: { ...DEFAULT_THEME.ui }
    };
  }

  // Native themes.js schema support (`vinyl`, `tonearm`, `spindle`, `switch`, `platter`, `progressArc`, `accentRgb`, `secondaryRgb`, `ui`)
  const isNativeSchema = Boolean(raw.vinyl || raw.accentRgb || raw.tonearm || raw.spindle);
  const rawUi = raw.ui || {};
  const rawColors = raw.colors || {};
  const accentHex = rawUi.accentHex || rawColors.accent || raw.accentColor || (Array.isArray(raw.accentRgb) ? `rgb(${raw.accentRgb.join(', ')})` : DEFAULT_THEME.colors.accent);
  const secondaryHex = rawUi.secondaryHex || rawColors.secondary || raw.secondaryColor || (Array.isArray(raw.secondaryRgb) ? `rgb(${raw.secondaryRgb.join(', ')})` : DEFAULT_THEME.colors.secondary);

  const colors = {
    ...DEFAULT_THEME.colors,
    ...rawColors,
    accent: accentHex,
    secondary: secondaryHex,
    glow: rawColors.glow || accentHex,
    platterBg: (raw.vinyl && raw.vinyl.baseColor) || rawColors.platterBg || DEFAULT_THEME.colors.platterBg,
    rim: (raw.vinyl && raw.vinyl.edgeRingColor) || rawColors.rim || accentHex
  };

  const rawVinyl = raw.vinyl || raw.disc || {};
  const rawProgress = raw.progressArc ?? (raw.disc && raw.disc.progressArc) ?? {};
  const progressArc = typeof rawProgress === 'boolean'
    ? { ...DEFAULT_THEME.disc.progressArc, enabled: rawProgress }
    : {
      ...DEFAULT_THEME.disc.progressArc,
      ...rawProgress,
      color: rawProgress.fillEnd || rawProgress.color || accentHex,
      colorStart: rawProgress.fillStart || secondaryHex,
      trackColor: rawProgress.trackColor || 'rgba(255, 255, 255, 0.12)',
      headDotColor: rawProgress.headDotColor || '#ffffff',
      radiusOffset: Number.isFinite(rawProgress.radiusOffset) ? rawProgress.radiusOffset : 4
    };

  const discStyle = rawVinyl.style || rawVinyl.material || raw.discStyle || DEFAULT_THEME.disc.style;
  const grooveDarkAlpha = Number.isFinite(rawVinyl.grooveDarkAlpha) ? rawVinyl.grooveDarkAlpha : (rawVinyl.grooveOpacity ?? DEFAULT_THEME.disc.grooveOpacity);
  const grooveLightAlpha = Number.isFinite(rawVinyl.grooveLightAlpha) ? rawVinyl.grooveLightAlpha : 0.2;
  const isLightDisc = discStyle === 'clear-crystal' || discStyle === 'gold-foil' || discStyle === 'holographic';

  const disc = {
    ...DEFAULT_THEME.disc,
    ...rawVinyl,
    style: discStyle,
    baseColor: rawVinyl.baseColor || rawVinyl.color || colors.platterBg || DEFAULT_THEME.disc.baseColor,
    secondaryColor: rawVinyl.secondaryColor || secondaryHex || DEFAULT_THEME.disc.secondaryColor,
    accentColor: rawVinyl.accentColor || accentHex || DEFAULT_THEME.disc.accentColor,
    splatterColors: Array.isArray(rawVinyl.splatterColors) ? rawVinyl.splatterColors : null,
    grooveOpacity: isNativeSchema ? clamp(grooveDarkAlpha + 0.16, 0.18, 0.92) : (rawVinyl.grooveOpacity ?? DEFAULT_THEME.disc.grooveOpacity),
    grooveLightAlpha,
    grooveTone: rawVinyl.grooveTone || (isLightDisc ? 'light' : 'dark'),
    edgeRingColor: rawVinyl.edgeRingColor || null,
    labelColors: Array.isArray(rawVinyl.labelColors) ? rawVinyl.labelColors : null,
    labelTextColor: rawVinyl.labelTextColor || null,
    labelSubColor: rawVinyl.labelSubColor || null,
    progressArc
  };

  const rawHw = raw.hardware || {};
  const rawTonearm = raw.tonearm || {};
  const rawSpindle = raw.spindle || {};
  const hardware = {
    ...DEFAULT_THEME.hardware,
    ...rawHw,
    spindle: rawSpindle.style || rawHw.spindle || rawHw.spindleStyle || raw.spindleStyle || DEFAULT_THEME.hardware.spindle,
    tonearm: rawTonearm.finish || rawHw.tonearm || rawHw.tonearmFinish || raw.tonearmFinish || DEFAULT_THEME.hardware.tonearm,
    stylusLed: rawHw.stylusLed !== undefined ? Boolean(rawHw.stylusLed) : DEFAULT_THEME.hardware.stylusLed,
    tonearmTheme: rawTonearm.podColors ? rawTonearm : null,
    spindleTheme: rawSpindle.pinColors ? rawSpindle : null,
    switchTheme: raw.switch && raw.switch.bezelColors ? raw.switch : null
  };

  const rawVis = raw.visualizer || {};
  const visEnabled = typeof rawVis === 'object' && rawVis.enabled !== undefined ? Boolean(rawVis.enabled) : true;
  const visualizer = typeof rawVis === 'string'
    ? { ...DEFAULT_THEME.visualizer, style: rawVis, enabled: rawVis !== 'off' }
    : {
      ...DEFAULT_THEME.visualizer,
      ...rawVis,
      enabled: visEnabled && (rawVis.style || rawVis.mode) !== 'off',
      style: visEnabled ? (rawVis.style || rawVis.mode || raw.visualizerStyle || DEFAULT_THEME.visualizer.style) : 'off',
      color: rawVis.colorEnd || rawVis.color || null,
      colorStart: rawVis.colorStart || null,
      peakColor: rawVis.peakColor || rawVis.secondaryColor || null,
      secondaryColor: rawVis.peakColor || rawVis.secondaryColor || rawVis.colorStart || null,
      innerOffset: Number.isFinite(rawVis.innerOffset) ? rawVis.innerOffset : 8,
      maxLen: Number.isFinite(rawVis.maxLen) ? rawVis.maxLen : 22
    };

  const rawAmbient = raw.ambient || {};
  const rawGlow = rawAmbient.backdropGlow ?? raw.backdropGlow;
  let backdropGlow;
  if (typeof rawGlow === 'string') {
    const a = parseRgbaAlpha(rawGlow, 0.25);
    backdropGlow = { enabled: a > 0.01, intensity: clamp(a * 1.45, 0, 1), color: rawGlow, pulse: true };
  } else if (typeof rawGlow === 'boolean') {
    backdropGlow = { ...DEFAULT_THEME.ambient.backdropGlow, enabled: rawGlow };
  } else {
    backdropGlow = { ...DEFAULT_THEME.ambient.backdropGlow, ...(rawGlow || {}) };
  }

  const rawParticles = rawAmbient.particles ?? raw.particles;
  let particles;
  if (typeof rawParticles === 'string') {
    const pType = rawParticles.toLowerCase();
    particles = {
      enabled: pType !== 'none' && pType !== 'off' && pType !== '',
      type: pType,
      count: pType === 'sparkle' ? 16 : 18,
      color: null,
      speed: 1
    };
  } else if (typeof rawParticles === 'boolean') {
    particles = { ...DEFAULT_THEME.ambient.particles, enabled: rawParticles };
  } else {
    particles = { ...DEFAULT_THEME.ambient.particles, ...(rawParticles || {}) };
  }

  const shadowColor = typeof rawAmbient.shadow === 'string' ? rawAmbient.shadow : 'rgba(0, 0, 0, 0.60)';
  const platter = raw.platter && typeof raw.platter === 'object' ? raw.platter : null;

  const ui = {
    ...DEFAULT_THEME.ui,
    ...rawUi,
    badgeStyle: rawUi.badgeStyle || raw.badgeStyle || DEFAULT_THEME.ui.badgeStyle
  };

  return {
    id: raw.id || DEFAULT_THEME.id,
    name: raw.name || DEFAULT_THEME.name,
    accentPolicy: raw.accentPolicy || DEFAULT_THEME.accentPolicy,
    accentRgb: Array.isArray(raw.accentRgb) ? raw.accentRgb : null,
    secondaryRgb: Array.isArray(raw.secondaryRgb) ? raw.secondaryRgb : null,
    colors,
    disc,
    platter,
    hardware,
    visualizer,
    ambient: { backdropGlow, particles, shadow: shadowColor },
    ui
  };
}

function normalizeDiscStyle(style) {
  const s = String(style || 'classic-black').toLowerCase();
  const map = {
    'classic-black': 'classic-black',
    'solid': 'classic-black',
    'translucent-smoke': 'translucent-smoke',
    'translucent': 'translucent-smoke',
    'clear-crystal': 'clear-crystal',
    'clear': 'clear-crystal',
    'marble-swirl': 'marble-swirl',
    'marble': 'marble-swirl',
    'gold-foil': 'gold-foil',
    'gold': 'gold-foil',
    'holographic': 'holographic',
    'chrome': 'holographic',
    'neon-splatter': 'neon-splatter',
    'splatter': 'neon-splatter',
    'matte-obsidian': 'matte-obsidian',
    'matte': 'matte-obsidian',
    'gradient': 'gradient'
  };
  return map[s] || 'classic-black';
}

function getTonearmPalette(finish, accentRgb, secondaryRgb) {
  const f = String(finish || 'chrome').toLowerCase();
  switch (f) {
    case 'brushed-gold':
    case 'gold':
      return {
        pod: ['#5c4a26', '#2a2011', '#120e07'],
        tube: '#b8944c',
        tubeDark: '#6b5324',
        highlight: 'rgba(255, 240, 196, 0.72)',
        gimbal: '#9f7f3f',
        gimbalStroke: 'rgba(255, 232, 172, 0.36)',
        headshell: '#2c2314',
        headshellStroke: 'rgba(255, 224, 150, 0.42)',
        cue: 'rgba(232, 200, 128, 0.75)',
        cw: '#403219',
        ledColor: [255, 214, 118]
      };
    case 'matte-black':
      return {
        pod: ['#25262c', '#121317', '#08080a'],
        tube: '#191a1f',
        tubeDark: '#0f1013',
        highlight: 'rgba(255, 255, 255, 0.22)',
        gimbal: '#202127',
        gimbalStroke: 'rgba(255, 255, 255, 0.14)',
        headshell: '#111216',
        headshellStroke: 'rgba(255, 255, 255, 0.14)',
        cue: 'rgba(130, 134, 145, 0.5)',
        cw: '#16171b',
        ledColor: accentRgb
      };
    case 'rose-gold':
      return {
        pod: ['#634340', '#2e1d1b', '#140c0b'],
        tube: '#c98e82',
        tubeDark: '#7a5048',
        highlight: 'rgba(255, 226, 216, 0.74)',
        gimbal: '#b37a6f',
        gimbalStroke: 'rgba(255, 212, 200, 0.38)',
        headshell: '#33201e',
        headshellStroke: 'rgba(244, 190, 178, 0.42)',
        cue: 'rgba(238, 192, 180, 0.76)',
        cw: '#4a2e2b',
        ledColor: [255, 190, 176]
      };
    case 'titanium':
      return {
        pod: ['#525864', '#272b33', '#111318'],
        tube: '#8d94a3',
        tubeDark: '#4d525e',
        highlight: 'rgba(232, 240, 255, 0.65)',
        gimbal: '#777e8d',
        gimbalStroke: 'rgba(218, 228, 246, 0.34)',
        headshell: '#252931',
        headshellStroke: 'rgba(205, 218, 240, 0.32)',
        cue: 'rgba(195, 206, 224, 0.72)',
        cw: '#393e47',
        ledColor: [204, 224, 255]
      };
    case 'neon-edge':
      return {
        pod: ['#2a2c38', '#14151e', '#090a10'],
        tube: '#20222e',
        tubeDark: '#12131b',
        highlight: rgbStr(accentRgb, 0.92),
        gimbal: '#282a38',
        gimbalStroke: rgbStr(accentRgb, 0.55),
        headshell: '#151722',
        headshellStroke: rgbStr(secondaryRgb, 0.68),
        cue: rgbStr(accentRgb, 0.8),
        cw: '#1c1e28',
        ledColor: accentRgb
      };
    case 'anodized-pink':
      return {
        pod: ['#6b324e', '#321524', '#160910'],
        tube: '#d9699e',
        tubeDark: '#82385c',
        highlight: 'rgba(255, 208, 232, 0.78)',
        gimbal: '#bf5587',
        gimbalStroke: 'rgba(255, 184, 218, 0.45)',
        headshell: '#3d192b',
        headshellStroke: 'rgba(255, 148, 200, 0.5)',
        cue: 'rgba(255, 168, 210, 0.8)',
        cw: '#522239',
        ledColor: [255, 118, 190]
      };
    case 'anodized-cyan':
      return {
        pod: ['#1f5563', '#0e2830', '#061317'],
        tube: '#49b8d4',
        tubeDark: '#236e82',
        highlight: 'rgba(200, 248, 255, 0.78)',
        gimbal: '#3a9eb8',
        gimbalStroke: 'rgba(155, 236, 255, 0.45)',
        headshell: '#112e38',
        headshellStroke: 'rgba(120, 228, 252, 0.5)',
        cue: 'rgba(148, 236, 255, 0.82)',
        cw: '#17404c',
        ledColor: [88, 232, 255]
      };
    case 'chrome':
    default:
      return {
        pod: ['#40434c', '#1c1e24', '#0b0c10'],
        tube: '#383b45',
        tubeDark: '#1c1d22',
        highlight: 'rgba(255, 255, 255, 0.52)',
        gimbal: '#32353d',
        gimbalStroke: 'rgba(255, 255, 255, 0.28)',
        headshell: '#18191e',
        headshellStroke: 'rgba(255, 255, 255, 0.24)',
        cue: 'rgba(195, 200, 212, 0.68)',
        cw: '#1c1d22',
        ledColor: accentRgb
      };
  }
}

class VinylRenderer {
  constructor(canvas, videoEl) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.videoEl = videoEl;

    this.cssWidth = 456;
    this.cssHeight = 401;
    this.dpr = window.devicePixelRatio || 1;
    this.discSize = 340;
    this.platterScale = 1.0;

    // Theme & animation clock
    this.themeId = 'obsidian-studio';
    this.themeOverrides = null;
    this.theme = this._resolveTheme(this.themeId, this.themeOverrides);
    this.themeCacheKey = '';
    this.animTime = 0;
    this.obsCleanMode = false;
    this.reducedMotion = false;
    this._setupReducedMotionListener();

    // Animated platter, tonearm, and rotary switch state
    this.platterAngle = 0;
    this.armAngle = PARKED_ANGLE;
    this.armAngularVel = 0;
    this.armLift = 0.16;
    this.armLiftVel = 0;
    this.armPhase = 'parked';
    this.armHover = 0;
    this.stylusPulse = 0;
    this.cueLeverPos = 0.16;
    this.switchAngle = SWITCH_ANGLES.top;
    this.switchHover = 0;
    this.switchPress = 0;

    // Audio-reactive & artwork accent state
    this.audioLevel = 0;
    this.bassLevel = 0;
    this.smoothBands = new Float32Array(BAND_COUNT);
    this.themeAccentRgb = parseColorToRgb(this.theme.colors.accent, DEFAULT_ACCENT);
    this.themeSecondaryRgb = parseColorToRgb(this.theme.colors.secondary, DEFAULT_SECONDARY);
    this.albumAccentRgb = null;
    this.accentRgb = [...this.themeAccentRgb];
    this.targetAccentRgb = [...this.themeAccentRgb];

    // Artwork state
    this.currentArtCanvas = null;
    this.prevArtCanvas = null;
    this.artFade = 1;
    this.artChangePulse = 0;
    this.currentThumbHash = '';
    this._artworkToken = 0;

    // Cached offscreen textures (DPR-aware per themeCacheKey + R)
    this.grooveDarkCanvas = this._buildGrooveTexture(1024, 'dark');
    this.grooveLightCanvas = this._buildGrooveTexture(1024, 'light');
    this.vinylBaseCanvas = null;
    this.sheenCanvas = null;
    this.shadowCanvas = null;
    this.vignetteCanvas = null;
    this.lastCacheKey = '';
    this.lastCacheRadius = 0;
    this.lastCacheDpr = 0;

    // Reusable ambient particle pool (zero per-frame allocations)
    this.particles = [];
    this.lastParticleSignature = '';

    // Hit-test geometry updated on render & lazily on hitTest
    this.armGeom = null;
    this.switchGeom = null;
    this._lastStateLayerMode = 'top';
    this._lastStateShowTonearm = true;

    this._refreshThemeCacheKey();
    this._recomputeTargetAccent();
    this.accentRgb = [...this.targetAccentRgb];
    this._syncParticlePool();
  }

  _setupReducedMotionListener() {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    try {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion = Boolean(mq.matches);
      const onChange = (e) => {
        this.reducedMotion = Boolean(e && e.matches);
      };
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', onChange);
      } else if (typeof mq.addListener === 'function') {
        mq.addListener(onChange);
      }
    } catch {
      // Ignore environments without matchMedia listener support
    }
  }

  setObsCleanMode(enabled) {
    this.obsCleanMode = Boolean(enabled);
    if (this.obsCleanMode) {
      this.armHover = 0;
      this.switchHover = 0;
      this.switchGeom = null;
    }
  }

  _resolveTheme(themeId, overrides) {
    if (typeof window !== 'undefined' && typeof window.resolveVinylTheme === 'function') {
      try {
        const resolved = window.resolveVinylTheme(themeId, overrides || undefined);
        return deepMergeTheme(resolved);
      } catch {
        // Fall through to safe default
      }
    }
    if (overrides && typeof overrides === 'object') {
      return deepMergeTheme({ ...DEFAULT_THEME, id: themeId || DEFAULT_THEME.id, ...overrides });
    }
    return deepMergeTheme({ ...DEFAULT_THEME, id: themeId || DEFAULT_THEME.id });
  }

  _refreshThemeCacheKey() {
    const d = this.theme.disc;
    const c = this.theme.colors;
    const splat = Array.isArray(d.splatterColors) ? d.splatterColors.join(',') : '';
    this.themeCacheKey = [
      this.theme.id,
      normalizeDiscStyle(d.style),
      d.baseColor,
      d.secondaryColor,
      d.accentColor,
      splat,
      d.opacity,
      d.iridescence,
      d.sheenOpacity,
      c.accent,
      c.secondary,
      c.platterBg,
      this.theme.ambient.shadow || ''
    ].join('|');
  }

  setTheme(themeId, overrides = null) {
    const prevKey = this.themeCacheKey;
    this.themeId = themeId || DEFAULT_THEME.id;
    this.themeOverrides = overrides || null;
    this.theme = this._resolveTheme(this.themeId, this.themeOverrides);

    // Apply live glowIntensity override directly to backdrop glow & LED visualizer intensity
    if (overrides && typeof overrides.glowIntensity === 'number' && Number.isFinite(overrides.glowIntensity)) {
      const g = clamp(overrides.glowIntensity, 0, 1);
      if (this.theme.ambient && this.theme.ambient.backdropGlow) {
        this.theme.ambient.backdropGlow.enabled = g > 0.01;
        this.theme.ambient.backdropGlow.intensity = g;
      }
      if (this.theme.visualizer) {
        this.theme.visualizer.intensity = clamp(0.35 + g * 1.15, 0.1, 1.5);
      }
    }

    this.themeAccentRgb = parseColorToRgb(this.theme.colors.accent, DEFAULT_ACCENT);
    this.themeSecondaryRgb = parseColorToRgb(this.theme.colors.secondary, DEFAULT_SECONDARY);
    this._refreshThemeCacheKey();
    this._recomputeTargetAccent();
    this._syncParticlePool();

    if (prevKey !== this.themeCacheKey) {
      this.lastCacheKey = '';
    }
    return this.theme;
  }

  getTheme() {
    return this.theme;
  }

  _recomputeTargetAccent() {
    const policy = String(this.theme.accentPolicy || 'album').toLowerCase();
    if (policy === 'theme') {
      this.targetAccentRgb = [...this.themeAccentRgb];
    } else if (policy === 'blend') {
      this.targetAccentRgb = this.albumAccentRgb
        ? mixRgb(this.themeAccentRgb, this.albumAccentRgb, 0.5)
        : [...this.themeAccentRgb];
    } else {
      // 'album'
      this.targetAccentRgb = this.albumAccentRgb
        ? [...this.albumAccentRgb]
        : [...this.themeAccentRgb];
    }
  }

  _syncParticlePool() {
    const pCfg = this.theme.ambient.particles;
    const targetCount = pCfg.enabled ? clamp(Math.round(pCfg.count || 18), 0, 48) : 0;
    const sig = `${targetCount}|${pCfg.type}|${pCfg.color || ''}`;
    if (sig === this.lastParticleSignature && this.particles.length === targetCount) {
      return;
    }
    this.lastParticleSignature = sig;

    const rng = mulberry32(hashString(this.theme.id + '|' + pCfg.type));
    while (this.particles.length < targetCount) {
      this.particles.push({
        angle: rng() * Math.PI * 2,
        dist: 1.02 + rng() * 0.42,
        speedAngle: (rng() - 0.5) * 0.35,
        speedDist: 0.02 + rng() * 0.05,
        size: 1.2 + rng() * 2.4,
        phase: rng() * Math.PI * 2,
        alpha: 0.25 + rng() * 0.55,
        spin: rng() * Math.PI * 2,
        spinVel: (rng() - 0.5) * 1.4
      });
    }
    if (this.particles.length > targetCount) {
      this.particles.length = targetCount;
    }
  }

  resize(discSize, platterScale) {
    this.discSize = discSize;
    if (typeof platterScale === 'number' && Number.isFinite(platterScale)) {
      this.platterScale = clamp(platterScale, 0.7, 1.2);
    }
    this.dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    this.cssWidth = this.canvas.clientWidth || Math.round(discSize * 1.34);
    this.cssHeight = this.canvas.clientHeight || Math.round(discSize * 1.18);
    this.canvas.width = Math.round(this.cssWidth * this.dpr);
    this.canvas.height = Math.round(this.cssHeight * this.dpr);
    this._syncGeometryCache();
  }

  setPlatterScale(scale) {
    const next = clamp(Number.isFinite(scale) ? scale : 1.0, 0.7, 1.2);
    if (Math.abs(next - this.platterScale) > 0.0005) {
      this.platterScale = next;
      this._syncGeometryCache();
    }
  }

  getDiscGeometry() {
    const cx = this.cssWidth * 0.415;
    const cy = this.cssHeight * 0.48;

    // Safe bleed margin so shadow, ambient glow, and LED visualizer bars never clip
    const hasVis = this.theme.visualizer.style && this.theme.visualizer.style !== 'off';
    const hasArc = Boolean(this.theme.disc.progressArc && this.theme.disc.progressArc.enabled);
    const bleedFactor = hasVis ? 1.18 : hasArc ? 1.11 : 1.08;

    const maxFitR = Math.min(
      (cx - 8) / bleedFactor,
      (cy - 8) / bleedFactor,
      (this.cssHeight - cy - 8) / bleedFactor
    );
    const desiredR = this.discSize * 0.5 * this.platterScale;
    const R = Math.max(40, Math.min(desiredR, maxFitR > 40 ? maxFitR : desiredR));

    return { cx, cy, R };
  }

  getPivotGeometry(cx, cy, R) {
    return {
      px: cx + R * 1.07,
      py: cy - R * 0.64,
      armLength: R * 0.94,
      backLength: R * 0.23
    };
  }

  _computeArmGeom(cx, cy, R) {
    const { px, py, armLength, backLength } = this.getPivotGeometry(cx, cy, R);
    const angle = this.armAngle;
    const elbowDist = armLength * 0.66;
    const elbowAngle = angle - 0.07;
    const ex = px + Math.cos(elbowAngle) * elbowDist;
    const ey = py + Math.sin(elbowAngle) * elbowDist;
    const tipX = px + Math.cos(angle) * armLength;
    const tipY = py + Math.sin(angle) * armLength;
    const backX = px - Math.cos(angle) * backLength;
    const backY = py - Math.sin(angle) * backLength;
    const headAngle = angle + 0.34;
    const headLen = R * 0.15;
    const hx = tipX + Math.cos(headAngle) * headLen;
    const hy = tipY + Math.sin(headAngle) * headLen;
    return { px, py, ex, ey, tipX, tipY, hx, hy, backX, backY, headAngle, headLen, angle, R };
  }

  _computeSwitchGeom(cx, cy, R) {
    const kx = cx - R * 0.82;
    const ky = cy + R * 0.82;
    const kr = Math.max(15, R * 0.125);
    return { kx, ky, kr };
  }

  _syncGeometryCache() {
    const { cx, cy, R } = this.getDiscGeometry();
    this.switchGeom = this._computeSwitchGeom(cx, cy, R);
    this.armGeom = this._lastStateShowTonearm ? this._computeArmGeom(cx, cy, R) : null;
  }

  getInteractiveRects() {
    const { cx, cy, R } = this.getDiscGeometry();
    const s = this.switchGeom || this._computeSwitchGeom(cx, cy, R);
    const a = this._lastStateShowTonearm ? (this.armGeom || this._computeArmGeom(cx, cy, R)) : null;

    const armRect = a ? {
      x: Math.min(a.px, a.ex, a.tipX, a.hx, a.backX) - 18,
      y: Math.min(a.py, a.ey, a.tipY, a.hy, a.backY) - 18,
      w: Math.max(a.px, a.ex, a.tipX, a.hx, a.backX) - Math.min(a.px, a.ex, a.tipX, a.hx, a.backX) + 36,
      h: Math.max(a.py, a.ey, a.tipY, a.hy, a.backY) - Math.min(a.py, a.ey, a.tipY, a.hy, a.backY) + 36
    } : null;

    return {
      disc: { x: cx - R, y: cy - R, w: R * 2, h: R * 2, cx, cy, r: R },
      spindle: { x: cx - R * 0.13, y: cy - R * 0.13, w: R * 0.26, h: R * 0.26, cx, cy, r: R * 0.13 },
      switch: { x: s.kx - s.kr, y: s.ky - s.kr, w: s.kr * 2, h: s.kr * 2, cx: s.kx, cy: s.ky, r: s.kr },
      tonearm: armRect,
      miniHudAnchor: { cx, bottomY: Math.min(this.cssHeight - 8, cy + R + 12) }
    };
  }

  triggerSwitchPress() {
    this.switchPress = 1.0;
  }

  _hasActiveBands() {
    for (let i = 0; i < BAND_COUNT; i++) {
      if (this.smoothBands[i] > 0.015) return true;
    }
    return false;
  }

  _isVideoReady(stateHasVideo) {
    return Boolean(
      stateHasVideo &&
      this.videoEl &&
      this.videoEl.readyState >= 2 &&
      !this.videoEl.error
    );
  }

  isAmbientActive(state) {
    if (this.reducedMotion) return false;
    const pEnabled = state.showVinylParticles !== false && this.theme.ambient.particles.enabled;
    const gEnabled = Boolean(this.theme.ambient.backdropGlow.enabled && this.theme.ambient.backdropGlow.pulse);
    return pEnabled || gEnabled;
  }

  isIdle(state) {
    if (state.engaged || state.isScratching || state.isHovering || this._isVideoReady(state.hasVideo)) {
      return false;
    }
    if (this.armPhase !== 'parked') return false;
    if (Math.abs(state.platterVel || 0) > 0.015) return false;
    if (Math.abs(this.armLiftVel || 0) > 0.01) return false;
    if (this.armHover > 0.01 || this.switchHover > 0.01 || this.switchPress > 0.01) return false;
    if (this.stylusPulse > 0.01 || this.artFade < 0.999 || this.artChangePulse > 0.01) return false;
    if (this.audioLevel > 0.01 || this.bassLevel > 0.01 || this._hasActiveBands()) return false;
    return true;
  }

  async setArtwork(dataUrl, thumbHash) {
    const token = ++this._artworkToken;
    if (!dataUrl) {
      if (this.currentThumbHash !== '') {
        this.prevArtCanvas = this.currentArtCanvas;
        this.currentArtCanvas = null;
        this.currentThumbHash = '';
        this.albumAccentRgb = null;
        this._recomputeTargetAccent();
        this.artFade = 0;
        this.artChangePulse = 1.0;
      }
      return;
    }

    if (thumbHash && thumbHash === this.currentThumbHash) {
      return;
    }

    const loadedHash = thumbHash || dataUrl.slice(0, 64);
    const img = new Image();
    img.src = dataUrl;
    if (token !== this._artworkToken) {
      return;
    }
    try {
      await img.decode();
    } catch {
      return;
    }
    if (token !== this._artworkToken) {
      return;
    }

    const processed = this._cropSquareNoLetterbox(img, 512);
    this.prevArtCanvas = this.currentArtCanvas;
    this.currentArtCanvas = processed;
    this.currentThumbHash = loadedHash;
    this.albumAccentRgb = this._extractAccentColor(processed);
    this._recomputeTargetAccent();
    this.artFade = 0;
    this.artChangePulse = 1.0;
  }

  _extractAccentColor(artCanvas) {
    if (!artCanvas) return null;
    try {
      const probe = document.createElement('canvas');
      probe.width = 16;
      probe.height = 16;
      const pctx = probe.getContext('2d', { willReadFrequently: true });
      pctx.drawImage(artCanvas, 0, 0, 16, 16);
      const data = pctx.getImageData(0, 0, 16, 16).data;

      let bestScore = 0;
      let bestRgb = null;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const sat = max > 0 ? (max - min) / max : 0;
        const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
        if (lum < 0.14 || lum > 0.92 || sat < 0.16) continue;
        const score = sat * (1 - Math.abs(lum - 0.55));
        if (score > bestScore) {
          bestScore = score;
          bestRgb = [r, g, b];
        }
      }

      if (!bestRgb) return null;

      const lift = 0.26;
      return [
        Math.round(lerp(bestRgb[0], 255, lift)),
        Math.round(lerp(bestRgb[1], 255, lift)),
        Math.round(lerp(bestRgb[2], 255, lift))
      ];
    } catch {
      return null;
    }
  }

  _cropSquareNoLetterbox(img, targetSize) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return null;

    const probeW = 64;
    const probeH = Math.max(16, Math.round((h / w) * probeW));
    const probe = document.createElement('canvas');
    probe.width = probeW;
    probe.height = probeH;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    pctx.drawImage(img, 0, 0, probeW, probeH);
    const data = pctx.getImageData(0, 0, probeW, probeH).data;

    const maxCropRows = Math.floor(probeH * 0.24);
    let topBar = 0;
    for (let y = 0; y < maxCropRows; y++) {
      if (this._rowBrightness(data, probeW, y) < 12) topBar++;
      else break;
    }
    let bottomBar = 0;
    for (let y = probeH - 1; y >= probeH - maxCropRows; y--) {
      if (this._rowBrightness(data, probeW, y) < 12) bottomBar++;
      else break;
    }

    const scaleY = h / probeH;
    const cropTop = Math.round(topBar * scaleY);
    const cropBottom = Math.round(bottomBar * scaleY);
    const usableH = Math.max(16, h - cropTop - cropBottom);
    const side = Math.min(w, usableH);
    const sx = Math.round((w - side) * 0.5);
    const sy = Math.round(cropTop + (usableH - side) * 0.5);

    const out = document.createElement('canvas');
    out.width = targetSize;
    out.height = targetSize;
    const octx = out.getContext('2d');
    octx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);
    return out;
  }

  _rowBrightness(data, width, y) {
    let sum = 0;
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x++) {
      const i = rowOffset + x * 4;
      sum += (data[i] + data[i + 1] + data[i + 2]) / 3;
    }
    return sum / width;
  }

  _buildGrooveTexture(size, tone) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const half = size * 0.5;
    const innerR = half * 0.35;
    const outerR = half * 0.965;
    const count = 240;
    const isLight = tone === 'light';

    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const r = lerp(innerR, outerR, t);

      const isTrackGap =
        Math.abs(t - 0.27) < 0.009 ||
        Math.abs(t - 0.54) < 0.009 ||
        Math.abs(t - 0.78) < 0.009;

      const wave = Math.sin(i * 1.7) * 0.5 + Math.cos(i * 0.63) * 0.5;
      if (isTrackGap) {
        gctx.strokeStyle = isLight ? 'rgba(0, 0, 0, 0.24)' : 'rgba(0, 0, 0, 0.44)';
        gctx.lineWidth = 2.2;
      } else if (wave > 0.15) {
        gctx.strokeStyle = isLight
          ? `rgba(255, 255, 255, ${(0.08 + wave * 0.09).toFixed(3)})`
          : `rgba(255, 255, 255, ${(0.03 + wave * 0.038).toFixed(3)})`;
        gctx.lineWidth = 1.05;
      } else {
        gctx.strokeStyle = isLight
          ? `rgba(0, 0, 0, ${(0.09 + Math.abs(wave) * 0.10).toFixed(3)})`
          : `rgba(0, 0, 0, ${(0.22 + Math.abs(wave) * 0.20).toFixed(3)})`;
        gctx.lineWidth = 1.1;
      }

      gctx.beginPath();
      gctx.arc(half, half, r, 0, Math.PI * 2);
      gctx.stroke();
    }

    const runoutGrad = gctx.createRadialGradient(half, half, half * 0.325, half, half, half * 0.365);
    runoutGrad.addColorStop(0, isLight ? 'rgba(20, 20, 26, 0.28)' : 'rgba(10, 10, 12, 0.55)');
    runoutGrad.addColorStop(0.65, isLight ? 'rgba(25, 25, 32, 0.10)' : 'rgba(14, 14, 17, 0.25)');
    runoutGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    gctx.fillStyle = runoutGrad;
    gctx.beginPath();
    gctx.arc(half, half, half * 0.365, 0, Math.PI * 2);
    gctx.fill();

    return c;
  }

  _buildVinylBaseCanvas(texSize) {
    const c = document.createElement('canvas');
    c.width = texSize;
    c.height = texSize;
    const bctx = c.getContext('2d');
    const half = texSize * 0.5;
    const rOuter = half;

    const discCfg = this.theme.disc;
    const style = normalizeDiscStyle(discCfg.style);
    const baseRgb = parseColorToRgb(discCfg.baseColor, [11, 11, 14]);
    const secRgb = parseColorToRgb(discCfg.secondaryColor, this.themeSecondaryRgb);
    const accRgb = parseColorToRgb(discCfg.accentColor, this.themeAccentRgb);
    const rng = mulberry32(hashString(this.themeCacheKey));

    bctx.save();
    bctx.beginPath();
    bctx.arc(half, half, rOuter, 0, Math.PI * 2);
    bctx.clip();

    if (style === 'translucent-smoke') {
      const grad = bctx.createRadialGradient(half * 0.86, half * 0.82, rOuter * 0.08, half, half, rOuter);
      grad.addColorStop(0, rgbStr(mixRgb(baseRgb, [210, 218, 232], 0.18), 0.72));
      grad.addColorStop(0.55, rgbStr(baseRgb, 0.76));
      grad.addColorStop(1, rgbStr(mixRgb(baseRgb, [8, 8, 12], 0.45), 0.90));
      bctx.fillStyle = grad;
      bctx.fillRect(0, 0, texSize, texSize);

      // Subtle translucent inner light ring
      bctx.strokeStyle = rgbStr(accRgb, 0.16);
      bctx.lineWidth = texSize * 0.04;
      bctx.beginPath();
      bctx.arc(half, half, rOuter * 0.74, 0, Math.PI * 2);
      bctx.stroke();
    } else if (style === 'clear-crystal') {
      const grad = bctx.createRadialGradient(half, half, rOuter * 0.1, half, half, rOuter);
      grad.addColorStop(0, 'rgba(235, 245, 255, 0.30)');
      grad.addColorStop(0.55, rgbStr(mixRgb(secRgb, [225, 240, 255], 0.72), 0.28));
      grad.addColorStop(0.88, rgbStr(mixRgb(accRgb, [215, 238, 255], 0.65), 0.42));
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.58)');
      bctx.fillStyle = grad;
      bctx.fillRect(0, 0, texSize, texSize);

      // Crisp frosted rings
      for (let i = 0; i < 6; i++) {
        const rr = rOuter * (0.42 + i * 0.09);
        bctx.strokeStyle = `rgba(255, 255, 255, ${(0.08 + rng() * 0.09).toFixed(3)})`;
        bctx.lineWidth = Math.max(1, texSize * 0.004);
        bctx.beginPath();
        bctx.arc(half, half, rr, 0, Math.PI * 2);
        bctx.stroke();
      }
    } else if (style === 'marble-swirl') {
      bctx.fillStyle = rgbStr(baseRgb, 1);
      bctx.fillRect(0, 0, texSize, texSize);

      // Layered organic marble ribbons
      for (let i = 0; i < 18; i++) {
        const angle = rng() * Math.PI * 2;
        const radius = rOuter * (0.28 + rng() * 0.68);
        const cx1 = half + Math.cos(angle) * radius * 0.45;
        const cy1 = half + Math.sin(angle) * radius * 0.45;
        const color = i % 3 === 0 ? accRgb : secRgb;
        const grad = bctx.createRadialGradient(cx1, cy1, rOuter * 0.02, cx1, cy1, rOuter * (0.35 + rng() * 0.35));
        grad.addColorStop(0, rgbStr(color, 0.32 + rng() * 0.25));
        grad.addColorStop(0.5, rgbStr(color, 0.12));
        grad.addColorStop(1, rgbStr(color, 0));
        bctx.fillStyle = grad;
        bctx.beginPath();
        bctx.arc(cx1, cy1, rOuter * 0.72, 0, Math.PI * 2);
        bctx.fill();
      }

      // Fine veined streaks
      bctx.lineCap = 'round';
      for (let i = 0; i < 22; i++) {
        const startA = rng() * Math.PI * 2;
        const r1 = rOuter * (0.32 + rng() * 0.62);
        const r2 = clamp(r1 + (rng() - 0.5) * rOuter * 0.35, rOuter * 0.2, rOuter * 0.98);
        const a2 = startA + (rng() * 1.4 + 0.5);
        const midA = (startA + a2) * 0.5;
        const midR = (r1 + r2) * 0.5 + (rng() - 0.5) * rOuter * 0.18;

        bctx.strokeStyle = rgbStr(i % 2 === 0 ? accRgb : mixRgb(secRgb, [255, 255, 255], 0.35), 0.20 + rng() * 0.22);
        bctx.lineWidth = texSize * (0.004 + rng() * 0.012);
        bctx.beginPath();
        bctx.moveTo(half + Math.cos(startA) * r1, half + Math.sin(startA) * r1);
        bctx.quadraticCurveTo(
          half + Math.cos(midA) * midR,
          half + Math.sin(midA) * midR,
          half + Math.cos(a2) * r2,
          half + Math.sin(a2) * r2
        );
        bctx.stroke();
      }
    } else if (style === 'gold-foil') {
      const baseGrad = bctx.createRadialGradient(half * 0.85, half * 0.8, rOuter * 0.08, half, half, rOuter);
      baseGrad.addColorStop(0, '#ffe89a');
      baseGrad.addColorStop(0.42, '#d4a648');
      baseGrad.addColorStop(0.78, '#9b7024');
      baseGrad.addColorStop(1, '#5d3f10');
      bctx.fillStyle = baseGrad;
      bctx.fillRect(0, 0, texSize, texSize);

      if (typeof bctx.createConicGradient === 'function') {
        const conic = bctx.createConicGradient(0.4, half, half);
        conic.addColorStop(0.0, 'rgba(255, 248, 210, 0.28)');
        conic.addColorStop(0.18, 'rgba(80, 48, 10, 0.20)');
        conic.addColorStop(0.35, 'rgba(255, 232, 148, 0.32)');
        conic.addColorStop(0.55, 'rgba(92, 56, 12, 0.24)');
        conic.addColorStop(0.76, 'rgba(255, 242, 180, 0.30)');
        conic.addColorStop(1.0, 'rgba(255, 248, 210, 0.28)');
        bctx.fillStyle = conic;
        bctx.fillRect(0, 0, texSize, texSize);
      }

      // Subtle gold foil flecks
      for (let i = 0; i < 65; i++) {
        const a = rng() * Math.PI * 2;
        const rr = rOuter * (0.34 + rng() * 0.62);
        const sz = texSize * (0.003 + rng() * 0.009);
        bctx.fillStyle = rng() > 0.45 ? 'rgba(255, 250, 214, 0.24)' : 'rgba(110, 72, 14, 0.22)';
        bctx.beginPath();
        bctx.arc(half + Math.cos(a) * rr, half + Math.sin(a) * rr, sz, 0, Math.PI * 2);
        bctx.fill();
      }
    } else if (style === 'holographic') {
      bctx.fillStyle = rgbStr(mixRgb(baseRgb, [28, 30, 42], 0.5), 1);
      bctx.fillRect(0, 0, texSize, texSize);

      if (typeof bctx.createConicGradient === 'function') {
        const holo = bctx.createConicGradient(-0.3, half, half);
        holo.addColorStop(0.00, '#ff77c8');
        holo.addColorStop(0.16, '#ffd27a');
        holo.addColorStop(0.32, '#8effc1');
        holo.addColorStop(0.50, '#72d5ff');
        holo.addColorStop(0.68, '#b388ff');
        holo.addColorStop(0.84, '#ff7aa8');
        holo.addColorStop(1.00, '#ff77c8');
        bctx.globalAlpha = 0.72;
        bctx.fillStyle = holo;
        bctx.fillRect(0, 0, texSize, texSize);
        bctx.globalAlpha = 1;
      }

      const depth = bctx.createRadialGradient(half, half, rOuter * 0.16, half, half, rOuter);
      depth.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
      depth.addColorStop(0.45, 'rgba(255, 255, 255, 0.04)');
      depth.addColorStop(1, 'rgba(18, 16, 30, 0.45)');
      bctx.fillStyle = depth;
      bctx.fillRect(0, 0, texSize, texSize);
    } else if (style === 'neon-splatter') {
      bctx.fillStyle = rgbStr(baseRgb, 1);
      bctx.fillRect(0, 0, texSize, texSize);

      const palette = Array.isArray(discCfg.splatterColors) && discCfg.splatterColors.length
        ? discCfg.splatterColors.map((c) => parseColorToRgb(c, accRgb))
        : [accRgb, secRgb, mixRgb(accRgb, [255, 255, 255], 0.3)];

      // Radial paint splatter rays
      bctx.lineCap = 'round';
      for (let i = 0; i < 42; i++) {
        const a = rng() * Math.PI * 2;
        const rStart = rOuter * (0.30 + rng() * 0.25);
        const rEnd = rOuter * (0.58 + rng() * 0.40);
        const col = palette[i % palette.length];
        bctx.strokeStyle = rgbStr(col, 0.55 + rng() * 0.35);
        bctx.lineWidth = texSize * (0.004 + rng() * 0.016);
        bctx.beginPath();
        bctx.moveTo(half + Math.cos(a) * rStart, half + Math.sin(a) * rStart);
        bctx.lineTo(half + Math.cos(a) * rEnd, half + Math.sin(a) * rEnd);
        bctx.stroke();
      }

      // Organic splatter droplets
      for (let i = 0; i < 85; i++) {
        const a = rng() * Math.PI * 2;
        const rr = rOuter * (0.34 + rng() * 0.62);
        const rad = texSize * (0.004 + rng() * 0.018);
        const col = palette[i % palette.length];
        bctx.fillStyle = rgbStr(col, 0.58 + rng() * 0.36);
        bctx.beginPath();
        bctx.arc(half + Math.cos(a) * rr, half + Math.sin(a) * rr, rad, 0, Math.PI * 2);
        bctx.fill();
      }
    } else if (style === 'matte-obsidian') {
      const grad = bctx.createRadialGradient(half * 0.9, half * 0.9, rOuter * 0.05, half, half, rOuter);
      grad.addColorStop(0, '#1c1d22');
      grad.addColorStop(0.6, '#121317');
      grad.addColorStop(1, '#09090c');
      bctx.fillStyle = grad;
      bctx.fillRect(0, 0, texSize, texSize);

      // Fine matte micro-grain
      for (let i = 0; i < 420; i++) {
        const a = rng() * Math.PI * 2;
        const rr = Math.sqrt(rng()) * rOuter;
        const x = half + Math.cos(a) * rr;
        const y = half + Math.sin(a) * rr;
        bctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.08)';
        bctx.fillRect(x, y, 2, 2);
      }
    } else if (style === 'gradient') {
      const grad = bctx.createLinearGradient(0, 0, texSize, texSize);
      grad.addColorStop(0, rgbStr(baseRgb, 1));
      grad.addColorStop(0.52, rgbStr(secRgb, 1));
      grad.addColorStop(1, rgbStr(accRgb, 0.95));
      bctx.fillStyle = grad;
      bctx.fillRect(0, 0, texSize, texSize);
    } else {
      // classic-black / solid
      const grad = bctx.createRadialGradient(half * 0.85, half * 0.82, rOuter * 0.06, half, half, rOuter);
      grad.addColorStop(0, rgbStr(mixRgb(baseRgb, [40, 42, 50], 0.28), 1));
      grad.addColorStop(0.68, rgbStr(baseRgb, 1));
      grad.addColorStop(1, rgbStr(mixRgb(baseRgb, [4, 4, 6], 0.5), 1));
      bctx.fillStyle = grad;
      bctx.fillRect(0, 0, texSize, texSize);
    }

    bctx.restore();
    return c;
  }

  _ensureStaticCaches(R) {
    const dpr = this.dpr;
    const key = this.themeCacheKey;
    if (
      this.sheenCanvas &&
      this.vinylBaseCanvas &&
      this.lastCacheKey === key &&
      Math.abs(this.lastCacheRadius - R) < 2 &&
      Math.abs(this.lastCacheDpr - dpr) < 0.05
    ) {
      return;
    }

    this.lastCacheKey = key;
    this.lastCacheRadius = R;
    this.lastCacheDpr = dpr;

    const texSize = Math.max(256, Math.min(1440, Math.round(R * 2 * dpr)));
    const half = texSize * 0.5;

    // 1. Procedural vinyl disc base
    this.vinylBaseCanvas = this._buildVinylBaseCanvas(texSize);

    // 2. Anisotropic studio specular sheen + optional iridescence
    const sheen = document.createElement('canvas');
    sheen.width = texSize;
    sheen.height = texSize;
    const sctx = sheen.getContext('2d');
    const irid = clamp(this.theme.disc.iridescence || 0, 0, 1);

    if (typeof sctx.createConicGradient === 'function') {
      const conic = sctx.createConicGradient(-0.72, half, half);
      conic.addColorStop(0.00, 'rgba(255, 255, 255, 0.00)');
      conic.addColorStop(0.06, irid > 0.1 ? `rgba(140, 220, 255, ${(0.06 + irid * 0.14).toFixed(3)})` : 'rgba(180, 210, 255, 0.045)');
      conic.addColorStop(0.11, 'rgba(255, 255, 255, 0.11)');
      conic.addColorStop(0.145, 'rgba(255, 255, 255, 0.21)');
      conic.addColorStop(0.18, irid > 0.1 ? `rgba(255, 160, 224, ${(0.06 + irid * 0.14).toFixed(3)})` : 'rgba(255, 224, 185, 0.055)');
      conic.addColorStop(0.26, 'rgba(255, 255, 255, 0.00)');
      conic.addColorStop(0.50, 'rgba(255, 255, 255, 0.00)');
      conic.addColorStop(0.56, irid > 0.1 ? `rgba(165, 255, 212, ${(0.05 + irid * 0.12).toFixed(3)})` : 'rgba(180, 210, 255, 0.04)');
      conic.addColorStop(0.61, 'rgba(255, 255, 255, 0.10)');
      conic.addColorStop(0.645, 'rgba(255, 255, 255, 0.18)');
      conic.addColorStop(0.68, irid > 0.1 ? `rgba(255, 214, 145, ${(0.05 + irid * 0.12).toFixed(3)})` : 'rgba(255, 224, 185, 0.045)');
      conic.addColorStop(0.76, 'rgba(255, 255, 255, 0.00)');
      conic.addColorStop(1.00, 'rgba(255, 255, 255, 0.00)');

      sctx.fillStyle = conic;
      sctx.beginPath();
      sctx.arc(half, half, half * 0.99, 0, Math.PI * 2);
      sctx.fill();

      sctx.globalCompositeOperation = 'destination-in';
      const mask = sctx.createRadialGradient(half, half, half * 0.16, half, half, half * 0.99);
      mask.addColorStop(0.0, 'rgba(0,0,0,0)');
      mask.addColorStop(0.25, 'rgba(0,0,0,0.45)');
      mask.addColorStop(0.55, 'rgba(0,0,0,1)');
      mask.addColorStop(0.95, 'rgba(0,0,0,0.85)');
      mask.addColorStop(1.0, 'rgba(0,0,0,0)');
      sctx.fillStyle = mask;
      sctx.fillRect(0, 0, texSize, texSize);
    }
    this.sheenCanvas = sheen;

    // 3. Cached ambient outer drop shadow
    const shDim = Math.max(256, Math.min(1600, Math.round(R * 2.28 * dpr)));
    const shHalf = shDim * 0.5;
    const shCanvas = document.createElement('canvas');
    shCanvas.width = shDim;
    shCanvas.height = shDim;
    const shCtx = shCanvas.getContext('2d');
    const shRgb = parseColorToRgb(this.theme.ambient.shadow, [0, 0, 0]);
    const shGrad = shCtx.createRadialGradient(shHalf, shHalf, shHalf * 0.63, shHalf, shHalf, shHalf);
    shGrad.addColorStop(0, rgbStr(shRgb, 0.62));
    shGrad.addColorStop(0.68, rgbStr(shRgb, 0.28));
    shGrad.addColorStop(1, rgbStr(shRgb, 0));
    shCtx.fillStyle = shGrad;
    shCtx.fillRect(0, 0, shDim, shDim);
    this.shadowCanvas = shCanvas;

    // 4. Cached picture-disc depth vignette
    const vigCanvas = document.createElement('canvas');
    vigCanvas.width = texSize;
    vigCanvas.height = texSize;
    const vCtx = vigCanvas.getContext('2d');
    const vig = vCtx.createRadialGradient(half, half, half * 0.22, half, half, half * 0.97);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0.12)');
    vig.addColorStop(0.75, 'rgba(0, 0, 0, 0.22)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.54)');
    vCtx.fillStyle = vig;
    vCtx.fillRect(0, 0, texSize, texSize);
    this.vignetteCanvas = vigCanvas;
  }

  _updateAudioBands(dt, state) {
    const incoming = state.audioBands;
    const hasIncoming = incoming && incoming.length >= BAND_COUNT;
    let incomingEnergy = 0;

    if (hasIncoming) {
      for (let i = 0; i < BAND_COUNT; i++) {
        incomingEnergy += incoming[i];
      }
    }

    const useFallback = !hasIncoming || (incomingEnergy < 0.005 && (this.audioLevel > 0.02 || this.bassLevel > 0.02));
    const decayUp = 1 - Math.exp(-26 * dt);
    const decayDown = 1 - Math.exp(-7.5 * dt);

    for (let i = 0; i < BAND_COUNT; i++) {
      let target = 0;
      if (!useFallback) {
        target = clamp(incoming[i] || 0, 0, 1);
      } else if (state.engaged || this.audioLevel > 0.02) {
        const norm = i / (BAND_COUNT - 1);
        const bassWeight = Math.max(0, 1 - norm * 1.45);
        const wave = 0.55 + 0.45 * Math.sin(this.animTime * (4.2 + i * 0.25) + i * 0.9);
        const energy = bassWeight * this.bassLevel * 1.05 + (1 - bassWeight * 0.5) * this.audioLevel * 0.85;
        target = clamp(energy * wave, 0, 1);
      }
      const prev = this.smoothBands[i];
      this.smoothBands[i] = lerp(prev, target, target > prev ? decayUp : decayDown);
    }
  }

  updateTonearmAnimation(
    dt,
    { engaged, progress, isHoveringTonearm, layerMode, isHoveringSwitch, scratchSpeed = 0, onNeedleLand = null }
  ) {
    dt = !Number.isFinite(dt) || dt <= 0 ? 0.001 : clamp(dt, 0.001, 0.05);
    const cleanMode = this.obsCleanMode;
    const reduced = this.reducedMotion;
    const targetHover = !cleanMode && isHoveringTonearm ? 1 : 0;
    this.armHover = lerp(this.armHover, targetHover, 1 - Math.exp(-16 * dt));

    const targetSwitchHover = !cleanMode && isHoveringSwitch ? 1 : 0;
    this.switchHover = lerp(this.switchHover, targetSwitchHover, 1 - Math.exp(-16 * dt));
    const targetSwitchAngle = SWITCH_ANGLES[layerMode] ?? SWITCH_ANGLES.top;
    this.switchAngle = lerp(this.switchAngle, targetSwitchAngle, 1 - Math.exp(-18 * dt));

    if (this.switchPress > 0) {
      this.switchPress = Math.max(0, this.switchPress - dt * 5.2);
    }
    if (this.stylusPulse > 0) {
      this.stylusPulse = Math.max(0, this.stylusPulse - dt * 2.8);
    }
    if (this.artChangePulse > 0) {
      this.artChangePulse = Math.max(0, this.artChangePulse - dt * 1.9);
    }

    const colorT = 1 - Math.exp(-3.8 * dt);
    this.accentRgb[0] = lerp(this.accentRgb[0], this.targetAccentRgb[0], colorT);
    this.accentRgb[1] = lerp(this.accentRgb[1], this.targetAccentRgb[1], colorT);
    this.accentRgb[2] = lerp(this.accentRgb[2], this.targetAccentRgb[2], colorT);

    const playAngle = lerp(OUTER_GROOVE_ANGLE, INNER_GROOVE_ANGLE, clamp(progress, 0, 1));
    const stepLiftSpring = (target, stiffness, damping) => {
      if (reduced) {
        this.armLift = lerp(this.armLift, target, 1 - Math.exp(-26 * dt));
        this.armLiftVel = 0;
        return;
      }
      const accel = (target - this.armLift) * stiffness - this.armLiftVel * damping;
      this.armLiftVel += accel * dt;
      const nextLift = this.armLift + this.armLiftVel * dt;
      if (nextLift <= 0) {
        this.armLift = 0;
        if (this.armLiftVel < 0) this.armLiftVel = 0;
      } else if (nextLift >= 1.18) {
        this.armLift = 1.18;
        if (this.armLiftVel > 0) this.armLiftVel = 0;
      } else {
        this.armLift = nextLift;
      }
    };

    if (engaged) {
      if (
        this.armPhase === 'parked' ||
        this.armPhase === 'lifting' ||
        this.armPhase === 'moving_out' ||
        this.armPhase === 'settling'
      ) {
        this.armPhase = 'unlatching';
      }

      if (this.armPhase === 'unlatching') {
        stepLiftSpring(1.0, 130, 14.2);
        this.armAngularVel *= Math.exp(-12 * dt);
        if (this.armLift >= 0.78) {
          this.armPhase = 'moving_in';
        }
      } else if (this.armPhase === 'moving_in') {
        stepLiftSpring(1.0, 108, 13.8);
        if (reduced) {
          this.armAngle = lerp(this.armAngle, playAngle, 1 - Math.exp(-20 * dt));
          this.armAngularVel = 0;
        } else {
          const accel = (playAngle - this.armAngle) * 86 - this.armAngularVel * 14.6;
          this.armAngularVel += accel * dt;
          this.armAngle += this.armAngularVel * dt;
        }
        if (Math.abs(playAngle - this.armAngle) < 0.025 && Math.abs(this.armAngularVel) < 0.24) {
          this.armPhase = 'lowering';
        }
      } else if (this.armPhase === 'lowering') {
        this.armAngle = lerp(this.armAngle, playAngle, 1 - Math.exp(-15 * dt));
        this.armAngularVel *= Math.exp(-14 * dt);
        stepLiftSpring(0, 110, 18.8);
        if (this.armLift <= 0.02) {
          this.armLift = 0;
          this.armLiftVel = 0;
          this.armPhase = 'playing';
          this.stylusPulse = 1.0;
          if (typeof onNeedleLand === 'function') {
            onNeedleLand();
          }
        }
      } else {
        const eccentricity = reduced ? 0 : Math.sin(this.platterAngle) * 0.0028;
        const absScratch = Math.abs(scratchSpeed);
        const vib = !reduced && absScratch > 0.35
          ? Math.sin(performance.now() * 0.085) * Math.min(0.012, absScratch * 0.0012)
          : 0;
        this.armAngle = lerp(this.armAngle, playAngle + eccentricity + vib, 1 - Math.exp(-18 * dt));
        stepLiftSpring(0, 120, 16);
      }
    } else {
      if (
        this.armPhase === 'playing' ||
        this.armPhase === 'lowering' ||
        this.armPhase === 'moving_in' ||
        this.armPhase === 'unlatching'
      ) {
        this.armPhase = 'lifting';
      }

      if (this.armPhase === 'lifting') {
        stepLiftSpring(1.0, 148, 15.2);
        this.armAngularVel *= Math.exp(-12 * dt);
        if (this.armLift >= 0.72) {
          this.armPhase = 'moving_out';
        }
      } else if (this.armPhase === 'moving_out') {
        stepLiftSpring(0.92, 92, 13.5);
        if (reduced) {
          this.armAngle = lerp(this.armAngle, PARKED_ANGLE, 1 - Math.exp(-20 * dt));
          this.armAngularVel = 0;
        } else {
          const accel = (PARKED_ANGLE - this.armAngle) * 76 - this.armAngularVel * 12.8;
          this.armAngularVel += accel * dt;
          this.armAngle += this.armAngularVel * dt;
        }
        if (Math.abs(PARKED_ANGLE - this.armAngle) < 0.022 && Math.abs(this.armAngularVel) < 0.22) {
          this.armPhase = 'settling';
        }
      } else if (this.armPhase === 'settling') {
        this.armAngle = lerp(this.armAngle, PARKED_ANGLE, 1 - Math.exp(-14 * dt));
        this.armAngularVel *= Math.exp(-14 * dt);
        stepLiftSpring(0.16, 102, 12.6);
        if (Math.abs(this.armLift - 0.16) < 0.015 && Math.abs(this.armLiftVel) < 0.18) {
          this.armLift = 0.16;
          this.armLiftVel = 0;
          this.armPhase = 'parked';
        }
      } else {
        this.armAngle = lerp(this.armAngle, PARKED_ANGLE, 1 - Math.exp(-12 * dt));
        stepLiftSpring(0.16, 110, 15);
      }
    }

    this.cueLeverPos = lerp(this.cueLeverPos, clamp(this.armLift, 0, 1), 1 - Math.exp(-18 * dt));
  }

  render(dt, state) {
    this.animTime += dt;
    this._lastStateLayerMode = state.layerMode || 'top';
    this._lastStateShowTonearm = state.showTonearm !== false;
    if (typeof state.obsCleanMode === 'boolean') {
      this.setObsCleanMode(state.obsCleanMode);
    }

    if (typeof state.platterScale === 'number' && Number.isFinite(state.platterScale)) {
      this.platterScale = clamp(state.platterScale, 0.7, 1.2);
    }

    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.cssWidth, this.cssHeight);

    if (this.artFade < 1) {
      this.artFade = Math.min(1, this.artFade + dt / 0.38);
    }
    this.audioLevel = lerp(this.audioLevel, state.audioLevel || 0, 1 - Math.exp(-12 * dt));
    this.bassLevel = lerp(this.bassLevel, state.bassLevel || 0, 1 - Math.exp(-14 * dt));
    this._updateAudioBands(dt, state);

    const { cx, cy, R } = this.getDiscGeometry();
    this._ensureStaticCaches(R);

    const ar = Math.round(this.accentRgb[0]);
    const ag = Math.round(this.accentRgb[1]);
    const ab = Math.round(this.accentRgb[2]);

    // 1. Ambient breathing backdrop glow (no shadowBlur!)
    this._drawBackdropGlow(ctx, cx, cy, R, state.engaged);

    // 2. Cached outer floating drop shadow
    if (this.shadowCanvas) {
      const shDim = R * 2.28;
      ctx.drawImage(this.shadowCanvas, cx + 3 - shDim * 0.5, cy + 8 - shDim * 0.5, shDim, shDim);
    }

    // 3. Theme-reactive 32-band LED visualizer ring behind/around edge
    this._drawVisualizerRing(ctx, cx, cy, R, state.engaged);

    // 4. Optional progress arc ring around the disc
    this._drawProgressArc(ctx, cx, cy, R, clamp(state.progress ?? 0, 0, 1));

    // Subtle bass-reactive ambient aura around disc edge when music plays
    if (this.bassLevel > 0.02 && state.engaged) {
      ctx.save();
      const auraAlpha = Math.min(0.28, this.bassLevel * 0.26);
      ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${auraAlpha.toFixed(3)})`;
      ctx.lineWidth = 2.5 + this.bassLevel * 3.5;
      ctx.beginPath();
      ctx.arc(cx, cy, R + 1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle wow/wobble micro-eccentricity (disabled under reduced motion)
    const wowAmp = this.reducedMotion ? 0 : clamp(this.theme.disc.wowWobble || 0, 0, 1) * R * 0.008;
    const wowX = wowAmp > 0 ? Math.cos(this.platterAngle) * wowAmp : 0;
    const wowY = wowAmp > 0 ? Math.sin(this.platterAngle) * wowAmp * 0.7 : 0;
    const discX = cx + wowX;
    const discY = cy + wowY;

    // 5. Clipped Circular Vinyl Disc
    ctx.save();
    ctx.beginPath();
    ctx.arc(discX, discY, R, 0, Math.PI * 2);
    ctx.clip();

    // Procedural disc base texture
    const discOpacity = clamp(this.theme.disc.opacity ?? 1, 0.2, 1);
    if (this.vinylBaseCanvas) {
      ctx.save();
      ctx.globalAlpha = discOpacity;
      ctx.translate(discX, discY);
      const discStyle = normalizeDiscStyle(this.theme.disc.style);
      if (discStyle === 'marble-swirl' || discStyle === 'neon-splatter' || discStyle === 'gold-foil') {
        ctx.rotate(this.platterAngle);
      }
      ctx.drawImage(this.vinylBaseCanvas, -R, -R, R * 2, R * 2);
      ctx.restore();
    } else {
      ctx.fillStyle = this.theme.disc.baseColor || '#0b0b0e';
      ctx.fillRect(discX - R, discY - R, R * 2, R * 2);
    }

    const hasVideo = this._isVideoReady(state.hasVideo);
    if (hasVideo) {
      this._drawVideoLayer(ctx, discX, discY, R, state.videoRotate);
    }

    const artMode = state.artMode || 'picture';
    this._drawArtworkAndLabel(ctx, discX, discY, R, artMode, hasVideo, state);

    // Rotating concentric micro-grooves
    const grooveTex = this.theme.disc.grooveTone === 'light'
      ? this.grooveLightCanvas
      : this.grooveDarkCanvas;
    ctx.save();
    ctx.translate(discX, discY);
    ctx.rotate(this.platterAngle);
    const baseGrooveAlpha = this.theme.disc.grooveOpacity ?? 0.62;
    ctx.globalAlpha = artMode === 'picture' || hasVideo ? baseGrooveAlpha : Math.min(0.96, baseGrooveAlpha + 0.26);
    ctx.drawImage(grooveTex, -R, -R, R * 2, R * 2);
    ctx.restore();

    // Outer glossy rim bevel + bass-reactive rim shimmer
    const rimGrad = ctx.createRadialGradient(discX, discY, R * 0.94, discX, discY, R);
    rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    rimGrad.addColorStop(0.65, `rgba(${ar}, ${ag}, ${ab}, ${(0.07 + this.audioLevel * 0.14).toFixed(3)})`);
    rimGrad.addColorStop(1, 'rgba(0, 0, 0, 0.72)');
    ctx.fillStyle = rimGrad;
    ctx.fillRect(discX - R, discY - R, R * 2, R * 2);

    // NON-ROTATING anisotropic specular sheen + optional iridescence shimmer + scratch glint
    if (this.sheenCanvas) {
      const sheenOpacity = clamp(this.theme.disc.sheenOpacity ?? 1, 0, 1.5);
      if (sheenOpacity > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = clamp(sheenOpacity, 0, 1);
        ctx.drawImage(this.sheenCanvas, discX - R, discY - R, R * 2, R * 2);

        const scratchGlint = Math.min(0.28, Math.abs(state.scratchSpeed || 0) * 0.018);
        if (scratchGlint > 0.01) {
          ctx.globalAlpha = scratchGlint;
          ctx.translate(discX, discY);
          ctx.rotate(Math.sin(this.platterAngle * 2) * 0.15);
          ctx.drawImage(this.sheenCanvas, -R, -R, R * 2, R * 2);
        }
        ctx.restore();
      }
    }

    ctx.restore(); // end disc clip

    // Crisp outer edge ring (+ optional chassis rim collar from theme platter config)
    ctx.save();
    if (this.theme.platter && this.theme.platter.showChassisRim && Array.isArray(this.theme.platter.rimColors) && this.theme.platter.rimColors.length >= 2) {
      const rc = this.theme.platter.rimColors;
      const rGrad = ctx.createLinearGradient(discX - R, discY - R, discX + R, discY + R);
      rGrad.addColorStop(0, rc[0]);
      rGrad.addColorStop(0.5, rc[1]);
      rGrad.addColorStop(1, rc[rc.length - 1]);
      ctx.strokeStyle = rGrad;
      ctx.globalAlpha = 0.55 + this.bassLevel * 0.25;
      ctx.lineWidth = Math.max(1.8, R * 0.014);
      ctx.beginPath();
      ctx.arc(discX, discY, R + 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (this.theme.disc.edgeRingColor) {
      ctx.strokeStyle = this.theme.disc.edgeRingColor;
    } else {
      const edgeAlpha = 0.15 + this.bassLevel * 0.18;
      ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${edgeAlpha.toFixed(3)})`;
    }
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(discX, discY, R - 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 6. Center Spindle Pin (themed hardware finish)
    this._drawSpindle(ctx, discX, discY, R);

    // 7. Ambient particles (subtle floaters around disc, skipped under reduced motion)
    if (!this.reducedMotion && state.showVinylParticles !== false && this.theme.ambient.particles.enabled) {
      this._drawAmbientParticles(ctx, dt, cx, cy, R, state.engaged);
    }

    // 8. Articulated Aesthetic Tonearm ("Pinça")
    if (state.showTonearm !== false) {
      this._drawTonearm(ctx, cx, cy, R, state.engaged, ar, ag, ab);
    } else {
      this.armGeom = null;
    }

    // 9. Aesthetic 3-Position Rotary Switch Knob (hidden in OBS clean mode)
    if (!this.obsCleanMode) {
      this._drawRotarySwitch(ctx, cx, cy, R, state.layerMode || 'top');
    } else {
      this.switchGeom = null;
    }
  }

  _drawBackdropGlow(ctx, cx, cy, R, engaged) {
    const glowCfg = this.theme.ambient.backdropGlow;
    if (!glowCfg || !glowCfg.enabled) return;

    const glowRgb = glowCfg.color
      ? parseColorToRgb(glowCfg.color, this.accentRgb)
      : this.accentRgb;
    const baseIntensity = clamp(glowCfg.intensity ?? 0.35, 0, 1);
    const pulseWave = glowCfg.pulse && !this.reducedMotion
      ? (0.85 + 0.15 * Math.sin(this.animTime * 1.6))
      : 1;
    const bassBoost = engaged ? this.bassLevel * 0.25 : 0;
    const alpha = clamp((baseIntensity * pulseWave) + bassBoost, 0, 0.72);
    if (alpha <= 0.01) return;

    // Clamp glow radius inside canvas bounds so top/left/right/bottom edges never hard-clip
    const maxCanvasGlowR = Math.min(cx, cy, this.cssWidth - cx, this.cssHeight - cy) - 2;
    const targetGlowR = R * (1.28 + (engaged ? this.bassLevel * 0.10 : 0));
    const glowR = maxCanvasGlowR > R * 1.02 ? Math.min(targetGlowR, maxCanvasGlowR) : targetGlowR;
    const innerR = Math.min(R * 0.58, glowR * 0.72);
    const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, glowR);
    grad.addColorStop(0, rgbStr(glowRgb, alpha * 0.65));
    grad.addColorStop(0.50, rgbStr(glowRgb, alpha * 0.30));
    grad.addColorStop(0.80, rgbStr(glowRgb, alpha * 0.08));
    grad.addColorStop(1, rgbStr(glowRgb, 0));

    ctx.save();
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawVisualizerRing(ctx, cx, cy, R, engaged) {
    const vis = this.theme.visualizer;
    const style = String(vis.style || 'off').toLowerCase();
    if (style === 'off' || style === 'none') return;

    const intensity = clamp(vis.intensity ?? 0.85, 0.1, 1.5);
    const primaryRgb = vis.colorStart ? parseColorToRgb(vis.colorStart, this.accentRgb) : (vis.color ? parseColorToRgb(vis.color, this.accentRgb) : this.accentRgb);
    const secondaryRgb = vis.color ? parseColorToRgb(vis.color, this.themeSecondaryRgb) : (vis.secondaryColor ? parseColorToRgb(vis.secondaryColor, this.themeSecondaryRgb) : this.themeSecondaryRgb);

    const baseEnergy = engaged ? 0.12 : 0.0;
    const baseR = R * 1.035;
    const maxLen = R * 0.14 * intensity;

    ctx.save();

    if (style === 'ring-bars') {
      const step = (Math.PI * 2) / BAND_COUNT;
      ctx.lineCap = 'round';
      for (let i = 0; i < BAND_COUNT; i++) {
        const val = clamp(this.smoothBands[i] * intensity, 0, 1);
        if (val < 0.02 && !engaged) continue;
        const angle = -Math.PI * 0.5 + i * step;
        const len = Math.max(1.5, val * maxLen + baseEnergy * 2);
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const x1 = cx + cosA * baseR;
        const y1 = cy + sinA * baseR;
        const x2 = cx + cosA * (baseR + len);
        const y2 = cy + sinA * (baseR + len);

        const col = mixRgb(primaryRgb, secondaryRgb, i / BAND_COUNT);
        // Soft outer halo layer (zero shadowBlur)
        ctx.strokeStyle = rgbStr(col, 0.18 + val * 0.24);
        ctx.lineWidth = Math.max(4, R * 0.036);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // Crisp bright LED core
        ctx.strokeStyle = rgbStr(col, 0.45 + val * 0.52);
        ctx.lineWidth = Math.max(1.8, R * 0.017);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    } else if (style === 'radial-dots') {
      const step = (Math.PI * 2) / BAND_COUNT;
      for (let i = 0; i < BAND_COUNT; i++) {
        const val = clamp(this.smoothBands[i] * intensity, 0, 1);
        const angle = -Math.PI * 0.5 + i * step;
        const dist = baseR + 2 + val * maxLen * 0.85;
        const x = cx + Math.cos(angle) * dist;
        const y = cy + Math.sin(angle) * dist;
        const dotR = Math.max(1.4, R * (0.011 + val * 0.016));
        const col = mixRgb(primaryRgb, secondaryRgb, i / BAND_COUNT);

        ctx.fillStyle = rgbStr(col, 0.22 + val * 0.22);
        ctx.beginPath();
        ctx.arc(x, y, dotR * 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = rgbStr(col, 0.45 + val * 0.55);
        ctx.beginPath();
        ctx.arc(x, y, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'pulse-halo') {
      const avg = (this.bassLevel * 0.65 + this.audioLevel * 0.35) * intensity;
      if (avg > 0.015 || engaged) {
        const haloR = R * (1.06 + avg * 0.14);
        ctx.strokeStyle = rgbStr(primaryRgb, 0.14 + avg * 0.28);
        ctx.lineWidth = Math.max(4, R * (0.03 + avg * 0.05));
        ctx.beginPath();
        ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = rgbStr(secondaryRgb, 0.25 + avg * 0.45);
        ctx.lineWidth = Math.max(1.4, R * 0.012);
        ctx.beginPath();
        ctx.arc(cx, cy, R * (1.03 + avg * 0.06), 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (style === 'waveform') {
      const step = (Math.PI * 2) / BAND_COUNT;
      ctx.beginPath();
      for (let i = 0; i <= BAND_COUNT; i++) {
        const idx = i % BAND_COUNT;
        const val = clamp(this.smoothBands[idx] * intensity, 0, 1);
        const angle = -Math.PI * 0.5 + i * step;
        const rr = baseR + 2 + val * maxLen * 0.9;
        const x = cx + Math.cos(angle) * rr;
        const y = cy + Math.sin(angle) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = rgbStr(primaryRgb, 0.22);
      ctx.lineWidth = Math.max(4, R * 0.03);
      ctx.stroke();

      ctx.strokeStyle = rgbStr(primaryRgb, 0.72);
      ctx.lineWidth = Math.max(1.5, R * 0.012);
      ctx.stroke();
    } else if (style === 'vu-arc') {
      // Twin semicircular VU arcs flanking left and right of the disc
      const avg = clamp((this.bassLevel * 0.55 + this.audioLevel * 0.45) * intensity, 0, 1);
      const segments = 14;
      const span = 1.25;
      const arcR = baseR + 5;
      const segW = Math.max(2.6, R * 0.022);

      for (const side of [-1, 1]) {
        const centerA = side < 0 ? Math.PI : 0;
        const startA = centerA - span * 0.5;
        for (let i = 0; i < segments; i++) {
          const t = i / (segments - 1);
          const a = startA + t * span * (side < 0 ? 1 : -1);
          const bandIdx = Math.min(BAND_COUNT - 1, Math.floor(t * BAND_COUNT * 0.7));
          const level = Math.max(avg, this.smoothBands[bandIdx] * intensity);
          const lit = level >= t * 0.92;
          const col = t > 0.78 ? [255, 98, 92] : mixRgb(primaryRgb, secondaryRgb, t);
          const x = cx + Math.cos(a) * arcR;
          const y = cy + Math.sin(a) * arcR;

          ctx.fillStyle = lit ? rgbStr(col, 0.88) : 'rgba(255, 255, 255, 0.12)';
          ctx.beginPath();
          ctx.arc(x, y, lit ? segW * 0.65 : segW * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();
  }

  _drawProgressArc(ctx, cx, cy, R, progress) {
    const arcCfg = this.theme.disc.progressArc;
    if (!arcCfg || !arcCfg.enabled) return;

    const arcR = R + Math.max(4, arcCfg.radiusOffset || R * 0.032);
    const width = Math.max(1.5, arcCfg.width || 2.2);
    const opacity = clamp(arcCfg.opacity ?? 0.9, 0.1, 1);
    const arcRgb = arcCfg.color ? parseColorToRgb(arcCfg.color, this.accentRgb) : this.accentRgb;
    const arcStartRgb = arcCfg.colorStart ? parseColorToRgb(arcCfg.colorStart, arcRgb) : arcRgb;
    const headDotColor = arcCfg.headDotColor || '#ffffff';
    const startAngle = -Math.PI * 0.5;
    const endAngle = startAngle + progress * Math.PI * 2;

    ctx.save();
    // Subtle track ring
    ctx.strokeStyle = arcCfg.trackColor || 'rgba(255, 255, 255, 0.10)';
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(cx, cy, arcR, 0, Math.PI * 2);
    ctx.stroke();

    if (progress > 0.004) {
      if (arcCfg.glow !== false) {
        ctx.strokeStyle = rgbStr(arcRgb, opacity * 0.25);
        ctx.lineWidth = width * 2.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, arcR, startAngle, endAngle);
        ctx.stroke();
      }

      const arcGrad = ctx.createLinearGradient(cx - arcR, cy - arcR, cx + arcR, cy + arcR);
      arcGrad.addColorStop(0, rgbStr(arcStartRgb, opacity));
      arcGrad.addColorStop(1, rgbStr(arcRgb, opacity));
      ctx.strokeStyle = arcGrad;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, startAngle, endAngle);
      ctx.stroke();

      // Glowing progress head dot (layered circles, no shadowBlur)
      const hx = cx + Math.cos(endAngle) * arcR;
      const hy = cy + Math.sin(endAngle) * arcR;
      if (arcCfg.glow !== false) {
        ctx.fillStyle = rgbStr(arcRgb, opacity * 0.30);
        ctx.beginPath();
        ctx.arc(hx, hy, width * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = headDotColor;
      ctx.beginPath();
      ctx.arc(hx, hy, width * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawAmbientParticles(ctx, dt, cx, cy, R, engaged) {
    const pCfg = this.theme.ambient.particles;
    if (!pCfg.enabled || !this.particles.length) return;

    const pRgb = pCfg.color ? parseColorToRgb(pCfg.color, this.accentRgb) : this.accentRgb;
    const speedMul = clamp(pCfg.speed ?? 1, 0.2, 3) * (engaged ? 1.25 : 0.65);
    const type = String(pCfg.type || 'dust').toLowerCase();

    ctx.save();
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.angle += p.speedAngle * dt * speedMul;
      p.dist += p.speedDist * dt * speedMul;
      p.spin += p.spinVel * dt * speedMul;

      if (p.dist > 1.48) {
        p.dist = 1.0 + (p.dist - 1.48);
      }

      const twinkle = 0.5 + 0.5 * Math.sin(this.animTime * 2.4 + p.phase);
      const distFade = 1 - clamp((p.dist - 1.02) / 0.46, 0, 1);
      const alpha = p.alpha * twinkle * distFade * (engaged ? 0.95 : 0.55);
      if (alpha < 0.02) continue;

      const x = cx + Math.cos(p.angle) * (R * p.dist);
      const y = cy + Math.sin(p.angle) * (R * p.dist);

      if (type === 'sparkle') {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.spin);
        ctx.fillStyle = rgbStr(mixRgb(pRgb, [255, 255, 255], 0.55), alpha);
        const s = p.size * 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.28, -s * 0.28);
        ctx.lineTo(s, 0);
        ctx.lineTo(s * 0.28, s * 0.28);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.28, s * 0.28);
        ctx.lineTo(-s, 0);
        ctx.lineTo(-s * 0.28, -s * 0.28);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (type === 'neon-mote') {
        ctx.fillStyle = rgbStr(pRgb, alpha * 0.28);
        ctx.beginPath();
        ctx.arc(x, y, p.size * 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = rgbStr(mixRgb(pRgb, [255, 255, 255], 0.35), alpha);
        ctx.beginPath();
        ctx.arc(x, y, p.size * 0.72, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'petal') {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.spin);
        ctx.fillStyle = rgbStr(pRgb, alpha * 0.85);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.35, p.size * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (type === 'bubbles') {
        ctx.strokeStyle = rgbStr(mixRgb(pRgb, [215, 248, 255], 0.55), alpha * 0.88);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(x, y, p.size * 1.15, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = rgbStr([255, 255, 255], alpha * 0.5);
        ctx.beginPath();
        ctx.arc(x - p.size * 0.35, y - p.size * 0.35, Math.max(0.7, p.size * 0.28), 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'embers') {
        const emberCol = mixRgb(pRgb, [255, 198, 92], twinkle * 0.65);
        ctx.fillStyle = rgbStr(emberCol, alpha * 0.32);
        ctx.beginPath();
        ctx.arc(x, y, p.size * 2.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgbStr(mixRgb(emberCol, [255, 245, 210], 0.45), alpha);
        ctx.beginPath();
        ctx.arc(x, y, p.size * 0.72, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // dust
        ctx.fillStyle = rgbStr(pRgb, alpha * 0.75);
        ctx.beginPath();
        ctx.arc(x, y, p.size * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _drawVideoLayer(ctx, cx, cy, R, rotateWithDisc) {
    const vw = this.videoEl.videoWidth;
    const vh = this.videoEl.videoHeight;
    if (!vw || !vh) return;

    const side = Math.min(vw, vh);
    const sx = (vw - side) * 0.5;
    const sy = (vh - side) * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    if (rotateWithDisc) {
      ctx.rotate(this.platterAngle);
    }
    ctx.globalAlpha = 0.92;
    ctx.drawImage(this.videoEl, sx, sy, side, side, -R * 0.97, -R * 0.97, R * 1.94, R * 1.94);

    if (this.vignetteCanvas) {
      ctx.drawImage(this.vignetteCanvas, -R, -R, R * 2, R * 2);
    }
    ctx.restore();
  }

  _drawArtworkAndLabel(ctx, cx, cy, R, artMode, hasVideo, state) {
    const labelR = R * 0.335;
    const easedFade = easeOutCubic(this.artFade);
    // Subtle cover art pop scale (0.95 -> 1.0 ease-out on track change, no darkening)
    const popScale = this.reducedMotion ? 1 : lerp(0.95, 1.0, easedFade);

    if (artMode === 'picture' && !hasVideo) {
      if (this.currentArtCanvas || this.prevArtCanvas) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(this.platterAngle);
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.97, 0, Math.PI * 2);
        ctx.clip();

        // Fixed crossfade: draw prev at full alpha 1, then current scaled 0.95 -> 1.0 at easedFade (zero darkening!)
        if (this.prevArtCanvas && this.currentArtCanvas && easedFade < 1) {
          ctx.globalAlpha = 1;
          ctx.drawImage(this.prevArtCanvas, -R * 0.97, -R * 0.97, R * 1.94, R * 1.94);
          ctx.save();
          ctx.scale(popScale, popScale);
          ctx.globalAlpha = easedFade;
          ctx.drawImage(this.currentArtCanvas, -R * 0.97, -R * 0.97, R * 1.94, R * 1.94);
          ctx.restore();
        } else if (this.currentArtCanvas) {
          ctx.save();
          ctx.scale(popScale, popScale);
          ctx.globalAlpha = easedFade;
          ctx.drawImage(this.currentArtCanvas, -R * 0.97, -R * 0.97, R * 1.94, R * 1.94);
          ctx.restore();
        } else if (this.prevArtCanvas && easedFade < 1) {
          ctx.globalAlpha = 1 - easedFade;
          ctx.drawImage(this.prevArtCanvas, -R * 0.97, -R * 0.97, R * 1.94, R * 1.94);
        }

        if (this.vignetteCanvas) {
          ctx.globalAlpha = 1;
          ctx.drawImage(this.vignetteCanvas, -R, -R, R * 2, R * 2);
        }

        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.18 + this.artChangePulse * 0.35).toFixed(3)})`;
        ctx.lineWidth = 1.2 + this.artChangePulse * 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, labelR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        this._drawDefaultAestheticLabel(ctx, cx, cy, labelR, state);
      }
      return;
    }

    // 'blend' translucent cover overlay with exact constant-opacity crossfade + pop
    if (artMode === 'blend' && !hasVideo && (this.currentArtCanvas || this.prevArtCanvas)) {
      const K = 0.28;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.platterAngle);
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.97, 0, Math.PI * 2);
      ctx.clip();

      if (this.prevArtCanvas && this.currentArtCanvas && easedFade < 1) {
        const prevAlpha = clamp((K * (1 - easedFade)) / Math.max(0.001, 1 - K * easedFade), 0, 1);
        ctx.globalAlpha = prevAlpha;
        ctx.drawImage(this.prevArtCanvas, -R * 0.97, -R * 0.97, R * 1.94, R * 1.94);
        ctx.save();
        ctx.scale(popScale, popScale);
        ctx.globalAlpha = K * easedFade;
        ctx.drawImage(this.currentArtCanvas, -R * 0.97, -R * 0.97, R * 1.94, R * 1.94);
        ctx.restore();
      } else if (this.currentArtCanvas) {
        ctx.save();
        ctx.scale(popScale, popScale);
        ctx.globalAlpha = K * easedFade;
        ctx.drawImage(this.currentArtCanvas, -R * 0.97, -R * 0.97, R * 1.94, R * 1.94);
        ctx.restore();
      } else if (this.prevArtCanvas && easedFade < 1) {
        ctx.globalAlpha = K * (1 - easedFade);
        ctx.drawImage(this.prevArtCanvas, -R * 0.97, -R * 0.97, R * 1.94, R * 1.94);
      }
      ctx.restore();
    }

    // Center label art (fixed crossfade: prev at 1, current scaled 0.95 -> 1.0 at easedFade)
    if ((this.currentArtCanvas || this.prevArtCanvas) && (!hasVideo || artMode === 'classic')) {
      // Draw default label underneath when fading from art -> no art
      if (!this.currentArtCanvas && this.prevArtCanvas && easedFade < 1) {
        this._drawDefaultAestheticLabel(ctx, cx, cy, labelR, state);
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.platterAngle);
      ctx.beginPath();
      ctx.arc(0, 0, labelR, 0, Math.PI * 2);
      ctx.clip();

      if (this.prevArtCanvas && this.currentArtCanvas && easedFade < 1) {
        ctx.globalAlpha = 1;
        ctx.drawImage(this.prevArtCanvas, -labelR, -labelR, labelR * 2, labelR * 2);
        ctx.save();
        ctx.scale(popScale, popScale);
        ctx.globalAlpha = easedFade;
        ctx.drawImage(this.currentArtCanvas, -labelR, -labelR, labelR * 2, labelR * 2);
        ctx.restore();
      } else if (this.currentArtCanvas) {
        ctx.save();
        ctx.scale(popScale, popScale);
        ctx.globalAlpha = easedFade;
        ctx.drawImage(this.currentArtCanvas, -labelR, -labelR, labelR * 2, labelR * 2);
        ctx.restore();
      } else if (this.prevArtCanvas && easedFade < 1) {
        ctx.globalAlpha = 1 - easedFade;
        ctx.drawImage(this.prevArtCanvas, -labelR, -labelR, labelR * 2, labelR * 2);
      }
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.16 + this.artChangePulse * 0.35).toFixed(3)})`;
      ctx.lineWidth = 1.2 + this.artChangePulse * 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, labelR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (!hasVideo) {
      this._drawDefaultAestheticLabel(ctx, cx, cy, labelR, state);
    }
  }

  _drawDefaultAestheticLabel(ctx, cx, cy, labelR, state) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.platterAngle);

    const acc = this.themeAccentRgb;
    const lc = this.theme.disc.labelColors;
    const paperGrad = ctx.createRadialGradient(-labelR * 0.2, -labelR * 0.2, labelR * 0.05, 0, 0, labelR);
    if (Array.isArray(lc) && lc.length >= 2) {
      paperGrad.addColorStop(0, lc[0]);
      paperGrad.addColorStop(0.55, lc[Math.floor(lc.length / 2)]);
      paperGrad.addColorStop(1, lc[lc.length - 1]);
    } else {
      paperGrad.addColorStop(0, rgbStr(mixRgb([224, 220, 212], acc, 0.22), 1));
      paperGrad.addColorStop(0.75, rgbStr(mixRgb([188, 184, 174], acc, 0.16), 1));
      paperGrad.addColorStop(1, rgbStr(mixRgb([152, 148, 138], acc, 0.14), 1));
    }

    ctx.fillStyle = paperGrad;
    ctx.beginPath();
    ctx.arc(0, 0, labelR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, labelR * 0.88, 0, Math.PI * 2);
    ctx.stroke();

    const title = (state.title || 'MUSIC VINYL').slice(0, 18);
    const artist = (state.artist || '33 1/3 RPM').slice(0, 20);
    ctx.fillStyle = this.theme.disc.labelTextColor || 'rgba(24, 24, 26, 0.82)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${Math.max(8, Math.round(labelR * 0.17))}px "Consolas", "Courier New", monospace`;
    ctx.fillText(title.toLowerCase(), 0, -labelR * 0.44);

    ctx.fillStyle = this.theme.disc.labelSubColor || 'rgba(24, 24, 26, 0.56)';
    ctx.font = `500 ${Math.max(7, Math.round(labelR * 0.13))}px "Consolas", "Courier New", monospace`;
    ctx.fillText(artist.toLowerCase(), 0, labelR * 0.45);

    ctx.restore();
  }

  _drawSpindle(ctx, cx, cy, R) {
    const holeR = Math.max(4, R * 0.042);
    const style = String(this.theme.hardware.spindle || 'classic-chrome').toLowerCase();
    const st = this.theme.hardware.spindleTheme;

    ctx.save();
    // Recessed spindle bore
    ctx.fillStyle = (st && st.holeColor) || '#09090b';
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
      ctx.fillStyle = rgbStr(this.accentRgb, 0.92);
      ctx.beginPath();
      ctx.arc(cx, cy, holeR * 0.72, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'led-ring') {
      const glow = 0.45 + this.bassLevel * 0.55;
      ctx.strokeStyle = rgbStr(this.accentRgb, glow * 0.35);
      ctx.lineWidth = holeR * 0.85;
      ctx.beginPath();
      ctx.arc(cx, cy, holeR * 1.38, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = rgbStr(this.accentRgb, glow);
      ctx.lineWidth = Math.max(1.4, holeR * 0.28);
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
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (style === 'diamond') {
      const s = holeR * 1.35;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.platterAngle * 0.5 + Math.PI * 0.25);
      const dGrad = ctx.createLinearGradient(-s, -s, s, s);
      dGrad.addColorStop(0, '#ffffff');
      dGrad.addColorStop(0.45, rgbStr(this.accentRgb, 0.95));
      dGrad.addColorStop(1, '#5d6b8a');
      ctx.fillStyle = dGrad;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.85, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.85, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    } else {
      // classic-chrome
      const pinGrad = ctx.createRadialGradient(cx - holeR * 0.35, cy - holeR * 0.35, holeR * 0.1, cx, cy, holeR);
      const pc = st && Array.isArray(st.pinColors) && st.pinColors.length >= 3 ? st.pinColors : ['#f0f1f4', '#8c9099', '#32343a'];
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

  _drawTonearm(ctx, cx, cy, R, engaged, ar, ag, ab) {
    const geom = this._computeArmGeom(cx, cy, R);
    this.armGeom = geom;
    const { px, py, ex, ey, tipX, tipY, hx, hy, backX, backY, headAngle, headLen, angle } = geom;
    const lift = this.armLift;
    const palBase = getTonearmPalette(this.theme.hardware.tonearm, [ar, ag, ab], this.themeSecondaryRgb);
    const tt = this.theme.hardware.tonearmTheme;
    const pal = tt ? {
      pod: tt.podColors || palBase.pod,
      tube: tt.armColor || palBase.tube,
      tubeDark: (tt.podColors && tt.podColors[1]) || palBase.tubeDark,
      highlight: tt.armHighlight || palBase.highlight,
      gimbal: tt.gimbalColor || palBase.gimbal,
      gimbalStroke: tt.podBorder || palBase.gimbalStroke,
      headshell: tt.headshellColor || palBase.headshell,
      headshellStroke: tt.headshellBorder || palBase.headshellStroke,
      cue: tt.cueLeverColor || palBase.cue,
      cw: tt.counterweightColor || palBase.cw,
      ledColor: tt.needleGlow ? parseColorToRgb(tt.needleGlow, palBase.ledColor) : palBase.ledColor
    } : palBase;

    // 1. Compact floating anodized pivot base + hydraulic cue lever
    ctx.save();
    const baseR = R * 0.145;
    const baseShadow = ctx.createRadialGradient(px + 2, py + 4, baseR * 0.4, px + 2, py + 4, baseR * 1.45);
    baseShadow.addColorStop(0, 'rgba(0, 0, 0, 0.7)');
    baseShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = baseShadow;
    ctx.beginPath();
    ctx.arc(px + 2, py + 4, baseR * 1.45, 0, Math.PI * 2);
    ctx.fill();

    const podGrad = ctx.createRadialGradient(px - baseR * 0.3, py - baseR * 0.3, baseR * 0.1, px, py, baseR);
    podGrad.addColorStop(0, pal.pod[0]);
    podGrad.addColorStop(0.65, pal.pod[1]);
    podGrad.addColorStop(1, pal.pod[2]);
    ctx.fillStyle = podGrad;
    ctx.beginPath();
    ctx.arc(px, py, baseR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = this.armHover > 0.05
      ? `rgba(255, 255, 255, ${(0.20 + this.armHover * 0.28).toFixed(3)})`
      : pal.gimbalStroke;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Miniature hydraulic cue-lever arm moving in sync with armLift
    const cuePivotX = px - baseR * 0.92;
    const cuePivotY = py + baseR * 0.52;
    const cueAngle = lerp(1.95, 1.15, clamp(this.cueLeverPos, 0, 1));
    const cueLen = Math.max(10, R * 0.095);
    const cueTipX = cuePivotX + Math.cos(cueAngle) * cueLen;
    const cueTipY = cuePivotY + Math.sin(cueAngle) * cueLen;

    ctx.strokeStyle = pal.cue;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.8, R * 0.015);
    ctx.beginPath();
    ctx.moveTo(cuePivotX, cuePivotY);
    ctx.lineTo(cueTipX, cueTipY);
    ctx.stroke();

    ctx.fillStyle = pal.gimbal;
    ctx.beginPath();
    ctx.arc(cueTipX, cueTipY, Math.max(2, R * 0.018), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Stylus-contact shimmer ripple on the groove at needle drop
    if (this.stylusPulse > 0.01) {
      const p = easeOutCubic(1 - this.stylusPulse);
      const pulseR = R * (0.02 + p * 0.095);
      const sx = tipX + Math.cos(headAngle) * (headLen * 0.72);
      const sy = tipY + Math.sin(headAngle) * (headLen * 0.72);
      ctx.save();
      ctx.strokeStyle = rgbStr(pal.ledColor, this.stylusPulse * 0.68);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Tonearm Drop Shadow (shifts further & softens as needle lifts off disc)
    const liftClamped = clamp(lift, 0, 1.18);
    const shOffX = 3.5 + liftClamped * 14.5;
    const shOffY = 4.5 + liftClamped * 16.5;
    const shBaseWidth = Math.max(4, R * 0.036);
    ctx.save();
    ctx.translate(shOffX, shOffY);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Soft outer penumbra that spreads when elevated
    if (liftClamped > 0.08) {
      ctx.strokeStyle = `rgba(0, 0, 0, ${(0.20 - liftClamped * 0.08).toFixed(3)})`;
      ctx.lineWidth = shBaseWidth + liftClamped * R * 0.026;
      ctx.beginPath();
      ctx.moveTo(backX, backY);
      ctx.lineTo(px, py);
      ctx.quadraticCurveTo(ex, ey, tipX, tipY);
      ctx.lineTo(hx, hy);
      ctx.stroke();
    }
    ctx.strokeStyle = `rgba(0, 0, 0, ${(0.58 - liftClamped * 0.28).toFixed(3)})`;
    ctx.lineWidth = shBaseWidth + liftClamped * 1.4;
    ctx.beginPath();
    ctx.moveTo(backX, backY);
    ctx.lineTo(px, py);
    ctx.quadraticCurveTo(ex, ey, tipX, tipY);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.restore();

    // Crisp headshell contact shadow right on the groove surface when landing
    const contactRatio = 1 - clamp(liftClamped / 0.85, 0, 1);
    if (contactRatio > 0.04) {
      const csx = tipX + Math.cos(headAngle) * (headLen * 0.6) + 1.5 + (1 - contactRatio) * 6;
      const csy = tipY + Math.sin(headAngle) * (headLen * 0.6) + 2 + (1 - contactRatio) * 7;
      const csr = Math.max(4, R * (0.045 + (1 - contactRatio) * 0.025));
      const cGrad = ctx.createRadialGradient(csx, csy, csr * 0.15, csx, csy, csr);
      cGrad.addColorStop(0, `rgba(0, 0, 0, ${(0.42 * contactRatio).toFixed(3)})`);
      cGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.save();
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.arc(csx, csy, csr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Articulated Tonearm Assembly (subtle perspective scale during lift/drop)
    ctx.save();
    const liftScale = 1 + liftClamped * 0.058;
    ctx.translate(px, py);
    ctx.scale(liftScale, liftScale);
    ctx.translate(-px, -py);

    // Counterweight cylinder behind pivot
    const cwStartX = px - Math.cos(angle) * (backX - px === 0 && backY - py === 0 ? 0 : R * 0.23 * 0.42);
    const cwStartY = py - Math.sin(angle) * (R * 0.23 * 0.42);
    const cwEndX = px - Math.cos(angle) * (R * 0.23 * 0.96);
    const cwEndY = py - Math.sin(angle) * (R * 0.23 * 0.96);

    ctx.strokeStyle = pal.cw;
    ctx.lineCap = 'butt';
    ctx.lineWidth = Math.max(7, R * 0.072);
    ctx.beginPath();
    ctx.moveTo(cwStartX, cwStartY);
    ctx.lineTo(cwEndX, cwEndY);
    ctx.stroke();

    ctx.strokeStyle = pal.highlight;
    ctx.lineWidth = Math.max(1.2, R * 0.012);
    ctx.beginPath();
    ctx.moveTo(cwStartX, cwStartY);
    ctx.lineTo(cwStartX - Math.cos(angle) * 2, cwStartY - Math.sin(angle) * 2);
    ctx.stroke();

    // Main curved arm tube
    const tubeW = Math.max(3.5, R * 0.031);
    ctx.lineCap = 'round';
    ctx.strokeStyle = pal.tubeDark;
    ctx.lineWidth = tubeW + 0.8;
    ctx.beginPath();
    ctx.moveTo(backX, backY);
    ctx.lineTo(px, py);
    ctx.quadraticCurveTo(ex, ey, tipX, tipY);
    ctx.stroke();

    ctx.strokeStyle = pal.tube;
    ctx.lineWidth = tubeW;
    ctx.beginPath();
    ctx.moveTo(backX, backY);
    ctx.lineTo(px, py);
    ctx.quadraticCurveTo(ex, ey, tipX, tipY);
    ctx.stroke();

    // Perpendicular specular metallic highlight along the arm tube
    const dxTube = tipX - px;
    const dyTube = tipY - py;
    const tubeLen = Math.hypot(dxTube, dyTube) || 1;
    // Outward normal pointing toward upper-left key light
    const perpOffset = tubeW * 0.24;
    let nx = -dyTube / tubeLen;
    let ny = dxTube / tubeLen;
    if (nx + ny > 0) {
      nx = -nx;
      ny = -ny;
    }
    const ox = nx * perpOffset;
    const oy = ny * perpOffset;

    ctx.save();
    ctx.globalAlpha = this.armHover > 0.05 ? clamp(0.65 + this.armHover * 0.35, 0, 1) : 0.72;
    ctx.strokeStyle = pal.highlight;
    ctx.lineWidth = Math.max(1, tubeW * 0.26);
    ctx.beginPath();
    ctx.moveTo(px + ox, py + oy);
    ctx.quadraticCurveTo(ex + ox, ey + oy, tipX + ox, tipY + oy);
    ctx.stroke();
    ctx.restore();

    // Pivot gimbal cap + machined center screw
    ctx.fillStyle = pal.gimbal;
    ctx.strokeStyle = pal.gimbalStroke;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py, R * 0.068, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#141519';
    ctx.beginPath();
    ctx.arc(px, py, R * 0.022, 0, Math.PI * 2);
    ctx.fill();

    // Angled headshell + cartridge + stylus LED glow halo
    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(headAngle);

    const hsLen = headLen;
    const hsW = Math.max(6, R * 0.058);

    ctx.fillStyle = pal.headshell;
    ctx.strokeStyle = this.armHover > 0.05
      ? rgbStr(pal.ledColor, 0.55 + this.armHover * 0.35)
      : pal.headshellStroke;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-hsLen * 0.12, -hsW * 0.5, hsLen, hsW, 3);
    ctx.fill();
    ctx.stroke();

    // Finger lift wire
    ctx.strokeStyle = pal.cue;
    ctx.lineWidth = Math.max(1.2, R * 0.011);
    ctx.beginPath();
    ctx.moveTo(hsLen * 0.45, -hsW * 0.45);
    ctx.quadraticCurveTo(hsLen * 0.65, -hsW * 1.15, hsLen * 0.92, -hsW * 0.95);
    ctx.stroke();

    // Stylus LED indicator + soft glow halo (no shadowBlur!)
    const ledOn = engaged && lift < 0.28 && this.theme.hardware.stylusLed !== false;
    const ledX = hsLen * 0.72;
    const ledR = Math.max(1.4, R * 0.012);
    if (ledOn) {
      const haloGrad = ctx.createRadialGradient(ledX, 0, ledR * 0.4, ledX, 0, ledR * 5.2);
      haloGrad.addColorStop(0, rgbStr(pal.ledColor, 0.62 + this.bassLevel * 0.25));
      haloGrad.addColorStop(0.45, rgbStr(pal.ledColor, 0.20));
      haloGrad.addColorStop(1, rgbStr(pal.ledColor, 0));
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(ledX, 0, ledR * 5.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = ledOn ? rgbStr(mixRgb(pal.ledColor, [255, 255, 255], 0.35), 0.98) : 'rgba(160, 165, 175, 0.45)';
    ctx.beginPath();
    ctx.arc(ledX, 0, ledR, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }

  _drawRotarySwitch(ctx, cx, cy, R, layerMode) {
    const geom = this._computeSwitchGeom(cx, cy, R);
    this.switchGeom = geom;
    const { kx, ky, kr } = geom;

    const pressScale = 1 - 0.065 * Math.sin(this.switchPress * Math.PI);

    ctx.save();
    ctx.translate(kx, ky);
    ctx.scale(pressScale, pressScale);

    // 1. Soft ambient drop shadow
    const shGrad = ctx.createRadialGradient(1.5, 3.5, kr * 0.45, 1.5, 3.5, kr * 1.45);
    shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    shGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.30)');
    shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.arc(1.5, 3.5, kr * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // 2. Chamfered outer bezel ring
    const swt = this.theme.hardware.switchTheme;
    const bz = swt && Array.isArray(swt.bezelColors) && swt.bezelColors.length >= 3 ? swt.bezelColors : ['#3a3c42', '#1b1c20', '#0d0e11'];
    const bezelGrad = ctx.createLinearGradient(-kr, -kr, kr, kr);
    bezelGrad.addColorStop(0, bz[0]);
    bezelGrad.addColorStop(0.5, bz[1]);
    bezelGrad.addColorStop(1, bz[2]);
    ctx.fillStyle = bezelGrad;
    ctx.beginPath();
    ctx.arc(0, 0, kr, 0, Math.PI * 2);
    ctx.fill();

    const modeColors = {
      top: swt && swt.pipFreeColor ? parseColorToRgb(swt.pipFreeColor, SWITCH_COLORS.top) : SWITCH_COLORS.top,
      window: swt && swt.pipWindowColor ? parseColorToRgb(swt.pipWindowColor, SWITCH_COLORS.window) : SWITCH_COLORS.window,
      wallpaper: swt && swt.pipWallpaperColor ? parseColorToRgb(swt.pipWallpaperColor, SWITCH_COLORS.wallpaper) : SWITCH_COLORS.wallpaper
    };
    const activeColor = modeColors[layerMode] || modeColors.top;
    ctx.strokeStyle = this.switchHover > 0.05
      ? rgbStr(activeColor, 0.42 + this.switchHover * 0.4)
      : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 3. Three distinct bezel status pips (-39° top, 0° window, +39° wallpaper)
    const modes = ['top', 'window', 'wallpaper'];
    for (let i = 0; i < modes.length; i++) {
      const m = modes[i];
      const active = layerMode === m;
      const pipAngle = -Math.PI * 0.5 + SWITCH_ANGLES[m];
      const px = Math.cos(pipAngle) * (kr * 0.87);
      const py = Math.sin(pipAngle) * (kr * 0.87);
      const col = modeColors[m];

      if (active) {
        ctx.fillStyle = rgbStr(col, 0.28);
        ctx.beginPath();
        ctx.arc(px, py, Math.max(3.6, kr * 0.16), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = active ? rgbStr(col, 0.98) : 'rgba(255, 255, 255, 0.20)';
      ctx.beginPath();
      ctx.arc(px, py, active ? Math.max(1.8, kr * 0.088) : Math.max(1.1, kr * 0.052), 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Inner brushed recessed dial
    const innerR = kr * 0.72;
    const dc = swt && Array.isArray(swt.dialColors) && swt.dialColors.length >= 3 ? swt.dialColors : ['#d2d4da', '#a4a7ae', '#6f7279'];
    const dialGrad = ctx.createLinearGradient(-innerR, -innerR, innerR, innerR);
    dialGrad.addColorStop(0, dc[0]);
    dialGrad.addColorStop(0.5, dc[1]);
    dialGrad.addColorStop(1, dc[2]);
    ctx.fillStyle = dialGrad;
    ctx.beginPath();
    ctx.arc(0, 0, innerR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(18, 19, 22, 0.52)';
    ctx.lineWidth = Math.max(1, kr * 0.05);
    ctx.beginPath();
    ctx.arc(0, 0, innerR * 0.82, 0, Math.PI * 2);
    ctx.stroke();

    // 5. Raised 3D selector blade pointing to active mode
    ctx.rotate(this.switchAngle);

    const bladeLen = innerR * 1.48;
    const bladeHalf = bladeLen * 0.5;
    const bladeThick = Math.max(3.6, kr * 0.24);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.roundRect(-bladeThick * 0.5 + 1.5, -bladeHalf + 1.2, bladeThick, bladeLen, 2);
    ctx.fill();

    ctx.fillStyle = (swt && swt.bladeColor) || '#18191d';
    ctx.beginPath();
    ctx.roundRect(-bladeThick * 0.5, -bladeHalf, bladeThick, bladeLen, 2);
    ctx.fill();

    const rc = swt && Array.isArray(swt.ridgeColors) && swt.ridgeColors.length >= 3 ? swt.ridgeColors : ['#eef0f4', '#c4c7ce', '#8c9098'];
    const ridgeGrad = ctx.createLinearGradient(-bladeThick * 0.5, -bladeHalf, bladeThick * 0.3, bladeHalf);
    ridgeGrad.addColorStop(0, rc[0]);
    ridgeGrad.addColorStop(0.55, rc[1]);
    ridgeGrad.addColorStop(1, rc[2]);
    ctx.fillStyle = ridgeGrad;
    ctx.beginPath();
    ctx.roundRect(-bladeThick * 0.5, -bladeHalf, bladeThick * 0.56, bladeLen, 1.5);
    ctx.fill();

    // Colored mode notch on selector tip
    ctx.fillStyle = rgbStr(activeColor, 0.92);
    ctx.fillRect(-bladeThick * 0.22, -bladeHalf + 1.5, bladeThick * 0.34, Math.max(2.2, kr * 0.14));

    ctx.restore();
  }

  hitTest(x, y) {
    const { cx, cy, R } = this.getDiscGeometry();

    // Compute lazily so hitTest is never stale before the first render or right after resize
    if (!this.obsCleanMode) {
      const s = this.switchGeom || this._computeSwitchGeom(cx, cy, R);
      if (Math.hypot(x - s.kx, y - s.ky) <= s.kr * 1.35) {
        return 'switch';
      }
    }

    if (this._lastStateShowTonearm) {
      const g = this.armGeom || this._computeArmGeom(cx, cy, R);
      const armTol = Math.max(20, g.R * 0.13);
      const dPod = Math.hypot(x - g.px, y - g.py);
      const dBack = distToSegment(x, y, g.backX, g.backY, g.px, g.py);
      const dUpper = distToSegment(x, y, g.px, g.py, g.ex, g.ey);
      const dLower = distToSegment(x, y, g.ex, g.ey, g.tipX, g.tipY);
      const dHead = distToSegment(x, y, g.tipX, g.tipY, g.hx, g.hy);

      if (
        dPod <= g.R * 0.20 ||
        dBack <= armTol ||
        dUpper <= armTol ||
        dLower <= armTol ||
        dHead <= armTol * 1.25
      ) {
        return 'tonearm';
      }
    }

    const dist = Math.hypot(x - cx, y - cy);
    if (dist <= R * 0.13) {
      return 'spindle';
    }
    if (dist <= R) {
      return 'disc';
    }

    return 'none';
  }
}

window.VinylRenderer = VinylRenderer;
