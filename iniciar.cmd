@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js 18 ou superior para iniciar o Nosso Bairro.
  pause
  exit /b 1
)
set "OPEN_BROWSER=true"
echo Iniciando Nosso Bairro. Aguarde...
node server.js
if errorlevel 1 echo Houve um erro ao iniciar. Leia a mensagem acima.
pause
