@echo off
echo Building Satisfactory Seed Generator installer...
echo.
echo Installing dependencies...
npm install
if errorlevel 1 (
    echo Failed to install dependencies
    pause
    exit /b 1
)
echo.
echo Building installer...
npx electron-builder --win --x64
if errorlevel 1 (
    echo Failed to build installer
    pause
    exit /b 1
)
echo.
echo Build complete! Installer is in dist/
echo.
pause