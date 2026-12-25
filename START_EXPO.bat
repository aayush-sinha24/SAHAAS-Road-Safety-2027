@echo off
setlocal EnableExtensions
chcp 65001 >nul
mode con: cols=114 lines=56 >nul 2>&1
title SAHAAS Road Safety Edition - All Services Launcher
color 0F

cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%APPDATA%\npm;%LOCALAPPDATA%\Programs\Python\Python313;%LOCALAPPDATA%\Programs\Python\Python313\Scripts;%LOCALAPPDATA%\Programs\Python\Python312;%LOCALAPPDATA%\Programs\Python\Python312\Scripts;%LOCALAPPDATA%\Programs\Python\Python311;%LOCALAPPDATA%\Programs\Python\Python311\Scripts;%PATH%"

where node >nul 2>&1
if not errorlevel 1 goto :node_ready
echo.
echo  [ERROR] Node.js was not found in PATH or C:\Program Files\nodejs.
echo          Install Node.js LTS from https://nodejs.org and re-run START_EXPO.bat.
echo.
pause
exit /b 1

:node_ready
:: Ensure Windows Defender Firewall allows Node.js, Expo Metro (8081), and SoteAI (8000)
:: across ALL profiles (Public/Private/Domain) and disables any explicit node.exe Block rules.
netsh advfirewall firewall show rule name=SAHAAS_Node_Allow_v2 >nul 2>&1
if not errorlevel 1 goto :fw_ready

echo  [SETUP] Configuring one-time Windows Firewall access for Node.js, port 8081, and port 8000...
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { Start-Process -FilePath 'powershell.exe' -Verb RunAs -Wait -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File','%~dp0scripts\setup_firewall.ps1' } catch {}" >nul 2>&1

:fw_ready
if exist "node_modules\expo\package.json" goto :deps_ready
echo  [SETUP] Installing npm dependencies...
call npm.cmd install
if not errorlevel 1 goto :deps_ready
echo  [ERROR] npm install failed. Check your internet connection and retry.
pause
exit /b 1

:deps_ready
node scripts\launcher.js %*

echo.
pause
endlocal
