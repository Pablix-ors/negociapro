@echo off
title NegociaPro - Host Firebird
cd /d "%~dp0"
echo Iniciando NegociaPro conectado ao Firebird (HOST.FDB)...
start "" cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3000"
npm run start
pause
