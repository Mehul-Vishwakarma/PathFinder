@echo off
title PathFinder
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto nonode

if exist "node_modules" goto depsok
echo [1/2] Installing dependencies - first run only, may take a few minutes...
call npm install
if errorlevel 1 goto npmfail
echo Dependencies installed.

:depsok
echo [2/2] Starting server at http://localhost:3000 ...
echo Close this window to stop the server.
start "" "http://localhost:3000"
call npm run dev
echo.
echo Server stopped.
pause
exit /b 0

:nonode
echo [ERROR] Node.js was not found on this PC.
echo Install the LTS version from https://nodejs.org then run this again.
pause
exit /b 1

:npmfail
echo.
echo [ERROR] npm install failed. Check your internet connection and try again.
pause
exit /b 1
