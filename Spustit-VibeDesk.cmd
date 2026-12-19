@echo off
setlocal
cd /d "%~dp0" || goto error
where node.exe >nul 2>nul || (
  echo Nainstaluj Node.js 24 LTS z https://nodejs.org/ a znovu otevri tento soubor.
  goto error
)
where npm.cmd >nul 2>nul || (
  echo V instalaci Node.js chybi npm. Preinstaluj Node.js 24 LTS vcetne npm.
  goto error
)
if /i "%~1"=="--repair" (
  node scripts\start-local.mjs --repair
) else (
  node scripts\start-local.mjs --prepare
)
if errorlevel 1 goto error
exit /b 0
:error
echo Spusteni se nezdarilo. Podrobnosti jsou nad touto zpravou.
pause
exit /b 1
