@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "npm_config_cache=%CD%\.npm-cache"
if not exist "node_modules\.bin\vite.cmd" (
  echo Kledingkast installeren...
  call npm.cmd ci --legacy-peer-deps --no-audit --no-fund
  if errorlevel 1 goto fout
)
echo Open de Network-link op je telefoon via dezelfde wifi.
echo Laat dit venster open. Stop de server met Ctrl+C.
call npm.cmd run dev -- --host 0.0.0.0 --port 5174
if not errorlevel 1 exit /b 0
:fout
echo Kledingkast kon niet starten. Bekijk de melding hierboven.
pause
exit /b 1
