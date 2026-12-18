# Satisfactory Seed Generator - Launcher

This is a standalone Electron-based launcher for the Satisfactory Seed Map Generator.

## Quick Start

### Development Mode
```cmd
run-dev.bat
```
This starts the Electron app with a local Python HTTP server. The server runs on `http://localhost:8765` and closes when you close the window.

### Build Installer
```cmd
build-installer.bat
```
This creates a Windows installer (NSIS) in `dist/`. The installer:
- Creates a Start Menu shortcut
- Creates a Desktop shortcut
- Installs to `%LOCALAPPDATA%\Satisfactory Seed Generator`
- Includes the yellow gear icon
- Auto-closes the Python server when the window closes

## Requirements
- Node.js 18+ 
- Python 3.x (in PATH as `python` or `python3`)
- Windows 10/11

## Files
- `main.js` - Electron main process
- `preload.js` - Secure preload script
- `package.json` - Electron configuration
- `icon.svg` - Application icon (yellow gear)
- `main.js` - Main Electron process (starts Python server, creates window)
- `preload.js` - Secure preload script
- `build-installer.bat` - Builds the NSIS installer
- `run-dev.bat` - Run in development mode
- `create-icon.ps1` - PowerShell script to generate icon.ico from SVG

## Building the Installer
1. Run `create-icon.ps1` in PowerShell to generate `icon.ico` (requires .NET)
2. Run `build-installer.bat` to build the NSIS installer
3. Find the installer in `dist/`

## How It Works
1. Electron starts a Python HTTP server (`python -m http.server 8765`) in the project root
2. Opens a native window loading `http://localhost:8765`
3. When the window closes, the Python server is terminated
3. The installer packages everything into a single NSIS installer

## Icon
The app uses the yellow gear SVG (`icon.svg`). For Windows `.ico`, run `create-icon.ps1` in PowerShell (requires .NET with System.Drawing.Common).