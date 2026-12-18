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

contextBridge.exposeInMainWorld('trayApi', {
  list: () => ipcRenderer.invoke('recents-list'),
  copy: (name) => ipcRenderer.invoke('recents-copy', name),
  remove: (name) => ipcRenderer.invoke('recents-remove', name),
  edit: (name) => ipcRenderer.invoke('recents-edit', name),
  clear: () => ipcRenderer.invoke('recents-clear'),
  startDrag: (name) => ipcRenderer.send('recents-drag', name),
  capture: () => ipcRenderer.invoke('tray-capture'),
  menu: () => ipcRenderer.invoke('tray-menu'),
  hide: () => ipcRenderer.invoke('tray-hide'),
  onUpdate: (cb) => ipcRenderer.on('recents-updated', (_e, data) => cb(data)),
});
