const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getIcon: () => ipcRenderer.invoke('get-icon')
});