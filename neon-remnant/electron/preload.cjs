'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('neonDesktop', {
  isDesktopApp: true,
  platform: process.platform,
  toggleFullscreen: () => ipcRenderer.send('nr:toggle-fullscreen'),
});
