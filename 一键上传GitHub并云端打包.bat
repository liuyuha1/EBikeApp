@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "GH=C:\Program Files\GitHub CLI\gh.exe"
if not exist "%GH%" (
    set "GH=gh"
)

echo ============================================================
echo   EBikeApp - Free Cloud Build (iOS 120fps .ipa + Android .apk)
echo ============================================================
echo.

"%GH%" auth status >nul 2>&1
if errorlevel 1 (
    echo [1/3] Opening GitHub browser login...
    "%GH%" auth login --web -h github.com -p https -s workflow
    if errorlevel 1 (
        echo GitHub login failed. Please retry.
        pause
        exit /b 1
    )
)

git remote get-url origin >nul 2>&1
if errorlevel 1 (
    echo.
    set "REPO_NAME=EBikeApp"
    set /p "REPO_NAME=Enter new GitHub PUBLIC repo name (press Enter for EBikeApp): "
    echo [2/3] Creating public repo %REPO_NAME% and pushing code...
    "%GH%" repo create "%REPO_NAME%" --public --source=. --remote=origin --push
    if errorlevel 1 (
        echo Create/push failed. If repo already exists, set remote manually or use another name.
        pause
        exit /b 1
    )
) else (
    echo [2/3] Pushing latest commits to origin...
    git push -u origin main
    if errorlevel 1 (
        echo git push failed.
        pause
        exit /b 1
    )
)

echo.
echo [3/3] Opening GitHub Actions build page in your browser...
"%GH%" browse --actions
echo.
echo Wait ~8-12 min for the green checkmark, then download:
echo   - EBikeApp-iOS-120fps-unsigned-ipa (install to iPhone via Sideloadly / SideStore)
echo   - EBikeApp-Android-apk             (install directly to Android)
pause
