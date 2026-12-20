const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  ipcMain,
  screen,
  dialog,
  nativeImage,
  protocol,
  session
} = require('electron');
const path = require('path');
const fs = require('fs');
const net = require('net');
const crypto = require('crypto');
const { spawn } = require('child_process');
const {
  SettingsStore,
  VISUAL_DEFAULTS,
  ALLOWED_KEYS,
  ALLOWED_VISUAL_KEYS,
  MAX_USER_PRESETS,
  isPlainObject,
  sanitizePresetName,
  sanitizePresetId,
  sanitizePartial,
  loadThemesSafe
} = require('./settings');
const { LANGUAGES, getTranslations } = require('./i18n');
const { PlatformBridge } = require('./platform-bridge');
const { registerMediaScheme, registerMediaProtocol } = require('./media-protocol');
const {
  getWindowDimensions,
  getWindowHwndString,
  ensureOnScreen,
  computeDefaultMainBounds,
  computeCenteredBounds,
  computeResizedBoundsKeepCenter,
  computeCustomizerBounds,
  sanitizeCustomHudBounds,
  isPointInsideWidget,
  getAppIcon
} = require('./window-helpers');
const { buildContextMenuTemplate, buildTrayMenu } = require('./menu-builder');

process.on('uncaughtException', (err) => {
  console.error('[main] Uncaught exception:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('[main] Unhandled rejection:', reason);
});

// Allow Web Audio AudioContext to start immediately without requiring a gesture
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

registerMediaScheme(protocol);

const ALLOWED_MEDIA_COMMANDS = new Set([
  'play',
  'pause',
  'toggle',
  'next',
  'prev',
  'seek',
  'seek_and_resume'
]);

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_DATA_URL_PREFIX = 'data:image/png;base64,';
const STRICT_BASE64_RE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const MAX_SHARE_CARD_BYTES = 10 * 1024 * 1024;
const MAX_SHARE_CARD_BASE64_LEN = Math.ceil(MAX_SHARE_CARD_BYTES / 3) * 4 + 4;
const MIN_SHARE_CARD_BYTES = 64;
const WINDOWS_RESERVED_BASENAME_RE = /^(con|prn|aux|nul|com[0-9]|lpt[0-9]|conin\$|conout\$|clock\$)(\.|$)/i;

let cachedThemeCodec = null;
function loadThemeCodecSafe() {
  if (cachedThemeCodec) return cachedThemeCodec;
  try {
    const mod = require('./theme-codec');
    if (mod && typeof mod === 'object') {
      cachedThemeCodec = mod;
      return mod;
    }
  } catch (err) {
    console.warn('[main] theme-codec unavailable:', err && err.message ? err.message : err);
  }
  return null;
}

function sanitizeShareCardFilename(suggestedName) {
  const fallback = 'music-vinyl-card.png';
  if (typeof suggestedName !== 'string') return fallback;
  let name = suggestedName
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\.{2,}/g, '.')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[.\s-]+|[.\s-]+$/g, '');
  if (!name) return fallback;
  if (!/\.png$/i.test(name)) {
    name = `${name}.png`;
  }
  if (name.length > 120) {
    name = `${name.slice(0, 116).replace(/[.\s-]+$/g, '')}.png`;
  }
  if (!name || WINDOWS_RESERVED_BASENAME_RE.test(name)) {
    return fallback;
  }
  return name;
}

const FALLBACK_THEME_CATALOG = [
  {
    id: 'gta6-vice-sunset',
    category: 'gta6',
    accent: '#ea027b',
    secondary: '#ffa121',
    defaults: { customAccent: '#ea027b', customSecondary: '#ffa121', vinylMaterial: 'translucent-smoke', tonearmFinish: 'anodized-pink', spindleStyle: 'led-ring', badgeStyle: 'neon-border', visualizerMode: 'ring-bars', showProgressRing: true, showVinylParticles: true }
  },
  {
    id: 'gta6-leonida-ocean',
    category: 'gta6',
    accent: '#50b9de',
    secondary: '#e1417e',
    defaults: { customAccent: '#50b9de', customSecondary: '#e1417e', vinylMaterial: 'neon-splatter', tonearmFinish: 'anodized-cyan', spindleStyle: 'led-ring', badgeStyle: 'neon-border', visualizerMode: 'waveform', showProgressRing: true, showVinylParticles: true }
  },
  {
    id: 'gta6-vice-gold',
    category: 'gta6',
    accent: '#ffc521',
    secondary: '#a678c4',
    defaults: { customAccent: '#ffc521', customSecondary: '#a678c4', vinylMaterial: 'gold-foil', tonearmFinish: 'brushed-gold', spindleStyle: 'gold-cap', badgeStyle: 'glass-pill', visualizerMode: 'vu-arc', showProgressRing: true, showVinylParticles: true }
  },
  {
    id: 'gta6-midnight-flamingo',
    category: 'gta6',
    accent: '#ff568f',
    secondary: '#79b7cc',
    defaults: { customAccent: '#ff568f', customSecondary: '#79b7cc', vinylMaterial: 'marble-swirl', tonearmFinish: 'matte-black', spindleStyle: 'diamond', badgeStyle: 'neon-border', visualizerMode: 'radial-dots', showProgressRing: true, showVinylParticles: true }
  },
  {
    id: 'obsidian-studio',
    category: 'studio',
    accent: '#f2ead6',
    secondary: '#8c9099',
    defaults: { customAccent: '#f2ead6', customSecondary: '#8c9099', vinylMaterial: 'classic-black', tonearmFinish: 'chrome', spindleStyle: 'classic-chrome', badgeStyle: 'glass-pill', visualizerMode: 'pulse-halo', showProgressRing: true, showVinylParticles: false }
  },
  {
    id: 'champagne-gold',
    category: 'studio',
    accent: '#e4c07a',
    secondary: '#faeccb',
    defaults: { customAccent: '#e4c07a', customSecondary: '#faeccb', vinylMaterial: 'gold-foil', tonearmFinish: 'brushed-gold', spindleStyle: 'gold-cap', badgeStyle: 'glass-pill', visualizerMode: 'pulse-halo', showProgressRing: true, showVinylParticles: true }
  },
  {
    id: 'arctic-glass',
    category: 'studio',
    accent: '#a4e0f8',
    secondary: '#e8f7ff',
    defaults: { customAccent: '#a4e0f8', customSecondary: '#e8f7ff', vinylMaterial: 'clear-crystal', tonearmFinish: 'titanium', spindleStyle: 'classic-chrome', badgeStyle: 'glass-pill', visualizerMode: 'waveform', showProgressRing: true, showVinylParticles: true }
  },
  {
    id: 'cyber-emerald',
    category: 'studio',
    accent: '#10e88a',
    secondary: '#149466',
    defaults: { customAccent: '#10e88a', customSecondary: '#149466', vinylMaterial: 'neon-splatter', tonearmFinish: 'matte-black', spindleStyle: 'led-ring', badgeStyle: 'neon-border', visualizerMode: 'ring-bars', showProgressRing: true, showVinylParticles: true }
  },
  {
    id: 'sakura-lofi',
    category: 'aesthetic',
    accent: '#f4a8c0',
    secondary: '#e8c4b2',
    defaults: { customAccent: '#f4a8c0', customSecondary: '#e8c4b2', vinylMaterial: 'marble-swirl', tonearmFinish: 'rose-gold', spindleStyle: 'minimal-dot', badgeStyle: 'glass-pill', visualizerMode: 'radial-dots', showProgressRing: true, showVinylParticles: true }
  },
  {
    id: 'retro-amber',
    category: 'aesthetic',
    accent: '#e09438',
    secondary: '#f2daa8',
    defaults: { customAccent: '#e09438', customSecondary: '#f2daa8', vinylMaterial: 'translucent-smoke', tonearmFinish: 'brushed-gold', spindleStyle: 'gold-cap', badgeStyle: 'retro-label', visualizerMode: 'vu-arc', showProgressRing: true, showVinylParticles: true }
  },
  {
    id: 'crimson-vinyl',
    category: 'aesthetic',
    accent: '#e02848',
    secondary: '#ff808e',
    defaults: { customAccent: '#e02848', customSecondary: '#ff808e', vinylMaterial: 'marble-swirl', tonearmFinish: 'matte-black', spindleStyle: 'led-ring', badgeStyle: 'neon-border', visualizerMode: 'ring-bars', showProgressRing: true, showVinylParticles: true }
  },
  {
    id: 'ocean-breeze',
    category: 'aesthetic',
    accent: '#60c8d0',
    secondary: '#a4e4e0',
    defaults: { customAccent: '#60c8d0', customSecondary: '#a4e4e0', vinylMaterial: 'translucent-smoke', tonearmFinish: 'titanium', spindleStyle: 'minimal-dot', badgeStyle: 'glass-pill', visualizerMode: 'waveform', showProgressRing: true, showVinylParticles: true }
  }
];

function startApp() {
  const isWin = process.platform === 'win32';

  let mainWindow = null;
  let customizerWindow = null;
  let contextMenuWindow = null;
  let contextMenuLoaded = false;
  let ctxMenuCallbacks = new Map();
  let ctxMenuAnchor = { x: 0, y: 0, direction: 'right', workArea: null };
  let ctxMenuDismissTimer = null;
  let ctxMenuOutsideSince = 0;
  let tray = null;
  let settingsStore = null;
  let bridgeProcess = null;
  let platformBridge = null;
  let audioServer = null;
  let audioPort = 0;
  const activeAudioSockets = new Set();

  let dragOrigin = null;
  let dragTimer = null;

  function stopDragLoop() {
    if (dragTimer) {
      clearInterval(dragTimer);
      dragTimer = null;
    }
  }

  function syncDragPosition() {
    if (!mainWindow || mainWindow.isDestroyed() || !dragOrigin) return;
    const cursor = screen.getCursorScreenPoint();
    const nx = Math.round(dragOrigin.winX + (cursor.x - dragOrigin.cursorX));
    const ny = Math.round(dragOrigin.winY + (cursor.y - dragOrigin.cursorY));
    if (nx === dragOrigin.lastX && ny === dragOrigin.lastY) return;
    dragOrigin.lastX = nx;
    dragOrigin.lastY = ny;
    // Fixed-size setBounds avoids Electron Windows 1.5x DPI setPosition +1px/move growth bug
    mainWindow.setBounds({
      x: nx,
      y: ny,
      width: dragOrigin.winW,
      height: dragOrigin.winH
    });
  }
  let bridgeRestarts = 0;
  let isQuitting = false;
  let latestMediaState = null;
  let latestThumbnail = null;
  let latestAudioFormat = null;
  let latestLayerState = {
    mode: 'top',
    targetHwnd: null,
    targetTitle: '',
    displayLabel: '',
    lockPageTitle: true,
    windows: []
  };
  let activeTargetHwnd = null;
  let activeExpectedTitle = null;
  let pendingLayerResolvers = [];

  let hitTestTimer = null;
  let revealFallbackTimer = null;
  let revealDelayTimer = null;
  let bridgeRestartTimer = null;
  let bridgeKillTimer = null;
  let customizerShowTimer = null;

  let lastHoverInside = false;
  let lastIgnoreState = false;
  let isUserInteracting = false;
  let isContextMenuOpen = false;
  let activeDialogCount = 0;
  let customHudBounds = null;

  let windowLoaded = false;
  let bridgeReady = false;
  let windowRevealed = false;

  const getIcon = () => getAppIcon({ nativeImage, baseDir: path.join(__dirname, '..') });
  const getHwnd = (win) => getWindowHwndString(win, isWin);
  const sanitizePresetConfig = (config) => sanitizePartial(config, { allowlist: ALLOWED_VISUAL_KEYS });

  function safeSend(win, channel, ...args) {
    if (!win || win.isDestroyed()) return false;
    const wc = win.webContents;
    if (!wc || wc.isDestroyed()) return false;
    try {
      wc.send(channel, ...args);
      return true;
    } catch {
      return false;
    }
  }

  function isSenderForWindow(event, win) {
    if (
      !event ||
      !event.sender ||
      !win ||
      win.isDestroyed() ||
      !win.webContents ||
      win.webContents.isDestroyed() ||
      event.sender !== win.webContents
    ) {
      return false;
    }
    const senderFrame = event.senderFrame;
    const mainFrame = win.webContents.mainFrame;
    if (senderFrame !== undefined && mainFrame !== undefined && senderFrame !== mainFrame) {
      return false;
    }
    return true;
  }

  function isMainSender(event) {
    return isSenderForWindow(event, mainWindow);
  }

  function isCustomizerSender(event) {
    return isSenderForWindow(event, customizerWindow);
  }

  function isTrustedSender(event) {
    return isMainSender(event) || isCustomizerSender(event);
  }

  function hardenWebContents(win) {
    if (!win || win.isDestroyed()) return;
    const wc = win.webContents;
    wc.on('will-navigate', (e) => {
      e.preventDefault();
    });
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  }

  function getT() {
    const lang = settingsStore ? settingsStore.getAll().language : 'en';
    return getTranslations(lang);
  }

  function normalizeThemeDefaults(themeId, rawDefaults, mod) {
    let defaults = isPlainObject(rawDefaults) ? { ...rawDefaults } : {};
    if (mod && typeof mod.getThemeDefaults === 'function') {
      const modDefaults = mod.getThemeDefaults(themeId);
      if (isPlainObject(modDefaults)) {
        defaults = { ...defaults, ...modDefaults };
      }
    }
    // Map themes.js field names onto settings.js schema keys
    if (typeof defaults.accentHex === 'string' && !defaults.customAccent) {
      defaults.customAccent = defaults.accentHex;
    }
    if (typeof defaults.secondaryHex === 'string' && !defaults.customSecondary) {
      defaults.customSecondary = defaults.secondaryHex;
    }
    if (typeof defaults.progressArcEnabled === 'boolean' && typeof defaults.showProgressRing !== 'boolean') {
      defaults.showProgressRing = defaults.progressArcEnabled;
    }
    if (typeof defaults.ambientParticles === 'string' && typeof defaults.showVinylParticles !== 'boolean') {
      defaults.showVinylParticles = defaults.ambientParticles !== 'none';
    }
    defaults.themeId = themeId;
    return sanitizePartial(defaults, { allowlist: ALLOWED_VISUAL_KEYS });
  }

  function getThemeCatalog() {
    const mod = loadThemesSafe();
    const rawThemes = mod ? (mod.THEMES || mod.THEME_LIST || mod.THEME_MAP) : null;
    let list = [];

    if (Array.isArray(rawThemes)) {
      list = rawThemes;
    } else if (rawThemes && typeof rawThemes === 'object') {
      list = Object.keys(rawThemes).map((id) => ({ id, ...rawThemes[id] }));
    }

    if (list.length === 0) {
      return FALLBACK_THEME_CATALOG.map((item) => ({
        ...item,
        name: item.id,
        defaults: sanitizePartial(
          { themeId: item.id, ...item.defaults },
          { allowlist: ALLOWED_VISUAL_KEYS }
        )
      }));
    }

    return list
      .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
      .map((item) => {
        const rawDefaults = isPlainObject(item.defaults)
          ? item.defaults
          : isPlainObject(item.config)
            ? item.config
            : isPlainObject(item.settings)
              ? item.settings
              : {};
        const defaults = getThemeDefaultsForId(item.id, rawDefaults, mod) || {};
        return {
          ...item,
          id: item.id,
          category: typeof item.category === 'string'
            ? item.category
            : typeof item.group === 'string'
              ? item.group
              : inferThemeCategory(item.id),
          name: item.name || item.label || item.id,
          accent: item.accent || item.ui?.accentHex || rawDefaults.customAccent || defaults.customAccent || '#ea027b',
          secondary: item.secondary || item.ui?.secondaryHex || rawDefaults.customSecondary || defaults.customSecondary || '#50b9de',
          defaults
        };
      });
  }

  function inferThemeCategory(id) {
    if (id.startsWith('gta6-') || id.startsWith('gta-') || id.startsWith('vice-')) return 'gta6';
    if (id.startsWith('studio-')) return 'studio';
    return 'aesthetic';
  }

  function getThemeDisplayName(theme, t) {
    const key = `theme_${theme.id}`;
    if (t && typeof t[key] === 'string') return t[key];
    return theme.name || theme.id;
  }

  function getThemeDefaultsForId(themeId, rawDefaults, mod = loadThemesSafe()) {
    if (typeof themeId !== 'string' || !themeId) return null;
    if (rawDefaults !== undefined) {
      return normalizeThemeDefaults(themeId, rawDefaults, mod);
    }
    const catalog = getThemeCatalog();
    const theme = catalog.find((item) => item.id === themeId);
    if (!theme) return null;
    return { ...theme.defaults };
  }

  function getThemesPayload() {
    const mod = loadThemesSafe();
    const themes = getThemeCatalog();
    const enums = mod && isPlainObject(mod.CUSTOMIZER_ENUMS) ? mod.CUSTOMIZER_ENUMS : {};
    return {
      themes,
      customizerEnums: enums,
      vinylMaterials: Array.isArray(enums.vinylMaterial) ? enums.vinylMaterial : null,
      tonearmFinishes: Array.isArray(enums.tonearmFinish) ? enums.tonearmFinish : null,
      visualizerModes: Array.isArray(enums.visualizerMode) ? enums.visualizerMode : null,
      spindleStyles: Array.isArray(enums.spindleStyle) ? enums.spindleStyle : null,
      badgeStyles: Array.isArray(enums.badgeStyle) ? enums.badgeStyle : null
    };
  }

  function startAudioTcpServer() {
    return new Promise((resolve, reject) => {
      audioServer = net.createServer((socket) => {
        activeAudioSockets.add(socket);
        socket.setNoDelay(true);
        let pending = Buffer.alloc(0);
        const TARGET_BATCH = 5760;
        const MAX_PENDING_BYTES = TARGET_BATCH * 16;

        socket.on('data', (chunk) => {
          if (isQuitting || !mainWindow || mainWindow.isDestroyed()) return;
          if (pending.length + chunk.length > MAX_PENDING_BYTES) {
            pending = Buffer.alloc(0);
            socket.destroy();
            return;
          }
          pending = pending.length === 0 ? chunk : Buffer.concat([pending, chunk]);

          while (pending.length >= TARGET_BATCH) {
            const slice = pending.subarray(0, TARGET_BATCH);
            pending = pending.subarray(TARGET_BATCH);
            safeSend(mainWindow, 'audio:pcm', Uint8Array.from(slice));
          }
        });

        socket.on('close', () => {
          activeAudioSockets.delete(socket);
        });

        socket.on('error', () => {
          activeAudioSockets.delete(socket);
        });
      });

      audioServer.maxConnections = 2;
      audioServer.on('error', reject);
      audioServer.listen(0, '127.0.0.1', () => {
        const addr = audioServer.address();
        audioPort = addr.port;
        resolve(audioPort);
      });
    });
  }

  function sendToBridge(obj) {
    if (!isWin) {
      if (platformBridge) {
        void platformBridge.sendCommand(obj);
      }
      return;
    }
    if (
      !bridgeProcess ||
      bridgeProcess.killed ||
      !bridgeProcess.stdin ||
      !bridgeProcess.stdin.writable
    ) {
      return;
    }
    try {
      bridgeProcess.stdin.write(JSON.stringify(obj) + '\n');
    } catch {}
  }

  function syncLayerWithBridge() {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const s = settingsStore.getAll();

    if (!isWin) {
      enforceAlwaysOnTop(mainWindow, s.layerMode === 'top');
      return;
    }

    const vinylHwnd = getHwnd(mainWindow);
    if (s.layerMode === 'top') {
      enforceAlwaysOnTop(mainWindow, true);
      sendToBridge({
        cmd: 'set_layer',
        vinylHwnd,
        mode: 'top'
      });
    } else {
      enforceAlwaysOnTop(mainWindow, false);
      sendToBridge({
        cmd: 'set_layer',
        vinylHwnd,
        mode: s.layerMode,
        targetHwnd: activeTargetHwnd,
        lockPageTitle: s.lockPageTitle,
        expectedTitle: activeExpectedTitle
      });
    }
  }

  function resolveWindowsBridgeBinary() {
    const rootDir = path.resolve(__dirname, '..');
    const candidates = [];

    if (app.isPackaged && process.resourcesPath) {
      candidates.push(path.join(process.resourcesPath, 'bridge', 'MediaBridge.exe'));
    }

    candidates.push(
      path.join(rootDir, 'native', 'MediaBridge', 'bin', 'Release', 'net9.0-windows10.0.19041.0', 'MediaBridge.exe'),
      path.join(rootDir, 'build', 'bridge-win', 'MediaBridge.exe')
    );

    for (const exe of candidates) {
      if (fs.existsSync(exe)) {
        return { cmd: exe, args: ['--audio-port', String(audioPort)] };
      }
    }

    const csproj = path.join(rootDir, 'native', 'MediaBridge', 'MediaBridge.csproj');
    return {
      cmd: 'dotnet',
      args: ['run', '--project', csproj, '-c', 'Release', '--', '--audio-port', String(audioPort)]
    };
  }

  function spawnMediaBridge() {
    if (isQuitting) return;

    if (!isWin) {
      platformBridge = new PlatformBridge((msg) => handleBridgeEvent(msg));
      platformBridge.start();
      return;
    }

    const { cmd, args } = resolveWindowsBridgeBinary();
    let proc;
    try {
      proc = spawn(cmd, args, {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true
      });
    } catch (err) {
      console.error('[main] Failed to spawn MediaBridge:', err);
      safeSend(mainWindow, 'bridge:status', { type: 'error', message: String(err && err.message || err) });
      return;
    }

    bridgeProcess = proc;

    proc.on('error', (err) => {
      console.error('[main] MediaBridge process error:', err);
      if (bridgeProcess === proc) bridgeProcess = null;
      safeSend(mainWindow, 'bridge:status', {
        type: 'error',
        message: String(err && err.message ? err.message : err)
      });
    });

    let stdoutBuffer = '';
    if (proc.stdout) {
      proc.stdout.setEncoding('utf8');
      proc.stdout.on('data', (chunk) => {
        stdoutBuffer += chunk;
        let nlIndex;
        while ((nlIndex = stdoutBuffer.indexOf('\n')) !== -1) {
          const line = stdoutBuffer.slice(0, nlIndex).trim();
          stdoutBuffer = stdoutBuffer.slice(nlIndex + 1);
          if (!line) continue;

          try {
            const msg = JSON.parse(line);
            handleBridgeEvent(msg);
          } catch {}
        }
      });
    }

    if (proc.stderr) {
      proc.stderr.setEncoding('utf8');
      proc.stderr.on('data', (err) => {
        safeSend(mainWindow, 'bridge:status', { type: 'stderr', message: String(err).trim() });
      });
    }

    proc.on('exit', (code) => {
      if (bridgeProcess === proc) bridgeProcess = null;
      if (!isQuitting && bridgeRestarts < 3) {
        bridgeRestarts++;
        if (bridgeRestartTimer) clearTimeout(bridgeRestartTimer);
        bridgeRestartTimer = setTimeout(() => {
          bridgeRestartTimer = null;
          spawnMediaBridge();
        }, 1500);
      } else if (!isQuitting) {
        safeSend(mainWindow, 'bridge:status', { type: 'exited', code });
      }
    });
  }

  function handleBridgeEvent(msg) {
    if (!msg || !msg.type) return;

    if (msg.type === 'ready') {
      bridgeRestarts = 0;
      bridgeReady = true;
      const preferred = settingsStore.getAll().preferredAppId;
      if (preferred) {
        sendToBridge({ cmd: 'set_session', appId: preferred });
      }
      sendEnsureFrameless();
      syncLayerWithBridge();
      maybeRevealWindow();
      return;
    }

    if (msg.type === 'media_state') {
      if (Object.prototype.hasOwnProperty.call(msg, 'thumbnail')) {
        latestThumbnail = msg.thumbnail || null;
      } else if (!msg.thumbnailHash) {
        latestThumbnail = null;
      }
      latestMediaState = { ...msg, thumbnail: latestThumbnail };
      safeSend(mainWindow, 'media:state', msg);
      return;
    }

    if (msg.type === 'audio_format') {
      latestAudioFormat = msg;
      safeSend(mainWindow, 'audio:format', msg);
      return;
    }

    if (msg.type === 'layer_state') {
      const prevWindows = Array.isArray(latestLayerState.windows) ? latestLayerState.windows : [];
      latestLayerState = {
        ...msg,
        windows: Array.isArray(msg.windows) ? msg.windows : prevWindows
      };
      activeTargetHwnd = msg.targetHwnd || null;
      activeExpectedTitle = msg.expectedTitle || null;

      if (msg.mode && settingsStore) {
        const cur = settingsStore.getAll();
        if (cur.layerMode !== msg.mode) {
          const updated = settingsStore.update({
            layerMode: msg.mode,
            alwaysOnTop: msg.mode === 'top'
          });
          broadcastSettings(updated);
        }
      }

      if (pendingLayerResolvers.length > 0) {
        const resolvers = pendingLayerResolvers.splice(0, pendingLayerResolvers.length);
        for (const resolve of resolvers) resolve(msg);
      }

      safeSend(mainWindow, 'layer:state', msg);
      return;
    }

    if (msg.type === 'bridge_error') {
      safeSend(mainWindow, 'bridge:status', msg);
    }
  }

  function sendEnsureFrameless() {
    if (!isWin || !mainWindow || mainWindow.isDestroyed()) return;
    const vinylHwnd = getHwnd(mainWindow);
    if (vinylHwnd) {
      sendToBridge({ cmd: 'ensure_frameless', vinylHwnd });
    }
  }

  function isContextMenuSender(event) {
    return isSenderForWindow(event, contextMenuWindow);
  }

  function unescapeMenuText(label) {
    if (typeof label !== 'string') return '';
    return label.replace(/&&/g, '&');
  }

  function serializeMenuTemplate(template, callbacksMap, prefix = 'm') {
    if (!Array.isArray(template)) return [];
    const out = [];
    for (let i = 0; i < template.length; i += 1) {
      const entry = template[i];
      if (!entry || typeof entry !== 'object') continue;
      const id = `${prefix}_${i}`;
      if (entry.type === 'separator') {
        out.push({ id, type: 'separator' });
        continue;
      }
      const hasSubmenu = Array.isArray(entry.submenu) && entry.submenu.length > 0;
      const isEnabled = entry.enabled !== false;
      const isCheckbox = entry.type === 'checkbox';
      const isRadio = entry.type === 'radio';
      const hasClick = typeof entry.click === 'function';
      const itemType = hasSubmenu
        ? 'submenu'
        : isCheckbox
          ? 'checkbox'
          : isRadio
            ? 'radio'
            : (!isEnabled && !hasClick ? 'header' : 'normal');

      if (hasClick && isEnabled && !hasSubmenu) {
        callbacksMap.set(id, () => {
          const nextChecked = isCheckbox ? !entry.checked : Boolean(entry.checked);
          entry.click({ checked: nextChecked, label: entry.label });
        });
      }

      const serialized = {
        id,
        type: itemType,
        label: unescapeMenuText(entry.label),
        checked: Boolean(entry.checked),
        enabled: isEnabled
      };
      if (typeof entry.accelerator === 'string' && entry.accelerator.trim()) {
        serialized.accelerator = entry.accelerator.replace('CmdOrCtrl', isWin ? 'Ctrl' : 'Cmd');
      }
      if (hasSubmenu) {
        serialized.submenu = serializeMenuTemplate(entry.submenu, callbacksMap, id);
      }
      out.push(serialized);
    }
    return out;
  }

  function stopCtxMenuDismissWatch() {
    if (ctxMenuDismissTimer) {
      clearInterval(ctxMenuDismissTimer);
      ctxMenuDismissTimer = null;
    }
    ctxMenuOutsideSince = 0;
  }

  function closeCustomContextMenu() {
    stopCtxMenuDismissWatch();
    isContextMenuOpen = false;
    ctxMenuCallbacks.clear();
    if (contextMenuWindow && !contextMenuWindow.isDestroyed() && contextMenuWindow.isVisible()) {
      contextMenuWindow.hide();
    }
  }

  function startCtxMenuDismissWatch() {
    stopCtxMenuDismissWatch();
    ctxMenuDismissTimer = setInterval(() => {
      if (!isContextMenuOpen || !contextMenuWindow || contextMenuWindow.isDestroyed() || !contextMenuWindow.isVisible()) {
        stopCtxMenuDismissWatch();
        return;
      }
      const cursor = screen.getCursorScreenPoint();
      const b = contextMenuWindow.getBounds();
      const margin = 28;
      const inside =
        cursor.x >= b.x - margin &&
        cursor.x <= b.x + b.width + margin &&
        cursor.y >= b.y - margin &&
        cursor.y <= b.y + b.height + margin;
      if (inside) {
        ctxMenuOutsideSince = 0;
      } else if (!ctxMenuOutsideSince) {
        ctxMenuOutsideSince = Date.now();
      } else if (Date.now() - ctxMenuOutsideSince > 900) {
        closeCustomContextMenu();
      }
    }, 80);
  }

  function ensureContextMenuWindow() {
    if (contextMenuWindow && !contextMenuWindow.isDestroyed()) {
      return contextMenuWindow;
    }
    contextMenuLoaded = false;
    contextMenuWindow = new BrowserWindow({
      x: 0,
      y: 0,
      width: 260,
      height: 360,
      show: false,
      frame: false,
      transparent: true,
      thickFrame: false,
      roundedCorners: false,
      hasShadow: false,
      backgroundColor: '#00000000',
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      focusable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      title: '',
      webPreferences: {
        preload: path.join(__dirname, 'context-menu-preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        allowRunningInsecureContent: false
      }
    });
    hardenWebContents(contextMenuWindow);
    contextMenuWindow.on('closed', () => {
      contextMenuWindow = null;
      contextMenuLoaded = false;
      stopCtxMenuDismissWatch();
    });
    contextMenuWindow.loadFile(path.join(__dirname, '..', 'renderer', 'context-menu.html')).then(() => {
      contextMenuLoaded = true;
    }).catch(() => {});
    return contextMenuWindow;
  }

  async function openCustomContextMenu(mediaMeta) {
    const win = ensureContextMenuWindow();
    if (!contextMenuLoaded) {
      await new Promise((resolve) => {
        const done = () => {
          clearTimeout(t);
          contextMenuLoaded = true;
          resolve();
        };
        const t = setTimeout(resolve, 600);
        win.webContents.once('did-finish-load', done);
      });
    }
    if (!contextMenuWindow || contextMenuWindow.isDestroyed()) return;

    const s = settingsStore.getAll();
    const safeMeta = isPlainObject(mediaMeta) ? mediaMeta : null;
    const rawTemplate = buildContextMenuTemplate({
      ...getSharedMenuOptions(),
      mediaMeta: safeMeta,
      latestMediaState,
      onSendCommand: (cmd) => sendToBridge(cmd),
      onSetPreferredSession: (appId) => {
        const updated = settingsStore.update({ preferredAppId: appId });
        sendToBridge({ cmd: 'set_session', appId });
        applySettingSideEffects(updated);
      },
      onPickVideoFile: () => pickVideoFile(),
      onResizeWidget: (size) => resizeWidgetKeepCenter(size)
    });

    ctxMenuCallbacks = new Map();
    const items = serializeMenuTemplate(rawTemplate, ctxMenuCallbacks, 'ctx');
    const cursor = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(cursor) || screen.getPrimaryDisplay();
    const wa = display.workArea;
    const direction = cursor.x + 480 > wa.x + wa.width ? 'left' : 'right';

    ctxMenuAnchor = { x: cursor.x, y: cursor.y, direction, workArea: wa };
    isContextMenuOpen = true;
    applyIgnoreMouse(false);

    const initW = 248;
    const initH = 380;
    const initX = direction === 'left'
      ? Math.max(wa.x + 4, cursor.x - initW + 10)
      : Math.min(wa.x + wa.width - initW - 4, cursor.x - 10);
    const initY = Math.max(wa.y + 4, Math.min(wa.y + wa.height - initH - 4, cursor.y - 10));
    win.setBounds({ x: Math.round(initX), y: Math.round(initY), width: initW, height: initH });
    win.setAlwaysOnTop(true, 'floating', 2);

    safeSend(win, 'ctx-menu:render', {
      items,
      accent: s.customAccent || '#ea027b',
      secondary: s.customSecondary || '#ffa121',
      direction
    });

    win.showInactive();
    startCtxMenuDismissWatch();
  }

  function enforceAlwaysOnTop(win, enabled) {
    if (!win || win.isDestroyed()) return;
    if (enabled) {
      // Use 'floating' rather than 'screen-saver' to avoid colliding with Windows Start/Taskbar shell
      win.setAlwaysOnTop(true, 'floating', 1);
    } else {
      win.setAlwaysOnTop(false);
    }
    sendEnsureFrameless();
  }

  function applyIgnoreMouse(ignore) {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const val = Boolean(ignore);
    if (val !== lastIgnoreState) {
      lastIgnoreState = val;
      if (isWin) {
        mainWindow.setIgnoreMouseEvents(val);
      } else {
        mainWindow.setIgnoreMouseEvents(val, { forward: true });
      }
      // Do NOT call sendEnsureFrameless() here — toggling WS_EX_TRANSPARENT must not trigger DWM SwpFrameChanged/white bars
    }
  }

  function startCursorHitTestLoop() {
    if (hitTestTimer) clearInterval(hitTestTimer);
    hitTestTimer = setInterval(() => {
      if (
        isQuitting ||
        !mainWindow ||
        mainWindow.isDestroyed() ||
        !mainWindow.isVisible() ||
        mainWindow.isMinimized()
      ) {
        return;
      }

      const s = settingsStore.getAll();
      if (s.clickThroughLock) {
        applyIgnoreMouse(true);
        if (lastHoverInside) {
          lastHoverInside = false;
          safeSend(mainWindow, 'window:hover', false);
        }
        return;
      }

      if (isUserInteracting || isContextMenuOpen) {
        applyIgnoreMouse(false);
        return;
      }

      const cursor = screen.getCursorScreenPoint();
      const bounds = mainWindow.getBounds();
      const inside = isPointInsideWidget({
        lx: cursor.x - bounds.x,
        ly: cursor.y - bounds.y,
        width: bounds.width,
        height: bounds.height,
        settings: s,
        customHudBounds
      });

      applyIgnoreMouse(!inside);

      if (inside !== lastHoverInside) {
        lastHoverInside = inside;
        safeSend(mainWindow, 'window:hover', inside);
      }
    }, 35);
  }

  function revealWindowCleanly() {
    if (windowRevealed || !mainWindow || mainWindow.isDestroyed()) return;
    windowRevealed = true;
    if (revealFallbackTimer) {
      clearTimeout(revealFallbackTimer);
      revealFallbackTimer = null;
    }

    // Strip Win32 caption/border & apply DWM glass margins BEFORE first reveal
    sendEnsureFrameless();
    syncLayerWithBridge();

    if (revealDelayTimer) clearTimeout(revealDelayTimer);
    revealDelayTimer = setTimeout(() => {
      revealDelayTimer = null;
      if (!mainWindow || mainWindow.isDestroyed()) return;
      const s = settingsStore.getAll();
      if (!s.clickThroughLock) {
        lastIgnoreState = false;
      }
      if (typeof mainWindow.showInactive === 'function') {
        mainWindow.showInactive();
      } else {
        mainWindow.show();
      }
      if (s.layerMode === 'top') {
        enforceAlwaysOnTop(mainWindow, true);
      }
      sendEnsureFrameless();
      applyIgnoreMouse(s.clickThroughLock);
      startCursorHitTestLoop();
    }, 85);
  }

  function maybeRevealWindow() {
    if (windowRevealed) return;
    if (windowLoaded && bridgeReady) {
      revealWindowCleanly();
    }
  }

  function createWindow() {
    const s = settingsStore.getAll();
    const initialBounds = computeDefaultMainBounds(s, screen);

    mainWindow = new BrowserWindow({
      ...initialBounds,
      icon: getIcon(),
      show: false,
      transparent: true,
      frame: false,
      thickFrame: false,
      roundedCorners: false,
      hasShadow: false,
      backgroundColor: '#00000000',
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      autoHideMenuBar: true,
      skipTaskbar: true,
      title: '',
      alwaysOnTop: s.layerMode === 'top',
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        allowRunningInsecureContent: false,
        backgroundThrottling: false
      }
    });

    hardenWebContents(mainWindow);
    mainWindow.on('page-title-updated', (e) => e.preventDefault());

    // Local Ctrl+, shortcut to open Customizer Studio (never hijacks global shortcut)
    mainWindow.webContents.on('before-input-event', (event, input) => {
      if (
        input.type === 'keyDown' &&
        (input.control || input.meta) &&
        !input.alt &&
        !input.shift &&
        (input.key === ',' || input.code === 'Comma')
      ) {
        event.preventDefault();
        openCustomizerWindow();
      }
    });

    mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

    mainWindow.webContents.on('did-finish-load', () => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      windowLoaded = true;
      if (latestAudioFormat) {
        safeSend(mainWindow, 'audio:format', latestAudioFormat);
      }
      if (latestMediaState) {
        safeSend(mainWindow, 'media:state', latestMediaState);
      }
      safeSend(mainWindow, 'i18n:changed', getT());
      sendEnsureFrameless();
      maybeRevealWindow();

      if (!windowRevealed && !revealFallbackTimer) {
        revealFallbackTimer = setTimeout(() => {
          revealFallbackTimer = null;
          revealWindowCleanly();
        }, 700);
      }
    });

    mainWindow.on('blur', () => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (settingsStore.getAll().layerMode === 'top' && !mainWindow.isAlwaysOnTop()) {
        mainWindow.setAlwaysOnTop(true, isWin ? 'screen-saver' : 'floating', 1);
      }
    });

    mainWindow.on('show', () => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (settingsStore.getAll().layerMode === 'top') {
        enforceAlwaysOnTop(mainWindow, true);
      }
      sendEnsureFrameless();
    });

    mainWindow.on('focus', () => {
      // Avoid redundant SetWindowPos/DWM redraws on every focus toggle
    });

    mainWindow.on('closed', () => {
      mainWindow = null;
    });
  }

  function openCustomizerWindow() {
    if (customizerWindow && !customizerWindow.isDestroyed()) {
      if (customizerWindow.isMinimized()) customizerWindow.restore();
      customizerWindow.show();
      customizerWindow.focus();
      return customizerWindow;
    }

    const customizerHtml = path.join(__dirname, '..', 'renderer', 'customizer.html');
    const hasMain = mainWindow && !mainWindow.isDestroyed();
    const display = hasMain
      ? screen.getDisplayMatching(mainWindow.getBounds())
      : screen.getPrimaryDisplay();
    const bounds = computeCustomizerBounds({
      mainBounds: hasMain ? mainWindow.getBounds() : null,
      workArea: display.workArea
    });

    customizerWindow = new BrowserWindow({
      ...bounds,
      minWidth: 380,
      minHeight: 540,
      icon: getIcon(),
      show: false,
      frame: false,
      transparent: true,
      hasShadow: true,
      resizable: true,
      maximizable: false,
      fullscreenable: false,
      autoHideMenuBar: true,
      skipTaskbar: false,
      title: getT().studioTitle || 'Vinyl Studio',
      webPreferences: {
        preload: path.join(__dirname, 'customizer-preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        allowRunningInsecureContent: false
      }
    });

    hardenWebContents(customizerWindow);

    const showSafely = () => {
      if (customizerShowTimer) {
        clearTimeout(customizerShowTimer);
        customizerShowTimer = null;
      }
      if (customizerWindow && !customizerWindow.isDestroyed() && !customizerWindow.isVisible()) {
        customizerWindow.show();
        customizerWindow.focus();
      }
    };

    customizerWindow.once('ready-to-show', showSafely);
    customizerShowTimer = setTimeout(showSafely, 500);

    customizerWindow.webContents.on('did-finish-load', () => {
      if (!customizerWindow || customizerWindow.isDestroyed()) return;
      safeSend(customizerWindow, 'settings:changed', settingsStore.getAll());
      safeSend(customizerWindow, 'i18n:changed', getT());
    });

    customizerWindow.on('closed', () => {
      if (customizerShowTimer) {
        clearTimeout(customizerShowTimer);
        customizerShowTimer = null;
      }
      customizerWindow = null;
      // Revert any uncommitted live preview when studio closes
      safeSend(mainWindow, 'settings:changed', settingsStore ? settingsStore.getAll() : {});
    });

    if (fs.existsSync(customizerHtml)) {
      customizerWindow.loadFile(customizerHtml);
    } else {
      console.warn('[main] Customizer HTML not found:', customizerHtml);
      customizerWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(
        '<!doctype html><html><body style="margin:0;background:rgba(16,16,24,0.92);color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;"><div>Vinyl Studio UI loading…</div></body></html>'
      ));
    }

    return customizerWindow;
  }

  function broadcastSettings(updated) {
    safeSend(mainWindow, 'settings:changed', updated);
    safeSend(customizerWindow, 'settings:changed', updated);
    rebuildTrayMenu();
  }

  function applySettingSideEffects(updated, { skipBroadcast = false, syncLayer = false } = {}) {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (syncLayer) {
        syncLayerWithBridge();
      }
      if (updated.clickThroughLock) {
        applyIgnoreMouse(true);
      }
    }
    if (!skipBroadcast) {
      broadcastSettings(updated);
    }
  }

  function setLayerMode(mode, targetHwnd = null, expectedTitle = null, options = {}) {
    if (mode !== 'top' && mode !== 'window' && mode !== 'wallpaper') {
      return settingsStore.getAll();
    }
    if (mode === 'window') {
      activeTargetHwnd = targetHwnd;
      activeExpectedTitle = expectedTitle;
    } else {
      activeTargetHwnd = null;
      activeExpectedTitle = null;
    }

    const updated = settingsStore.update({
      layerMode: mode,
      alwaysOnTop: mode === 'top'
    });
    applySettingSideEffects(updated, options);
    return updated;
  }

  function changeLanguage(langCode) {
    const updated = settingsStore.update({ language: langCode });
    const t = getTranslations(updated.language);
    safeSend(mainWindow, 'i18n:changed', t);
    safeSend(customizerWindow, 'i18n:changed', t);
    safeSend(mainWindow, 'settings:changed', updated);
    safeSend(customizerWindow, 'settings:changed', updated);
    if (tray) {
      tray.setToolTip(t.trayTooltip);
    }
    rebuildTrayMenu();
    return updated;
  }

  function commitSettings(rawPartial, options = {}) {
    if (!isPlainObject(rawPartial)) return settingsStore.getAll();
    const clean = sanitizePartial(rawPartial, { allowlist: ALLOWED_KEYS });

    // Reject direct untrusted non-empty videoPath edits (setting requires dialog:pick-video)
    if (Object.prototype.hasOwnProperty.call(clean, 'videoPath') && clean.videoPath !== null) {
      delete clean.videoPath;
    }

    // Derived field always follows layerMode
    delete clean.alwaysOnTop;

    const current = settingsStore.getAll();
    const nextLayerMode = clean.layerMode;
    const nextLanguage = clean.language;
    const nextSize = clean.size;
    const hasPreferredAppId = Object.prototype.hasOwnProperty.call(clean, 'preferredAppId');
    const nextPreferredAppId = clean.preferredAppId;

    delete clean.layerMode;
    delete clean.language;
    delete clean.size;

    const willChangeLanguage = Boolean(nextLanguage && nextLanguage !== current.language);
    const sideEffectOpts = { skipBroadcast: willChangeLanguage };

    let updated = current;
    if (Object.keys(clean).length > 0) {
      updated = settingsStore.update(clean, options);
    }

    if (hasPreferredAppId && nextPreferredAppId !== current.preferredAppId) {
      sendToBridge({ cmd: 'set_session', appId: nextPreferredAppId });
    }

    if (typeof nextSize === 'number' && Number.isFinite(nextSize) && nextSize !== updated.size) {
      if (!updated.pinned || options.allowSizeWhenPinned) {
        updated = resizeWidgetKeepCenter(nextSize, sideEffectOpts);
      }
    }

    const shouldSyncLayer = Object.prototype.hasOwnProperty.call(clean, 'lockPageTitle');
    if (nextLayerMode && nextLayerMode !== updated.layerMode) {
      updated = setLayerMode(nextLayerMode, null, null, sideEffectOpts);
    } else if (Object.keys(clean).length > 0) {
      applySettingSideEffects(updated, { ...sideEffectOpts, syncLayer: shouldSyncLayer });
    }

    if (willChangeLanguage) {
      updated = changeLanguage(nextLanguage);
    }

    return updated;
  }

  function applyThemeById(themeId) {
    if (typeof themeId !== 'string') return settingsStore.getAll();
    const defaults = getThemeDefaultsForId(themeId);
    if (!defaults) return settingsStore.getAll();
    const updated = settingsStore.update(defaults);
    applySettingSideEffects(updated);
    return updated;
  }

  function lockBehindLayer() {
    const t = getT();
    if (!isWin) {
      setLayerMode('wallpaper');
      return Promise.resolve({
        mode: 'wallpaper',
        displayLabel: t.toastWallpaper,
        targetTitle: t.toastWallpaper
      });
    }

    return new Promise((resolve) => {
      if (!mainWindow || mainWindow.isDestroyed()) {
        resolve({ mode: 'top', displayLabel: t.toastAlwaysOnTop, targetTitle: '' });
        return;
      }
      const s = settingsStore.getAll();
      enforceAlwaysOnTop(mainWindow, false);

      let settled = false;
      let resolver;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        const idx = pendingLayerResolvers.indexOf(resolver);
        if (idx !== -1) {
          pendingLayerResolvers.splice(idx, 1);
        }
        resolve({
          mode: latestLayerState.mode || 'wallpaper',
          displayLabel: latestLayerState.displayLabel || latestLayerState.targetTitle || t.toastWallpaper,
          targetTitle: latestLayerState.targetTitle || ''
        });
      }, 450);
      if (typeof timer.unref === 'function') {
        timer.unref();
      }

      resolver = (state) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({
          mode: state.mode,
          displayLabel: state.displayLabel || state.targetTitle || '',
          targetTitle: state.targetTitle || ''
        });
      };

      pendingLayerResolvers.push(resolver);

      sendToBridge({
        cmd: 'lock_behind',
        vinylHwnd: getHwnd(mainWindow),
        lockPageTitle: s.lockPageTitle
      });
    });
  }

  function centerWidget() {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const s = settingsStore.getAll();
    const centered = computeCenteredBounds(s.size, screen.getPrimaryDisplay().workArea);
    mainWindow.setBounds({
      x: centered.x,
      y: centered.y,
      width: centered.width,
      height: centered.height
    });
    settingsStore.update({ x: centered.x, y: centered.y });
  }

  function resizeWidgetKeepCenter(targetSize, options = {}) {
    if (!mainWindow || mainWindow.isDestroyed()) return settingsStore.getAll();
    if (typeof targetSize !== 'number' || !Number.isFinite(targetSize)) {
      return settingsStore.getAll();
    }
    const oldSettings = settingsStore.getAll();
    const resized = computeResizedBoundsKeepCenter(mainWindow.getBounds(), targetSize, screen);
    if (resized.size === oldSettings.size) return oldSettings;

    mainWindow.setBounds({
      x: resized.x,
      y: resized.y,
      width: resized.width,
      height: resized.height
    });
    sendEnsureFrameless();

    const updated = settingsStore.update(
      { size: resized.size, x: resized.x, y: resized.y },
      { deferSave: true }
    );
    applySettingSideEffects(updated, options);
    return updated;
  }

  function beginDialog() {
    if (activeDialogCount === 0 && mainWindow && !mainWindow.isDestroyed() && mainWindow.isAlwaysOnTop()) {
      enforceAlwaysOnTop(mainWindow, false);
    }
    activeDialogCount += 1;
  }

  function endDialog() {
    activeDialogCount = Math.max(0, activeDialogCount - 1);
    if (activeDialogCount === 0 && mainWindow && !mainWindow.isDestroyed()) {
      if (settingsStore.getAll().layerMode === 'top') {
        syncLayerWithBridge();
      }
    }
  }

  async function pickVideoFile() {
    if (!mainWindow || mainWindow.isDestroyed()) return null;
    const t = getT();
    beginDialog();

    let res;
    try {
      res = await dialog.showOpenDialog(mainWindow, {
        title: t.dialogVideoTitle,
        properties: ['openFile'],
        filters: [
          { name: t.dialogVideoFilter, extensions: ['mp4', 'webm', 'mov', 'mkv', 'm4v'] },
          { name: t.dialogAllFiles, extensions: ['*'] }
        ]
      });
    } finally {
      endDialog();
    }

    if (!res || res.canceled || res.filePaths.length === 0) {
      return null;
    }

    const chosen = res.filePaths[0];
    const updated = settingsStore.update({ videoPath: chosen });
    applySettingSideEffects(updated);
    return chosen;
  }

  async function saveShareCardPng(dataUrl, suggestedName) {
    if (!mainWindow || mainWindow.isDestroyed()) {
      return { ok: false, error: 'window_unavailable' };
    }
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith(PNG_DATA_URL_PREFIX)) {
      return { ok: false, error: 'invalid_data_url' };
    }

    const base64Payload = dataUrl.slice(PNG_DATA_URL_PREFIX.length);
    if (!base64Payload || base64Payload.length > MAX_SHARE_CARD_BASE64_LEN) {
      return { ok: false, error: 'invalid_size' };
    }
    if (!STRICT_BASE64_RE.test(base64Payload)) {
      return { ok: false, error: 'invalid_base64' };
    }

    let pngBuffer;
    try {
      pngBuffer = Buffer.from(base64Payload, 'base64');
    } catch {
      return { ok: false, error: 'invalid_base64' };
    }

    if (pngBuffer.length <= MIN_SHARE_CARD_BYTES || pngBuffer.length > MAX_SHARE_CARD_BYTES) {
      return { ok: false, error: 'invalid_size' };
    }
    if (!pngBuffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
      return { ok: false, error: 'invalid_png_signature' };
    }
    if (nativeImage && typeof nativeImage.createFromBuffer === 'function') {
      try {
        const img = nativeImage.createFromBuffer(pngBuffer);
        if (!img || typeof img.isEmpty !== 'function' || img.isEmpty()) {
          return { ok: false, error: 'invalid_png_image' };
        }
      } catch {
        return { ok: false, error: 'invalid_png_image' };
      }
    }

    const safeName = sanitizeShareCardFilename(suggestedName);
    let defaultPath = safeName;
    try {
      const baseDir = app.getPath('pictures') || app.getPath('home');
      if (baseDir) {
        defaultPath = path.join(baseDir, safeName);
      }
    } catch {}

    const t = getT();
    beginDialog();

    let res;
    try {
      res = await dialog.showSaveDialog(mainWindow, {
        title: t.shareCard || 'Export Share Card PNG…',
        defaultPath,
        filters: [{ name: 'PNG Image', extensions: ['png'] }]
      });
    } finally {
      endDialog();
    }

    if (!res || res.canceled || !res.filePath) {
      return { ok: false, canceled: true };
    }

    const targetPath = res.filePath;
    const tmpPath = `${targetPath}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    let shouldCleanup = false;
    try {
      await fs.promises.writeFile(tmpPath, pngBuffer, { flag: 'wx' });
      shouldCleanup = true;
      await fs.promises.rename(tmpPath, targetPath);
      shouldCleanup = false;
      return { ok: true, path: targetPath };
    } catch (err) {
      if (shouldCleanup || (err && err.code !== 'EEXIST')) {
        try {
          await fs.promises.unlink(tmpPath);
        } catch {}
      }
      return { ok: false, error: err && err.message ? err.message : 'write_failed' };
    }
  }

  function getSharedMenuOptions() {
    return {
      Menu,
      settings: settingsStore.getAll(),
      t: getT(),
      isWin,
      languages: LANGUAGES,
      catalog: getThemeCatalog(),
      getThemeDisplayName,
      sanitizePresetConfig,
      latestLayerState,
      activeTargetHwnd,
      onOpenCustomizer: () => openCustomizerWindow(),
      onApplyTheme: (themeId) => applyThemeById(themeId),
      onApplyPreset: (cleanConfig) => applySettingSideEffects(settingsStore.update(cleanConfig)),
      onUpdateSettings: (partial) => applySettingSideEffects(settingsStore.update(partial)),
      onResetVisuals: () => applySettingSideEffects(settingsStore.update({ ...VISUAL_DEFAULTS })),
      onSetLayerMode: (mode, hwnd, title) => setLayerMode(mode, hwnd, title),
      onLockBehindLayer: () => lockBehindLayer(),
      onToggleLockPageTitle: (checked) => {
        const s = settingsStore.getAll();
        if (checked && s.layerMode === 'window' && latestLayerState.targetTitle) {
          activeExpectedTitle = latestLayerState.targetTitle;
        }
        applySettingSideEffects(settingsStore.update({ lockPageTitle: checked }));
      },
      onChangeLanguage: (langCode) => changeLanguage(langCode),
      onTriggerShareCard: () => safeSend(mainWindow, 'share-card:trigger'),
      onCenterWidget: () => centerWidget(),
      onQuit: () => app.quit()
    };
  }

  function rebuildTrayMenu() {
    if (!tray) return;
    const isVisible = mainWindow && !mainWindow.isDestroyed() ? mainWindow.isVisible() : true;
    const menu = buildTrayMenu({
      ...getSharedMenuOptions(),
      isVisible,
      onToggleVisibility: () => {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        if (mainWindow.isVisible()) {
          mainWindow.hide();
        } else {
          if (settingsStore.getAll().layerMode === 'window') {
            setLayerMode('top');
          }
          mainWindow.show();
        }
        rebuildTrayMenu();
      }
    });
    tray.setContextMenu(menu);
  }

  function createTray() {
    const icon = getIcon();
    const t = getT();
    tray = new Tray(icon);
    tray.setToolTip(t.trayTooltip);
    tray.on('click', () => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (settingsStore.getAll().layerMode === 'window' && !mainWindow.isVisible()) {
        setLayerMode('top');
      }
      if (mainWindow.isVisible()) {
        mainWindow.focus();
      } else {
        mainWindow.show();
      }
      rebuildTrayMenu();
    });
    rebuildTrayMenu();
  }

  function registerIpc() {
    ipcMain.on('media:command', (evt, cmdObj) => {
      if (!isMainSender(evt)) return;
      if (!isPlainObject(cmdObj)) return;
      const cmd = cmdObj.cmd;
      if (typeof cmd !== 'string' || !ALLOWED_MEDIA_COMMANDS.has(cmd)) return;

      const cleanCmd = { cmd };
      if (cmd === 'seek' || cmd === 'seek_and_resume') {
        if (typeof cmdObj.positionSec === 'number' && Number.isFinite(cmdObj.positionSec)) {
          cleanCmd.positionSec = Math.max(0, cmdObj.positionSec);
        }
        if (cmd === 'seek_and_resume' && typeof cmdObj.resume === 'boolean') {
          cleanCmd.resume = cmdObj.resume;
        }
      }
      sendToBridge(cleanCmd);
    });

    ipcMain.on('interaction:active', (evt, active) => {
      if (!isMainSender(evt)) return;
      isUserInteracting = Boolean(active);
      if (isUserInteracting) {
        applyIgnoreMouse(false);
      }
    });

    ipcMain.on('hud:bounds', (evt, bounds) => {
      if (!isMainSender(evt)) return;
      customHudBounds = isPlainObject(bounds) ? sanitizeCustomHudBounds(bounds) : null;
    });

    ipcMain.handle('layer:cycle', async (evt) => {
      if (!isMainSender(evt)) return null;
      const s = settingsStore.getAll();
      const t = getT();
      if (s.layerMode === 'top') {
        return lockBehindLayer();
      }
      setLayerMode('top');
      return {
        mode: 'top',
        displayLabel: t.toastAlwaysOnTop,
        targetTitle: ''
      };
    });

    ipcMain.on('window:drag-start', (evt) => {
      if (!isMainSender(evt)) return;
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (settingsStore.getAll().pinned) return;
      stopDragLoop();
      closeCustomContextMenu();
      isUserInteracting = true;
      applyIgnoreMouse(false);
      const cursor = screen.getCursorScreenPoint();
      const bounds = mainWindow.getBounds();
      const expected = getWindowDimensions(settingsStore.getAll().size);
      dragOrigin = {
        cursorX: cursor.x,
        cursorY: cursor.y,
        winX: bounds.x,
        winY: bounds.y,
        winW: expected.width,
        winH: expected.height,
        lastX: bounds.x,
        lastY: bounds.y
      };
      // Poll cursor directly at ~120Hz in main process so the disc stays locked 1:1 to the mouse
      dragTimer = setInterval(syncDragPosition, 8);
    });

    ipcMain.on('window:drag-move', (evt) => {
      if (!isMainSender(evt)) return;
      syncDragPosition();
    });

    ipcMain.on('window:drag-end', (evt) => {
      if (!isMainSender(evt)) return;
      syncDragPosition();
      stopDragLoop();
      isUserInteracting = false;
      if (!mainWindow || mainWindow.isDestroyed() || !dragOrigin) {
        dragOrigin = null;
        return;
      }
      const { winW, winH } = dragOrigin;
      dragOrigin = null;
      const bounds = mainWindow.getBounds();
      const safePos = ensureOnScreen(bounds.x, bounds.y, winW, winH, screen);
      if (safePos.x !== bounds.x || safePos.y !== bounds.y) {
        mainWindow.setBounds({ x: safePos.x, y: safePos.y, width: winW, height: winH });
      }
      settingsStore.update({ x: safePos.x, y: safePos.y });
    });

    ipcMain.handle('window:resize', (evt, newSize) => {
      if (!isMainSender(evt)) return null;
      if (settingsStore.getAll().pinned) {
        return settingsStore.getAll();
      }
      return resizeWidgetKeepCenter(newSize);
    });

    ipcMain.handle('settings:get', (evt) => {
      if (!isTrustedSender(evt)) return null;
      return settingsStore.getAll();
    });

    ipcMain.handle('settings:update', (evt, partial) => {
      if (!isTrustedSender(evt)) return null;
      return commitSettings(partial);
    });

    ipcMain.handle('i18n:get', (evt) => {
      if (!isTrustedSender(evt)) return null;
      return getT();
    });

    ipcMain.handle('dialog:pick-video', async (evt) => {
      if (!isMainSender(evt)) return null;
      return pickVideoFile();
    });

    ipcMain.handle('theme:apply', (evt, themeId) => {
      if (!isTrustedSender(evt)) return null;
      if (typeof themeId !== 'string' || !themeId.trim()) {
        return settingsStore.getAll();
      }
      return applyThemeById(themeId.trim());
    });

    ipcMain.handle('share-card:save', async (evt, dataUrl, suggestedName) => {
      if (!isMainSender(evt)) return { ok: false, error: 'unauthorized' };
      return saveShareCardPng(dataUrl, suggestedName);
    });

    ipcMain.on('context-menu:show', (evt, mediaMeta) => {
      if (!isMainSender(evt)) return;
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (isWin) {
        sendToBridge({ cmd: 'list_windows' });
      }
      if (isContextMenuOpen) {
        closeCustomContextMenu();
        return;
      }
      void openCustomContextMenu(mediaMeta);
    });

    ipcMain.on('ctx-menu:select', (evt, itemId) => {
      if (!isContextMenuSender(evt)) return;
      const cb = ctxMenuCallbacks.get(String(itemId || ''));
      closeCustomContextMenu();
      if (typeof cb === 'function') {
        try {
          cb();
        } catch (err) {
          console.error('[ctx-menu] action error:', err);
        }
      }
    });

    ipcMain.on('ctx-menu:resize', (evt, size) => {
      if (!isContextMenuSender(evt)) return;
      if (!contextMenuWindow || contextMenuWindow.isDestroyed() || !isPlainObject(size)) return;
      const w = Math.max(180, Math.min(540, Math.round(Number(size.width) || 248)));
      const h = Math.max(60, Math.min(520, Math.round(Number(size.height) || 320)));
      const wa = ctxMenuAnchor.workArea || screen.getPrimaryDisplay().workArea;
      const nx = ctxMenuAnchor.direction === 'left'
        ? Math.max(wa.x + 4, ctxMenuAnchor.x - w + 10)
        : Math.min(wa.x + wa.width - w - 4, ctxMenuAnchor.x - 10);
      const ny = Math.max(wa.y + 4, Math.min(wa.y + wa.height - h - 4, ctxMenuAnchor.y - 10));
      contextMenuWindow.setBounds({ x: Math.round(nx), y: Math.round(ny), width: w, height: h });
    });

    ipcMain.on('ctx-menu:close', (evt) => {
      if (!isContextMenuSender(evt)) return;
      closeCustomContextMenu();
    });

    // --- Customizer Studio IPC ---
    ipcMain.handle('customizer:open', (evt) => {
      if (!isTrustedSender(evt)) return false;
      openCustomizerWindow();
      return true;
    });

    ipcMain.handle('customizer:get-themes', (evt) => {
      if (!isTrustedSender(evt)) return null;
      return getThemesPayload();
    });

    ipcMain.on('customizer:preview', (evt, partial) => {
      if (!isCustomizerSender(evt)) return;
      if (!isPlainObject(partial)) return;
      // Support live widget resize directly while dragging the Size slider in Vinyl Studio
      if (typeof partial.size === 'number' && Number.isFinite(partial.size)) {
        resizeWidgetKeepCenter(partial.size, { skipBroadcast: true });
      }
      const cleanVisual = sanitizePartial(partial, { allowlist: ALLOWED_VISUAL_KEYS });
      if (Object.keys(cleanVisual).length === 0) return;
      // Zero disk write: send live preview patch directly to mainWindow
      safeSend(mainWindow, 'settings:preview', cleanVisual);
    });

    ipcMain.handle('customizer:commit', (evt, partial) => {
      if (!isCustomizerSender(evt)) return null;
      return commitSettings(partial, { allowSizeWhenPinned: true });
    });

    ipcMain.handle('customizer:apply-theme', (evt, themeId) => {
      if (!isCustomizerSender(evt)) return null;
      if (typeof themeId !== 'string' || !themeId.trim()) {
        return settingsStore.getAll();
      }
      return applyThemeById(themeId.trim());
    });

    ipcMain.handle('customizer:save-preset', (evt, payload) => {
      if (!isCustomizerSender(evt)) return null;
      if (!isPlainObject(payload)) return { error: 'invalid_payload', settings: settingsStore.getAll() };

      const name = sanitizePresetName(payload.name);
      if (!name) return { error: 'invalid_name', settings: settingsStore.getAll() };

      const current = settingsStore.getAll();
      const rawConfig = isPlainObject(payload.config) ? payload.config : current;
      const config = sanitizePartial(rawConfig, { allowlist: ALLOWED_VISUAL_KEYS });

      const presets = Array.isArray(current.userPresets) ? [...current.userPresets] : [];
      const existingIdx = presets.findIndex((p) => p.name.toLowerCase() === name.toLowerCase());
      const now = Date.now();
      let savedPreset;

      if (existingIdx >= 0) {
        savedPreset = {
          id: presets[existingIdx].id,
          name,
          updatedAt: now,
          config
        };
        presets.splice(existingIdx, 1);
        presets.unshift(savedPreset);
      } else {
        savedPreset = {
          id: sanitizePresetId(payload.id),
          name,
          updatedAt: now,
          config
        };
        presets.unshift(savedPreset);
      }

      const trimmed = presets.slice(0, MAX_USER_PRESETS);
      const updated = settingsStore.update({ userPresets: trimmed });
      broadcastSettings(updated);
      return { settings: updated, preset: savedPreset };
    });

    ipcMain.handle('customizer:delete-preset', (evt, id) => {
      if (!isCustomizerSender(evt)) return null;
      if (typeof id !== 'string' || !id.trim()) return settingsStore.getAll();
      const current = settingsStore.getAll();
      const filtered = (current.userPresets || []).filter((p) => p.id !== id.trim());
      if (filtered.length === (current.userPresets || []).length) {
        return current;
      }
      const updated = settingsStore.update({ userPresets: filtered });
      broadcastSettings(updated);
      return updated;
    });

    ipcMain.handle('customizer:reset-visuals', (evt) => {
      if (!isCustomizerSender(evt)) return null;
      const updated = settingsStore.update({ ...VISUAL_DEFAULTS });
      applySettingSideEffects(updated);
      return updated;
    });

    ipcMain.handle('customizer:export-theme-code', (evt, name) => {
      if (!isCustomizerSender(evt)) return { ok: false, code: null, name: null, error: 'unauthorized' };
      const codec = loadThemeCodecSafe();
      if (!codec || typeof codec.encodeThemeCode !== 'function') {
        return { ok: false, code: null, name: null, error: 'codec_unavailable' };
      }
      try {
        const result = codec.encodeThemeCode(name, settingsStore.getAll(), ALLOWED_VISUAL_KEYS);
        if (result && result.ok) {
          return {
            ok: true,
            code: result.code,
            name: result.name,
            error: null
          };
        }
        return {
          ok: false,
          code: null,
          name: result && typeof result.name === 'string' ? result.name : null,
          error: (result && result.error) || 'encode_failed'
        };
      } catch (err) {
        return {
          ok: false,
          code: null,
          name: null,
          error: err && err.message ? err.message : 'encode_failed'
        };
      }
    });

    ipcMain.handle('customizer:import-theme-code', (evt, code) => {
      if (!isCustomizerSender(evt)) return { ok: false, error: 'unauthorized' };
      const codec = loadThemeCodecSafe();
      if (!codec || typeof codec.decodeThemeCode !== 'function') {
        return { ok: false, error: 'codec_unavailable' };
      }
      try {
        const decoded = codec.decodeThemeCode(
          code,
          (raw) => (
            typeof settingsStore.sanitizePartial === 'function'
              ? settingsStore.sanitizePartial(raw, { allowlist: ALLOWED_VISUAL_KEYS })
              : sanitizePartial(raw, { allowlist: ALLOWED_VISUAL_KEYS })
          ),
          ALLOWED_VISUAL_KEYS
        );
        if (!decoded || !decoded.ok || !isPlainObject(decoded.settings)) {
          return { ok: false, error: (decoded && decoded.error) || 'decode_failed' };
        }
        const updated = commitSettings({ ...decoded.settings, themeId: 'custom' });
        return {
          ok: true,
          name: decoded.name,
          settings: updated
        };
      } catch (err) {
        return {
          ok: false,
          error: err && err.message ? err.message : 'decode_failed'
        };
      }
    });

    ipcMain.on('customizer:minimize', (evt) => {
      if (!isCustomizerSender(evt)) return;
      if (customizerWindow && !customizerWindow.isDestroyed()) {
        customizerWindow.minimize();
      }
    });

    ipcMain.on('customizer:close', (evt) => {
      if (!isCustomizerSender(evt)) return;
      if (customizerWindow && !customizerWindow.isDestroyed()) {
        customizerWindow.close();
      }
    });

    ipcMain.on('app:quit', (evt) => {
      if (!isTrustedSender(evt)) return;
      app.quit();
    });
  }

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
    session.defaultSession.setPermissionCheckHandler(() => false);
    app.on('web-contents-created', (_event, contents) => {
      contents.on('will-attach-webview', (e) => e.preventDefault());
    });
    settingsStore = new SettingsStore();
    registerMediaProtocol({
      protocol,
      getActiveVideoPath: () => (settingsStore ? settingsStore.getAll().videoPath : null),
      isWin
    });
    registerIpc();
    createWindow();
    createTray();

    try {
      if (isWin) {
        await startAudioTcpServer();
      }
      spawnMediaBridge();
    } catch (err) {
      console.error('Failed to start MediaBridge/audio server:', err);
    }
  });

  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      centerWidget();
      if (settingsStore && settingsStore.getAll().layerMode === 'top') {
        enforceAlwaysOnTop(mainWindow, true);
      }
    }
  });

  app.on('before-quit', () => {
    isQuitting = true;

    if (hitTestTimer) { clearInterval(hitTestTimer); hitTestTimer = null; }
    stopDragLoop();
    stopCtxMenuDismissWatch();
    if (contextMenuWindow && !contextMenuWindow.isDestroyed()) {
      try { contextMenuWindow.destroy(); } catch {}
      contextMenuWindow = null;
    }
    if (revealFallbackTimer) { clearTimeout(revealFallbackTimer); revealFallbackTimer = null; }
    if (revealDelayTimer) { clearTimeout(revealDelayTimer); revealDelayTimer = null; }
    if (bridgeRestartTimer) { clearTimeout(bridgeRestartTimer); bridgeRestartTimer = null; }
    if (bridgeKillTimer) { clearTimeout(bridgeKillTimer); bridgeKillTimer = null; }
    if (customizerShowTimer) { clearTimeout(customizerShowTimer); customizerShowTimer = null; }

    if (settingsStore) {
      settingsStore.flushSave();
    }

    if (platformBridge) {
      platformBridge.stop();
    }
    if (bridgeProcess && !bridgeProcess.killed) {
      const proc = bridgeProcess;
      sendToBridge({ cmd: 'quit' });
      bridgeKillTimer = setTimeout(() => {
        bridgeKillTimer = null;
        if (proc && !proc.killed) {
          try { proc.kill(); } catch {}
        }
      }, 250);
      if (typeof bridgeKillTimer.unref === 'function') {
        bridgeKillTimer.unref();
      }
    }

    for (const socket of activeAudioSockets) {
      try { socket.destroy(); } catch {}
    }
    activeAudioSockets.clear();

    if (audioServer) {
      try { audioServer.close(); } catch {}
      audioServer = null;
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  startApp();
}
