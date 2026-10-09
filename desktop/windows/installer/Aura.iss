; Установщик Inno Setup. Собирается на Windows: ISCC.exe Aura.iss
; Сначала нужна публикация: package.ps1 или dotnet publish win-x64.

#define AppName "AURA"
#define AppVersion "1.0.0"
#define AppPublisher "AURA"
#define AppExe "Aura.exe"
#define Publish "..\Aura\bin\Release\net10.0-windows10.0.17763.0\win-x64\publish"

[Setup]
AppId={{A7B5CFF0-1D24-4E5A-9C11-0A0A0FF5FACE}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#AppPublisher}
DefaultDirName={localappdata}\Programs\AURA
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
OutputDir=..\dist
OutputBaseFilename=AURA-{#AppVersion}-win-x64-setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
UninstallDisplayIcon={app}\{#AppExe}
SetupIconFile=..\Aura\Assets\aura.ico

[Files]
Source: "{#Publish}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs

[Icons]
Name: "{group}\AURA"; Filename: "{app}\{#AppExe}"
Name: "{autodesktop}\AURA"; Filename: "{app}\{#AppExe}"

[Registry]
Root: HKCU; Subkey: "Software\Classes\aura"; ValueType: string; ValueName: ""; ValueData: "URL:AURA"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\aura"; ValueType: string; ValueName: "URL Protocol"; ValueData: ""
Root: HKCU; Subkey: "Software\Classes\aura\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#AppExe}"" ""%1"""

[Run]
Filename: "{app}\{#AppExe}"; Description: "Открыть AURA"; Flags: nowait postinstall skipifsilent
