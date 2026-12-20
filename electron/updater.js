'use strict';

const UPDATE_CHANNEL = 'updater:status';
const MAX_VERSION_LEN = 64;

function sanitizeVersion(info) {
  if (!info || info.version === null || info.version === undefined) return null;
  const trimmed = String(info.version).trim();
  if (!trimmed) return null;
  return trimmed.slice(0, MAX_VERSION_LEN);
}

function clampPercent(progress) {
  const raw = progress && progress.percent;
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(100, raw));
}

function createSafeLogger(logger) {
  const target = logger && typeof logger === 'object' ? logger : console;
  const invoke = (method, args) => {
    try {
      if (typeof target[method] === 'function') {
        target[method](...args);
      } else if (typeof target.log === 'function') {
        target.log(...args);
      }
    } catch {
      // Never allow logging failures to crash app startup or update checks.
    }
  };

  return {
    info: (...args) => invoke('info', args),
    warn: (...args) => invoke('warn', args),
    error: (...args) => invoke('error', args),
    debug: (...args) => invoke('debug', args)
  };
}

function createDisabledUpdater(reason) {
  return {
    enabled: false,
    reason,
    checkForUpdates: async () => ({ ok: false, skipped: true, reason }),
    downloadUpdate: async () => ({ ok: false, skipped: true, reason }),
    quitAndInstall: () => ({ ok: false, skipped: true, reason }),
    dispose: () => {}
  };
}

function emitStatus(getMainWindow, payload) {
  if (typeof getMainWindow !== 'function') return;
  try {
    const win = getMainWindow();
    if (!win || typeof win.isDestroyed !== 'function' || win.isDestroyed()) return;
    const wc = win.webContents;
    if (!wc || typeof wc.isDestroyed !== 'function' || wc.isDestroyed()) return;
    if (typeof wc.send === 'function') {
      wc.send(UPDATE_CHANNEL, payload);
    }
  } catch {
    // Ignore window lifecycle races during startup/shutdown.
  }
}

function loadElectronUpdater() {
  try {
    const mod = require('electron-updater');
    if (mod && mod.autoUpdater) {
      return { ok: true, autoUpdater: mod.autoUpdater };
    }
    return { ok: false, reason: 'electron-updater-missing-autoUpdater' };
  } catch (err) {
    if (err && err.code === 'MODULE_NOT_FOUND') {
      return { ok: false, reason: 'electron-updater-not-installed' };
    }
    return {
      ok: false,
      reason: `electron-updater-load-failed: ${err && err.message ? err.message : String(err)}`
    };
  }
}

/**
 * Create an optional auto-updater controller with zero mandatory dependencies.
 * Never loads electron-updater or makes network calls unless publishConfigured
 * is explicitly true and the app is packaged.
 *
 * @param {object} [options]
 * @param {object} [options.app] Electron app instance
 * @param {object} [options.logger] Logger with info/warn/error/debug methods
 * @param {() => object|null} [options.getMainWindow] Returns active main BrowserWindow
 * @param {boolean} [options.publishConfigured] Explicit gate indicating publish config exists
 */
function createUpdater(options = {}) {
  const {
    app = null,
    logger = console,
    getMainWindow = () => null,
    publishConfigured = false
  } = options && typeof options === 'object' ? options : {};

  const safeLog = createSafeLogger(logger);

  if (!publishConfigured) {
    return createDisabledUpdater('publish-not-configured');
  }

  if (app && typeof app.isPackaged === 'boolean' && !app.isPackaged) {
    return createDisabledUpdater('app-not-packaged');
  }

  const loaded = loadElectronUpdater();
  if (!loaded.ok) {
    safeLog.info(`[updater] Disabled (${loaded.reason})`);
    return createDisabledUpdater(loaded.reason);
  }

  const { autoUpdater } = loaded;
  let checking = false;
  let downloading = false;
  let updateAvailable = false;
  let updateDownloaded = false;
  let disposed = false;

  const boundListeners = [];
  const removeListeners = () => {
    for (const [event, handler] of boundListeners.splice(0, boundListeners.length)) {
      try {
        if (typeof autoUpdater.removeListener === 'function') {
          autoUpdater.removeListener(event, handler);
        } else if (typeof autoUpdater.off === 'function') {
          autoUpdater.off(event, handler);
        }
      } catch {
        // Ignore listener removal errors during rollback or dispose.
      }
    }
  };

  try {
    autoUpdater.logger = safeLog;
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;

    if (typeof autoUpdater.on === 'function') {
      const listeners = [
        [
          'checking-for-update',
          () => {
            safeLog.info('[updater] Checking for updates');
            emitStatus(getMainWindow, { state: 'checking' });
          }
        ],
        [
          'update-available',
          (info) => {
            updateAvailable = true;
            updateDownloaded = false;
            const version = sanitizeVersion(info);
            safeLog.info('[updater] Update available:', version || 'unknown');
            emitStatus(getMainWindow, { state: 'available', version });
          }
        ],
        [
          'update-not-available',
          (info) => {
            updateAvailable = false;
            updateDownloaded = false;
            const version = sanitizeVersion(info);
            safeLog.info('[updater] Up to date');
            emitStatus(getMainWindow, { state: 'not-available', version });
          }
        ],
        [
          'download-progress',
          (progress) => {
            emitStatus(getMainWindow, {
              state: 'downloading',
              percent: clampPercent(progress)
            });
          }
        ],
        [
          'update-downloaded',
          (info) => {
            downloading = false;
            updateAvailable = true;
            updateDownloaded = true;
            const version = sanitizeVersion(info);
            safeLog.info('[updater] Update downloaded:', version || 'unknown');
            emitStatus(getMainWindow, { state: 'downloaded', version });
          }
        ],
        [
          'error',
          (err) => {
            const message = err && err.message ? err.message : String(err);
            safeLog.warn('[updater] Error:', message);
            emitStatus(getMainWindow, { state: 'error', message });
          }
        ]
      ];

      for (const [event, handler] of listeners) {
        autoUpdater.on(event, handler);
        boundListeners.push([event, handler]);
      }
    }
  } catch (err) {
    removeListeners();
    const reason = `updater-init-failed: ${err && err.message ? err.message : String(err)}`;
    safeLog.warn(`[updater] Disabled (${reason})`);
    return createDisabledUpdater(reason);
  }

  return {
    enabled: true,
    reason: null,
    async checkForUpdates() {
      if (disposed) {
        return { ok: false, skipped: true, reason: 'disposed' };
      }
      if (checking) {
        return { ok: false, skipped: true, reason: 'check-in-progress' };
      }
      checking = true;
      try {
        const result = await autoUpdater.checkForUpdates();
        return {
          ok: true,
          skipped: false,
          updateInfo: result && result.updateInfo ? result.updateInfo : null
        };
      } catch (err) {
        const message = err && err.message ? err.message : String(err);
        safeLog.warn('[updater] checkForUpdates failed:', message);
        return { ok: false, skipped: false, error: message };
      } finally {
        checking = false;
      }
    },
    async downloadUpdate() {
      if (disposed) {
        return { ok: false, skipped: true, reason: 'disposed' };
      }
      if (downloading) {
        return { ok: false, skipped: true, reason: 'download-in-progress' };
      }
      if (updateDownloaded) {
        return { ok: false, skipped: true, reason: 'update-already-downloaded' };
      }
      if (!updateAvailable) {
        return { ok: false, skipped: true, reason: 'no-update-available' };
      }
      downloading = true;
      try {
        await autoUpdater.downloadUpdate();
        return { ok: true, skipped: false };
      } catch (err) {
        const message = err && err.message ? err.message : String(err);
        safeLog.warn('[updater] downloadUpdate failed:', message);
        return { ok: false, skipped: false, error: message };
      } finally {
        downloading = false;
      }
    },
    quitAndInstall() {
      if (disposed) {
        return { ok: false, skipped: true, reason: 'disposed' };
      }
      if (!updateDownloaded) {
        return { ok: false, skipped: true, reason: 'update-not-downloaded' };
      }
      try {
        autoUpdater.quitAndInstall(false, true);
        return { ok: true, skipped: false };
      } catch (err) {
        const message = err && err.message ? err.message : String(err);
        safeLog.warn('[updater] quitAndInstall failed:', message);
        return { ok: false, skipped: false, error: message };
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      checking = false;
      downloading = false;
      removeListeners();
    }
  };
}

module.exports = {
  createUpdater
};
