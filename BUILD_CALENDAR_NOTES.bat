@echo off
setlocal
cd /d "%~dp0"
echo [Nexus Phone] Naptar + Jegyzetek + uj ikonok build...
call npm run lint
if errorlevel 1 goto error
call npm run build:fivem
if errorlevel 1 goto error
echo.
echo [Nexus Phone] Kesz. A fivem\nexus-phone\html frissitve.
pause
exit /b 0
:error
echo.
echo [Nexus Phone] HIBA - ne masold be a felkesz buildet.
pause
exit /b 1
