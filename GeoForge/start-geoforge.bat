@echo off
setlocal
cd /d "%~dp0"
where npm >nul 2>nul
if errorlevel 1 (
  echo npm is required. Install Node.js 22.12 or newer and try again.
  pause
  exit /b 1
)
npm run dev
