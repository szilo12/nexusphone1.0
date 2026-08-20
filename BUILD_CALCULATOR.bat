@echo off
setlocal
cd /d "%~dp0"
echo [Nexus Phone] Calculator build inditasa...
call npm run build:fivem
if errorlevel 1 (
  echo.
  echo [Nexus Phone] HIBA - a build nem sikerult.
  pause
  exit /b 1
)
echo.
echo [Nexus Phone] Kesz - a Szamologep bekerult a FiveM buildbe.
pause
