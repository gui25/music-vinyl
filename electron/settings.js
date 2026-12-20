const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { app } = require('electron');
const { resolveLocale, isSupportedLanguage } = require('./i18n');

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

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
  'ocean-breeze',
  'custom'
];

const FALLBACK_VINYL_MATERIALS = [
  'classic-black',
  'translucent-smoke',
  'clear-crystal',
  'marble-swirl',
  'gold-foil',
  'holographic',
  'neon-splatter',
  'matte-obsidian'
];

const FALLBACK_TONEARM_FINISHES = [
  'chrome',
  'brushed-gold',
  'matte-black',
  'rose-gold',
  'titanium',
  'neon-edge',
  'anodized-pink',
  'anodized-cyan'
];

const FALLBACK_VISUALIZER_MODES = [
  'off',
  'ring-bars',
  'waveform',
  'pulse-halo',
  'radial-dots',
  'vu-arc'
];

const FALLBACK_SPINDLE_STYLES = [
  'classic-chrome',
  'gold-cap',
  'minimal-dot',
  'led-ring',
  'vinyl-core',
  'diamond'
];

const FALLBACK_BADGE_STYLES = [
  'glass-pill',
  'neon-border',
  'minimal',
  'retro-label',
  'hidden'
];

const ART_MODES = ['picture', 'blend', 'classic'];
const LAYER_MODES = ['top', 'window', 'wallpaper'];
const MAX_USER_PRESETS = 20;

const DEFAULT_SETTINGS = {
  x: null,
  y: null,
  size: 340,
  alwaysOnTop: true,
  layerMode: 'top', // 'top' | 'window' | 'wallpaper'
  lockPageTitle: true,
  pinned: false,
  clickThroughLock: false,
  obsCleanMode: false,
  artMode: 'picture', // 'picture' | 'blend' | 'classic'
  showTonearm: true,
  showTrackToast: true,
  crackleLevel: 0.15, // 0 | 0.15 | 0.38
  scratchSensitivity: 12.0, // seconds per full 360° rotation
  videoPath: null,
  videoRotate: false,
  preferredAppId: null,
  language: null,
  // Wave 2 visual customization defaults
  themeId: 'gta6-vice-sunset',
  customAccent: '#ea027b',
  customSecondary: '#50b9de',
  vinylMaterial: 'classic-black',
  tonearmFinish: 'anodized-pink',
  glowIntensity: 0.65,
  visualizerMode: 'ring-bars',
  showProgressRing: true,
  showMiniControls: false,
  showVinylParticles: true,
  opacity: 1.0,
  platterScale: 1.0,
  trackTilt: 0,
  spindleStyle: 'led-ring',
  badgeStyle: 'neon-border',
  userPresets: []
};

const VISUAL_DEFAULTS = {
  themeId: DEFAULT_SETTINGS.themeId,
  customAccent: DEFAULT_SETTINGS.customAccent,
  customSecondary: DEFAULT_SETTINGS.customSecondary,
  vinylMaterial: DEFAULT_SETTINGS.vinylMaterial,
  tonearmFinish: DEFAULT_SETTINGS.tonearmFinish,
  glowIntensity: DEFAULT_SETTINGS.glowIntensity,
  visualizerMode: DEFAULT_SETTINGS.visualizerMode,
  showProgressRing: DEFAULT_SETTINGS.showProgressRing,
  showMiniControls: DEFAULT_SETTINGS.showMiniControls,
  showVinylParticles: DEFAULT_SETTINGS.showVinylParticles,
  opacity: DEFAULT_SETTINGS.opacity,
  platterScale: DEFAULT_SETTINGS.platterScale,
  trackTilt: DEFAULT_SETTINGS.trackTilt,
  spindleStyle: DEFAULT_SETTINGS.spindleStyle,
  badgeStyle: DEFAULT_SETTINGS.badgeStyle,
  artMode: DEFAULT_SETTINGS.artMode,
  showTonearm: DEFAULT_SETTINGS.showTonearm,
  showTrackToast: DEFAULT_SETTINGS.showTrackToast,
  videoRotate: DEFAULT_SETTINGS.videoRotate
};

const ALLOWED_VISUAL_KEYS = new Set(Object.keys(VISUAL_DEFAULTS));
const ALLOWED_KEYS = new Set(Object.keys(DEFAULT_SETTINGS));

let cachedThemesMod = null;
function loadThemesSafe() {
  if (cachedThemesMod) return cachedThemesMod;
  try {
    const mod = require('./themes');
    if (mod && typeof mod === 'object') {
      cachedThemesMod = mod;
      return mod;
    }
  } catch {
    // themes.js may not be present yet; use safe inline fallbacks
  }
  return null;
}

function extractIdSet(source, fallbackList) {
  const out = new Set();
  if (Array.isArray(source)) {
    for (const item of source) {
      if (typeof item === 'string' && item.trim()) {
        out.add(item.trim());
      } else if (item && typeof item === 'object' && typeof item.id === 'string' && item.id.trim()) {
        out.add(item.id.trim());
      }
    }
  } else if (source && typeof source === 'object') {
    for (const key of Object.keys(source)) {
      if (!FORBIDDEN_KEYS.has(key) && key.trim()) {
        out.add(key.trim());
      }
    }
  }
  if (out.size === 0) {
    for (const id of fallbackList) out.add(id);
  }
  return out;
}

function getAllowlists() {
  const mod = loadThemesSafe();
  const enums = mod && isPlainObject(mod.CUSTOMIZER_ENUMS) ? mod.CUSTOMIZER_ENUMS : {};
  return {
    themeIds: extractIdSet(
      mod ? (mod.THEME_IDS || mod.THEMES || mod.THEME_MAP) : null,
      FALLBACK_THEME_IDS
    ),
    vinylMaterials: extractIdSet(
      enums.vinylMaterial || (mod && (mod.VINYL_MATERIALS || mod.VINYL_MATERIAL_IDS)),
      FALLBACK_VINYL_MATERIALS
    ),
    tonearmFinishes: extractIdSet(
      enums.tonearmFinish || (mod && (mod.TONEARM_FINISHES || mod.TONEARM_FINISH_IDS)),
      FALLBACK_TONEARM_FINISHES
    ),
    visualizerModes: extractIdSet(
      enums.visualizerMode || (mod && (mod.VISUALIZER_MODES || mod.VISUALIZER_MODE_IDS)),
      FALLBACK_VISUALIZER_MODES
    ),
    spindleStyles: extractIdSet(
      enums.spindleStyle || (mod && (mod.SPINDLE_STYLES || mod.SPINDLE_STYLE_IDS)),
      FALLBACK_SPINDLE_STYLES
    ),
    badgeStyles: extractIdSet(
      enums.badgeStyle || (mod && (mod.BADGE_STYLES || mod.BADGE_STYLE_IDS)),
      FALLBACK_BADGE_STYLES
    )
  };
}

function isPlainObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function sanitizeHex(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  const shortMatch = /^#([0-9a-fA-F]{3})$/.exec(trimmed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].toLowerCase();
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return fallback;
}

function clampFinite(value, min, max, fallback) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function sanitizePresetName(name) {
  if (typeof name !== 'string') return '';
  // Strip control characters and collapse whitespace
  return name.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 48);
}

function sanitizePresetId(id) {
  if (typeof id === 'string') {
    const clean = id.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    if (clean.length > 0) return clean;
  }
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `preset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function sanitizeUserPresets(list) {
  if (!Array.isArray(list)) return [];
  const seenIds = new Set();
  const result = [];

  for (const item of list) {
    if (result.length >= MAX_USER_PRESETS) break;
    if (!isPlainObject(item)) continue;

    const name = sanitizePresetName(item.name);
    if (!name) continue;

    let id = sanitizePresetId(item.id);
    if (seenIds.has(id)) {
      id = sanitizePresetId(null);
    }
    seenIds.add(id);

    let updatedAt = Date.now();
    if (typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) && item.updatedAt > 0) {
      updatedAt = Math.round(item.updatedAt);
    } else if (typeof item.updatedAt === 'string') {
      const parsed = Date.parse(item.updatedAt);
      if (Number.isFinite(parsed) && parsed > 0) updatedAt = parsed;
    }

    const rawConfig = isPlainObject(item.config) ? item.config : {};
    const config = sanitizePartial(rawConfig, { allowlist: ALLOWED_VISUAL_KEYS });

    result.push({ id, name, updatedAt, config });
  }

  return result;
}

function sanitizeValue(key, value, allowlists) {
  switch (key) {
    case 'x':
    case 'y':
      if (value === null) return { ok: true, value: null };
      if (typeof value === 'number' && Number.isFinite(value)) {
        return { ok: true, value: Math.round(value) };
      }
      return { ok: false };

    case 'size':
      if (typeof value !== 'number' || !Number.isFinite(value)) return { ok: false };
      return { ok: true, value: Math.round(clampFinite(value, 180, 680, DEFAULT_SETTINGS.size)) };

    case 'alwaysOnTop':
    case 'lockPageTitle':
    case 'pinned':
    case 'clickThroughLock':
    case 'obsCleanMode':
    case 'showTonearm':
    case 'showTrackToast':
    case 'videoRotate':
    case 'showProgressRing':
    case 'showMiniControls':
    case 'showVinylParticles':
      if (typeof value !== 'boolean') return { ok: false };
      return { ok: true, value };

    case 'layerMode':
      if (typeof value !== 'string' || !LAYER_MODES.includes(value)) return { ok: false };
      return { ok: true, value };

    case 'artMode':
      if (typeof value !== 'string' || !ART_MODES.includes(value)) return { ok: false };
      return { ok: true, value };

    case 'crackleLevel':
      if (typeof value !== 'number' || !Number.isFinite(value)) return { ok: false };
      return { ok: true, value: clampFinite(value, 0, 0.6, DEFAULT_SETTINGS.crackleLevel) };

    case 'scratchSensitivity':
      if (typeof value !== 'number' || !Number.isFinite(value)) return { ok: false };
      return { ok: true, value: clampFinite(value, 2, 45, DEFAULT_SETTINGS.scratchSensitivity) };

    case 'videoPath':
      if (value === null || value === '') return { ok: true, value: null };
      if (typeof value === 'string' && value.length <= 4096) {
        return { ok: true, value };
      }
      return { ok: false };

    case 'preferredAppId':
      if (value === null || value === '') return { ok: true, value: null };
      if (typeof value === 'string' && value.length <= 512) {
        return { ok: true, value };
      }
      return { ok: false };

    case 'language':
      if (typeof value === 'string' && isSupportedLanguage(value)) {
        return { ok: true, value };
      }
      return { ok: false };

    case 'themeId':
      if (typeof value === 'string' && allowlists.themeIds.has(value)) {
        return { ok: true, value };
      }
      return { ok: false };

    case 'customAccent': {
      const sanitized = sanitizeHex(value, null);
      return sanitized ? { ok: true, value: sanitized } : { ok: false };
    }

    case 'customSecondary': {
      const sanitized = sanitizeHex(value, null);
      return sanitized ? { ok: true, value: sanitized } : { ok: false };
    }

    case 'vinylMaterial':
      if (typeof value === 'string' && allowlists.vinylMaterials.has(value)) {
        return { ok: true, value };
      }
      return { ok: false };

    case 'tonearmFinish':
      if (typeof value === 'string' && allowlists.tonearmFinishes.has(value)) {
        return { ok: true, value };
      }
      return { ok: false };

    case 'visualizerMode':
      if (typeof value === 'string' && allowlists.visualizerModes.has(value)) {
        return { ok: true, value };
      }
      return { ok: false };

    case 'spindleStyle':
      if (typeof value === 'string' && allowlists.spindleStyles.has(value)) {
        return { ok: true, value };
      }
      return { ok: false };

    case 'badgeStyle':
      if (typeof value === 'string' && allowlists.badgeStyles.has(value)) {
        return { ok: true, value };
      }
      return { ok: false };

    case 'glowIntensity':
      if (typeof value !== 'number' || !Number.isFinite(value)) return { ok: false };
      return { ok: true, value: Number(clampFinite(value, 0, 1, DEFAULT_SETTINGS.glowIntensity).toFixed(3)) };

    case 'opacity':
      if (typeof value !== 'number' || !Number.isFinite(value)) return { ok: false };
      return { ok: true, value: Number(clampFinite(value, 0.25, 1.0, DEFAULT_SETTINGS.opacity).toFixed(3)) };

    case 'platterScale':
      if (typeof value !== 'number' || !Number.isFinite(value)) return { ok: false };
      return { ok: true, value: Number(clampFinite(value, 0.65, 1.35, DEFAULT_SETTINGS.platterScale).toFixed(3)) };

    case 'trackTilt':
      if (typeof value !== 'number' || !Number.isFinite(value)) return { ok: false };
      return { ok: true, value: Number(clampFinite(value, -15, 15, DEFAULT_SETTINGS.trackTilt).toFixed(2)) };

    case 'userPresets':
      if (!Array.isArray(value)) return { ok: false };
      return { ok: true, value: sanitizeUserPresets(value) };

    default:
      return { ok: false };
  }
}

/**
 * Pure, side-effect-free sanitizer for partial settings objects.
 * Never mutates input or writes to disk.
 */
function sanitizePartial(partial, options = {}) {
  const out = {};
  if (!isPlainObject(partial)) return out;

  const allowlist = options.allowlist instanceof Set ? options.allowlist : ALLOWED_KEYS;
  const allowlists = getAllowlists();

  for (const key of Object.keys(partial)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    if (!allowlist.has(key)) continue;
    if (!Object.prototype.hasOwnProperty.call(partial, key)) continue;

    const res = sanitizeValue(key, partial[key], allowlists);
    if (res.ok) {
      out[key] = res.value;
    }
  }

  return out;
}

class SettingsStore {
  constructor() {
    this.filePath = path.join(app.getPath('userData'), 'settings.json');
    this.data = { ...DEFAULT_SETTINGS, userPresets: [] };
    this._saveTimer = null;
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (isPlainObject(parsed)) {
          const clean = sanitizePartial(parsed, { allowlist: ALLOWED_KEYS });
          this.data = { ...DEFAULT_SETTINGS, ...clean };
          if (parsed.scratchSensitivity === 3.5) {
            this.data.scratchSensitivity = DEFAULT_SETTINGS.scratchSensitivity;
          }
          // NOTE: Negative y values are valid on multi-monitor setups above the primary display.
        }
      }
    } catch {
      this.data = { ...DEFAULT_SETTINGS, userPresets: [] };
    }
    this.sanitize();
  }

  sanitize() {
    const d = this.data;
    const allowlists = getAllowlists();

    d.x = typeof d.x === 'number' && Number.isFinite(d.x) ? Math.round(d.x) : null;
    d.y = typeof d.y === 'number' && Number.isFinite(d.y) ? Math.round(d.y) : null;
    d.size = Math.round(clampFinite(d.size, 180, 680, DEFAULT_SETTINGS.size));
    if (!ART_MODES.includes(d.artMode)) d.artMode = DEFAULT_SETTINGS.artMode;
    if (!LAYER_MODES.includes(d.layerMode)) d.layerMode = DEFAULT_SETTINGS.layerMode;
    d.crackleLevel = clampFinite(d.crackleLevel, 0, 0.6, DEFAULT_SETTINGS.crackleLevel);
    d.scratchSensitivity = clampFinite(d.scratchSensitivity, 2, 45, DEFAULT_SETTINGS.scratchSensitivity);
    d.alwaysOnTop = d.layerMode === 'top';
    d.lockPageTitle = Boolean(d.lockPageTitle);
    d.pinned = Boolean(d.pinned);
    d.clickThroughLock = Boolean(d.clickThroughLock);
    d.obsCleanMode = Boolean(d.obsCleanMode);
    d.showTonearm = Boolean(d.showTonearm);
    d.showTrackToast = Boolean(d.showTrackToast);
    d.videoRotate = Boolean(d.videoRotate);
    if (d.videoPath && typeof d.videoPath !== 'string') d.videoPath = null;
    if (d.preferredAppId && typeof d.preferredAppId !== 'string') d.preferredAppId = null;

    if (!isSupportedLanguage(d.language)) {
      let osLocale = 'en';
      try {
        osLocale = app.getLocale();
      } catch {}
      d.language = resolveLocale(osLocale);
    }

    if (typeof d.themeId !== 'string' || !allowlists.themeIds.has(d.themeId)) {
      d.themeId = allowlists.themeIds.has(DEFAULT_SETTINGS.themeId)
        ? DEFAULT_SETTINGS.themeId
        : Array.from(allowlists.themeIds)[0];
    }
    d.customAccent = sanitizeHex(d.customAccent, DEFAULT_SETTINGS.customAccent);
    d.customSecondary = sanitizeHex(d.customSecondary, DEFAULT_SETTINGS.customSecondary);
    if (typeof d.vinylMaterial !== 'string' || !allowlists.vinylMaterials.has(d.vinylMaterial)) {
      d.vinylMaterial = allowlists.vinylMaterials.has(DEFAULT_SETTINGS.vinylMaterial)
        ? DEFAULT_SETTINGS.vinylMaterial
        : Array.from(allowlists.vinylMaterials)[0];
    }
    if (typeof d.tonearmFinish !== 'string' || !allowlists.tonearmFinishes.has(d.tonearmFinish)) {
      d.tonearmFinish = allowlists.tonearmFinishes.has(DEFAULT_SETTINGS.tonearmFinish)
        ? DEFAULT_SETTINGS.tonearmFinish
        : Array.from(allowlists.tonearmFinishes)[0];
    }
    if (typeof d.visualizerMode !== 'string' || !allowlists.visualizerModes.has(d.visualizerMode)) {
      d.visualizerMode = allowlists.visualizerModes.has(DEFAULT_SETTINGS.visualizerMode)
        ? DEFAULT_SETTINGS.visualizerMode
        : Array.from(allowlists.visualizerModes)[0];
    }
    if (typeof d.spindleStyle !== 'string' || !allowlists.spindleStyles.has(d.spindleStyle)) {
      d.spindleStyle = allowlists.spindleStyles.has(DEFAULT_SETTINGS.spindleStyle)
        ? DEFAULT_SETTINGS.spindleStyle
        : Array.from(allowlists.spindleStyles)[0];
    }
    if (typeof d.badgeStyle !== 'string' || !allowlists.badgeStyles.has(d.badgeStyle)) {
      d.badgeStyle = allowlists.badgeStyles.has(DEFAULT_SETTINGS.badgeStyle)
        ? DEFAULT_SETTINGS.badgeStyle
        : Array.from(allowlists.badgeStyles)[0];
    }

    d.glowIntensity = Number(clampFinite(d.glowIntensity, 0, 1, DEFAULT_SETTINGS.glowIntensity).toFixed(3));
    d.showProgressRing = Boolean(d.showProgressRing);
    d.showMiniControls = Boolean(d.showMiniControls);
    d.showVinylParticles = Boolean(d.showVinylParticles);
    d.opacity = Number(clampFinite(d.opacity, 0.25, 1.0, DEFAULT_SETTINGS.opacity).toFixed(3));
    d.platterScale = Number(clampFinite(d.platterScale, 0.65, 1.35, DEFAULT_SETTINGS.platterScale).toFixed(3));
    d.trackTilt = Number(clampFinite(d.trackTilt, -15, 15, DEFAULT_SETTINGS.trackTilt).toFixed(2));
    d.userPresets = sanitizeUserPresets(d.userPresets);
  }

  getAll() {
    return {
      ...this.data,
      userPresets: this.data.userPresets.map((p) => ({
        id: p.id,
        name: p.name,
        updatedAt: p.updatedAt,
        config: { ...p.config }
      }))
    };
  }

  update(partial, options = {}) {
    if (!isPlainObject(partial)) return this.getAll();
    const allowlist = options.allowlist instanceof Set ? options.allowlist : ALLOWED_KEYS;
    const clean = sanitizePartial(partial, { allowlist });
    if (Object.keys(clean).length === 0) return this.getAll();

    this.data = { ...this.data, ...clean };
    this.sanitize();

    if (options.deferSave) {
      this.scheduleSave(typeof options.delayMs === 'number' ? options.delayMs : 150);
    } else {
      if (this._saveTimer) {
        clearTimeout(this._saveTimer);
        this._saveTimer = null;
      }
      this.save();
    }
    return this.getAll();
  }

  scheduleSave(delayMs = 150) {
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
    }
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null;
      this.save();
    }, delayMs);
    if (typeof this._saveTimer.unref === 'function') {
      this._saveTimer.unref();
    }
  }

  flushSave() {
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
      this.save();
    }
  }

  save() {
    const tmpPath = `${this.filePath}.tmp`;
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tmpPath, this.filePath);
    } catch {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {}
    }
  }
}

module.exports = {
  SettingsStore,
  DEFAULT_SETTINGS,
  VISUAL_DEFAULTS,
  ALLOWED_KEYS,
  ALLOWED_VISUAL_KEYS,
  MAX_USER_PRESETS,
  isPlainObject,
  sanitizeHex,
  clampFinite,
  sanitizePresetName,
  sanitizePresetId,
  sanitizeUserPresets,
  sanitizePartial,
  getAllowlists,
  loadThemesSafe,
  FALLBACK_THEME_IDS
};
