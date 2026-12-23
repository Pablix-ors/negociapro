@echo off
title HostPro Agente Local + Tunel HTTPS (Firebird)
cd /d "%~dp0"
echo ========================================================
echo   HostPro Agente Local - Ponte Firebird (Porta 3055)
echo ========================================================

where node >nul 2>&1
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado! Instale em https://nodejs.org
  pause
  exit /b 1
)

if not exist "agent-local" mkdir "agent-local"

if not exist "agent-local\hostpro-agent.mjs" (
  echo Baixando hostpro-agent.mjs...
  powershell -NoProfile -Command "Invoke-WebRequest -Uri 'https://negociapro.app-br.workers.dev/hostpro-agent.mjs' -OutFile 'agent-local\hostpro-agent.mjs'"
)

if not exist "node_modules\node-firebird" (
  echo Instalando driver Firebird e JSZip...
  call npm install --no-save --silent node-firebird jszip
)

if not exist "agent-local\cloudflared.exe" (
  echo Baixando Cloudflare Tunnel (cloudflared.exe)...
  powershell -NoProfile -Command "Invoke-WebRequest -Uri 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' -OutFile 'agent-local\cloudflared.exe'"
)

echo.
echo 1) Iniciando servidor local do Firebird (porta 3055)...
start "HostPro Agent (3055)" cmd /k "node agent-local\hostpro-agent.mjs"
timeout /t 2 /nobreak >nul
echo 2) Abrindo Tunel HTTPS (copie a URL https://...trycloudflare.com
echo    e cole em "Ponte Agente Local" no site!)
echo ========================================================
agent-local\cloudflared.exe tunnel --url http://127.0.0.1:3055
pause
