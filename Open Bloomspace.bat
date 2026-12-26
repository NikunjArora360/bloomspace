@echo off
title Bloomspace
cd /d "%~dp0"
curl -s -o nul http://localhost:5173 && (start "" http://localhost:5173 & exit /b)
where npm >nul 2>nul || (echo Bloomspace needs Node.js. Install the LTS version from https://nodejs.org and open this again. & pause & exit /b)
if not exist node_modules (echo First time setup, this takes a minute... & call npm install || (pause & exit /b))
echo Bloomspace is open at http://localhost:5173. Keep this window open while you use it.
call npm run dev -- --open
pause
