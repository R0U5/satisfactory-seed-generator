# Satisfactory Seed Generator 1.0.2 - Windows packaging

Download: [Satisfactory Seed Generator-Setup-1.0.2.exe](https://github.com/R0U5/Satisfactory-Seed-Generator/releases/download/v1.0.2/Satisfactory%20Seed%20Generator-Setup-1.0.2.exe)

## Summary

- Stack: Node/web static app; the installer carries the built `dist/demo.js`, resources, `index.html`, and `favicon.svg` in a Go WebView2 wrapper (`app.exe`).
- Launcher: generic `launcher.exe` starts `app.exe`, enforces a single-instance mutex, logs, and supports `--selftest`; no user-installed Python or Node is required at runtime.
- Installer: Inno Setup 6.x, per-user install under `%LOCALAPPDATA%\Programs\Satisfactory Seed Generator`, no elevation, real uninstaller, same AppId for in-place upgrades, `%APPDATA%` preserved on uninstall.
- Validation: static checks pass; the Windows build and install/upgrade/uninstall matrix passed on the Windows build host (2026-12-20). A clean-VM check has not been run; this is not a clean-VM verified release until it is.
- Must supply: a code-signing certificate if you want to remove the SmartScreen warning; otherwise ship unsigned with this note. WebView2 Runtime is required (Windows 10/11 normally includes it); if it is missing, install the Microsoft Edge WebView2 Runtime.

## SmartScreen / unsigned note

This installer is not code-signed (unless a signing certificate is supplied). Windows may show "Windows protected your PC" or a SmartScreen warning. If you trust the source, choose "More info" -> "Run anyway".

## Verify the download

```powershell
Get-FileHash .\Satisfactory Seed Generator-Setup-1.0.2.exe -Algorithm SHA256
```

Compare the result with `SHA256SUMS.txt` published with the release. The hash must match exactly.

Note: installer hashes vary between builds by design — `version.json` records `builtUtc` and Inno Setup embeds build timestamps. Always verify against the `SHA256SUMS.txt` published alongside the exact installer you downloaded; do not compare hashes across builds.

## Install / upgrade / uninstall

- Per-user install to `%LOCALAPPDATA%\Programs\Satisfactory Seed Generator` (no UAC prompt).
- The installer is in-place upgradeable; keep the same AppId.
- Remove it from Settings -> Apps -> Installed apps. `%APPDATA%` user data is never deleted by the uninstaller.
- A Desktop shortcut is offered as an optional task; the Start Menu entry is always created.
- Launch from the Start Menu, Desktop shortcut (if selected), or `launcher.exe`.

## Logs and diagnostics

Logs: `%LOCALAPPDATA%\Satisfactory Seed Generator\logs\launcher.log` and `app.log`.

Run the launcher with `--selftest` to verify the installation (exit code 0 = OK).

## Requirements

Windows 10/11 x64. No developer tools or user-installed Python/Node are required for normal use. The app is a local static web UI; it does not need network access at runtime.

## Development launcher

The old `launcher/` Electron + Python dev launcher is unchanged for local development. The packaged build uses the Go WebView2 wrapper so end users do not need Python or Node.