#!/bin/sh
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"

# 1. Prefer standalone official Linux desktop client if already packaged
if [ -x "$SCRIPT_DIR/release/NeonRemnant-v1.0.0-Linux-x64.AppImage" ]; then
  exec "$SCRIPT_DIR/release/NeonRemnant-v1.0.0-Linux-x64.AppImage"
fi
if [ -x "$SCRIPT_DIR/release/linux-unpacked/neon-remnant" ]; then
  exec "$SCRIPT_DIR/release/linux-unpacked/neon-remnant"
fi

# 2. Fallback: serve local dist/ on localhost only for desktop preview
SERVE_DIR=""
if [ -f "$SCRIPT_DIR/dist/index.html" ]; then
  SERVE_DIR="$SCRIPT_DIR/dist"
elif [ -f "$SCRIPT_DIR/index.html" ]; then
  SERVE_DIR="$SCRIPT_DIR"
else
  echo "[ERROR] 未找到已打包客户端或 dist/index.html。"
  echo "        构建独立 Linux 正式版请运行: npm install && npm run dist:linux"
  exit 1
fi

PORT="5173"
if command -v python3 >/dev/null 2>&1; then
  PORT="$(python3 - <<'PY'
import socket
for port in range(5173, 5221):
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        s.bind(("127.0.0.1", port))
        print(port)
        s.close()
        break
    except OSError:
        s.close()
PY
)"
fi
PORT="${PORT:-5173}"
LOCAL_URL="http://127.0.0.1:${PORT}/"

echo "============================================================"
echo "  NEON REMNANT v1.0.0 // 霓虹残响 [Linux 本地启动器]"
echo "  独立客户端打包命令: npm run dist:linux (AppImage / tar.gz)"
echo "  本地预览地址:       ${LOCAL_URL}"
echo "  支持: 键鼠 / Xbox・PS・Linux 手柄即插即用与震动"
echo "  按 Ctrl+C 停止本地预览"
echo "============================================================"

if command -v xdg-open >/dev/null 2>&1; then
  (sleep 1 && xdg-open "$LOCAL_URL" >/dev/null 2>&1) &
fi

if command -v python3 >/dev/null 2>&1; then
  exec python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$SERVE_DIR"
elif command -v npx >/dev/null 2>&1; then
  exec npx --yes serve -l "tcp://127.0.0.1:${PORT}" "$SERVE_DIR"
else
  echo "[ERROR] 未检测到 python3 或 npx。构建独立桌面端请运行: npm run dist:linux"
  exit 1
fi
