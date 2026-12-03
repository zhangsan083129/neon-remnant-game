# ============================================================================
# NEON REMNANT v1.1.0 — Windows 一键编译签名 Android 正式版 APK 脚本
# 输出: neon-remnant/release/霓虹残响_v1.1.0_Android.apk
# ============================================================================

$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir
$AndroidDir = Join-Path $ProjectRoot 'android'
$ReleaseDir = Join-Path $ProjectRoot 'release'
$KeystorePath = Join-Path $AndroidDir 'neon-remnant-release.jks'
$KeyAlias = 'neonremnant'
$KeyStorePass = if ($env:NEON_KEYSTORE_PASSWORD) { $env:NEON_KEYSTORE_PASSWORD } else { 'NeonRemnantV1Release!' }
$KeyPass = if ($env:NEON_KEY_PASSWORD) { $env:NEON_KEY_PASSWORD } else { $KeyStorePass }

Write-Host '============================================================' -ForegroundColor Cyan
Write-Host '  NEON REMNANT v1.1.0 // 霓虹残响 Android 正式版 APK 构建' -ForegroundColor Cyan
Write-Host '============================================================' -ForegroundColor Cyan

# 1. Auto-detect JAVA_HOME (JDK 17 / 21)
if (-not $env:JAVA_HOME) {
    $javaCandidates = @(
        'C:\Program Files\Eclipse Adoptium\jdk-21*',
        'C:\Program Files\Eclipse Adoptium\jdk-17*',
        'C:\Program Files\Microsoft\jdk-21*',
        'C:\Program Files\Microsoft\jdk-17*',
        'C:\Program Files\Android\Android Studio\jbr',
        'C:\Program Files\Java\jdk-21*',
        'C:\Program Files\Java\jdk-17*'
    )
    foreach ($pattern in $javaCandidates) {
        $match = Get-Item $pattern -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($match -and (Test-Path (Join-Path $match.FullName 'bin\java.exe'))) {
            $env:JAVA_HOME = $match.FullName
            break
        }
    }
}

# 2. Auto-detect ANDROID_HOME / ANDROID_SDK_ROOT
if (-not $env:ANDROID_HOME) {
    if ($env:ANDROID_SDK_ROOT) {
        $env:ANDROID_HOME = $env:ANDROID_SDK_ROOT
    } else {
        $sdkCandidates = @(
            (Join-Path $env:LOCALAPPDATA 'Android\Sdk'),
            'C:\Android\Sdk',
            (Join-Path $env:USERPROFILE 'AppData\Local\Android\Sdk')
        )
        foreach ($sdk in $sdkCandidates) {
            if ($sdk -and (Test-Path $sdk)) {
                $env:ANDROID_HOME = $sdk
                break
            }
        }
    }
}

$missingEnv = @()
if (-not $env:JAVA_HOME -or -not (Test-Path (Join-Path $env:JAVA_HOME 'bin\java.exe'))) {
    $missingEnv += 'JDK 17/21 (JAVA_HOME)'
}
if (-not $env:ANDROID_HOME -or -not (Test-Path $env:ANDROID_HOME)) {
    $missingEnv += 'Android SDK (ANDROID_HOME)'
}

if ($missingEnv.Count -gt 0) {
    Write-Host ''
    Write-Host "[未就绪] 本机缺少编译 Android 原生 APK 所需的环境: $($missingEnv -join ', ')" -ForegroundColor Yellow
    Write-Host ''
    Write-Host '================ 三步本机安装指引 ================' -ForegroundColor Cyan
    Write-Host '步骤 1：安装 JDK 21 (推荐 Temurin 或 Android Studio 自带 JBR)：'
    Write-Host '        winget install EclipseAdoptium.Temurin.21.JDK'
    Write-Host '步骤 2：安装 Android Studio 或 Android Command-line Tools，并安装 Android SDK Platform 35 + Build-Tools：'
    Write-Host '        默认路径通常为: %LOCALAPPDATA%\Android\Sdk'
    Write-Host '步骤 3：配置环境变量 JAVA_HOME 与 ANDROID_HOME 后，重新运行本脚本：'
    Write-Host '        powershell -ExecutionPolicy Bypass -File scripts\build-android-apk.ps1'
    Write-Host ''
    Write-Host '[免环境替代方案] 你也可以直接推送代码到 GitHub，在 Actions 中点击运行' -ForegroundColor Green
    Write-Host '                 "Release v1.1.0 (Windows / Linux / Android)" 云端自动打包并下载已签名 APK！' -ForegroundColor Green
    Write-Host '==================================================' -ForegroundColor Cyan
    exit 1
}

$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:PATH = "$(Join-Path $env:JAVA_HOME 'bin');$env:PATH"
Write-Host "[OK] JAVA_HOME    = $env:JAVA_HOME" -ForegroundColor Green
Write-Host "[OK] ANDROID_HOME = $env:ANDROID_HOME" -ForegroundColor Green

Push-Location $ProjectRoot
try {
    Write-Host '[1/4] 生成全套应用图标并构建前端正式版产物...' -ForegroundColor Cyan
    & npm.cmd run icons
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw '前端构建失败' }

    Write-Host '[2/4] 同步 Capacitor Android 原生工程...' -ForegroundColor Cyan
    & npx.cmd cap sync android
    if ($LASTEXITCODE -ne 0) { throw 'cap sync android 失败' }

    # 3. Generate local official release signing keystore if missing
    if (-not (Test-Path $KeystorePath)) {
        Write-Host '[3/4] 首次打包：自动生成正式版 Android 签名密钥 (neon-remnant-release.jks)...' -ForegroundColor Cyan
        $keytool = Join-Path $env:JAVA_HOME 'bin\keytool.exe'
        & $keytool -genkeypair -v `
            -keystore $KeystorePath `
            -storetype PKCS12 `
            -keyalg RSA `
            -keysize 2048 `
            -validity 10000 `
            -alias $KeyAlias `
            -storepass $KeyStorePass `
            -keypass $KeyPass `
            -dname 'CN=NeonRemnant, OU=Game, O=NeonRemnant, L=CyberCity, S=Sector09, C=CN'
        if ($LASTEXITCODE -ne 0) { throw '生成签名密钥失败' }
    } else {
        Write-Host "[3/4] 复用已有签名密钥: $KeystorePath" -ForegroundColor Green
    }

    $env:NEON_KEYSTORE_PATH = $KeystorePath
    $env:NEON_KEYSTORE_PASSWORD = $KeyStorePass
    $env:NEON_KEY_ALIAS = $KeyAlias
    $env:NEON_KEY_PASSWORD = $KeyPass

    Write-Host '[4/4] 执行 Gradle assembleRelease 编译并签署正式版 APK...' -ForegroundColor Cyan
    Push-Location $AndroidDir
    try {
        & .\gradlew.bat assembleRelease --no-daemon
        if ($LASTEXITCODE -ne 0) { throw 'Gradle assembleRelease 构建失败' }
    } finally {
        Pop-Location
    }

    $SignedApk = Join-Path $AndroidDir 'app\build\outputs\apk\release\app-release.apk'
    if (-not (Test-Path $SignedApk)) {
        throw "未找到输出的 APK 文件: $SignedApk"
    }

    New-Item -ItemType Directory -Force -Path $ReleaseDir | Out-Null
    $OutApk = Join-Path $ReleaseDir '霓虹残响_v1.1.0_Android.apk'
    Copy-Item -Force $SignedApk $OutApk

    Write-Host ''
    Write-Host "============================================================" -ForegroundColor Green
    Write-Host "  [成功] Android 正式版独立安装包已生成并完成 V1+V2 签名！" -ForegroundColor Green
    Write-Host "  输出文件: $OutApk" -ForegroundColor Green
    Write-Host "============================================================" -ForegroundColor Green
} finally {
    Pop-Location
}
