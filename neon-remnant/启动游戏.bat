@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
title NEON REMNANT v1.0.0 // 霓虹残响

cd /d "%~dp0"

if exist "release\NeonRemnant-v1.0.0-Windows-x64.exe" (
    start "" "release\NeonRemnant-v1.0.0-Windows-x64.exe"
    exit /b 0
)

if exist "release\win-unpacked\NEON REMNANT.exe" (
    start "" "release\win-unpacked\NEON REMNANT.exe"
    exit /b 0
)

echo ============================================================
echo   NEON REMNANT v1.0.0 // 霓虹残响 [Windows 开发预览启动器]
echo   正式版独立客户端打包命令:  npm.cmd run dist:win
echo   正式版输出路径:            release\NeonRemnant-v1.0.0-Windows-x64.exe
echo   支持: 键鼠 / 手柄即插即用与震动 / 内置“菜就多练”作弊模式
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 goto NO_NODE

if exist "node_modules" goto START_DEV
echo [提示] 首次启动，正在安装依赖 npm install ...
call npm.cmd install
if errorlevel 1 goto INSTALL_FAIL
echo.

:START_DEV
echo [提示] 正在启动本地开发预览 (http://127.0.0.1:5173/) ...
echo [提示] 游玩正式离线独立程序，请运行 npm.cmd run dist:win 并双击 release\ 下的 .exe。
echo.
call npm.cmd run dev -- --open
if errorlevel 1 goto RUN_FAIL
goto END

:NO_NODE
echo [错误] 未检测到 Node.js，请先安装 Node.js (v20+) 后重试。
pause
exit /b 1

:INSTALL_FAIL
echo [错误] 依赖安装失败，请检查网络后重试。
pause
exit /b 1

:RUN_FAIL
echo [错误] 开发服务异常退出。
pause
exit /b 1

:END
endlocal
