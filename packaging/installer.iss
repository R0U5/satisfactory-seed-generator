; Satisfactory Seed Generator 1.0.2
; Per-user install, no elevation, real uninstaller, upgrade in place.

[Setup]
AppId=199cf429-1eb7-4143-b8dd-99b3d44d4aba
AppName=Satisfactory Seed Generator
AppVersion=1.0.2
AppVerName=Satisfactory Seed Generator 1.0.2
AppPublisher=R0U5
AppPublisherURL=https://github.com/R0U5/Satisfactory-Seed-Generator
AppSupportURL=https://github.com/R0U5/Satisfactory-Seed-Generator
AppUpdatesURL=https://github.com/R0U5/Satisfactory-Seed-Generator/releases
VersionInfoVersion=1.0.2
VersionInfoCompany=R0U5
VersionInfoDescription=Satisfactory Seed Generator Installer
DefaultDirName={localappdata}\Programs\Satisfactory Seed Generator
DefaultGroupName=Satisfactory Seed Generator
DisableProgramGroupPage=yes
DisableDirPage=auto
UsePreviousAppDir=yes
PrivilegesRequired=lowest
OutputDir=..\dist
OutputBaseFilename=Satisfactory Seed Generator-Setup-1.0.0
SetupIconFile=assets\app.ico
WizardStyle=modern
WizardImageFile=assets\wizard.bmp
WizardSmallImageFile=assets\wizard_small.bmp
Compression=lzma2/max
SolidCompression=yes
MinVersion=10.0
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
CloseApplications=yes
SetupLogging=yes
UninstallDisplayIcon={app}\launcher.exe
UninstallDisplayName=Satisfactory Seed Generator
AppMutex=SatisfactorySeedGenerator-SingleInstance
ChangesAssociations=no
; Dark mode requires Inno Setup 6.3+. Remove these two lines for older 6.x.
;DarkMode="auto"
; Signing is off by default. Configure a sign tool in Inno, then uncomment:
;SignTool=signtool
;SignedUninstaller=yes

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "..\dist\payload\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs restartreplace
Source: "..\dist\launcher.exe"; DestDir: "{app}"; Flags: ignoreversion restartreplace
Source: "..\dist\version.json"; DestDir: "{app}"; Flags: ignoreversion restartreplace

[Icons]
Name: "{group}\Satisfactory Seed Generator"; Filename: "{app}\launcher.exe"; WorkingDir: "{app}"; Comment: "Launch Satisfactory Seed Generator"
Name: "{autodesktop}\Satisfactory Seed Generator"; Filename: "{app}\launcher.exe"; WorkingDir: "{app}"; Tasks: desktopicon; Comment: "Launch Satisfactory Seed Generator"

[Run]
Filename: "{app}\launcher.exe"; Description: "{cm:LaunchProgram,Satisfactory Seed Generator}"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
Type: filesandordirs; Name: "{app}"

[Code]
// Intentionally no custom code: Inno handles rollback, upgrade, and uninstall.
// Keep the script declarative so silent installs and repairs behave predictably.