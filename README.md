<p align="center">
  <img src="neon-remnant/build/icon.png" alt="NEON REMNANT Icon" width="148" />
</p>

<h1 align="center">NEON REMNANT // 霓虹残响</h1>

<p align="center">
  <strong>v1.1.0 正式版 · 2D 赛博武士高速动作 Roguelite 平台游戏</strong><br/>
  TypeScript 5.7 + Vite 6 · 零运行时依赖 · Windows / Linux / Android 三端独立原生封装
</p>

<p align="center">
  <img alt="Version" src="https://img.shields.io/badge/version-v1.1.0-00f0ff?style=flat-square&labelColor=0b0e17" />
  <img alt="Platforms" src="https://img.shields.io/badge/platforms-Windows%20%7C%20Linux%20%7C%20Android-ff2a85?style=flat-square&labelColor=0b0e17" />
  <img alt="Stack" src="https://img.shields.io/badge/stack-TypeScript%20%2B%20Electron%20%2B%20Capacitor-ffae00?style=flat-square&labelColor=0b0e17" />
</p>

---

## 游戏简介

纵贯三章赛博废土——**锈蚀中继区（Act I）**、**生化精炼厂（Act II）** 与 **天穹神经主脑塔（Act III）**。  
操控高频霓虹刃与废铁磁轨锤双武器，施展自由蓄力奥义、八向冲刺瞬斩、精准 48ms 刀刃弹反与切武变形斩，直面 16 种敌机与三章守关机械首领。

### 核心特性

- **双武器高速动作系统**：高频霓虹刃 5 段连斩（含第 5 段超频断空绝闪与帅气收刀 Chiburi）+ 废铁磁轨锤破盾重击与空中 360° 旋风陨石砸地；无缝切武变形斩、八向相位冲刺瞬斩、下劈/冲刺弹跳与 3 格电容弹反。
- **三阶蓄力奥义与深度 Roguelite 构筑**：28 枚核心芯片、4 大双芯共鸣羁绊、武器铁砧重铸词条、4 槽位递增刷新黑市、4 级概率宝箱、无伤房间奖励、试炼方尖碑、超频热力（HEAT 0–3）与全息战术图鉴。
- **程序化像素美术 + 混合声学引擎**：73 组 64×48 武士动作精灵、2D 挤压弹簧与 7 节点 Verlet 围巾物理、原生 DPR 矢量 HUD、WebAudio 离线打击烘焙与自适应赛博暗波 BGM。
- **内置「菜就多练」作弊模式**：在标题页或暂停菜单的 `[系统设置]` 中一键开启——自动满层注入全 28 芯片、4 大共鸣、全锻造词条、双武器 Lv.4、三阶满月蓄力奥义及致命 `1 HP` 锁血不死；**严格隔离局外加密碎片与永久荣誉纪录**（入账 `◆ 0`），局内关闭即结束当前远征。
- **v1.1.0 战斗与构筑深度平衡**：全近战/Boss 躯干重叠判定修复、防无限上劈与中轻型敌机 4 连硬直霸体唤醒、非对称切武冷却（锤切刃 `1.2s` / 刃切锤 `2.5s`）与攻击期限定变形斩、单一加算增伤池（`2.75x` 软上限）及芯片叠层递减、全局暴击封顶（`75% / 235%`）与三章阶梯成长门控。
- **三端独立离线体验**：
  - **Windows / Linux**：Electron 离线原生桌面端，零端口占用，支持 `F11` / `Alt+Enter` 全屏、全自定义键鼠与 Xbox/PS 手柄即插即用及双马达震动。
  - **Android**：Capacitor 原生离线 APK，强制传感器横屏、全面屏刘海适配、隐藏系统导航栏、三档触控按键尺寸缩放、原生触觉马达震动、物理返回键防误退与切后台自动暂停/挂起音频。

---

## 直接下载游玩（GitHub Releases）

前往本仓库右侧 **[Releases](../../releases)** 页面下载对应平台的独立安装包：

| 平台 | 文件名 | 运行方式 |
| --- | --- | --- |
| **Windows (x64)** | `NeonRemnant-v1.1.0-Windows-x64.exe` | 双击直接运行（免安装绿色单文件） |
| **Linux (x86_64)** | `NeonRemnant-v1.1.0-Linux-x86_64.AppImage` / `.tar.gz` | `chmod +x *.AppImage && ./NeonRemnant-*.AppImage` |
| **Android (APK)** | `NeonRemnant-v1.1.0-Android.apk` | 直接发送至手机安装，横屏即玩（已 V1+V2 正式签名） |

---

## 操作指南（支持游戏内全自定义）

| 动作 | 键盘默认 | 手柄默认 | 移动端触屏 |
| --- | --- | --- | --- |
| 移动 / 单键下穿 | `W A S D`（`S` 下穿） | 左摇杆 | 左侧浮动虚拟摇杆（拉底“下穿”区） |
| 跳跃 / 二段跳 / 蹬墙跳 | `Space` | `A` | 右下【跳跃】 |
| 连斩 / 长按蓄力奥义 | `J` | `X` | 右下【攻击】（长按蓄力） |
| 八向相位冲刺 / 冲刺瞬斩 | `K`（冲刺中接 `J`） | `RT` | 右侧【冲刺】→【攻击】 |
| 切武 / 变形斩 | `Q` | `Y` | 右侧【切·锤 / 切·刃】 |
| 纳米血瓶（瞬回 40% HP） | `R` | `LB` | 右侧翡翠【血瓶】 |
| 交互（商店/终端/宝箱） | `E` | `B` | 靠近自动浮现【交互】 |
| 暂停 / 快捷静音 / 全屏 | `ESC` / `M` / `F11` | `START` | 顶栏安全位【暂停】 |

---

## 本地开发与三端构建

详细打包指引请查阅 [RELEASE_BUILD_GUIDE.md](RELEASE_BUILD_GUIDE.md)，工程架构手册请查阅 [AGENTS.md](AGENTS.md)。

```bash
cd neon-remnant
npm install

# 本地开发预览
npm run dev

# 类型检查与生产构建
npm run typecheck
npm run build

# 重新生成桌面 / PWA / Android 全套赛博图标
npm run icons

# 打包 Windows / Linux 独立桌面客户端
npm run dist:win
npm run dist:linux

# 同步并编译签名 Android APK（需本机 JDK 21 + Android SDK，或直接使用 GitHub Actions 云编译）
npm run cap:sync
```

### 云端自动三端发布

仓库已内置 [.github/workflows/release-v1.yml](.github/workflows/release-v1.yml)：
- 推送 `v*` 标签（如 `v1.1.0`）或在 **Actions** 页面手动点击 **Run workflow**，即可并行产出 Windows `.exe`、Linux `.AppImage` + `.tar.gz` 与 V1+V2 签名 Android `.apk`。
