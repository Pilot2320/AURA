# Публикует Windows-клиент и складывает zip для автообновления.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $PSScriptRoot
$version = (Get-Content "$root\VERSION" -Raw).Trim()
dotnet publish "Aura\Aura.csproj" -c Release -r win-x64 --self-contained true -p:DebugType=none -p:DebugSymbols=false
$publish = "Aura\bin\Release\net10.0-windows10.0.17763.0\win-x64\publish"
$zip = "dist\AURA-$version-win-x64.zip"
New-Item -ItemType Directory -Force -Path dist | Out-Null
if (Test-Path $zip) { Remove-Item $zip }
Compress-Archive -Path "$publish\*" -DestinationPath $zip
Write-Host "Архив: $zip"
