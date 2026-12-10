const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getCapture: () => ipcRenderer.invoke('get-capture'),
  copy: (dataURL) => ipcRenderer.invoke('copy', dataURL),
  save: (dataURL) => ipcRenderer.invoke('save', dataURL),
  send: (dataURL) => ipcRenderer.invoke('send', dataURL),
  close: () => ipcRenderer.invoke('close'),
  onShortcut: (cb) => ipcRenderer.on('shortcut', (_e, key) => cb(key)),
});

contextBridge.exposeInMainWorld('hotkeyApi', {
  get: () => ipcRenderer.invoke('get-hotkey'),
  pretty: (accel) => ipcRenderer.invoke('pretty-hotkey', accel),
  set: (accel) => ipcRenderer.invoke('set-hotkey', accel),
  close: () => ipcRenderer.invoke('close'),
});
