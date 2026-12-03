#!/usr/bin/env node
// ============================================================================
// NEON REMNANT — End-to-End 1080p60 Gameplay Trailer Capture & MP4 Transcoder
// 1. Launches Electron (`electron/trailer-main.cjs`) to run 60Hz real-engine AI
//    choreography and capture native 1920x1080@60 + mastered WebAudio stereo.
// 2. Transcodes master trailer & 4 individual act clips via `ffmpeg-static` to
//    universal H.264 (yuv420p, 60fps, CRF 16) + AAC (256kbps, 48kHz) + faststart.
// ============================================================================

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
if (!process.env.ELECTRON_MIRROR) {
  process.env.ELECTRON_MIRROR = 'https://npmmirror.com/mirrors/electron/';
}
const electronPath = require('electron');
const ffmpegPath = require('ffmpeg-static');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_DIR = path.resolve(__dirname, '..');
const WORKSPACE_ROOT = path.resolve(PROJECT_DIR, '..');

const MASTER_MP4 = path.join(WORKSPACE_ROOT, 'NEON_REMNANT_实机演示_1080p60.mp4');
const CLIPS_DIR = path.join(WORKSPACE_ROOT, 'trailer_clips');

const TEMP_DIR = path.join(os.tmpdir(), `nr-trailer-${Date.now()}`);
const TEMP_WEBM = path.join(TEMP_DIR, 'raw_capture.webm');
const TEMP_META = path.join(TEMP_DIR, 'capture_meta.json');

function runProcess(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      stdio: 'inherit',
      windowsHide: false,
      ...opts,
    });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${path.basename(cmd)} exited with code ${code}`));
    });
  });
}

function runFfmpeg(args, label) {
  console.log(`\n[FFMPEG] ${label}`);
  return runProcess(ffmpegPath, args, { stdio: 'inherit' });
}

async function main() {
  if (!ffmpegPath || !fs.existsSync(ffmpegPath)) {
    throw new Error('ffmpeg-static binary not found. Run `npm install --save-dev ffmpeg-static`.');
  }

  const distIndex = path.join(PROJECT_DIR, 'dist', 'index.html');
  if (!fs.existsSync(distIndex)) {
    throw new Error(`Built dist/index.html missing at ${distIndex}. Run \`npm run build\` first.`);
  }

  fs.mkdirSync(TEMP_DIR, { recursive: true });
  fs.mkdirSync(CLIPS_DIR, { recursive: true });

  console.log('========================================================================');
  console.log(' NEON REMNANT // 1080p60 AI GAMEPLAY TRAILER CAPTURE & TRANSCODE');
  console.log('========================================================================');
  console.log(`[INFO] Electron : ${electronPath}`);
  console.log(`[INFO] FFmpeg   : ${ffmpegPath}`);
  console.log(`[INFO] Master   : ${MASTER_MP4}`);
  console.log(`[INFO] Clips    : ${CLIPS_DIR}\n`);

  // Step 1: Launch Electron trailer runner
  const trailerMain = path.join(PROJECT_DIR, 'electron', 'trailer-main.cjs');
  await runProcess(electronPath, [trailerMain], {
    cwd: PROJECT_DIR,
    env: {
      ...process.env,
      NR_TRAILER_WEBM: TEMP_WEBM,
      NR_TRAILER_META: TEMP_META,
    },
  });

  if (!fs.existsSync(TEMP_WEBM) || !fs.existsSync(TEMP_META)) {
    throw new Error('Electron exited without writing raw capture webm/meta files.');
  }

  const meta = JSON.parse(fs.readFileSync(TEMP_META, 'utf-8'));
  const rawSizeMb = (fs.statSync(TEMP_WEBM).size / (1024 * 1024)).toFixed(2);
  console.log(`\n[INFO] Raw capture ready: ${rawSizeMb} MB, ${meta.durationSec.toFixed(2)}s, ${meta.clips?.length ?? 0} clips.`);

  // Step 2: Transcode full master trailer -> H.264 yuv420p 60fps CRF 16 + AAC 256k 48kHz + faststart
  await runFfmpeg(
    [
      '-y',
      '-hide_banner',
      '-loglevel', 'warning',
      '-stats',
      '-i', TEMP_WEBM,
      '-map', '0:v:0',
      '-map', '0:a:0',
      '-vf', 'scale=1920:1080:flags=neighbor,fps=60',
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '16',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      '-c:a', 'aac',
      '-b:a', '256k',
      '-ar', '48000',
      '-ac', '2',
      MASTER_MP4,
    ],
    `Encoding Master Trailer -> ${path.basename(MASTER_MP4)}`,
  );

  // Step 3: Export 4 individual high-definition act clips from exact recorded markers
  const clips = Array.isArray(meta.clips) ? meta.clips : [];
  for (const clip of clips) {
    const startSec = Math.max(0, Number(clip.startSec) || 0);
    const endSec = Math.max(startSec + 0.5, Number(clip.endSec) || startSec + 10);
    const durSec = Math.max(0.5, endSec - startSec);
    const outPath = path.join(CLIPS_DIR, clip.filename);

    await runFfmpeg(
      [
        '-y',
        '-hide_banner',
        '-loglevel', 'warning',
        '-i', MASTER_MP4,
        '-ss', startSec.toFixed(3),
        '-t', durSec.toFixed(3),
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', '16',
        '-pix_fmt', 'yuv420p',
        '-r', '60',
        '-movflags', '+faststart',
        '-c:a', 'aac',
        '-b:a', '256k',
        '-ar', '48000',
        '-ac', '2',
        outPath,
      ],
      `Exporting Clip [${clip.id}] (${startSec.toFixed(2)}s -> ${endSec.toFixed(2)}s) -> ${clip.filename}`,
    );
  }

  // Cleanup temp directory
  try {
    fs.rmSync(TEMP_DIR, { recursive: true, force: true });
  } catch {
    /* ignore cleanup failure */
  }

  console.log('\n========================================================================');
  console.log(' EXPORT COMPLETE');
  console.log('========================================================================');
  const printFile = (p) => {
    if (!fs.existsSync(p)) return;
    const mb = (fs.statSync(p).size / (1024 * 1024)).toFixed(2);
    console.log(`  OK  ${p}  (${mb} MB)`);
  };
  printFile(MASTER_MP4);
  for (const clip of clips) {
    printFile(path.join(CLIPS_DIR, clip.filename));
  }
}

main().catch((err) => {
  console.error('\n[TRAILER PIPELINE FAILED]', err);
  try {
    fs.rmSync(TEMP_DIR, { recursive: true, force: true });
  } catch { /* ignore */ }
  process.exit(1);
});
