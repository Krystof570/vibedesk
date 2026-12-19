@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul || (
  echo Nainstaluj Node.js 24 LTS z https://nodejs.org/ a znovu otevri tento soubor.
  pause
  exit /b 1
)
if not exist ".next\BUILD_ID" goto prepare
if not exist ".next\server\preview-props.json" goto prepare
if not exist "node_modules\next\dist\bin\next" goto prepare
goto launch
:prepare
  call npm.cmd ci || goto error
  call npm.cmd run build || goto error
:launch
if not defined VIBEDESK_PORT set "VIBEDESK_PORT=3000"
echo Po spusteni otevri mistni adresu uvedenou serverem.
echo Pro vypnuti pouzij Ctrl+C.
node scripts\start-local.mjs
if errorlevel 1 goto error
exit /b 0
:error
echo Spusteni se nezdarilo. Podrobnosti jsou nad touto zpravou.
pause
exit /b 1
