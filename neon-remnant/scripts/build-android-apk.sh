#!/usr/bin/env bash
# ============================================================================
# NEON REMNANT v1.0.0 — Linux/macOS 一键编译签名 Android 正式版 APK 脚本
# 输出: neon-remnant/release/霓虹残响_v1.0.0_Android.apk
# ============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname -- "$SCRIPT_DIR")"
ANDROID_DIR="$PROJECT_ROOT/android"
RELEASE_DIR="$PROJECT_ROOT/release"
KEYSTORE_PATH="$ANDROID_DIR/neon-remnant-release.jks"
KEY_ALIAS="neonremnant"
KEYSTORE_PASS="${NEON_KEYSTORE_PASSWORD:-NeonRemnantV1Release!}"
KEY_PASS="${NEON_KEY_PASSWORD:-$KEYSTORE_PASS}"

echo "============================================================"
echo "  NEON REMNANT v1.0.0 // 霓虹残响 Android 正式版 APK 构建"
echo "============================================================"

# 1. Auto-detect JAVA_HOME
if [ -z "${JAVA_HOME:-}" ] && command -v java >/dev/null 2>&1; then
  JAVA_BIN="$(readlink -f "$(command -v java)" 2>/dev/null || command -v java)"
  JAVA_HOME="$(dirname "$(dirname "$JAVA_BIN")")"
  export JAVA_HOME
fi

# 2. Auto-detect ANDROID_HOME
if [ -z "${ANDROID_HOME:-}" ]; then
  if [ -n "${ANDROID_SDK_ROOT:-}" ]; then
    export ANDROID_HOME="$ANDROID_SDK_ROOT"
  else
    for cand in "$HOME/Android/Sdk" "$HOME/Library/Android/sdk" "/opt/android-sdk" "/usr/lib/android-sdk"; do
      if [ -d "$cand" ]; then
        export ANDROID_HOME="$cand"
        break
      fi
    done
  fi
fi

MISSING=()
if [ -z "${JAVA_HOME:-}" ] || [ ! -x "$JAVA_HOME/bin/java" ]; then
  MISSING+=("JDK 17/21 (JAVA_HOME)")
fi
if [ -z "${ANDROID_HOME:-}" ] || [ ! -d "$ANDROID_HOME" ]; then
  MISSING+=("Android SDK (ANDROID_HOME)")
fi

if [ "${#MISSING[@]}" -gt 0 ]; then
  echo ""
  echo "[未就绪] 本机缺少编译 Android 原生 APK 所需的环境: ${MISSING[*]}"
  echo ""
  echo "================ 三步本机安装指引 ================"
  echo "步骤 1：安装 JDK 21 (如 sudo apt install openjdk-21-jdk 或 Temurin 21)"
  echo "步骤 2：安装 Android Studio 或 Android Command-line Tools，安装 Platform 35 + Build-Tools"
  echo "步骤 3：导出 JAVA_HOME 与 ANDROID_HOME 后重新执行: bash scripts/build-android-apk.sh"
  echo ""
  echo "[免环境替代方案] 可直接触发 GitHub Actions 工作流 .github/workflows/release-v1.yml 云端自动编译签名 APK！"
  echo "=================================================="
  exit 1
fi

export ANDROID_SDK_ROOT="$ANDROID_HOME"
echo "[OK] JAVA_HOME    = $JAVA_HOME"
echo "[OK] ANDROID_HOME = $ANDROID_HOME"

cd "$PROJECT_ROOT"
echo "[1/4] 生成全套应用图标并构建前端正式版产物..."
npm run icons
npm run build

echo "[2/4] 同步 Capacitor Android 原生工程..."
npx cap sync android

if [ ! -f "$KEYSTORE_PATH" ]; then
  echo "[3/4] 首次打包：自动生成正式版 Android 签名密钥 (neon-remnant-release.jks)..."
  "$JAVA_HOME/bin/keytool" -genkeypair -v \
    -keystore "$KEYSTORE_PATH" \
    -storetype PKCS12 \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -alias "$KEY_ALIAS" \
    -storepass "$KEYSTORE_PASS" \
    -keypass "$KEY_PASS" \
    -dname "CN=NeonRemnant, OU=Game, O=NeonRemnant, L=CyberCity, S=Sector09, C=CN"
else
  echo "[3/4] 复用已有签名密钥: $KEYSTORE_PATH"
fi

export NEON_KEYSTORE_PATH="$KEYSTORE_PATH"
export NEON_KEYSTORE_PASSWORD="$KEYSTORE_PASS"
export NEON_KEY_ALIAS="$KEY_ALIAS"
export NEON_KEY_PASSWORD="$KEY_PASS"

echo "[4/4] 执行 Gradle assembleRelease 编译并签署正式版 APK..."
cd "$ANDROID_DIR"
chmod +x ./gradlew
./gradlew assembleRelease --no-daemon

SIGNED_APK="$ANDROID_DIR/app/build/outputs/apk/release/app-release.apk"
if [ ! -f "$SIGNED_APK" ]; then
  echo "[ERROR] 未找到输出的 APK 文件: $SIGNED_APK"
  exit 1
fi

mkdir -p "$RELEASE_DIR"
OUT_APK="$RELEASE_DIR/霓虹残响_v1.0.0_Android.apk"
cp -f "$SIGNED_APK" "$OUT_APK"

echo ""
echo "============================================================"
echo "  [成功] Android 正式版独立安装包已生成并完成 V1+V2 签名！"
echo "  输出文件: $OUT_APK"
echo "============================================================"
