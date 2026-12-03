# NEON REMNANT（霓虹残响）v1.1.0 三端独立正式版构建与发布指南

本项目现已全面淘汰旧版“局域网 IP 手机访问”方案，升级为 **Windows / Linux / Android 三端原生独立离线应用程序**。

---

## 一、三端产物输出路径一览

所有本机或云端构建完成的正式版安装包统一输出至 `neon-remnant/release/`：

| 平台 | 正式版产物 | 说明 |
| --- | --- | --- |
| **Windows (x64)** | `neon-remnant/release/NeonRemnant-v1.1.0-Windows-x64.exe` | 绿色单文件独立可执行程序（双击即玩，零端口占用，支持 `F11` / `Alt+Enter` 切换全屏）；同时产出免安装目录 `release/win-unpacked/` |
| **Linux (x64)** | `neon-remnant/release/NeonRemnant-v1.1.0-Linux-x64.AppImage` 及 `.tar.gz` | 独立桌面端安装包（AppImage 赋权 `chmod +x` 双击运行；`.tar.gz` 解压直接运行 `neon-remnant`） |
| **Android (APK)** | `neon-remnant/release/霓虹残响_v1.1.0_Android.apk`（云端名 `NeonRemnant-v1.1.0-Android.apk`） | Capacitor 原生离线安装包（内置全套资源，强制传感器横屏、全面屏刘海适配、隐藏系统导航栏、物理返回键防误退、原生震动反馈） |

---

## 二、桌面端独立程序构建（Windows & Linux）

> **Windows PowerShell 注意**：请使用 `npm.cmd` 与 `npx.cmd`。国内网络加速可配置镜像环境变量。

```powershell
cd neon-remnant

# 可选：配置国内镜像加速 Electron 与 electron-builder 二进制下载
$env:ELECTRON_MIRROR='https://npmmirror.com/mirrors/electron/'
$env:ELECTRON_BUILDER_BINARIES_MIRROR='https://npmmirror.com/mirrors/electron-builder-binaries/'

# 1. 重新生成桌面/PWA/Android全套赛博武士应用图标
npm.cmd run icons

# 2. 构建 Windows 绿色单文件 .exe + win-unpacked 免安装目录
npm.cmd run dist:win

# 3. 构建 Linux x64 独立压缩包（tar.gz；AppImage 推荐在 Linux 或 GitHub Actions 构建）
npm.cmd run dist:linux:targz
```

在 Linux 机器上可直接构建完整 `AppImage` 与 `tar.gz`：

```bash
cd neon-remnant
npm ci
npm run dist:linux
```

---

## 三、Android 独立离线 APK 构建（双通道保障）

### 通道 A：本机一键构建与自动签名

需要本机已安装 **JDK 17 或 21**（`JAVA_HOME`）与 **Android SDK**（`ANDROID_HOME`）。脚本会自动检测环境、首次运行自动创建 PKCS12 正式签名密钥并签署输出 V1+V2 可直接安装的 APK：

- **Windows PowerShell**：
  ```powershell
  cd neon-remnant
  powershell -ExecutionPolicy Bypass -File scripts\build-android-apk.ps1
  ```
- **Linux / macOS**：
  ```bash
  cd neon-remnant
  bash scripts/build-android-apk.sh
  ```

若本机未安装 JDK 或 Android SDK，脚本会输出清晰的三步安装指引。日常仅更新前端代码同步到 Android 工程只需：

```powershell
cd neon-remnant
npm.cmd run cap:sync
```

### 通道 B：零本机环境 GitHub Actions 一键云编译（推荐）

仓库根目录已预置 `.github/workflows/release-v1.yml`：

1. 将仓库推送至 GitHub；
2. 进入仓库 **Actions → Release v1.1.0 (Windows / Linux / Android) → Run workflow**（或推送 `v1.1.0` tag 自动触发并创建 GitHub Release）；
3. 约 5 分钟后即可在 Artifacts / Releases 下载三端正式版安装包：
   - `NeonRemnant-v1.1.0-Windows-x64.exe`
   - `NeonRemnant-v1.1.0-Linux-x86_64.AppImage` + `.tar.gz`
   - 已正式 V1+V2 签名的 `NeonRemnant-v1.1.0-Android.apk`

> 如需使用固定自持密钥签署云端 APK，可在仓库 Secrets 配置 `ANDROID_KEYSTORE_BASE64`、`ANDROID_KEYSTORE_PASSWORD`、`ANDROID_KEY_ALIAS`、`ANDROID_KEY_PASSWORD`；未配置时工作流会自动生成临时正式密钥确保直接产出可安装 APK。

---

## 四、v1.1.0 正式版核心特性速览

- **v1.1.0 战斗与构筑平衡重构**：消除重装/全近战/Boss 贴脸盲区、禁用地面无限上劈挑空并统一接入全敌机韧性霸体唤醒、实现非对称切武冷却（锤切刃 `1.2s` / 刃切锤 `2.5s`）与攻击期变形斩、单一加算增伤池（`2.75x` 软上限）与芯片叠层递减、全局暴击封顶（`75% / 235%`）及暂停菜单实时构筑属性。
- **内置「菜就多练」作弊模式**：标题页 `[系统设置]` 或暂停菜单 `[系统设置]` 内一键开启；确认「菜就多练」弹窗后自动注入全 28 枚芯片满层、4 大双芯共鸣、全部重铸词条、双武器 Lv.4、三阶满月蓄力奥义与致命 `1 HP` 锁血不死；**严格隔离局外加密碎片与永久荣誉纪录**（入账 `◆ 0`），局内关闭将强制确认并结束当前远征返回休眠舱。
- **正式版防漏洞守卫**：生产构建自动禁用 `F1~F5` 开发者调试热键，仅保留 `M` 键快捷静音。
- **Android 全面屏深度优化**：触控层解耦至全屏安全区、顶栏暂停键避让小地图与连击条、支持 3 档触控按键尺寸缩放（紧凑/标准/放大）、弹窗流畅垂直触控滚动、纯触屏 UI 键帽降噪、左上角 HUD 芯片墙智能折叠防溢出、原生马达震动桥接与切后台自动暂停/挂起音频。
