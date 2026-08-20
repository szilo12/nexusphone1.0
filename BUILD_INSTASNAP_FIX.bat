@echo off
setlocal
cd /d "%~dp0"

echo [Nexus Phone] TypeScript ellenorzes...
call npm run lint
if errorlevel 1 goto :error

echo [Nexus Phone] FiveM production build...
call npm run build:fivem
if errorlevel 1 goto :error

echo.
echo [Nexus Phone] KESZ - FiveM build es CEF-safe InstaSnap ellenorzes sikeres.
pause
exit /b 0

:error
echo.
echo [Nexus Phone] HIBA - a build megszakadt. Nezd meg a fenti hibauzenetet.
pause
exit /b 1
