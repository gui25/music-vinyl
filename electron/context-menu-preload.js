const { contextBridge, ipcRenderer } = require('electron');

function subscribe(channel, callback) {
  if (typeof callback !== 'function') {
    return () => {};
  }
  const handler = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

contextBridge.exposeInMainWorld('contextMenuAPI', {
  onRender: (cb) => subscribe('ctx-menu:render', cb),
  selectItem: (id) => ipcRenderer.send('ctx-menu:select', id),
  resize: (width, height) => ipcRenderer.send('ctx-menu:resize', { width, height }),
  close: () => ipcRenderer.send('ctx-menu:close')
});
