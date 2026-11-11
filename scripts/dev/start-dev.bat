@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0..\.."

set "NODE_ROOT=%APPDATA%\CherryStudio\Toolchain\mise\installs\node"
set "NODE_EXE="

if exist "%NODE_ROOT%\latest" (
  set /p NODE_VERSION=<"%NODE_ROOT%\latest"
  if exist "%NODE_ROOT%\%NODE_VERSION%\node.exe" set "NODE_EXE=%NODE_ROOT%\%NODE_VERSION%\node.exe"
)

if not defined NODE_EXE (
  for /d %%D in ("%NODE_ROOT%\*") do if exist "%%D\node.exe" set "NODE_EXE=%%D\node.exe"
)

if not defined NODE_EXE (
  where node >nul 2>nul && set "NODE_EXE=node"
)

if not defined NODE_EXE (
  echo.
  echo Node.js не найден.
  echo Установите Node.js или запустите приложение из окружения Cherry Studio.
  echo.
  pause
  exit /b 1
)

"%NODE_EXE%" scripts\launch.mjs
if errorlevel 1 (
  echo.
  echo Не удалось запустить ColorCRM. Подробности в crm-server.log
  echo.
  pause
)

endlocal
