const { contextBridge, ipcRenderer } = require('electron');

const ALLOWED_MEDIA_COMMANDS = new Set([
  'play',
  'pause',
  'toggle',
  'next',
  'prev',
  'seek',
  'seek_and_resume'
]);

function subscribe(channel, callback) {
  if (typeof callback !== 'function') {
    return () => {};
  }
  const handler = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

function sendMediaCommand(cmdObj) {
  if (!cmdObj || typeof cmdObj !== 'object' || Array.isArray(cmdObj)) return;
  const cmd = cmdObj.cmd;
  if (typeof cmd !== 'string' || !ALLOWED_MEDIA_COMMANDS.has(cmd)) return;

  const clean = { cmd };
  if (cmd === 'seek' || cmd === 'seek_and_resume') {
    if (typeof cmdObj.positionSec === 'number' && Number.isFinite(cmdObj.positionSec)) {
      clean.positionSec = Math.max(0, cmdObj.positionSec);
    }
    if (cmd === 'seek_and_resume' && typeof cmdObj.resume === 'boolean') {
      clean.resume = cmdObj.resume;
    }
  }
  ipcRenderer.send('media:command', clean);
}

function setHudBounds(bounds) {
  if (!bounds || typeof bounds !== 'object' || Array.isArray(bounds)) {
    ipcRenderer.send('hud:bounds', null);
    return;
  }
  const { x, y, width, height } = bounds;
  if (
    typeof x === 'number' && Number.isFinite(x) &&
    typeof y === 'number' && Number.isFinite(y) &&
    typeof width === 'number' && Number.isFinite(width) &&
    typeof height === 'number' && Number.isFinite(height)
  ) {
    ipcRenderer.send('hud:bounds', { x, y, width, height });
  } else {
    ipcRenderer.send('hud:bounds', null);
  }
}

contextBridge.exposeInMainWorld('vinylAPI', {
  onMediaState: (cb) => subscribe('media:state', cb),
  onAudioFormat: (cb) => subscribe('audio:format', cb),
  onAudioPcm: (cb) => subscribe('audio:pcm', cb),
  onSettingsChanged: (cb) => subscribe('settings:changed', cb),
  onSettingsPreview: (cb) => subscribe('settings:preview', cb),
  onBridgeStatus: (cb) => subscribe('bridge:status', cb),
  onWindowHover: (cb) => subscribe('window:hover', cb),
  onLayerState: (cb) => subscribe('layer:state', cb),
  onTranslationsChanged: (cb) => subscribe('i18n:changed', cb),
  onTriggerShareCard: (cb) => subscribe('share-card:trigger', cb),

  sendMediaCommand,
  setInteracting: (active) => ipcRenderer.send('interaction:active', Boolean(active)),
  cycleLayerMode: () => ipcRenderer.invoke('layer:cycle'),

  dragStart: () => ipcRenderer.send('window:drag-start'),
  dragMove: () => ipcRenderer.send('window:drag-move'),
  dragEnd: () => ipcRenderer.send('window:drag-end'),

  resizeWidget: (size) => ipcRenderer.invoke('window:resize', size),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (partial) => ipcRenderer.invoke('settings:update', partial),
  applyTheme: (themeId) => ipcRenderer.invoke('theme:apply', themeId),
  getTranslations: () => ipcRenderer.invoke('i18n:get'),
  pickVideoFile: () => ipcRenderer.invoke('dialog:pick-video'),
  saveShareCard: (dataUrl, suggestedName) => ipcRenderer.invoke('share-card:save', dataUrl, suggestedName),
  openCustomizer: () => ipcRenderer.invoke('customizer:open'),
  setHudBounds,
  showContextMenu: (mediaMeta) => ipcRenderer.send('context-menu:show', mediaMeta),
  quitApp: () => ipcRenderer.send('app:quit')
});
