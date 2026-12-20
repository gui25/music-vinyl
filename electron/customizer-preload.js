const { contextBridge, ipcRenderer } = require('electron');

function subscribe(channel, callback) {
  if (typeof callback !== 'function') {
    return () => {};
  }
  const handler = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

contextBridge.exposeInMainWorld('customizerAPI', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  getThemes: () => ipcRenderer.invoke('customizer:get-themes'),
  getTranslations: () => ipcRenderer.invoke('i18n:get'),

  previewSettings: (partial) => ipcRenderer.send('customizer:preview', partial),
  updateSettings: (partial) => ipcRenderer.invoke('customizer:commit', partial),
  applyTheme: (themeId) => ipcRenderer.invoke('customizer:apply-theme', themeId),
  savePreset: (name, config) => {
    if (name && typeof name === 'object' && !Array.isArray(name)) {
      return ipcRenderer.invoke('customizer:save-preset', {
        name: name.name,
        config: name.config
      });
    }
    return ipcRenderer.invoke('customizer:save-preset', { name, config });
  },
  deletePreset: (id) => ipcRenderer.invoke('customizer:delete-preset', id),
  exportThemeCode: (name) => ipcRenderer.invoke('customizer:export-theme-code', name),
  importThemeCode: (code) => ipcRenderer.invoke('customizer:import-theme-code', code),
  resetVisuals: () => ipcRenderer.invoke('customizer:reset-visuals'),

  onSettingsChanged: (cb) => subscribe('settings:changed', cb),
  onTranslationsChanged: (cb) => subscribe('i18n:changed', cb),

  minimizeWindow: () => ipcRenderer.send('customizer:minimize'),
  closeWindow: () => ipcRenderer.send('customizer:close')
});
