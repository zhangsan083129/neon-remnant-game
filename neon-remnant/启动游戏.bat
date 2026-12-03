@echo off
chcp 65001 >nul
setlocal
title NEON REMNANT v1.1.0 // 霓虹残响 - 启动与测试菜单

cd /d "%~dp0"
set "APP_VERSION=1.1.0"
set "EXE_PORTABLE=release\NeonRemnant-v%APP_VERSION%-Windows-x64.exe"
set "EXE_UNPACKED=release\win-unpacked\NEON REMNANT.exe"

:: 支持命令行参数直达: 启动游戏.bat dev | electron | dist | exe
if /i "%~1"=="dev" goto MODE_DEV
if /i "%~1"=="electron" goto MODE_ELECTRON
if /i "%~1"=="dist" goto MODE_DIST
if /i "%~1"=="exe" goto MODE_EXE

:MENU
cls
echo ============================================================
echo   NEON REMNANT v%APP_VERSION% // 霓虹残响 [测试与启动器]
echo ============================================================
echo.
echo   [1] 浏览器热更新测试（推荐：直接运行最新 v%APP_VERSION% 源码）
echo   [2] 桌面独立窗口测试（Electron：编译并打开最新 v%APP_VERSION% 窗口）
echo   [3] 打包最新 v%APP_VERSION% Windows 独立客户端（生成 .exe）
echo   [4] 启动已打包的 v%APP_VERSION% 独立客户端（需先执行 [3]）
echo   [0] 退出
echo.
echo   * 说明：旧版 release\NeonRemnant-v1.0.0-Windows-x64.exe 已不再自动拉起，
echo           日常测试请直接选 [1] 或 [2]，标题页看到 v1.1 即为最新版。
echo ============================================================
echo.
set "MODE=1"
set /p "MODE=请输入编号 [1/2/3/4/0]（直接回车默认选 1）: "

if "%MODE%"=="1" goto MODE_DEV
if "%MODE%"=="2" goto MODE_ELECTRON
if "%MODE%"=="3" goto MODE_DIST
if "%MODE%"=="4" goto MODE_EXE
if "%MODE%"=="0" goto END

echo.
echo [提示] 无效输入 "%MODE%"，请重新选择。
timeout /t 2 >nul
goto MENU

:CHECK_NODE
where node >nul 2>nul
if errorlevel 1 (
    echo.
    echo [错误] 未检测到 Node.js，请先安装 Node.js ^(v20+^) 后重试。
    pause
    exit /b 1
)
if not exist "node_modules" (
    echo.
    echo [提示] 首次运行，正在安装依赖 npm install ...
    call npm.cmd install
    if errorlevel 1 (
        echo [错误] 依赖安装失败，请检查网络后重试。
        pause
        exit /b 1
    )
)
exit /b 0

:MODE_DEV
call :CHECK_NODE
if errorlevel 1 exit /b 1
echo.
echo [启动] 正在启动 NEON REMNANT v%APP_VERSION% 本地开发预览...
echo [提示] 浏览器将自动打开；修改源码后即时生效。按 Ctrl+C 可停止服务。
echo.
call npm.cmd run dev -- --host 127.0.0.1 --open
if errorlevel 1 (
    echo.
    echo [错误] 开发服务异常退出，请查看上方报错信息。
    pause
    exit /b 1
)
goto END

:MODE_ELECTRON
call :CHECK_NODE
if errorlevel 1 exit /b 1
echo.
echo [启动] 正在编译最新 v%APP_VERSION% 并启动 Electron 独立桌面窗口...
echo.
call npm.cmd run electron:dev
if errorlevel 1 (
    echo.
    echo [错误] Electron 启动失败，请查看上方报错信息。
    pause
    exit /b 1
)
goto END

:MODE_DIST
call :CHECK_NODE
if errorlevel 1 exit /b 1
echo.
echo [打包] 正在构建 v%APP_VERSION% Windows 独立客户端 ^(dist:win^)...
echo.
call npm.cmd run dist:win
if errorlevel 1 (
    echo.
    echo [错误] 打包失败，请查看上方报错信息。
    pause
    exit /b 1
)
echo.
echo [完成] 打包成功！产物位于：
if exist "%EXE_PORTABLE%" echo        - %CD%\%EXE_PORTABLE%
if exist "%EXE_UNPACKED%" echo        - %CD%\%EXE_UNPACKED%
echo.
pause
goto MENU

:MODE_EXE
if exist "%EXE_UNPACKED%" (
    if exist "%EXE_PORTABLE%" (
        echo.
        echo [启动] 正在启动 v%APP_VERSION% 绿色目录版桌面端（秒开）...
        start "" "%EXE_UNPACKED%"
        exit /b 0
    )
)
if exist "%EXE_PORTABLE%" (
    echo.
    echo [启动] 正在解压并启动 %EXE_PORTABLE%（便携单文件版首次启动需数秒）...
    start "" "%EXE_PORTABLE%"
    exit /b 0
)
echo.
echo [提示] 尚未检测到 v%APP_VERSION% 的打包客户端：
echo        %CD%\%EXE_PORTABLE%
echo        请先在菜单选择 [3] 进行打包，或直接选择 [1]/[2] 测试最新 v%APP_VERSION%。
echo.
pause
goto MENU

:END
endlocal
exit /b 0
