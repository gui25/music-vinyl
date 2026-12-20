#!/usr/bin/env node
'use strict';

/**
 * sync-themes.js
 *
 * Single-source-of-truth verifier and deterministic generator for renderer/themes.js
 * driven by electron/themes.js.
 *
 * Usage:
 *   node scripts/sync-themes.js --check
 *   node scripts/sync-themes.js --write [--dry-run] [--out <path>]
 *
 * Optional path overrides (for testing / CI):
 *   --electron <path>   Defaults to electron/themes.js
 *   --renderer <path>   Defaults to renderer/themes.js
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_ELECTRON_PATH = path.join(ROOT_DIR, 'electron', 'themes.js');
const DEFAULT_RENDERER_PATH = path.join(ROOT_DIR, 'renderer', 'themes.js');

const IDENTIFIER_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

// ── CLI Argument Parsing ─────────────────────────────────────────────────────

function parseArgs(argv) {
  const opts = {
    mode: null,
    dryRun: false,
    electronPath: DEFAULT_ELECTRON_PATH,
    rendererPath: DEFAULT_RENDERER_PATH,
    outPath: null,
    help: false
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--check') {
      opts.mode = 'check';
    } else if (arg === '--write') {
      opts.mode = 'write';
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--electron' && i + 1 < argv.length) {
      opts.electronPath = path.resolve(argv[++i]);
    } else if (arg === '--renderer' && i + 1 < argv.length) {
      opts.rendererPath = path.resolve(argv[++i]);
    } else if (arg === '--out' && i + 1 < argv.length) {
      opts.outPath = path.resolve(argv[++i]);
    } else if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (!opts.mode && !opts.help) {
    opts.mode = 'check';
  }
  if (!opts.outPath) {
    opts.outPath = opts.rendererPath;
  }

  return opts;
}

// ── Loaders ──────────────────────────────────────────────────────────────────

function loadElectronThemes(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing electron themes file: ${filePath}`);
  }
  const resolved = path.resolve(filePath);
  delete require.cache[resolved];
  const mod = require(resolved);

  if (!mod || !Array.isArray(mod.THEMES) || mod.THEMES.length === 0) {
    throw new Error(`electron/themes.js must export a non-empty THEMES array (${filePath})`);
  }
  if (!mod.CUSTOMIZER_ENUMS || typeof mod.CUSTOMIZER_ENUMS !== 'object') {
    throw new Error(`electron/themes.js must export CUSTOMIZER_ENUMS (${filePath})`);
  }
  if (!Array.isArray(mod.THEME_IDS)) {
    throw new Error(`electron/themes.js must export THEME_IDS (${filePath})`);
  }
  if (typeof mod.getThemeById !== 'function') {
    throw new Error(`electron/themes.js must export getThemeById() (${filePath})`);
  }
  if (typeof mod.getThemeDefaults !== 'function') {
    throw new Error(`electron/themes.js must export getThemeDefaults() (${filePath})`);
  }

  return mod;
}

function evalRendererThemesCode(code, filename) {
  const win = {};
  const sandbox = {
    window: win,
    console,
    Math,
    Number,
    Boolean,
    String,
    Array,
    Object,
    Map,
    Set,
    JSON,
    parseInt,
    parseFloat,
    isNaN,
    isFinite
  };
  const context = vm.createContext(sandbox);
  const script = new vm.Script(code, { filename });
  script.runInContext(context, { timeout: 5000 });
  return win;
}

function loadRendererThemes(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing renderer themes file: ${filePath}`);
  }
  const code = fs.readFileSync(filePath, 'utf8');
  return { code, win: evalRendererThemesCode(code, filePath) };
}

// ── Deterministic JS Literal Serializer ──────────────────────────────────────

function escapeSingleQuotedString(str) {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function formatKey(key) {
  return IDENTIFIER_RE.test(key) ? key : `'${escapeSingleQuotedString(key)}'`;
}

function isPrimitive(val) {
  return val === null || (typeof val !== 'object' && typeof val !== 'function');
}

function formatPrimitive(val) {
  if (typeof val === 'string') return `'${escapeSingleQuotedString(val)}'`;
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) throw new Error(`Cannot serialize non-finite number: ${val}`);
    return Object.is(val, -0) ? '0' : String(val);
  }
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (val === null) return 'null';
  if (val === undefined) return 'undefined';
  throw new Error(`Unsupported primitive value: ${typeof val}`);
}

function formatValue(val, indentLevel, options = {}) {
  const indent = '  '.repeat(indentLevel);
  const nextIndent = '  '.repeat(indentLevel + 1);

  if (isPrimitive(val)) {
    return formatPrimitive(val);
  }

  if (Array.isArray(val)) {
    if (val.length === 0) return '[]';
    const allPrimitives = val.every(isPrimitive);
    if (allPrimitives && !options.multilineArrays) {
      return `[${val.map(formatPrimitive).join(', ')}]`;
    }
    const items = val.map((item) => `${nextIndent}${formatValue(item, indentLevel + 1, options)}`);
    return `[\n${items.join(',\n')}\n${indent}]`;
  }

  const keys = Object.keys(val);
  if (keys.length === 0) return '{}';
  const entries = keys.map(
    (k) => `${nextIndent}${formatKey(k)}: ${formatValue(val[k], indentLevel + 1, options)}`
  );
  return `{\n${entries.join(',\n')}\n${indent}}`;
}

function formatCustomizerEnums(enums) {
  const entries = Object.keys(enums).map((key) => {
    const arr = enums[key];
    const items = arr.map((v) => `      ${formatPrimitive(v)}`).join(',\n');
    return `    ${formatKey(key)}: Object.freeze([\n${items}\n    ])`;
  });
  return `  const CUSTOMIZER_ENUMS = Object.freeze({\n${entries.join(',\n')}\n  });`;
}

function formatThemesArray(themes) {
  const lines = [];
  let prevGroup = null;

  for (let i = 0; i < themes.length; i++) {
    const theme = themes[i];
    if (theme.group && theme.group !== prevGroup) {
      const label = `── Group: '${theme.group}' `;
      const pad = Math.max(2, 71 - label.length);
      lines.push(`    // ${label}${'─'.repeat(pad)}`);
      prevGroup = theme.group;
    }
    const suffix = i < themes.length - 1 ? ',' : '';
    lines.push(`    ${formatValue(theme, 2)}${suffix}`);
  }

  return `  const VINYL_THEMES = Object.freeze([\n${lines.join('\n')}\n  ]);`;
}

// ── Renderer Bundle Generator ────────────────────────────────────────────────

const RESOLVER_RUNTIME = `  const THEME_MAP = new Map(VINYL_THEMES.map((t) => [t.id, t]));

  function parseHex(hex) {
    if (typeof hex !== 'string') return null;
    const clean = hex.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(clean)) {
      return [
        parseInt(clean[0] + clean[0], 16),
        parseInt(clean[1] + clean[1], 16),
        parseInt(clean[2] + clean[2], 16)
      ];
    }
    if (/^[0-9a-fA-F]{6}$/.test(clean)) {
      return [
        parseInt(clean.slice(0, 2), 16),
        parseInt(clean.slice(2, 4), 16),
        parseInt(clean.slice(4, 6), 16)
      ];
    }
    return null;
  }

  function rgbToHex(rgb) {
    const toByte = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return \`#\${toByte(rgb[0])}\${toByte(rgb[1])}\${toByte(rgb[2])}\`;
  }

  function rgba(rgb, alpha) {
    const r = Math.max(0, Math.min(255, Math.round(rgb[0])));
    const g = Math.max(0, Math.min(255, Math.round(rgb[1])));
    const b = Math.max(0, Math.min(255, Math.round(rgb[2])));
    const a = Math.max(0, Math.min(1, Number(alpha)));
    return \`rgba(\${r}, \${g}, \${b}, \${a.toFixed(2)})\`;
  }

  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }

  function cloneTheme(src) {
    return {
      id: src.id,
      name: src.name,
      group: src.group,
      accentPolicy: src.accentPolicy,
      accentRgb: src.accentRgb.slice(),
      secondaryRgb: src.secondaryRgb.slice(),
      previewColors: src.previewColors.slice(),
      ambient: {
        backdropGlow: src.ambient.backdropGlow,
        shadow: src.ambient.shadow,
        particles: src.ambient.particles
      },
      platter: {
        showChassisRim: Boolean(src.platter.showChassisRim),
        rimStyle: src.platter.rimStyle,
        rimColors: src.platter.rimColors.slice(),
        glowRing: src.platter.glowRing
      },
      visualizer: {
        enabled: Boolean(src.visualizer.enabled),
        style: src.visualizer.style,
        segments: src.visualizer.segments,
        innerOffset: src.visualizer.innerOffset,
        maxLen: src.visualizer.maxLen,
        colorStart: src.visualizer.colorStart,
        colorEnd: src.visualizer.colorEnd,
        peakColor: src.visualizer.peakColor
      },
      progressArc: {
        enabled: Boolean(src.progressArc.enabled),
        radiusOffset: src.progressArc.radiusOffset,
        width: src.progressArc.width,
        trackColor: src.progressArc.trackColor,
        fillStart: src.progressArc.fillStart,
        fillEnd: src.progressArc.fillEnd,
        headDotColor: src.progressArc.headDotColor
      },
      vinyl: {
        style: src.vinyl.style,
        baseColor: src.vinyl.baseColor,
        secondaryColor: src.vinyl.secondaryColor,
        splatterColors: src.vinyl.splatterColors.slice(),
        opacity: src.vinyl.opacity,
        grooveDarkAlpha: src.vinyl.grooveDarkAlpha,
        grooveLightAlpha: src.vinyl.grooveLightAlpha,
        iridescence: src.vinyl.iridescence,
        sheenOpacity: src.vinyl.sheenOpacity,
        edgeRingColor: src.vinyl.edgeRingColor,
        labelStyle: src.vinyl.labelStyle,
        labelColors: src.vinyl.labelColors.slice(),
        labelTextColor: src.vinyl.labelTextColor,
        labelSubColor: src.vinyl.labelSubColor,
        wowWobble: src.vinyl.wowWobble
      },
      tonearm: {
        finish: src.tonearm.finish,
        podColors: src.tonearm.podColors.slice(),
        podBorder: src.tonearm.podBorder,
        armColor: src.tonearm.armColor,
        armHighlight: src.tonearm.armHighlight,
        counterweightColor: src.tonearm.counterweightColor,
        headshellColor: src.tonearm.headshellColor,
        headshellBorder: src.tonearm.headshellBorder,
        fingerLiftColor: src.tonearm.fingerLiftColor,
        cueLeverColor: src.tonearm.cueLeverColor,
        gimbalColor: src.tonearm.gimbalColor,
        screwColor: src.tonearm.screwColor,
        needleGlow: src.tonearm.needleGlow
      },
      spindle: {
        style: src.spindle.style,
        holeColor: src.spindle.holeColor,
        pinColors: src.spindle.pinColors.slice(),
        ringColor: src.spindle.ringColor
      },
      switch: {
        bezelColors: src.switch.bezelColors.slice(),
        dialColors: src.switch.dialColors.slice(),
        bladeColor: src.switch.bladeColor,
        ridgeColors: src.switch.ridgeColors.slice(),
        pipFreeColor: src.switch.pipFreeColor,
        pipWindowColor: src.switch.pipWindowColor,
        pipWallpaperColor: src.switch.pipWallpaperColor
      },
      ui: {
        badgeBg: src.ui.badgeBg,
        badgeBorder: src.ui.badgeBorder,
        badgeText: src.ui.badgeText,
        badgeSub: src.ui.badgeSub,
        accentHex: src.ui.accentHex,
        secondaryHex: src.ui.secondaryHex,
        badgeStyle: src.ui.badgeStyle
      }
    };
  }

  function applyVinylMaterialOverride(resolved, material) {
    resolved.vinyl.style = material;
    switch (material) {
      case 'classic-black':
        resolved.vinyl.baseColor = '#0b0b0e';
        resolved.vinyl.secondaryColor = '#191a1f';
        resolved.vinyl.opacity = 1;
        resolved.vinyl.grooveDarkAlpha = 0.56;
        resolved.vinyl.grooveLightAlpha = 0.16;
        resolved.vinyl.iridescence = 0.08;
        resolved.vinyl.sheenOpacity = 0.34;
        break;
      case 'translucent-smoke':
        resolved.vinyl.opacity = 0.82;
        resolved.vinyl.grooveDarkAlpha = 0.42;
        resolved.vinyl.grooveLightAlpha = 0.24;
        resolved.vinyl.iridescence = Math.max(resolved.vinyl.iridescence, 0.24);
        resolved.vinyl.sheenOpacity = 0.38;
        break;
      case 'clear-crystal':
        resolved.vinyl.opacity = 0.58;
        resolved.vinyl.grooveDarkAlpha = 0.26;
        resolved.vinyl.grooveLightAlpha = 0.36;
        resolved.vinyl.iridescence = Math.max(resolved.vinyl.iridescence, 0.44);
        resolved.vinyl.sheenOpacity = 0.48;
        break;
      case 'marble-swirl':
        resolved.vinyl.opacity = 0.92;
        resolved.vinyl.grooveDarkAlpha = 0.44;
        resolved.vinyl.grooveLightAlpha = 0.22;
        resolved.vinyl.iridescence = Math.max(resolved.vinyl.iridescence, 0.28);
        resolved.vinyl.sheenOpacity = 0.36;
        if (resolved.vinyl.splatterColors.length === 0) {
          resolved.vinyl.splatterColors = [
            resolved.ui.accentHex,
            resolved.ui.secondaryHex,
            resolved.vinyl.secondaryColor
          ];
        }
        break;
      case 'gold-foil':
        resolved.vinyl.opacity = 0.96;
        resolved.vinyl.grooveDarkAlpha = 0.38;
        resolved.vinyl.grooveLightAlpha = 0.26;
        resolved.vinyl.iridescence = 0.26;
        resolved.vinyl.sheenOpacity = 0.46;
        resolved.vinyl.edgeRingColor = 'rgba(255, 197, 33, 0.56)';
        break;
      case 'holographic':
        resolved.vinyl.opacity = 0.92;
        resolved.vinyl.grooveDarkAlpha = 0.34;
        resolved.vinyl.grooveLightAlpha = 0.3;
        resolved.vinyl.iridescence = 0.9;
        resolved.vinyl.sheenOpacity = 0.54;
        break;
      case 'neon-splatter':
        resolved.vinyl.opacity = 0.94;
        resolved.vinyl.grooveDarkAlpha = 0.48;
        resolved.vinyl.grooveLightAlpha = 0.2;
        resolved.vinyl.iridescence = Math.max(resolved.vinyl.iridescence, 0.34);
        resolved.vinyl.sheenOpacity = 0.34;
        if (resolved.vinyl.splatterColors.length === 0) {
          resolved.vinyl.splatterColors = [
            resolved.ui.accentHex,
            resolved.ui.secondaryHex,
            '#fffefe'
          ];
        }
        break;
      case 'matte-obsidian':
        resolved.vinyl.baseColor = '#0c0c10';
        resolved.vinyl.secondaryColor = '#14151a';
        resolved.vinyl.opacity = 1;
        resolved.vinyl.grooveDarkAlpha = 0.62;
        resolved.vinyl.grooveLightAlpha = 0.08;
        resolved.vinyl.iridescence = 0.02;
        resolved.vinyl.sheenOpacity = 0.12;
        break;
    }
  }

  function applyTonearmFinishOverride(resolved, finish) {
    const accent = resolved.accentRgb;
    const secondary = resolved.secondaryRgb;
    const accentHex = resolved.ui.accentHex;
    const secondaryHex = resolved.ui.secondaryHex;

    const presets = {
      'chrome': {
        podColors: ['#4a4d55', '#1d1e24', '#0b0b0e'],
        podBorder: 'rgba(255, 255, 255, 0.26)',
        armColor: '#cfd3dc',
        armHighlight: 'rgba(255, 255, 255, 0.72)',
        counterweightColor: '#2a2d35',
        headshellColor: '#1b1d22',
        headshellBorder: 'rgba(255, 255, 255, 0.32)',
        fingerLiftColor: 'rgba(235, 238, 244, 0.82)',
        cueLeverColor: 'rgba(200, 204, 214, 0.72)',
        gimbalColor: '#4a4e57',
        screwColor: '#d9dde6',
        needleGlow: rgba(accent, 0.94)
      },
      'brushed-gold': {
        podColors: ['#6e5324', '#30210b', '#140e05'],
        podBorder: 'rgba(255, 197, 33, 0.48)',
        armColor: '#e4b84d',
        armHighlight: 'rgba(255, 248, 224, 0.66)',
        counterweightColor: '#3a2912',
        headshellColor: '#211709',
        headshellBorder: 'rgba(255, 197, 33, 0.56)',
        fingerLiftColor: 'rgba(255, 226, 148, 0.9)',
        cueLeverColor: 'rgba(228, 184, 77, 0.8)',
        gimbalColor: '#a67b2e',
        screwColor: '#fff0c2',
        needleGlow: 'rgba(255, 197, 33, 0.96)'
      },
      'matte-black': {
        podColors: ['#2c2d33', '#16171b', '#09090b'],
        podBorder: rgba(accent, 0.46),
        armColor: '#18191d',
        armHighlight: rgba(accent, 0.52),
        counterweightColor: '#121317',
        headshellColor: '#101114',
        headshellBorder: rgba(accent, 0.58),
        fingerLiftColor: rgba(secondary, 0.82),
        cueLeverColor: rgba(accent, 0.76),
        gimbalColor: '#24262c',
        screwColor: accentHex,
        needleGlow: rgba(accent, 0.98)
      },
      'rose-gold': {
        podColors: ['#f0c8ba', '#b88373', '#4f322c'],
        podBorder: 'rgba(244, 196, 180, 0.48)',
        armColor: '#e0a998',
        armHighlight: 'rgba(255, 244, 240, 0.7)',
        counterweightColor: '#69433a',
        headshellColor: '#3f2622',
        headshellBorder: 'rgba(240, 196, 182, 0.5)',
        fingerLiftColor: 'rgba(253, 232, 239, 0.9)',
        cueLeverColor: 'rgba(244, 168, 192, 0.78)',
        gimbalColor: '#b88373',
        screwColor: '#fde8ef',
        needleGlow: 'rgba(255, 198, 218, 0.95)'
      },
      'titanium': {
        podColors: ['#c8d3da', '#6e7c85', '#273138'],
        podBorder: 'rgba(218, 232, 240, 0.42)',
        armColor: '#a6b5bf',
        armHighlight: 'rgba(242, 248, 252, 0.72)',
        counterweightColor: '#3f4c54',
        headshellColor: '#232c33',
        headshellBorder: 'rgba(182, 206, 222, 0.48)',
        fingerLiftColor: 'rgba(232, 242, 248, 0.85)',
        cueLeverColor: 'rgba(166, 181, 191, 0.76)',
        gimbalColor: '#677782',
        screwColor: '#e4eef5',
        needleGlow: rgba(accent, 0.95)
      },
      'neon-edge': {
        podColors: ['#2a1838', '#140b1d', '#09040e'],
        podBorder: rgba(accent, 0.82),
        armColor: '#191420',
        armHighlight: rgba(accent, 0.92),
        counterweightColor: '#120d18',
        headshellColor: '#100c16',
        headshellBorder: rgba(secondary, 0.88),
        fingerLiftColor: secondaryHex,
        cueLeverColor: accentHex,
        gimbalColor: '#261836',
        screwColor: secondaryHex,
        needleGlow: rgba(accent, 1)
      },
      'anodized-pink': {
        podColors: ['#4a124e', '#260236', '#1e002e'],
        podBorder: 'rgba(255, 86, 143, 0.5)',
        armColor: '#d14198',
        armHighlight: 'rgba(255, 254, 254, 0.58)',
        counterweightColor: '#260236',
        headshellColor: '#1e002e',
        headshellBorder: 'rgba(234, 2, 123, 0.6)',
        fingerLiftColor: 'rgba(255, 161, 33, 0.86)',
        cueLeverColor: 'rgba(255, 86, 143, 0.8)',
        gimbalColor: '#ea027b',
        screwColor: '#ffa121',
        needleGlow: 'rgba(255, 86, 143, 0.98)'
      },
      'anodized-cyan': {
        podColors: ['#1b485b', '#0b2236', '#050219'],
        podBorder: 'rgba(80, 185, 222, 0.5)',
        armColor: '#50b9de',
        armHighlight: 'rgba(255, 254, 254, 0.6)',
        counterweightColor: '#0d2233',
        headshellColor: '#050219',
        headshellBorder: 'rgba(80, 185, 222, 0.58)',
        fingerLiftColor: 'rgba(225, 65, 126, 0.88)',
        cueLeverColor: 'rgba(36, 151, 139, 0.82)',
        gimbalColor: '#24978b',
        screwColor: '#79b7cc',
        needleGlow: 'rgba(80, 185, 222, 0.98)'
      }
    };

    const chosen = presets[finish];
    if (!chosen) return;
    resolved.tonearm = {
      finish,
      ...chosen,
      podColors: chosen.podColors.slice()
    };
  }

  function applySpindleStyleOverride(resolved, style) {
    const accent = resolved.accentRgb;
    resolved.spindle.style = style;
    switch (style) {
      case 'classic-chrome':
        resolved.spindle.holeColor = '#09090b';
        resolved.spindle.pinColors = ['#f0f1f4', '#8c9099', '#32343a'];
        resolved.spindle.ringColor = 'rgba(255, 255, 255, 0.28)';
        break;
      case 'gold-cap':
        resolved.spindle.holeColor = '#140f08';
        resolved.spindle.pinColors = ['#fff5d6', '#ffc521', '#7d4d15'];
        resolved.spindle.ringColor = 'rgba(255, 197, 33, 0.72)';
        break;
      case 'minimal-dot':
        resolved.spindle.holeColor = '#0d0d11';
        resolved.spindle.pinColors = ['#fffefe', resolved.ui.accentHex, '#18191e'];
        resolved.spindle.ringColor = rgba(accent, 0.42);
        break;
      case 'led-ring':
        resolved.spindle.holeColor = '#0b0912';
        resolved.spindle.pinColors = ['#fffefe', resolved.ui.accentHex, '#1e002e'];
        resolved.spindle.ringColor = rgba(accent, 0.88);
        break;
      case 'vinyl-core':
        resolved.spindle.holeColor = resolved.vinyl.baseColor;
        resolved.spindle.pinColors = [resolved.vinyl.secondaryColor, resolved.vinyl.baseColor, '#09090b'];
        resolved.spindle.ringColor = resolved.vinyl.edgeRingColor;
        break;
      case 'diamond':
        resolved.spindle.holeColor = '#180522';
        resolved.spindle.pinColors = ['#fffefe', resolved.ui.secondaryHex, resolved.ui.accentHex];
        resolved.spindle.ringColor = rgba(resolved.secondaryRgb, 0.85);
        break;
    }
  }

  function resolveVinylTheme(themeId, settingsOverrides) {
    const overrides = settingsOverrides && typeof settingsOverrides === 'object' ? settingsOverrides : {};
    const isCustom = themeId === 'custom';
    const base = THEME_MAP.get(themeId) || THEME_MAP.get(DEFAULT_THEME_ID);
    const resolved = cloneTheme(base);

    if (isCustom) {
      resolved.id = 'custom';
      resolved.name = 'Custom';
      resolved.group = 'custom';
    }

    // Accent policy
    if (overrides.accentPolicy === 'theme' || overrides.accentPolicy === 'album' || overrides.accentPolicy === 'blend') {
      resolved.accentPolicy = overrides.accentPolicy;
    }

    // Accent / secondary color overrides
    const accentHexOverride = overrides.accentHex || overrides.customAccentHex;
    const parsedAccent = parseHex(accentHexOverride);
    if (parsedAccent) {
      resolved.accentRgb = parsedAccent;
      resolved.ui.accentHex = rgbToHex(parsedAccent);
      resolved.ambient.backdropGlow = rgba(parsedAccent, 0.26);
      resolved.platter.glowRing = rgba(parsedAccent, 0.4);
      resolved.visualizer.colorEnd = resolved.ui.accentHex;
      resolved.progressArc.fillEnd = resolved.ui.accentHex;
      resolved.vinyl.edgeRingColor = rgba(parsedAccent, 0.5);
      resolved.ui.badgeBorder = rgba(parsedAccent, 0.52);
      resolved.previewColors[2] = resolved.ui.accentHex;
    }

    const secondaryHexOverride = overrides.secondaryHex || overrides.customSecondaryHex;
    const parsedSecondary = parseHex(secondaryHexOverride);
    if (parsedSecondary) {
      resolved.secondaryRgb = parsedSecondary;
      resolved.ui.secondaryHex = rgbToHex(parsedSecondary);
      resolved.visualizer.peakColor = resolved.ui.secondaryHex;
      resolved.progressArc.fillStart = resolved.ui.secondaryHex;
      resolved.ui.badgeSub = rgba(parsedSecondary, 0.9);
      resolved.previewColors[3] = resolved.ui.secondaryHex;
    }

    // Vinyl material override
    if (overrides.vinylMaterial && CUSTOMIZER_ENUMS.vinylMaterial.includes(overrides.vinylMaterial)) {
      applyVinylMaterialOverride(resolved, overrides.vinylMaterial);
    }

    // Tonearm finish override
    if (overrides.tonearmFinish && CUSTOMIZER_ENUMS.tonearmFinish.includes(overrides.tonearmFinish)) {
      applyTonearmFinishOverride(resolved, overrides.tonearmFinish);
    }

    // Visualizer overrides
    if (overrides.visualizerMode && CUSTOMIZER_ENUMS.visualizerMode.includes(overrides.visualizerMode)) {
      const mode = overrides.visualizerMode;
      resolved.visualizer.style = mode;
      resolved.visualizer.enabled = mode !== 'off';
      if (mode === 'vu-arc') resolved.visualizer.segments = 36;
      else if (mode === 'waveform') resolved.visualizer.segments = 84;
      else if (mode === 'radial-dots') resolved.visualizer.segments = 60;
      else if (mode === 'ring-bars') resolved.visualizer.segments = 72;
      else if (mode === 'pulse-halo') resolved.visualizer.segments = 64;
    }
    if (typeof overrides.visualizerEnabled === 'boolean') {
      resolved.visualizer.enabled = overrides.visualizerEnabled;
      if (!overrides.visualizerEnabled) {
        resolved.visualizer.style = 'off';
      }
    }
    if (typeof overrides.visualizerIntensity === 'number' && Number.isFinite(overrides.visualizerIntensity)) {
      resolved.visualizer.maxLen = Math.round(resolved.visualizer.maxLen * clamp(overrides.visualizerIntensity, 0.2, 2.0));
    }

    // Spindle override
    if (overrides.spindleStyle && CUSTOMIZER_ENUMS.spindleStyle.includes(overrides.spindleStyle)) {
      applySpindleStyleOverride(resolved, overrides.spindleStyle);
    }

    // Badge style override
    if (overrides.badgeStyle && CUSTOMIZER_ENUMS.badgeStyle.includes(overrides.badgeStyle)) {
      resolved.ui.badgeStyle = overrides.badgeStyle;
    }

    // Progress arc override
    if (typeof overrides.progressArcEnabled === 'boolean') {
      resolved.progressArc.enabled = overrides.progressArcEnabled;
    } else if (typeof overrides.showProgressArc === 'boolean') {
      resolved.progressArc.enabled = overrides.showProgressArc;
    }

    // Platter chassis rim override
    if (typeof overrides.showChassisRim === 'boolean') {
      resolved.platter.showChassisRim = overrides.showChassisRim;
    }

    // Ambient particles & backdrop glow overrides
    if (overrides.ambientParticles === false || overrides.particles === false) {
      resolved.ambient.particles = 'none';
    } else if (typeof overrides.ambientParticles === 'string') {
      resolved.ambient.particles = overrides.ambientParticles;
    } else if (typeof overrides.particles === 'string') {
      resolved.ambient.particles = overrides.particles;
    } else if (overrides.ambientParticles === true && resolved.ambient.particles === 'none') {
      resolved.ambient.particles = 'sparkle';
    }

    if (overrides.backdropGlow === false) {
      resolved.ambient.backdropGlow = 'rgba(0, 0, 0, 0)';
    } else if (typeof overrides.backdropGlow === 'string' && overrides.backdropGlow.trim()) {
      resolved.ambient.backdropGlow = overrides.backdropGlow.trim();
    }

    // Analog wow wobble override
    if (typeof overrides.wowWobble === 'number' && Number.isFinite(overrides.wowWobble)) {
      resolved.vinyl.wowWobble = clamp(overrides.wowWobble, 0, 0.02);
    }

    return resolved;
  }

  window.VINYL_THEMES = VINYL_THEMES;
  window.VINYL_THEME_ENUMS = CUSTOMIZER_ENUMS;
  window.resolveVinylTheme = resolveVinylTheme;
})();
`;

function generateRendererThemesCode(electronMod) {
  const defaultTheme = electronMod.THEMES.find((t) => t.isDefault) || electronMod.THEMES[0];
  const defaultThemeId = defaultTheme.id;

  const sections = [
    '(function () {',
    "  'use strict';",
    '',
    formatCustomizerEnums(electronMod.CUSTOMIZER_ENUMS),
    '',
    `  const DEFAULT_THEME_ID = ${formatPrimitive(defaultThemeId)};`,
    '',
    formatThemesArray(electronMod.THEMES),
    '',
    RESOLVER_RUNTIME.trimEnd(),
    ''
  ];

  return sections.join('\n');
}

// ── Deep Diff Helpers ────────────────────────────────────────────────────────

function formatShortValue(val) {
  if (typeof val === 'string') return JSON.stringify(val);
  if (typeof val === 'number' || typeof val === 'boolean' || val === null || val === undefined) {
    return String(val);
  }
  if (Array.isArray(val)) return `Array(${val.length})`;
  return `Object(${Object.keys(val).join(',')})`;
}

function deepDiff(a, b, pathPrefix, diffs, labels = { a: 'electron', b: 'renderer' }) {
  if (Object.is(a, b)) return;

  const typeA = a === null ? 'null' : Array.isArray(a) ? 'array' : typeof a;
  const typeB = b === null ? 'null' : Array.isArray(b) ? 'array' : typeof b;

  if (typeA !== typeB) {
    diffs.push(`${pathPrefix}: type ${labels.a}=${typeA}(${formatShortValue(a)}) !== ${labels.b}=${typeB}(${formatShortValue(b)})`);
    return;
  }

  if (typeA !== 'object' && typeA !== 'array') {
    diffs.push(`${pathPrefix}: ${labels.a}=${formatShortValue(a)} !== ${labels.b}=${formatShortValue(b)}`);
    return;
  }

  if (typeA === 'array') {
    if (a.length !== b.length) {
      diffs.push(`${pathPrefix}.length: ${labels.a}=${a.length} !== ${labels.b}=${b.length}`);
    }
    const maxLen = Math.max(a.length, b.length);
    for (let i = 0; i < maxLen; i++) {
      if (i >= a.length) {
        diffs.push(`${pathPrefix}[${i}]: missing in ${labels.a}, ${labels.b}=${formatShortValue(b[i])}`);
      } else if (i >= b.length) {
        diffs.push(`${pathPrefix}[${i}]: ${labels.a}=${formatShortValue(a[i])}, missing in ${labels.b}`);
      } else {
        const label = a[i] && typeof a[i] === 'object' && a[i].id ? `(${a[i].id})` : '';
        deepDiff(a[i], b[i], `${pathPrefix}[${i}]${label}`, diffs, labels);
      }
    }
    return;
  }

  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  const setA = new Set(keysA);
  const setB = new Set(keysB);

  for (const k of keysA) {
    if (!setB.has(k)) {
      diffs.push(`${pathPrefix}.${k}: present in ${labels.a} (${formatShortValue(a[k])}), missing in ${labels.b}`);
    } else {
      deepDiff(a[k], b[k], `${pathPrefix}.${k}`, diffs, labels);
    }
  }
  for (const k of keysB) {
    if (!setA.has(k)) {
      diffs.push(`${pathPrefix}.${k}: missing in ${labels.a}, present in ${labels.b} (${formatShortValue(b[k])})`);
    }
  }

  if (keysA.length === keysB.length && keysA.every((k) => setB.has(k))) {
    for (let i = 0; i < keysA.length; i++) {
      if (keysA[i] !== keysB[i]) {
        diffs.push(`${pathPrefix}.__keyOrder[${i}]: ${labels.a}=${keysA[i]} !== ${labels.b}=${keysB[i]}`);
        break;
      }
    }
  }
}

// ── Parity Verification ──────────────────────────────────────────────────────

function buildOverrideCases(enums) {
  const cases = [
    { label: 'none', overrides: undefined },
    { label: 'empty', overrides: {} },
    { label: 'accentPolicy=album', overrides: { accentPolicy: 'album' } },
    { label: 'accentPolicy=blend', overrides: { accentPolicy: 'blend' } },
    { label: 'accentPolicy=theme', overrides: { accentPolicy: 'theme' } },
    { label: 'accentPolicy=invalid', overrides: { accentPolicy: 'invalid' } },
    { label: 'accentHex=#ff3366', overrides: { accentHex: '#ff3366' } },
    { label: 'customAccentHex=#39f', overrides: { customAccentHex: '#39f' } },
    { label: 'secondaryHex=#00ffcc', overrides: { secondaryHex: '#00ffcc' } },
    { label: 'customSecondaryHex=#fa0', overrides: { customSecondaryHex: '#fa0' } },
    { label: 'invalidHex', overrides: { accentHex: 'not-a-color', secondaryHex: '#12345' } },
    { label: 'visualizerEnabled=false', overrides: { visualizerEnabled: false } },
    { label: 'visualizerEnabled=true', overrides: { visualizerEnabled: true } },
    { label: 'visualizerIntensity=0.5', overrides: { visualizerIntensity: 0.5 } },
    { label: 'visualizerIntensity=1.5', overrides: { visualizerIntensity: 1.5 } },
    { label: 'visualizerIntensity=9(clamp)', overrides: { visualizerIntensity: 9 } },
    { label: 'progressArcEnabled=false', overrides: { progressArcEnabled: false } },
    { label: 'showProgressArc=false', overrides: { showProgressArc: false } },
    { label: 'showChassisRim=false', overrides: { showChassisRim: false } },
    { label: 'showChassisRim=true', overrides: { showChassisRim: true } },
    { label: 'ambientParticles=false', overrides: { ambientParticles: false } },
    { label: 'ambientParticles=true', overrides: { ambientParticles: true } },
    { label: 'ambientParticles=frost', overrides: { ambientParticles: 'frost' } },
    { label: 'particles=false', overrides: { particles: false } },
    { label: 'particles=embers', overrides: { particles: 'embers' } },
    { label: 'backdropGlow=false', overrides: { backdropGlow: false } },
    { label: 'backdropGlow=rgba', overrides: { backdropGlow: 'rgba(12, 34, 56, 0.5)' } },
    { label: 'wowWobble=0.005', overrides: { wowWobble: 0.005 } },
    { label: 'wowWobble=0.5(clamp)', overrides: { wowWobble: 0.5 } },
    { label: 'wowWobble=-1(clamp)', overrides: { wowWobble: -1 } }
  ];

  for (const m of enums.vinylMaterial || []) {
    cases.push({ label: `vinylMaterial=${m}`, overrides: { vinylMaterial: m } });
  }
  for (const f of enums.tonearmFinish || []) {
    cases.push({ label: `tonearmFinish=${f}`, overrides: { tonearmFinish: f } });
  }
  for (const v of enums.visualizerMode || []) {
    cases.push({ label: `visualizerMode=${v}`, overrides: { visualizerMode: v } });
  }
  for (const s of enums.spindleStyle || []) {
    cases.push({ label: `spindleStyle=${s}`, overrides: { spindleStyle: s } });
  }
  for (const b of enums.badgeStyle || []) {
    cases.push({ label: `badgeStyle=${b}`, overrides: { badgeStyle: b } });
  }

  cases.push({
    label: 'combined-all',
    overrides: {
      accentPolicy: 'blend',
      accentHex: '#12ab34',
      secondaryHex: '#fe9876',
      vinylMaterial: 'holographic',
      tonearmFinish: 'neon-edge',
      visualizerMode: 'vu-arc',
      visualizerIntensity: 1.4,
      spindleStyle: 'diamond',
      badgeStyle: 'retro-label',
      progressArcEnabled: false,
      showChassisRim: false,
      ambientParticles: 'petals',
      backdropGlow: 'rgba(18, 171, 52, 0.3)',
      wowWobble: 0.008
    }
  });

  return cases;
}

function compareElectronAndRenderer(electronMod, rendererWin, expectedWin) {
  const diffs = [];

  // 1. Browser global contract check
  if (!Array.isArray(rendererWin.VINYL_THEMES)) {
    diffs.push('window.VINYL_THEMES: expected Array');
  } else if (!Object.isFrozen(rendererWin.VINYL_THEMES)) {
    diffs.push('window.VINYL_THEMES: expected Object.freeze() array');
  }

  if (!rendererWin.VINYL_THEME_ENUMS || typeof rendererWin.VINYL_THEME_ENUMS !== 'object') {
    diffs.push('window.VINYL_THEME_ENUMS: expected Object');
  } else {
    if (!Object.isFrozen(rendererWin.VINYL_THEME_ENUMS)) {
      diffs.push('window.VINYL_THEME_ENUMS: expected Object.freeze() object');
    }
    for (const key of Object.keys(rendererWin.VINYL_THEME_ENUMS)) {
      if (Array.isArray(rendererWin.VINYL_THEME_ENUMS[key]) && !Object.isFrozen(rendererWin.VINYL_THEME_ENUMS[key])) {
        diffs.push(`window.VINYL_THEME_ENUMS.${key}: expected Object.freeze() array`);
      }
    }
  }

  if (typeof rendererWin.resolveVinylTheme !== 'function') {
    diffs.push('window.resolveVinylTheme: expected Function');
  }

  if (diffs.length > 0 && (!Array.isArray(rendererWin.VINYL_THEMES) || !rendererWin.VINYL_THEME_ENUMS || typeof rendererWin.resolveVinylTheme !== 'function')) {
    return { diffs, summary: { themesChecked: 0, overrideChecks: 0, defaultsChecks: 0 } };
  }

  // 2. Theme IDs & order check
  const electronThemeIds = electronMod.THEMES.map((t) => t.id);
  const rendererThemeIds = rendererWin.VINYL_THEMES.map((t) => t.id);
  deepDiff(electronThemeIds, rendererThemeIds, 'themeOrder', diffs);

  const expectedThemeIdsWithCustom = [...electronThemeIds, 'custom'];
  deepDiff(expectedThemeIdsWithCustom, electronMod.THEME_IDS, 'electron.THEME_IDS', diffs, {
    a: 'THEMES+custom',
    b: 'THEME_IDS'
  });

  if (Array.isArray(electronMod.THEME_ORDER)) {
    deepDiff(electronMod.THEME_ORDER, rendererThemeIds, 'THEME_ORDER', diffs);
  }

  // 3. Default theme consistency
  const electronDefault = electronMod.THEMES.find((t) => t.isDefault);
  const rendererDefault = rendererWin.VINYL_THEMES.find((t) => t.isDefault);
  if (!electronDefault) {
    diffs.push('electron.THEMES: no theme has isDefault=true');
  }
  if (!rendererDefault) {
    diffs.push('renderer.VINYL_THEMES: no theme has isDefault=true');
  }
  if (electronDefault && rendererDefault && electronDefault.id !== rendererDefault.id) {
    diffs.push(`defaultTheme.id: electron=${electronDefault.id} !== renderer=${rendererDefault.id}`);
  }
  const expectedDefaultId = electronDefault ? electronDefault.id : electronMod.THEMES[0].id;
  const fallbackElectron = electronMod.getThemeById('__unknown_theme_id__');
  const fallbackRenderer = rendererWin.resolveVinylTheme('__unknown_theme_id__');
  if (fallbackElectron.id !== expectedDefaultId) {
    diffs.push(`electron.getThemeById(__unknown__).id: expected=${expectedDefaultId} !== actual=${fallbackElectron.id}`);
  }
  if (fallbackRenderer.id !== expectedDefaultId) {
    diffs.push(`renderer.resolveVinylTheme(__unknown__).id: expected=${expectedDefaultId} !== actual=${fallbackRenderer.id}`);
  }

  // 4. Deep-compare CUSTOMIZER_ENUMS
  deepDiff(electronMod.CUSTOMIZER_ENUMS, rendererWin.VINYL_THEME_ENUMS, 'CUSTOMIZER_ENUMS', diffs);

  // 5. Deep-compare full THEMES definitions (all fields, key order, values)
  deepDiff(electronMod.THEMES, rendererWin.VINYL_THEMES, 'THEMES', diffs);

  // 6. Verify getThemeDefaults(id) matches resolveVinylTheme(id) for every THEME_ID
  let defaultsChecks = 0;
  for (const id of electronMod.THEME_IDS) {
    const eDefaults = electronMod.getThemeDefaults(id);
    const rResolved = rendererWin.resolveVinylTheme(id);
    const rDefaults = {
      themeId: rResolved.id,
      accentPolicy: rResolved.accentPolicy,
      vinylMaterial: rResolved.vinyl.style,
      tonearmFinish: rResolved.tonearm.finish,
      visualizerMode: rResolved.visualizer.enabled ? rResolved.visualizer.style : 'off',
      spindleStyle: rResolved.spindle.style,
      badgeStyle: rResolved.ui.badgeStyle,
      progressArcEnabled: Boolean(rResolved.progressArc.enabled),
      showChassisRim: Boolean(rResolved.platter.showChassisRim),
      ambientParticles: rResolved.ambient.particles,
      wowWobble: rResolved.vinyl.wowWobble,
      accentHex: rResolved.ui.accentHex,
      secondaryHex: rResolved.ui.secondaryHex
    };
    deepDiff(eDefaults, rDefaults, `getThemeDefaults(${id})`, diffs, {
      a: 'electron',
      b: 'renderer.resolveVinylTheme'
    });
    defaultsChecks++;
  }

  // 7. Verify resolveVinylTheme() output parity with & without overrides
  // Compare actual renderer/themes.js resolver outputs against freshly generated bundle from electron/themes.js
  let overrideChecks = 0;
  const overrideCases = buildOverrideCases(electronMod.CUSTOMIZER_ENUMS);

  // Base (no override) check for all theme IDs + unknown
  const allResolveIds = [...electronMod.THEME_IDS, '__unknown_theme_id__'];
  for (const id of allResolveIds) {
    const expectedOut = expectedWin.resolveVinylTheme(id);
    const actualOut = rendererWin.resolveVinylTheme(id);
    deepDiff(expectedOut, actualOut, `resolveVinylTheme(${id})`, diffs, {
      a: 'generated',
      b: 'renderer'
    });
    overrideChecks++;
  }

  // Full override matrix on default theme, a classic theme (obsidian-studio if present), and custom
  const matrixIds = [expectedDefaultId];
  if (electronThemeIds.includes('obsidian-studio') && !matrixIds.includes('obsidian-studio')) {
    matrixIds.push('obsidian-studio');
  }
  matrixIds.push('custom');

  for (const id of matrixIds) {
    for (const tc of overrideCases) {
      const expectedOut = expectedWin.resolveVinylTheme(id, tc.overrides);
      const actualOut = rendererWin.resolveVinylTheme(id, tc.overrides);
      deepDiff(expectedOut, actualOut, `resolveVinylTheme(${id}, {${tc.label}})`, diffs, {
        a: 'generated',
        b: 'renderer'
      });
      overrideChecks++;
    }
  }

  return {
    diffs,
    summary: {
      themesChecked: electronMod.THEMES.length,
      themeIdsChecked: electronMod.THEME_IDS.length,
      enumGroupsChecked: Object.keys(electronMod.CUSTOMIZER_ENUMS).length,
      defaultsChecks,
      overrideChecks,
      overrideCasesCount: overrideCases.length,
      defaultThemeId: expectedDefaultId
    }
  };
}

// ── Main ─────────────────────────────────────────────────────────────────────

function printHelp() {
  console.log([
    'Usage: node scripts/sync-themes.js [--check | --write] [options]',
    '',
    'Modes:',
    '  --check            Deep-compare electron/themes.js vs renderer/themes.js (exit 0/1). Default.',
    '  --write            Deterministically generate renderer/themes.js from electron/themes.js.',
    '',
    'Options:',
    '  --dry-run          With --write, validate generated bundle without writing to disk.',
    '  --electron <path>  Override source electron/themes.js path.',
    '  --renderer <path>  Override target renderer/themes.js path.',
    '  --out <path>       With --write, write generated output to a different path.',
    '  -h, --help         Show this help message.'
  ].join('\n'));
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    process.exit(0);
  }

  const electronMod = loadElectronThemes(opts.electronPath);
  const generatedCode = generateRendererThemesCode(electronMod);
  const generatedWin = evalRendererThemesCode(generatedCode, '<generated renderer/themes.js>');

  // Always self-verify the generated bundle against electron/themes.js first
  const selfCheck = compareElectronAndRenderer(electronMod, generatedWin, generatedWin);
  if (selfCheck.diffs.length > 0) {
    console.error('[sync-themes] ERROR: Generated bundle failed self-verification:');
    for (const d of selfCheck.diffs) console.error(`  - ${d}`);
    process.exit(1);
  }

  if (opts.mode === 'write') {
    let semanticMatchWithExisting = null;
    if (fs.existsSync(opts.rendererPath)) {
      const existing = loadRendererThemes(opts.rendererPath);
      const cmp = compareElectronAndRenderer(electronMod, existing.win, generatedWin);
      semanticMatchWithExisting = {
        matched: cmp.diffs.length === 0,
        diffCount: cmp.diffs.length,
        exactTextMatch: existing.code.replace(/\r\n/g, '\n') === generatedCode
      };
    }

    if (opts.dryRun) {
      console.log(`[sync-themes] --write --dry-run OK (verified ${selfCheck.summary.themesChecked} themes, ${selfCheck.summary.overrideChecks} resolver checks).`);
      if (semanticMatchWithExisting) {
        console.log(
          `[sync-themes] Existing renderer comparison: semanticMatch=${semanticMatchWithExisting.matched} (diffs=${semanticMatchWithExisting.diffCount}), exactTextMatch=${semanticMatchWithExisting.exactTextMatch}.`
        );
      }
      process.exit(0);
    }

    fs.mkdirSync(path.dirname(opts.outPath), { recursive: true });
    fs.writeFileSync(opts.outPath, generatedCode, 'utf8');
    console.log(`[sync-themes] Wrote ${opts.outPath} (${generatedCode.length} bytes, ${selfCheck.summary.themesChecked} themes).`);
    process.exit(0);
  }

  // --check mode
  const existing = loadRendererThemes(opts.rendererPath);
  const result = compareElectronAndRenderer(electronMod, existing.win, generatedWin);

  if (result.diffs.length > 0) {
    console.error(`[sync-themes] DRIFT DETECTED: ${result.diffs.length} difference(s) between`);
    console.error(`  electron: ${opts.electronPath}`);
    console.error(`  renderer: ${opts.rendererPath}`);
    for (const d of result.diffs) {
      console.error(`  - ${d}`);
    }
    console.error('[sync-themes] Run `node scripts/sync-themes.js --write` to regenerate renderer/themes.js.');
    process.exit(1);
  }

  const s = result.summary;
  console.log(
    `[sync-themes] OK: ${s.themesChecked} themes (${s.themeIdsChecked} IDs incl. custom), ` +
    `${s.enumGroupsChecked} enum groups, default="${s.defaultThemeId}", ` +
    `${s.defaultsChecks} defaults checks, ${s.overrideChecks} resolver checks (${s.overrideCasesCount} override cases) matched.`
  );
  process.exit(0);
}

try {
  main();
} catch (err) {
  console.error(`[sync-themes] ERROR: ${err && err.message ? err.message : err}`);
  process.exit(1);
}
