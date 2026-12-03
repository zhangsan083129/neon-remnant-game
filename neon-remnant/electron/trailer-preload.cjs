'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('neonTrailerBridge', {
  isTrailerRunner: true,
  log: (message) => ipcRenderer.send('nr-trailer:log', String(message)),
  beginRecording: (meta) => ipcRenderer.invoke('nr-trailer:begin', meta),
  pushChunk: (arrayBuffer) =>
    ipcRenderer.invoke('nr-trailer:chunk', Buffer.from(arrayBuffer)),
  finishRecording: (payload) => ipcRenderer.invoke('nr-trailer:finish', payload),
  reportError: (message) => ipcRenderer.send('nr-trailer:error', String(message)),
});
