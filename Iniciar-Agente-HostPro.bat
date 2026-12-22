@echo off
title HostPro Agente Local (Firebird Ponte)
cd /d "%~dp0.."
echo ========================================================
echo   HostPro Agente Local - Ponte Firebird (Porta 3055)
echo   Mantenha esta janela aberta para usar o site em nuvem!
echo ========================================================
node agent-local\hostpro-agent.mjs
pause
