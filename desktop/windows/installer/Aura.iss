; Установщик Inno Setup. Собирается на Windows: ISCC.exe Aura.iss
; Сначала нужна публикация: package.ps1 или dotnet publish win-x64.

#define AppName "AURA"
#ifndef AppVersion
  #define AppVersion "2.0.0"
#endif
#define AppPublisher "AURA"
#define AppExe "Aura.exe"
#define TaskbarId "space.auraoff.desktop"
#ifndef Publish
  #error "Run package.ps1 to supply the published binaries and wizard art."
#endif
#ifndef WizardArt
  #error "Run package.ps1 to generate the AURA wizard artwork."
#endif

[Setup]
AppId={{A7B5CFF0-1D24-4E5A-9C11-0A0A0FF5FACE}
AppName={#AppName}
AppVersion={#AppVersion}
VersionInfoVersion={#AppVersion}
VersionInfoProductName=AURA Desktop
AppPublisher={#AppPublisher}
DefaultDirName={localappdata}\Programs\AURA
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
OutputDir=..\dist
OutputBaseFilename=AURA-{#AppVersion}-win-x64-setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern dark hidebevels
WizardBackColor=#191D21
WizardImageFile={#WizardArt}
WizardSmallImageFile=
DisableWelcomePage=no
ShowLanguageDialog=no
DisableDirPage=yes
DisableReadyPage=yes
AppPublisherURL=https://auraoff.space
AppSupportURL=https://auraoff.space
CloseApplications=yes
RestartApplications=no
MinVersion=10.0.17763
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
#ifdef SignedRelease
SignTool=AuraPublisher
SignedUninstaller=yes
#endif
UninstallDisplayIcon={app}\{#AppExe}
SetupIconFile=..\Aura\Assets\aura.ico

[Languages]
Name: "russian"; MessagesFile: "compiler:Languages\Russian.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[Messages]
russian.WelcomeLabel1=Добро пожаловать в AURA Desktop
russian.WelcomeLabel2=Чаты, звонки и эфиры в одном окне. AURA Streaming Tools обрабатывает видео и звук на вашем компьютере.%n%nAURA устанавливается для вашей учётной записи Windows.
russian.FinishedHeadingLabel=AURA готова к запуску
russian.FinishedLabelNoIcons=Вы можете открыть AURA сейчас. Приложение также доступно в меню «Пуск».
english.WelcomeLabel1=Welcome to AURA Desktop
english.WelcomeLabel2=Chat, calls and live streams in one window. AURA Streaming Tools processes video and audio on your computer.%n%nAURA installs for your Windows account.

[CustomMessages]
russian.AuraRunning=Закройте AURA через меню значка в области уведомлений и повторите установку.
russian.InstallEstimating=Оцениваем оставшееся время…
russian.InstallRemaining=Осталось около %1 с
russian.InstallFinishing=Завершаем установку…
english.AuraRunning=Exit AURA from its notification-area icon, then retry setup.
english.InstallEstimating=Estimating time remaining…
english.InstallRemaining=About %1 s remaining
english.InstallFinishing=Finishing installation…

[Files]
Source: "{#Publish}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs

[Icons]
Name: "{group}\AURA"; Filename: "{app}\{#AppExe}"; WorkingDir: "{app}"; IconFilename: "{app}\aura-brand.ico"; AppUserModelID: "{#TaskbarId}"
Name: "{userdesktop}\AURA"; Filename: "{app}\{#AppExe}"; WorkingDir: "{app}"; IconFilename: "{app}\aura-brand.ico"; AppUserModelID: "{#TaskbarId}"

[Registry]
Root: HKCU; Subkey: "Software\Classes\aura"; ValueType: string; ValueName: ""; ValueData: "URL:AURA"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\aura"; ValueType: string; ValueName: "URL Protocol"; ValueData: ""
Root: HKCU; Subkey: "Software\Classes\aura\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#AppExe}"" ""%1"""

[Run]
Filename: "{app}\{#AppExe}"; Description: "{cm:LaunchProgram,AURA}"; Flags: nowait postinstall skipifsilent

[Code]
var
  TimeLabel: TNewStaticText;
  InstallStart: Int64;

function OpenProcess(DesiredAccess: LongWord; InheritHandle: Boolean; ProcessId: LongWord): THandle;
  external 'OpenProcess@kernel32.dll stdcall';
function WaitForSingleObject(Handle: THandle; Milliseconds: LongWord): LongWord;
  external 'WaitForSingleObject@kernel32.dll stdcall';
function CloseHandle(Handle: THandle): Boolean;
  external 'CloseHandle@kernel32.dll stdcall';
function GetTickCount64(): Int64;
  external 'GetTickCount64@kernel32.dll stdcall';

function InitializeSetup(): Boolean;
var
  ProcessId: Integer;
  AuraProcess: THandle;
begin
  Result := True;
  ProcessId := StrToIntDef(ExpandConstant('{param:AURAUPDATEPID|0}'), 0);
  if ProcessId > 0 then
  begin
    AuraProcess := OpenProcess($00100000, False, ProcessId);
    if AuraProcess <> 0 then
    begin
      WaitForSingleObject(AuraProcess, 60000);
      CloseHandle(AuraProcess);
    end;
  end;
  Result := not CheckForMutexes('Local\space.auraoff.desktop');
  if not Result then
    SuppressibleMsgBox(CustomMessage('AuraRunning'), mbError, MB_OK, IDOK);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := '';
  if CheckForMutexes('Local\space.auraoff.desktop') then
    Result := CustomMessage('AuraRunning');
end;

procedure InitializeWizard();
begin
  TimeLabel := TNewStaticText.Create(WizardForm);
  TimeLabel.Parent := WizardForm.ProgressGauge.Parent;
  TimeLabel.Left := WizardForm.ProgressGauge.Left;
  TimeLabel.Top := WizardForm.ProgressGauge.Top + WizardForm.ProgressGauge.Height + ScaleY(10);
  TimeLabel.Caption := CustomMessage('InstallEstimating');
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssInstall then InstallStart := GetTickCount64();
end;

procedure CurInstallProgressChanged(CurProgress, MaxProgress: Integer);
var
  Elapsed, Seconds: Int64;
  Percent: Integer;
begin
  if (InstallStart = 0) or (MaxProgress <= 0) then Exit;
  if CurProgress >= MaxProgress then
  begin
    TimeLabel.Caption := CustomMessage('InstallFinishing');
    Exit;
  end;
  Elapsed := GetTickCount64() - InstallStart;
  if (CurProgress <= 0) or (Elapsed < 1000) then Exit;
  Percent := Int64(CurProgress) * 100 div MaxProgress;
  Seconds := ((Int64(MaxProgress) - CurProgress) * Elapsed div CurProgress + 999) div 1000;
  TimeLabel.Caption := IntToStr(Percent) + ' % · ' + FmtMessage(CustomMessage('InstallRemaining'), [IntToStr(Seconds)]);
end;
