const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  ipcMain,
  screen,
  dialog,
  nativeImage,
  protocol
} = require('electron');
const path = require('path');
const fs = require('fs');
const net = require('net');
const zlib = require('zlib');
const { Readable } = require('stream');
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

process.on('uncaughtException', (err) => {
  console.error('[main] Uncaught exception:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('[main] Unhandled rejection:', reason);
});

// Allow Web Audio AudioContext to start immediately without requiring a gesture
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'vinyl-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true
    }
  }
]);

const ALLOWED_MEDIA_COMMANDS = new Set([
  'play',
  'pause',
  'toggle',
  'next',
  'prev',
  'seek',
  'seek_and_resume'
]);

const FALLBACK_THEME_CATALOG = [
  {
    id: 'gta6-vice-sunset',
    category: 'gta6',
    accent: '#ea027b',
    secondary: '#ffa121',
    defaults: { customAccent: '#ea027b', customSecondary: '#ffa121', vinylMaterial: 'translucent-smoke', tonearmFinish: 'anodized-pink', spindleStyle: 'led-ring', badgeStyle: 'neon-border', visualizerMode: 'ring-bars', showProgressRing: true }
  },
  {
    id: 'gta6-leonida-ocean',
    category: 'gta6',
    accent: '#50b9de',
    secondary: '#e1417e',
    defaults: { customAccent: '#50b9de', customSecondary: '#e1417e', vinylMaterial: 'neon-splatter', tonearmFinish: 'anodized-cyan', spindleStyle: 'led-ring', badgeStyle: 'neon-border', visualizerMode: 'waveform', showProgressRing: true }
  },
  {
    id: 'gta6-vice-gold',
    category: 'gta6',
    accent: '#ffc521',
    secondary: '#a678c4',
    defaults: { customAccent: '#ffc521', customSecondary: '#a678c4', vinylMaterial: 'gold-foil', tonearmFinish: 'brushed-gold', spindleStyle: 'gold-cap', badgeStyle: 'glass-pill', visualizerMode: 'vu-arc', showProgressRing: true }
  },
  {
    id: 'gta6-midnight-flamingo',
    category: 'gta6',
    accent: '#ff568f',
    secondary: '#79b7cc',
    defaults: { customAccent: '#ff568f', customSecondary: '#79b7cc', vinylMaterial: 'marble-swirl', tonearmFinish: 'matte-black', spindleStyle: 'diamond', badgeStyle: 'neon-border', visualizerMode: 'radial-dots', showProgressRing: true }
  },
  {
    id: 'obsidian-studio',
    category: 'studio',
    accent: '#f2ead6',
    secondary: '#8c9099',
    defaults: { customAccent: '#f2ead6', customSecondary: '#8c9099', vinylMaterial: 'classic-black', tonearmFinish: 'chrome', spindleStyle: 'classic-chrome', badgeStyle: 'glass-pill', visualizerMode: 'pulse-halo', showProgressRing: true }
  },
  {
    id: 'champagne-gold',
    category: 'studio',
    accent: '#e4c07a',
    secondary: '#faeccb',
    defaults: { customAccent: '#e4c07a', customSecondary: '#faeccb', vinylMaterial: 'gold-foil', tonearmFinish: 'brushed-gold', spindleStyle: 'gold-cap', badgeStyle: 'glass-pill', visualizerMode: 'pulse-halo', showProgressRing: true }
  },
  {
    id: 'arctic-glass',
    category: 'studio',
    accent: '#a4e0f8',
    secondary: '#e8f7ff',
    defaults: { customAccent: '#a4e0f8', customSecondary: '#e8f7ff', vinylMaterial: 'clear-crystal', tonearmFinish: 'titanium', spindleStyle: 'classic-chrome', badgeStyle: 'glass-pill', visualizerMode: 'waveform', showProgressRing: true }
  },
  {
    id: 'cyber-emerald',
    category: 'studio',
    accent: '#10e88a',
    secondary: '#149466',
    defaults: { customAccent: '#10e88a', customSecondary: '#149466', vinylMaterial: 'neon-splatter', tonearmFinish: 'matte-black', spindleStyle: 'led-ring', badgeStyle: 'neon-border', visualizerMode: 'ring-bars', showProgressRing: true }
  },
  {
    id: 'sakura-lofi',
    category: 'aesthetic',
    accent: '#f4a8c0',
    secondary: '#e8c4b2',
    defaults: { customAccent: '#f4a8c0', customSecondary: '#e8c4b2', vinylMaterial: 'marble-swirl', tonearmFinish: 'rose-gold', spindleStyle: 'minimal-dot', badgeStyle: 'glass-pill', visualizerMode: 'radial-dots', showProgressRing: true }
  },
  {
    id: 'retro-amber',
    category: 'aesthetic',
    accent: '#e09438',
    secondary: '#f2daa8',
    defaults: { customAccent: '#e09438', customSecondary: '#f2daa8', vinylMaterial: 'translucent-smoke', tonearmFinish: 'brushed-gold', spindleStyle: 'gold-cap', badgeStyle: 'retro-label', visualizerMode: 'vu-arc', showProgressRing: true }
  },
  {
    id: 'crimson-vinyl',
    category: 'aesthetic',
    accent: '#e02848',
    secondary: '#ff808e',
    defaults: { customAccent: '#e02848', customSecondary: '#ff808e', vinylMaterial: 'marble-swirl', tonearmFinish: 'matte-black', spindleStyle: 'led-ring', badgeStyle: 'neon-border', visualizerMode: 'ring-bars', showProgressRing: true }
  },
  {
    id: 'ocean-breeze',
    category: 'aesthetic',
    accent: '#60c8d0',
    secondary: '#a4e4e0',
    defaults: { customAccent: '#60c8d0', customSecondary: '#a4e4e0', vinylMaterial: 'translucent-smoke', tonearmFinish: 'titanium', spindleStyle: 'minimal-dot', badgeStyle: 'glass-pill', visualizerMode: 'waveform', showProgressRing: true }
  }
];

function startApp() {
  const isWin = process.platform === 'win32';

  let mainWindow = null;
  let customizerWindow = null;
  let tray = null;
  let settingsStore = null;
  let bridgeProcess = null;
  let platformBridge = null;
  let audioServer = null;
  let audioPort = 0;
  const activeAudioSockets = new Set();

  let dragOrigin = null;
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
  let customHudBounds = null;

  let windowLoaded = false;
  let bridgeReady = false;
  let windowRevealed = false;

  function escapeMenuLabel(label) {
    const str = String(label == null ? '' : label);
    return isWin ? str.replace(/&/g, '&&') : str;
  }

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

  function isMainSender(event) {
    return Boolean(
      event &&
      event.sender &&
      mainWindow &&
      !mainWindow.isDestroyed() &&
      mainWindow.webContents &&
      !mainWindow.webContents.isDestroyed() &&
      event.sender === mainWindow.webContents
    );
  }

  function isCustomizerSender(event) {
    return Boolean(
      event &&
      event.sender &&
      customizerWindow &&
      !customizerWindow.isDestroyed() &&
      customizerWindow.webContents &&
      !customizerWindow.webContents.isDestroyed() &&
      event.sender === customizerWindow.webContents
    );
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
        defaults: { ...item.defaults }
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
        return {
          ...item,
          id: item.id,
          category: typeof item.category === 'string'
            ? item.category
            : typeof item.group === 'string'
              ? item.group
              : inferThemeCategory(item.id),
          name: item.name || item.label || item.id,
          accent: item.accent || rawDefaults.customAccent || '#ea027b',
          secondary: item.secondary || rawDefaults.customSecondary || '#50b9de',
          defaults: sanitizePartial(rawDefaults, { allowlist: ALLOWED_VISUAL_KEYS })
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

  function getThemeDefaultsForId(themeId) {
    const catalog = getThemeCatalog();
    const theme = catalog.find((item) => item.id === themeId);
    if (!theme) return null;
    const mod = loadThemesSafe();
    let defaults = isPlainObject(theme.defaults) ? { ...theme.defaults } : {};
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
    defaults.themeId = theme.id;
    return sanitizePartial(defaults, { allowlist: ALLOWED_VISUAL_KEYS });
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

  function getWindowDimensions(discSize) {
    const width = Math.round(discSize * 1.34);
    const height = Math.round(discSize * 1.18);
    return { width, height };
  }

  function getWindowHwndString(win) {
    if (!isWin || !win || win.isDestroyed()) return null;
    try {
      const buf = win.getNativeWindowHandle();
      if (buf.length >= 8) {
        return buf.readBigUInt64LE(0).toString();
      }
      return buf.readUInt32LE(0).toString();
    } catch {
      return null;
    }
  }

  function normalizePathForCompare(p) {
    const resolved = path.resolve(p);
    return isWin ? resolved.toLowerCase() : resolved;
  }

  function getMimeType(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    switch (ext) {
      case '.mp4':
      case '.m4v':
        return 'video/mp4';
      case '.webm':
        return 'video/webm';
      case '.mov':
        return 'video/quicktime';
      case '.mkv':
        return 'video/x-matroska';
      case '.avi':
        return 'video/x-msvideo';
      default:
        return 'application/octet-stream';
    }
  }

  function parseByteRange(rangeHeader, fileSize) {
    if (!rangeHeader || typeof rangeHeader !== 'string') return null;
    const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
    if (!match) return { invalid: true };

    const startStr = match[1];
    const endStr = match[2];
    if (!startStr && !endStr) return { invalid: true };

    if (fileSize <= 0) return { invalid: true };

    let start;
    let end;

    if (startStr === '') {
      // Suffix range: bytes=-N
      const suffixLen = Number.parseInt(endStr, 10);
      if (!Number.isFinite(suffixLen) || suffixLen <= 0) return { invalid: true };
      start = Math.max(0, fileSize - suffixLen);
      end = fileSize - 1;
    } else {
      start = Number.parseInt(startStr, 10);
      if (!Number.isFinite(start) || start < 0 || start >= fileSize) return { invalid: true };
      if (endStr === '') {
        end = fileSize - 1;
      } else {
        end = Number.parseInt(endStr, 10);
        if (!Number.isFinite(end) || end < start) return { invalid: true };
        end = Math.min(end, fileSize - 1);
      }
    }

    return { start, end };
  }

  function registerMediaProtocol() {
    protocol.handle('vinyl-media', async (request) => {
      const baseHeaders = { 'X-Content-Type-Options': 'nosniff' };
      try {
        const method = (request.method || 'GET').toUpperCase();
        if (method !== 'GET') {
          return new Response('Method not allowed', { status: 405, headers: baseHeaders });
        }

        const url = new URL(request.url);
        const requestedPath = url.searchParams.get('path');
        const activeVideoPath = settingsStore ? settingsStore.getAll().videoPath : null;

        if (!requestedPath || !activeVideoPath || typeof activeVideoPath !== 'string') {
          return new Response('Forbidden', { status: 403, headers: baseHeaders });
        }

        if (normalizePathForCompare(requestedPath) !== normalizePathForCompare(activeVideoPath)) {
          return new Response('Forbidden', { status: 403, headers: baseHeaders });
        }

        let stat;
        try {
          stat = await fs.promises.stat(activeVideoPath);
        } catch {
          return new Response('Not found', { status: 404, headers: baseHeaders });
        }

        if (!stat.isFile()) {
          return new Response('Not found', { status: 404, headers: baseHeaders });
        }

        const fileSize = stat.size;
        const mimeType = getMimeType(activeVideoPath);
        const rangeHeader = request.headers.get('range');

        const createSafeWebStream = (opts) => {
          const nodeStream = fs.createReadStream(activeVideoPath, opts);
          nodeStream.on('error', () => {
            try {
              nodeStream.destroy();
            } catch {}
          });
          if (request.signal) {
            const onAbort = () => {
              try {
                nodeStream.destroy();
              } catch {}
            };
            if (request.signal.aborted) {
              onAbort();
            } else {
              request.signal.addEventListener('abort', onAbort, { once: true });
              nodeStream.once('close', () => {
                try {
                  request.signal.removeEventListener('abort', onAbort);
                } catch {}
              });
            }
          }
          return Readable.toWeb(nodeStream);
        };

        if (rangeHeader) {
          const parsed = parseByteRange(rangeHeader, fileSize);
          if (!parsed || parsed.invalid) {
            return new Response('Range not satisfiable', {
              status: 416,
              headers: {
                ...baseHeaders,
                'Content-Range': `bytes */${fileSize}`
              }
            });
          }

          const { start, end } = parsed;
          const chunkSize = end - start + 1;
          return new Response(createSafeWebStream({ start, end }), {
            status: 206,
            headers: {
              ...baseHeaders,
              'Content-Range': `bytes ${start}-${end}/${fileSize}`,
              'Accept-Ranges': 'bytes',
              'Content-Length': String(chunkSize),
              'Content-Type': mimeType
            }
          });
        }

        if (fileSize === 0) {
          return new Response(null, {
            status: 200,
            headers: {
              ...baseHeaders,
              'Accept-Ranges': 'bytes',
              'Content-Length': '0',
              'Content-Type': mimeType
            }
          });
        }

        return new Response(createSafeWebStream(), {
          status: 200,
          headers: {
            ...baseHeaders,
            'Accept-Ranges': 'bytes',
            'Content-Length': String(fileSize),
            'Content-Type': mimeType
          }
        });
      } catch {
        return new Response('Internal error', { status: 500, headers: baseHeaders });
      }
    });
  }

  function createTrayVinylIcon() {
    const size = 32;
    const raw = Buffer.alloc(size * (1 + size * 4));
    const cx = (size - 1) / 2;
    const cy = (size - 1) / 2;

    for (let y = 0; y < size; y++) {
      const rowStart = y * (1 + size * 4);
      raw[rowStart] = 0;
      for (let x = 0; x < size; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const idx = rowStart + 1 + x * 4;

        let r = 0, g = 0, b = 0, a = 0;
        if (dist <= 15.0) {
          const edgeAlpha = Math.max(0, Math.min(1, 15.0 - dist + 0.5));
          if (dist <= 1.6) {
            r = 210; g = 210; b = 215; a = 255;
          } else if (dist <= 5.4) {
            r = 218; g = 214; b = 205; a = 255;
          } else {
            const angle = Math.atan2(dy, dx);
            const sheen = Math.pow(Math.max(0, Math.cos(angle * 2 + 1.2)), 6) * 48;
            const groove = Math.sin(dist * 2.5) * 6;
            const base = Math.max(12, Math.min(255, Math.round(22 + sheen + groove)));
            r = base; g = base; b = base + 3;
            a = Math.round(255 * edgeAlpha);
          }
        }

        raw[idx] = r;
        raw[idx + 1] = g;
        raw[idx + 2] = b;
        raw[idx + 3] = a;
      }
    }

    function crc32(buf) {
      let crc = 0xffffffff;
      for (let i = 0; i < buf.length; i++) {
        crc ^= buf[i];
        for (let j = 0; j < 8; j++) {
          crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
        }
      }
      return (crc ^ 0xffffffff) >>> 0;
    }

    function pngChunk(type, data) {
      const typeBuf = Buffer.from(type, 'ascii');
      const lenBuf = Buffer.alloc(4);
      lenBuf.writeUInt32BE(data.length, 0);
      const crcBuf = Buffer.alloc(4);
      crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
      return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
    }

    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(size, 0);
    ihdr.writeUInt32BE(size, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;

    const compressed = zlib.deflateSync(raw);
    const png = Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      pngChunk('IHDR', ihdr),
      pngChunk('IDAT', compressed),
      pngChunk('IEND', Buffer.alloc(0))
    ]);

    return nativeImage.createFromBuffer(png);
  }

  function startAudioTcpServer() {
    return new Promise((resolve, reject) => {
      audioServer = net.createServer((socket) => {
        activeAudioSockets.add(socket);
        socket.setNoDelay(true);
        let pending = Buffer.alloc(0);
        const TARGET_BATCH = 5760;

        socket.on('data', (chunk) => {
          if (isQuitting || !mainWindow || mainWindow.isDestroyed()) return;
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

    const vinylHwnd = getWindowHwndString(mainWindow);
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

  function ensureOnScreen(x, y, width, height) {
    const displays = screen.getAllDisplays();
    const visibleOnAny = displays.some((d) => {
      const wa = d.workArea;
      return (
        x + width > wa.x + 40 &&
        x < wa.x + wa.width - 40 &&
        y + height > wa.y + 40 &&
        y < wa.y + wa.height - 40
      );
    });

    if (visibleOnAny) return { x: Math.round(x), y: Math.round(y) };

    const primary = screen.getPrimaryDisplay().workArea;
    return {
      x: Math.round(primary.x + primary.width - width - 48),
      y: Math.round(primary.y + (primary.height - height) / 2)
    };
  }

  function sendEnsureFrameless() {
    if (!isWin || !mainWindow || mainWindow.isDestroyed()) return;
    const vinylHwnd = getWindowHwndString(mainWindow);
    if (vinylHwnd) {
      sendToBridge({ cmd: 'ensure_frameless', vinylHwnd });
    }
  }

  function enforceAlwaysOnTop(win, enabled) {
    if (!win || win.isDestroyed()) return;
    if (enabled) {
      win.setAlwaysOnTop(true, isWin ? 'screen-saver' : 'floating', 1);
      win.moveTop();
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
      sendEnsureFrameless();
    }
  }

  function startCursorHitTestLoop() {
    if (hitTestTimer) clearInterval(hitTestTimer);
    hitTestTimer = setInterval(() => {
      if (isQuitting || !mainWindow || mainWindow.isDestroyed() || !mainWindow.isVisible()) {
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
      const lx = cursor.x - bounds.x;
      const ly = cursor.y - bounds.y;
      const W = bounds.width;
      const H = bounds.height;
      const discSize = s.size;
      const platterScale = typeof s.platterScale === 'number' && Number.isFinite(s.platterScale)
        ? s.platterScale
        : 1.0;
      const R = discSize * 0.5 * platterScale;
      const cx = W * 0.415;
      const cy = H * 0.48;

      let inside = false;
      if (lx >= 0 && lx <= W && ly >= 0 && ly <= H) {
        const overDisc = Math.hypot(lx - cx, ly - cy) <= R + 6;
        const overTonearm =
          s.showTonearm &&
          lx >= cx + R * 0.22 &&
          lx <= W - 2 &&
          ly >= 2 &&
          ly <= cy + R * 0.62;
        const kx = cx - R * 0.82;
        const ky = cy + R * 0.82;
        const kr = Math.max(12, R * 0.135);
        const overSwitch = Math.hypot(lx - kx, ly - ky) <= kr * 1.45;

        let overMiniControls = false;
        if (s.showMiniControls) {
          if (customHudBounds) {
            const pad = 6;
            overMiniControls =
              lx >= customHudBounds.x - pad &&
              lx <= customHudBounds.x + customHudBounds.width + pad &&
              ly >= customHudBounds.y - pad &&
              ly <= customHudBounds.y + customHudBounds.height + pad;
          } else {
            const pillHalfW = Math.min(W * 0.48, Math.max(76, discSize * 0.34));
            const pillCenterY = Math.min(H - 22, cy + R + 18);
            const pillTop = Math.min(H - 44, pillCenterY - 22);
            const pillBottom = H;
            overMiniControls =
              lx >= cx - pillHalfW &&
              lx <= cx + pillHalfW &&
              ly >= pillTop &&
              ly <= pillBottom;
          }
        }

        inside = overDisc || overTonearm || overSwitch || overMiniControls;
      }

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

  function getAppIcon() {
    const icoPath = path.join(__dirname, '..', 'build', 'icon.ico');
    const pngPath = path.join(__dirname, '..', 'build', 'icon.png');
    const candidate = process.platform === 'win32' && fs.existsSync(icoPath)
      ? icoPath
      : fs.existsSync(pngPath)
        ? pngPath
        : null;
    if (candidate) {
      const img = nativeImage.createFromPath(candidate);
      if (img && !img.isEmpty()) return img;
    }
    return createTrayVinylIcon();
  }

  function createWindow() {
    const s = settingsStore.getAll();
    const { width, height } = getWindowDimensions(s.size);
    const primary = screen.getPrimaryDisplay().workArea;

    let initX = s.x;
    let initY = s.y;
    if (typeof initX !== 'number' || typeof initY !== 'number') {
      initX = primary.x + primary.width - width - 56;
      initY = primary.y + Math.round((primary.height - height) / 2);
    }
    const safePos = ensureOnScreen(initX, initY, width, height);

    mainWindow = new BrowserWindow({
      x: safePos.x,
      y: safePos.y,
      width,
      height,
      icon: getAppIcon(),
      show: false,
      transparent: true,
      frame: false,
      thickFrame: false,
      roundedCorners: false,
      hasShadow: false,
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
      if (settingsStore.getAll().layerMode === 'top') {
        mainWindow.setAlwaysOnTop(true, isWin ? 'screen-saver' : 'floating', 1);
      }
      sendEnsureFrameless();
    });

    mainWindow.on('show', () => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (settingsStore.getAll().layerMode === 'top') {
        enforceAlwaysOnTop(mainWindow, true);
      }
      sendEnsureFrameless();
    });

    mainWindow.on('focus', () => {
      sendEnsureFrameless();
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
    const winWidth = 440;
    const winHeight = 700;

    let display;
    if (mainWindow && !mainWindow.isDestroyed()) {
      display = screen.getDisplayMatching(mainWindow.getBounds());
    } else {
      display = screen.getPrimaryDisplay();
    }
    const wa = display.workArea;

    let x = Math.round(wa.x + (wa.width - winWidth) / 2);
    let y = Math.round(wa.y + (wa.height - winHeight) / 2);

    if (mainWindow && !mainWindow.isDestroyed()) {
      const mb = mainWindow.getBounds();
      const gap = 16;
      const leftCandidate = mb.x - winWidth - gap;
      const rightCandidate = mb.x + mb.width + gap;

      if (leftCandidate >= wa.x + 8) {
        x = leftCandidate;
      } else if (rightCandidate + winWidth <= wa.x + wa.width - 8) {
        x = rightCandidate;
      } else {
        x = Math.max(wa.x + 8, Math.min(wa.x + wa.width - winWidth - 8, leftCandidate));
      }

      const centerY = mb.y + Math.round((mb.height - winHeight) / 2);
      y = Math.max(wa.y + 8, Math.min(wa.y + wa.height - winHeight - 8, centerY));
    }

    customizerWindow = new BrowserWindow({
      x,
      y,
      width: winWidth,
      height: winHeight,
      minWidth: 380,
      minHeight: 540,
      icon: getAppIcon(),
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

  function applySettingSideEffects(updated) {
    if (mainWindow && !mainWindow.isDestroyed()) {
      syncLayerWithBridge();
      if (updated.clickThroughLock) {
        applyIgnoreMouse(true);
      }
    }
    broadcastSettings(updated);
  }

  function setLayerMode(mode, targetHwnd = null, expectedTitle = null) {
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
    applySettingSideEffects(updated);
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

    let updated = current;
    if (Object.keys(clean).length > 0) {
      updated = settingsStore.update(clean, options);
    }

    if (hasPreferredAppId && nextPreferredAppId !== current.preferredAppId) {
      sendToBridge({ cmd: 'set_session', appId: nextPreferredAppId });
    }

    if (typeof nextSize === 'number' && Number.isFinite(nextSize) && nextSize !== updated.size) {
      if (!updated.pinned || options.allowSizeWhenPinned) {
        updated = resizeWidgetKeepCenter(nextSize);
      }
    }

    if (nextLayerMode && nextLayerMode !== updated.layerMode) {
      updated = setLayerMode(nextLayerMode);
    } else if (Object.keys(clean).length > 0) {
      applySettingSideEffects(updated);
    }

    if (nextLanguage && nextLanguage !== updated.language) {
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
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        resolve({
          mode: latestLayerState.mode || 'wallpaper',
          displayLabel: latestLayerState.displayLabel || latestLayerState.targetTitle || t.toastWallpaper,
          targetTitle: latestLayerState.targetTitle || ''
        });
      }, 450);

      pendingLayerResolvers.push((state) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({
          mode: state.mode,
          displayLabel: state.displayLabel || state.targetTitle || '',
          targetTitle: state.targetTitle || ''
        });
      });

      sendToBridge({
        cmd: 'lock_behind',
        vinylHwnd: getWindowHwndString(mainWindow),
        lockPageTitle: s.lockPageTitle
      });
    });
  }

  function centerWidget() {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const s = settingsStore.getAll();
    const { width, height } = getWindowDimensions(s.size);
    const primary = screen.getPrimaryDisplay().workArea;
    const nx = Math.round(primary.x + (primary.width - width) / 2);
    const ny = Math.round(primary.y + (primary.height - height) / 2);
    mainWindow.setPosition(nx, ny);
    settingsStore.update({ x: nx, y: ny });
  }

  function resizeWidgetKeepCenter(targetSize) {
    if (!mainWindow || mainWindow.isDestroyed()) return settingsStore.getAll();
    if (typeof targetSize !== 'number' || !Number.isFinite(targetSize)) {
      return settingsStore.getAll();
    }
    const oldSettings = settingsStore.getAll();
    const newSize = Math.max(180, Math.min(680, Math.round(targetSize)));
    if (newSize === oldSettings.size) return oldSettings;

    const bounds = mainWindow.getBounds();
    const oldCenterX = bounds.x + bounds.width * 0.415;
    const oldCenterY = bounds.y + bounds.height * 0.48;

    const { width: newW, height: newH } = getWindowDimensions(newSize);
    const rawX = Math.round(oldCenterX - newW * 0.415);
    const rawY = Math.round(oldCenterY - newH * 0.48);
    const safePos = ensureOnScreen(rawX, rawY, newW, newH);

    mainWindow.setBounds({ x: safePos.x, y: safePos.y, width: newW, height: newH });
    sendEnsureFrameless();

    const updated = settingsStore.update(
      { size: newSize, x: safePos.x, y: safePos.y },
      { deferSave: true }
    );
    applySettingSideEffects(updated);
    return updated;
  }

  async function pickVideoFile() {
    if (!mainWindow || mainWindow.isDestroyed()) return null;
    const t = getT();
    const wasTop = mainWindow.isAlwaysOnTop();
    if (wasTop) enforceAlwaysOnTop(mainWindow, false);

    const res = await dialog.showOpenDialog(mainWindow, {
      title: t.dialogVideoTitle,
      properties: ['openFile'],
      filters: [
        { name: t.dialogVideoFilter, extensions: ['mp4', 'webm', 'mov', 'mkv', 'm4v'] },
        { name: t.dialogAllFiles, extensions: ['*'] }
      ]
    });

    if (wasTop && mainWindow && !mainWindow.isDestroyed()) {
      enforceAlwaysOnTop(mainWindow, true);
    }

    if (res.canceled || res.filePaths.length === 0) {
      return null;
    }

    const chosen = res.filePaths[0];
    const updated = settingsStore.update({ videoPath: chosen });
    applySettingSideEffects(updated);
    return chosen;
  }

  function buildLanguageSubmenu() {
    const currentLang = settingsStore.getAll().language;
    return LANGUAGES.map((lang) => ({
      label: escapeMenuLabel(lang.label),
      type: 'radio',
      checked: currentLang === lang.code,
      click: () => changeLanguage(lang.code)
    }));
  }

  function buildThemeSubmenu(t) {
    const s = settingsStore.getAll();
    const catalog = getThemeCatalog();
    const gtaThemes = catalog.filter((item) => item.category === 'gta6');
    const studioThemes = catalog.filter((item) => item.category === 'studio');
    const aestheticThemes = catalog.filter((item) => item.category !== 'gta6' && item.category !== 'studio');

    const items = [
      {
        label: escapeMenuLabel(t.customizeStudio),
        accelerator: 'CmdOrCtrl+,',
        click: () => openCustomizerWindow()
      }
    ];

    const pushSection = (headerLabel, list) => {
      if (list.length === 0) return;
      items.push({ type: 'separator' });
      items.push({ label: escapeMenuLabel(headerLabel), enabled: false });
      for (const theme of list) {
        items.push({
          label: escapeMenuLabel(getThemeDisplayName(theme, t)),
          type: 'radio',
          checked: s.themeId === theme.id,
          click: () => applyThemeById(theme.id)
        });
      }
    };

    pushSection(t.themeGtaSection, gtaThemes);
    pushSection(t.themeStudioSection, studioThemes);
    pushSection(t.themeAestheticSection, aestheticThemes);

    if (Array.isArray(s.userPresets) && s.userPresets.length > 0) {
      items.push({ type: 'separator' });
      items.push({
        label: escapeMenuLabel(t.presetsMenu),
        submenu: s.userPresets.map((preset) => ({
          label: escapeMenuLabel(preset.name),
          click: () => {
            const cleanConfig = sanitizePartial(preset.config, { allowlist: ALLOWED_VISUAL_KEYS });
            if (Object.keys(cleanConfig).length > 0) {
              applySettingSideEffects(settingsStore.update(cleanConfig));
            }
          }
        }))
      });
    }

    items.push({ type: 'separator' });
    items.push({
      label: escapeMenuLabel(t.progressRing),
      type: 'checkbox',
      checked: s.showProgressRing,
      click: (item) => applySettingSideEffects(settingsStore.update({ showProgressRing: item.checked }))
    });
    items.push({
      label: escapeMenuLabel(t.miniControls),
      type: 'checkbox',
      checked: s.showMiniControls,
      click: (item) => applySettingSideEffects(settingsStore.update({ showMiniControls: item.checked }))
    });
    items.push({
      label: escapeMenuLabel(t.particlesToggle),
      type: 'checkbox',
      checked: s.showVinylParticles,
      click: (item) => applySettingSideEffects(settingsStore.update({ showVinylParticles: item.checked }))
    });
    items.push({
      label: escapeMenuLabel(t.resetVisuals),
      click: () => applySettingSideEffects(settingsStore.update({ ...VISUAL_DEFAULTS }))
    });

    return items;
  }

  function buildLayerSubmenu(t) {
    const s = settingsStore.getAll();
    const windows = Array.isArray(latestLayerState.windows) ? latestLayerState.windows : [];

    const items = [
      {
        label: escapeMenuLabel(t.layerTop),
        type: 'radio',
        checked: s.layerMode === 'top',
        click: () => setLayerMode('top')
      }
    ];

    if (isWin) {
      items.push({
        label: escapeMenuLabel(t.layerLockBehind),
        type: 'radio',
        checked: s.layerMode === 'window',
        click: () => { void lockBehindLayer(); }
      });
    }

    items.push({
      label: escapeMenuLabel(t.layerWallpaper),
      type: 'radio',
      checked: s.layerMode === 'wallpaper',
      click: () => setLayerMode('wallpaper')
    });

    if (isWin) {
      items.push({ type: 'separator' });
      items.push({
        label: escapeMenuLabel(t.lockBrowserTab),
        type: 'checkbox',
        checked: s.lockPageTitle,
        click: (item) => {
          if (item.checked && s.layerMode === 'window' && latestLayerState.targetTitle) {
            activeExpectedTitle = latestLayerState.targetTitle;
          }
          applySettingSideEffects(settingsStore.update({ lockPageTitle: item.checked }));
        }
      });

      if (windows.length > 0) {
        items.push({ type: 'separator' });
        items.push({ label: escapeMenuLabel(t.chooseTargetWindow), enabled: false });
        for (const win of windows.slice(0, 10)) {
          const isSelected = s.layerMode === 'window' && activeTargetHwnd === win.hwnd;
          items.push({
            label: escapeMenuLabel((win.title || t.toastWindowFallback).slice(0, 44)),
            type: 'radio',
            checked: isSelected,
            click: () => setLayerMode('window', win.hwnd, win.title)
          });
        }
      }
    }

    return items;
  }

  function buildContextMenuTemplate(mediaMeta) {
    const s = settingsStore.getAll();
    const t = getT();
    const meta = mediaMeta || latestMediaState || {};
    const titleText = meta.title ? `${meta.title}${meta.artist ? ' — ' + meta.artist : ''}` : t.noMedia;
    const sessions = Array.isArray(meta.sessions) ? meta.sessions : [];

    const sessionSubmenu = [
      {
        label: escapeMenuLabel(t.autoSource),
        type: 'radio',
        checked: !s.preferredAppId,
        click: () => {
          const updated = settingsStore.update({ preferredAppId: null });
          sendToBridge({ cmd: 'set_session', appId: null });
          applySettingSideEffects(updated);
        }
      }
    ];

    if (sessions.length > 0) {
      sessionSubmenu.push({ type: 'separator' });
      for (const sess of sessions) {
        const shortApp = (sess.appId || 'App').replace(/\.exe$/i, '');
        const rawLabel = sess.title ? `${shortApp}: ${sess.title.slice(0, 32)}` : shortApp;
        sessionSubmenu.push({
          label: escapeMenuLabel(rawLabel),
          type: 'radio',
          checked: s.preferredAppId === sess.appId,
          click: () => {
            const updated = settingsStore.update({ preferredAppId: sess.appId });
            sendToBridge({ cmd: 'set_session', appId: sess.appId });
            applySettingSideEffects(updated);
          }
        });
      }
    }

    return [
      { label: escapeMenuLabel(titleText.slice(0, 48)), enabled: false },
      { type: 'separator' },
      {
        label: escapeMenuLabel(meta.status === 'Playing' ? t.pause : t.play),
        click: () => sendToBridge({ cmd: 'toggle' })
      },
      { label: escapeMenuLabel(t.nextTrack), click: () => sendToBridge({ cmd: 'next' }) },
      { label: escapeMenuLabel(t.prevTrack), click: () => sendToBridge({ cmd: 'prev' }) },
      { type: 'separator' },
      {
        label: escapeMenuLabel(t.customizeStudio),
        accelerator: 'CmdOrCtrl+,',
        click: () => openCustomizerWindow()
      },
      {
        label: escapeMenuLabel(t.themeMenu),
        submenu: buildThemeSubmenu(t)
      },
      {
        label: escapeMenuLabel(t.layerMenu),
        submenu: buildLayerSubmenu(t)
      },
      {
        label: escapeMenuLabel(t.vinylStyle),
        submenu: [
          {
            label: escapeMenuLabel(t.artPicture),
            type: 'radio',
            checked: s.artMode === 'picture',
            click: () => applySettingSideEffects(settingsStore.update({ artMode: 'picture' }))
          },
          {
            label: escapeMenuLabel(t.artBlend),
            type: 'radio',
            checked: s.artMode === 'blend',
            click: () => applySettingSideEffects(settingsStore.update({ artMode: 'blend' }))
          },
          {
            label: escapeMenuLabel(t.artClassic),
            type: 'radio',
            checked: s.artMode === 'classic',
            click: () => applySettingSideEffects(settingsStore.update({ artMode: 'classic' }))
          }
        ]
      },
      {
        label: escapeMenuLabel(t.showTonearm),
        type: 'checkbox',
        checked: s.showTonearm,
        click: (item) => applySettingSideEffects(settingsStore.update({ showTonearm: item.checked }))
      },
      {
        label: escapeMenuLabel(t.notifyTrackChange),
        type: 'checkbox',
        checked: s.showTrackToast,
        click: (item) => applySettingSideEffects(settingsStore.update({ showTrackToast: item.checked }))
      },
      {
        label: escapeMenuLabel(t.crackleMenu),
        submenu: [
          {
            label: escapeMenuLabel(t.crackleOff),
            type: 'radio',
            checked: s.crackleLevel === 0,
            click: () => applySettingSideEffects(settingsStore.update({ crackleLevel: 0 }))
          },
          {
            label: escapeMenuLabel(t.crackleSubtle),
            type: 'radio',
            checked: s.crackleLevel > 0 && s.crackleLevel <= 0.22,
            click: () => applySettingSideEffects(settingsStore.update({ crackleLevel: 0.15 }))
          },
          {
            label: escapeMenuLabel(t.crackleVintage),
            type: 'radio',
            checked: s.crackleLevel > 0.22,
            click: () => applySettingSideEffects(settingsStore.update({ crackleLevel: 0.38 }))
          }
        ]
      },
      {
        label: escapeMenuLabel(t.scratchMenu),
        submenu: [
          {
            label: escapeMenuLabel(t.scratchPrecise),
            type: 'radio',
            checked: s.scratchSensitivity <= 8,
            click: () => applySettingSideEffects(settingsStore.update({ scratchSensitivity: 6.0 }))
          },
          {
            label: escapeMenuLabel(t.scratchBalanced),
            type: 'radio',
            checked: s.scratchSensitivity > 8 && s.scratchSensitivity <= 18,
            click: () => applySettingSideEffects(settingsStore.update({ scratchSensitivity: 12.0 }))
          },
          {
            label: escapeMenuLabel(t.scratchFast),
            type: 'radio',
            checked: s.scratchSensitivity > 18,
            click: () => applySettingSideEffects(settingsStore.update({ scratchSensitivity: 24.0 }))
          }
        ]
      },
      { type: 'separator' },
      {
        label: escapeMenuLabel(t.videoMenu),
        submenu: [
          {
            label: escapeMenuLabel(t.chooseVideo),
            click: () => { void pickVideoFile(); }
          },
          {
            label: escapeMenuLabel(t.rotateVideo),
            type: 'checkbox',
            checked: s.videoRotate,
            enabled: Boolean(s.videoPath),
            click: (item) => applySettingSideEffects(settingsStore.update({ videoRotate: item.checked }))
          },
          {
            label: escapeMenuLabel(t.removeVideo),
            enabled: Boolean(s.videoPath),
            click: () => applySettingSideEffects(settingsStore.update({ videoPath: null }))
          }
        ]
      },
      {
        label: escapeMenuLabel(t.mediaSourceMenu),
        submenu: sessionSubmenu
      },
      { type: 'separator' },
      {
        label: escapeMenuLabel(t.sizeMenu),
        submenu: [
          { label: escapeMenuLabel(t.sizeCompact), type: 'radio', checked: s.size <= 260, click: () => resizeWidgetKeepCenter(240) },
          { label: escapeMenuLabel(t.sizeDefault), type: 'radio', checked: s.size > 260 && s.size <= 380, click: () => resizeWidgetKeepCenter(340) },
          { label: escapeMenuLabel(t.sizeLarge), type: 'radio', checked: s.size > 380 && s.size <= 500, click: () => resizeWidgetKeepCenter(460) },
          { label: escapeMenuLabel(t.sizeGiant), type: 'radio', checked: s.size > 500, click: () => resizeWidgetKeepCenter(560) }
        ]
      },
      {
        label: escapeMenuLabel(t.languageMenu),
        submenu: buildLanguageSubmenu()
      },
      {
        label: escapeMenuLabel(t.lockPosSize),
        type: 'checkbox',
        checked: s.pinned,
        click: (item) => applySettingSideEffects(settingsStore.update({ pinned: item.checked }))
      },
      {
        label: escapeMenuLabel(t.passThrough),
        type: 'checkbox',
        checked: s.clickThroughLock,
        click: (item) => applySettingSideEffects(settingsStore.update({ clickThroughLock: item.checked }))
      },
      {
        label: escapeMenuLabel(t.centerScreen),
        click: () => centerWidget()
      },
      { type: 'separator' },
      {
        label: escapeMenuLabel(t.quit),
        click: () => app.quit()
      }
    ];
  }

  function rebuildTrayMenu() {
    if (!tray) return;
    const s = settingsStore.getAll();
    const t = getT();
    const isVisible = mainWindow && !mainWindow.isDestroyed() ? mainWindow.isVisible() : true;

    const menu = Menu.buildFromTemplate([
      {
        label: escapeMenuLabel(isVisible ? t.hideVinyl : t.showVinyl),
        click: () => {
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
      },
      { type: 'separator' },
      {
        label: escapeMenuLabel(t.themeMenu),
        submenu: buildThemeSubmenu(t)
      },
      {
        label: escapeMenuLabel(t.layerMenu),
        submenu: buildLayerSubmenu(t)
      },
      {
        label: escapeMenuLabel(t.languageMenu),
        submenu: buildLanguageSubmenu()
      },
      {
        label: escapeMenuLabel(t.lockPosSize),
        type: 'checkbox',
        checked: s.pinned,
        click: (item) => applySettingSideEffects(settingsStore.update({ pinned: item.checked }))
      },
      {
        label: escapeMenuLabel(t.passThrough),
        type: 'checkbox',
        checked: s.clickThroughLock,
        click: (item) => applySettingSideEffects(settingsStore.update({ clickThroughLock: item.checked }))
      },
      {
        label: escapeMenuLabel(t.centerScreen),
        click: () => centerWidget()
      },
      { type: 'separator' },
      { label: escapeMenuLabel(t.quit), click: () => app.quit() }
    ]);

    tray.setContextMenu(menu);
  }

  function createTray() {
    const icon = getAppIcon();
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
      if (!bounds || !isPlainObject(bounds)) {
        customHudBounds = null;
        return;
      }
      const { x, y, width, height } = bounds;
      if (
        typeof x === 'number' && Number.isFinite(x) &&
        typeof y === 'number' && Number.isFinite(y) &&
        typeof width === 'number' && Number.isFinite(width) && width > 0 &&
        typeof height === 'number' && Number.isFinite(height) && height > 0
      ) {
        customHudBounds = { x, y, width, height };
      } else {
        customHudBounds = null;
      }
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
      isUserInteracting = true;
      applyIgnoreMouse(false);
      const cursor = screen.getCursorScreenPoint();
      const [wx, wy] = mainWindow.getPosition();
      dragOrigin = {
        cursorX: cursor.x,
        cursorY: cursor.y,
        winX: wx,
        winY: wy
      };
    });

    ipcMain.on('window:drag-move', (evt) => {
      if (!isMainSender(evt)) return;
      if (!mainWindow || mainWindow.isDestroyed() || !dragOrigin) return;
      const cursor = screen.getCursorScreenPoint();
      const nx = Math.round(dragOrigin.winX + (cursor.x - dragOrigin.cursorX));
      const ny = Math.round(dragOrigin.winY + (cursor.y - dragOrigin.cursorY));
      mainWindow.setPosition(nx, ny);
    });

    ipcMain.on('window:drag-end', (evt) => {
      if (!isMainSender(evt)) return;
      isUserInteracting = false;
      if (!mainWindow || mainWindow.isDestroyed() || !dragOrigin) {
        dragOrigin = null;
        return;
      }
      dragOrigin = null;
      const [wx, wy] = mainWindow.getPosition();
      settingsStore.update({ x: wx, y: wy });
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

    ipcMain.on('context-menu:show', (evt, mediaMeta) => {
      if (!isMainSender(evt)) return;
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (isWin) {
        sendToBridge({ cmd: 'list_windows' });
      }
      isContextMenuOpen = true;
      applyIgnoreMouse(false);
      const safeMeta = isPlainObject(mediaMeta) ? mediaMeta : null;
      const menu = Menu.buildFromTemplate(buildContextMenuTemplate(safeMeta));
      menu.popup({
        window: mainWindow,
        callback: () => {
          isContextMenuOpen = false;
        }
      });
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
      const cleanVisual = sanitizePartial(partial, { allowlist: ALLOWED_VISUAL_KEYS });
      if (Object.keys(cleanVisual).length === 0) return;
      // Zero disk write: send live preview patch directly to mainWindow
      safeSend(mainWindow, 'settings:preview', cleanVisual);
    });

    ipcMain.handle('customizer:commit', (evt, partial) => {
      if (!isCustomizerSender(evt)) return null;
      return commitSettings(partial);
    });

    ipcMain.handle('customizer:apply-theme', (evt, themeId) => {
      if (!isCustomizerSender(evt)) return null;
      return applyThemeById(themeId);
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
    settingsStore = new SettingsStore();
    registerMediaProtocol();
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
