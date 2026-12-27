const { contextBridge, ipcRenderer: r } = require('electron');
contextBridge.exposeInMainWorld('native', {
  saveDialog: o => r.invoke('save-dialog', o), folderDialog: () => r.invoke('folder-dialog'), openDialog: () => r.invoke('open-dialog'),
  write: o => r.invoke('write', o), pdf: o => r.invoke('pdf', o), win: a => r.send('win', a), url: u => r.send('url', u), ready: () => r.invoke('ready'),
  onOpen: f => r.on('open-file', (_e, d) => f(d)), onClosing: f => r.on('closing', () => f())
});
