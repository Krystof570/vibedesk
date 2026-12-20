@echo off
setlocal
cd /d "%~dp0" || goto error
if not exist ".env.local" (
  copy /-Y ".env.example" ".env.local" <nul >nul
  if errorlevel 1 goto error
)
start "" notepad.exe "%~dp0.env.local"
if errorlevel 1 goto error
exit /b 0
:error
echo Nelze otevrit nastaveni AI. Zkontroluj, zda je VibeDesk rozbaleny do vlastni slozky.
pause
exit /b 1
