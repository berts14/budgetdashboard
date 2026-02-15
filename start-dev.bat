@echo off
REM Quick launcher for the Budget Calculator dev server on Windows.
REM - Installs dependencies if node_modules is missing.
REM - Starts `npm run dev` bound to 0.0.0.0 on a configurable port.
REM - Opens the browser automatically after startup.

setlocal
cd /d "%~dp0"

REM Optional port override: start-dev.bat 4000
set PORT=3001
if not "%~1"=="" set PORT=%~1
set HOST=0.0.0.0
set HOSTNAME=0.0.0.0

if not exist "node_modules" (
  echo [setup] Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [error] npm install failed. Fix the issue and rerun.
    exit /b 1
  )
)

echo [start] Launching dev server on http://localhost:%PORT%/ (and http://<your-ip>:%PORT%/ over Wi-Fi)...
REM New window for the dev server logs. Next reads PORT/HOST envs so no duplicate flags.
start "Budget Calculator" cmd /k "set PORT=%PORT% && set HOST=%HOST% && npm run dev"

REM Open the browser after a short delay.
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:%PORT%/"

endlocal
