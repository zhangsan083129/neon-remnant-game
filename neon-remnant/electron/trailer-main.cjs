'use strict';

// ============================================================================
// NEON REMNANT — Automated 1080p60 Gameplay Trailer Electron Capture Runner
// Serves built `dist/` over localhost so CC0 audio samples decode via fetch(),
// locks crisp 60Hz rendering & unblocked WebAudio, and streams MediaRecorder
// binary chunks cleanly to disk before exiting.
// ============================================================================

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { app, BrowserWindow, Menu, ipcMain } = require('electron');

// Chromium switches for unblocked audio, zero throttling, and exact 1:1 DPI
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.commandLine.appendSwitch('enable-gpu-rasterization');

const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const WEBM_OUT = process.env.NR_TRAILER_WEBM || path.resolve(__dirname, '..', 'trailer-raw.webm');
const META_OUT = process.env.NR_TRAILER_META || path.resolve(__dirname, '..', 'trailer-meta.json');
const MAX_RUN_MS = Number(process.env.NR_TRAILER_TIMEOUT_MS || 180_000);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
};

let server = null;
let mainWindow = null;
let writeStream = null;
let totalBytes = 0;
let finished = false;
let watchdogTimer = null;

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      try {
        const cleanUrl = (req.url || '/').split('?')[0];
        const relPath = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
        const fullPath = path.resolve(DIST_DIR, relPath);
        if (!fullPath.startsWith(DIST_DIR)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        const ext = path.extname(fullPath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        fs.createReadStream(fullPath).pipe(res);
      } catch (err) {
        res.writeHead(500);
        res.end(String(err));
      }
    });
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      resolve({ server: srv, port: addr.port });
    });
  });
}

function shutdown(exitCode) {
  if (finished) return;
  finished = true;
  if (watchdogTimer) {
    clearTimeout(watchdogTimer);
    watchdogTimer = null;
  }
  const closeAndExit = () => {
    try { server?.close(); } catch { /* ignore */ }
    try {
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.destroy();
    } catch { /* ignore */ }
    app.exit(exitCode);
  };
  if (writeStream) {
    const ws = writeStream;
    writeStream = null;
    ws.end(() => closeAndExit());
  } else {
    closeAndExit();
  }
}

ipcMain.on('nr-trailer:log', (_ev, msg) => {
  process.stdout.write(`[TRAILER] ${msg}\n`);
});

ipcMain.on('nr-trailer:error', (_ev, msg) => {
  process.stderr.write(`[TRAILER ERROR] ${msg}\n`);
  shutdown(1);
});

ipcMain.handle('nr-trailer:begin', async (_ev, meta) => {
  fs.mkdirSync(path.dirname(WEBM_OUT), { recursive: true });
  writeStream = fs.createWriteStream(WEBM_OUT);
  totalBytes = 0;
  process.stdout.write(
    `[TRAILER] Recording started -> ${meta.width}x${meta.height}@${meta.fps} (${meta.mimeType})\n`,
  );
});

ipcMain.handle('nr-trailer:chunk', async (_ev, chunk) => {
  if (!writeStream || !chunk) return;
  const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
  totalBytes += buf.byteLength;
  if (!writeStream.write(buf)) {
    await new Promise((resolve) => writeStream.once('drain', resolve));
  }
});

ipcMain.handle('nr-trailer:finish', async (_ev, payload) => {
  if (writeStream) {
    const ws = writeStream;
    writeStream = null;
    await new Promise((resolve) => ws.end(resolve));
  }
  fs.mkdirSync(path.dirname(META_OUT), { recursive: true });
  fs.writeFileSync(
    META_OUT,
    JSON.stringify(
      {
        ...payload,
        rawWebmPath: WEBM_OUT,
        rawBytes: totalBytes,
      },
      null,
      2,
    ),
    'utf-8',
  );
  process.stdout.write(
    `[TRAILER] Recording saved: ${(totalBytes / (1024 * 1024)).toFixed(2)} MB (${payload.durationSec.toFixed(2)}s)\n`,
  );
  setTimeout(() => shutdown(0), 120);
});

app.whenReady().then(async () => {
  const started = await startStaticServer();
  server = started.server;
  const targetUrl = `http://127.0.0.1:${started.port}/index.html?trailer=1&mute=1`;

  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    useContentSize: true,
    backgroundColor: '#05070c',
    title: 'NEON REMNANT // 1080p60 TRAILER CAPTURE',
    autoHideMenuBar: true,
    show: true,
    webPreferences: {
      preload: path.join(__dirname, 'trailer-preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
    },
  });

  Menu.setApplicationMenu(null);
  win.setMenuBarVisibility(false);
  mainWindow = win;

  win.webContents.on('console-message', (_ev, level, message) => {
    if (level >= 2) {
      process.stderr.write(`[RENDERER] ${message}\n`);
    }
  });

  win.webContents.on('render-process-gone', (_ev, details) => {
    process.stderr.write(`[TRAILER ERROR] Renderer crashed: ${JSON.stringify(details)}\n`);
    shutdown(1);
  });

  win.on('closed', () => {
    if (!finished) shutdown(1);
  });

  watchdogTimer = setTimeout(() => {
    process.stderr.write(`[TRAILER ERROR] Recording timed out after ${MAX_RUN_MS}ms\n`);
    shutdown(1);
  }, MAX_RUN_MS);

  process.stdout.write(`[TRAILER] Loading ${targetUrl}\n`);
  await win.loadURL(targetUrl);
});
