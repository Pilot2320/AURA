# Убирает пользовательскую установку AURA: ярлыки, протокол aura:// и папку программы.
$ErrorActionPreference = "Stop"
$dest = Join-Path $env:LOCALAPPDATA "Programs\AURA"
foreach ($place in @(
    [Environment]::GetFolderPath("Programs"),
    [Environment]::GetFolderPath("Desktop")
)) {
    $link = Join-Path $place "AURA.lnk"
    if (Test-Path $link) { Remove-Item $link -Force }
}
Remove-Item "HKCU:\Software\Classes\aura" -Recurse -Force -ErrorAction SilentlyContinue
if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
Write-Host "AURA удалена из $dest"
