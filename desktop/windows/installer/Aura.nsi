; Один щелчок ставит AURA текущему пользователю Windows.
; Сборка на Mac: makensis -INPUTCHARSET UTF8 -DSTAGE=/path/to/publish Aura.nsi
Unicode true
!include "MUI2.nsh"

!ifndef STAGE
  !error "Укажите -DSTAGE=папка публикации win-x64"
!endif

!define APP "AURA"
!define VER "1.0.0"

Name "${APP} ${VER}"
OutFile "AURA-${VER}-win-x64-setup.exe"
InstallDir "$LOCALAPPDATA\Programs\AURA"
RequestExecutionLevel user
SetCompressor /SOLID lzma
ShowInstDetails show

!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Russian"

Section
  SetOutPath "$INSTDIR"
  File /r "${STAGE}/*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\AURA.lnk" "$INSTDIR\Aura.exe"
  CreateShortcut "$SMPROGRAMS\AURA.lnk" "$INSTDIR\Aura.exe"
  WriteRegStr HKCU "Software\Classes\aura" "" "URL:AURA"
  WriteRegStr HKCU "Software\Classes\aura" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\aura\shell\open\command" "" '"$INSTDIR\Aura.exe" "%1"'
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AURA" "DisplayName" "AURA"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AURA" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AURA" "Publisher" "AURA"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AURA" "UninstallString" "$INSTDIR\Uninstall.exe"
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AURA" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AURA" "NoRepair" 1
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\AURA.lnk"
  Delete "$SMPROGRAMS\AURA.lnk"
  DeleteRegKey HKCU "Software\Classes\aura"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AURA"
  RMDir /r "$INSTDIR"
SectionEnd
