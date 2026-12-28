@echo off
chcp 65001 >nul
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] No se encontro Node.js en el PATH. Instalalo desde https://nodejs.org
  pause
  exit /b 1
)

echo Iniciando servidor Leica DISTO X4-1 en http://localhost:3456 ...
start "" cmd /c "timeout /t 1 /nobreak >nul & start http://localhost:3456"
node server.js
pause
