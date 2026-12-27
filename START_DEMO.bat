@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Install Node.js 22 LTS or later from https://nodejs.org/ and retry.
 pause
 exit /b 1
)
if not exist node_modules (
 call npm ci
 if errorlevel 1 (
  echo Dependency installation failed. Check your internet connection.
  pause
  exit /b 1
 )
)
echo Open http://localhost:5000 after Campus Connect starts.
call npm run demo
pause
