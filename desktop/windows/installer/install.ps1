# Ставит AURA текущему пользователю: копирует публикацию, ярлыки и протокол aura://.
# Запуск из desktop/windows:  powershell -ExecutionPolicy Bypass -File installer\install.ps1
$ErrorActionPreference = "Stop"
$windows = Split-Path -Parent $PSScriptRoot
$publish = Join-Path $windows "Aura\bin\Release\net10.0-windows10.0.17763.0\win-x64\publish"
if (-not (Test-Path (Join-Path $publish "Aura.exe"))) {
    Write-Host "Публикации нет, собираю win-x64…"
    dotnet publish (Join-Path $windows "Aura\Aura.csproj") -c Release -r win-x64 --self-contained true -p:DebugType=none -p:DebugSymbols=false
}
$dest = Join-Path $env:LOCALAPPDATA "Programs\AURA"
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Copy-Item -Path (Join-Path $publish "*") -Destination $dest -Recurse -Force
$exe = Join-Path $dest "Aura.exe"

$shell = New-Object -ComObject WScript.Shell
foreach ($place in @(
    [Environment]::GetFolderPath("Programs"),
    [Environment]::GetFolderPath("Desktop")
)) {
    $link = $shell.CreateShortcut((Join-Path $place "AURA.lnk"))
    $link.TargetPath = $exe
    $link.WorkingDirectory = $dest
    $link.Description = "AURA"
    $link.Save()
}

New-Item -Path "HKCU:\Software\Classes\aura" -Force | Out-Null
Set-ItemProperty "HKCU:\Software\Classes\aura" "(default)" "URL:AURA"
Set-ItemProperty "HKCU:\Software\Classes\aura" "URL Protocol" ""
New-Item -Path "HKCU:\Software\Classes\aura\shell\open\command" -Force | Out-Null
Set-ItemProperty "HKCU:\Software\Classes\aura\shell\open\command" "(default)" "`"$exe`" `"%1`""
Write-Host "Установлено: $exe"
