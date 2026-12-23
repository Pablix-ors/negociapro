@echo off
title HostPro Agente Local + Tunel HTTPS (Firebird)
cd /d "%~dp0"
echo ========================================================
echo   HostPro Agente Local - Ponte Firebird (Porta 3055)
echo   1) Iniciando servidor local do Firebird...
echo   2) Abrindo Tunel HTTPS (copie a URL https://...trycloudflare.com
echo      e cole em "Ponte Agente Local" no site!)
echo ========================================================
start "HostPro Agent (3055)" cmd /k "node agent-local\hostpro-agent.mjs"
timeout /t 2 /nobreak >nul
agent-local\cloudflared.exe tunnel --url http://127.0.0.1:3055
pause
