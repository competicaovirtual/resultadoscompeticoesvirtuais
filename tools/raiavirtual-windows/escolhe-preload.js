const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('bt', { quando: f => ipcRenderer.on('lista', (_, l) => f(l)), pronto: () => ipcRenderer.send('bt-pronto'), escolhe: id => ipcRenderer.send('bt-escolhe', String(id)) });
