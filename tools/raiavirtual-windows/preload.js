const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('raiaPC', { abreTela: id => ipcRenderer.send('tela2', String(id)) });
