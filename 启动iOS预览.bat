@echo off
chcp 65001 >nul
set "NODE22=C:\Users\qwert\AppData\Local\node22"
if exist "%NODE22%\node.exe" (
    set "PATH=%NODE22%;%PATH%"
)
cd /d "%~dp0"
echo ============================================================
echo   EBike V3.4 App (Expo SDK 58 / 120Hz Ready)
echo ============================================================
npx expo whoami >nul 2>&1
if errorlevel 1 (
    echo [1/2] Expo CLI not signed in yet.
    echo Please sign in with the SAME free Expo account used in iPhone Expo Go:
    echo.
    npx expo login
    if errorlevel 1 (
        echo Login failed or cancelled. Please try again.
        pause
        exit /b 1
    )
    echo.
)
echo [2/2] Starting Expo LAN server...
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4"') do echo   PC LAN IP:%%a
echo.
npx expo start --lan
pause
