@echo off
cd /d "%~dp0"
set ELECTRON_RUN_AS_NODE=
echo Gerando executavel e instalador para Windows...
call npm run build:installer
echo.
if exist "dist" (
  echo Arquivos gerados em: %~dp0dist
  dir /b dist
)
pause
