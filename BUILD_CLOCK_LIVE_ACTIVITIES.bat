@echo off
setlocal
cd /d "%~dp0"
echo [Nexus Phone] TypeScript ellenorzes...
call npx tsc --noEmit
if errorlevel 1 goto :error
echo [Nexus Phone] FiveM production build...
call npm run build:fivem
if errorlevel 1 goto :error
echo.
echo [Nexus Phone] OK - Ora + Live Activities build elkeszult.
pause
exit /b 0
:error
echo.
echo [Nexus Phone] HIBA - a build megszakadt.
pause
exit /b 1
