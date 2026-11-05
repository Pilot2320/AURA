# Builds the Windows app and a per-user installer. Without credentials, the output is for local QA only.
[CmdletBinding()]
param(
    [string]$DotNet = 'dotnet',
    [string]$InnoCompiler = 'ISCC.exe',
    [string]$SignTool = 'signtool.exe',
    [string]$CertificateThumbprint = $env:AURA_CODE_SIGNING_THUMBPRINT,
    [string]$TimestampUrl = 'http://timestamp.digicert.com',
    [string]$UpdateSigningKey = $env:AURA_UPDATE_SIGNING_KEY,
    [switch]$Release
)

$ErrorActionPreference = 'Stop'
$project = Join-Path $PSScriptRoot 'Aura/Aura.csproj'
$version = ([xml](Get-Content -LiteralPath $project -Raw)).SelectSingleNode('/Project/PropertyGroup/Version').InnerText
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid Aura.csproj version' }
if ($Release -and (!$UpdateSigningKey -or !$CertificateThumbprint)) {
    throw 'Release builds require an AURA update signing key and a trusted Authenticode certificate.'
}
if ($UpdateSigningKey -and !$Release) { throw 'Use -Release to create a signed update package.' }

$destination = (New-Item -ItemType Directory -Path (Join-Path $PSScriptRoot 'dist') -Force).FullName
$work = [IO.Directory]::CreateDirectory((Join-Path $destination ('.aura-package-' + [Guid]::NewGuid().ToString('N'))))
$legacyMigration = $version -eq '2.0.0'
try {
    $publish = Join-Path $work.FullName 'publish'

    $argsForDotNet = @('publish', $project, '-c', 'Release', '-r', 'win-x64',
        '--self-contained', 'true', '-o', $publish, '-p:DebugType=none', '-p:DebugSymbols=false')

    if ($Release) {
        $updateKey = [Security.Cryptography.ECDsa]::Create()
        $updateKey.ImportFromPem([IO.File]::ReadAllText((Resolve-Path -LiteralPath $UpdateSigningKey)))
        if ($updateKey.KeySize -ne 256) { throw 'AURA uses an ECDSA P-256 release key.' }
        $publicKeyPath = Join-Path $work.FullName 'update-public.pem'
        [IO.File]::WriteAllText($publicKeyPath, $updateKey.ExportSubjectPublicKeyInfoPem())
        $argsForDotNet += "-p:AuraUpdatePublicKey=$publicKeyPath"
    }

    function Sign-Executable([string]$Path) {
        & $SignTool sign /sha1 $CertificateThumbprint /fd SHA256 /tr $TimestampUrl /td SHA256 $Path
        if ($LASTEXITCODE) { throw "SignTool failed for $Path" }
        & $SignTool verify /pa $Path
        if ($LASTEXITCODE) { throw "Signature verification failed for $Path" }
    }

    & $DotNet @argsForDotNet
    if ($LASTEXITCODE) { throw 'dotnet publish failed' }
    if ($CertificateThumbprint) {
        Sign-Executable (Join-Path $publish 'Aura.exe')
        Sign-Executable (Join-Path $publish 'Aura.dll')
        Sign-Executable (Join-Path $publish 'Aura.Core.dll')
    }

    & (Join-Path $PSScriptRoot 'installer/DrawBrand.ps1') -OutputDirectory $work.FullName
    $art = Join-Path $work.FullName 'aura-wizard.png'
    $installerArgs = @("/Q", "/O$($work.FullName)", "/DAppVersion=$version", "/DPublish=$publish", "/DWizardArt=$art")
    if ($CertificateThumbprint) {
        $signCommand = '$q' + (Get-Command $SignTool).Source + '$q sign /sha1 ' + $CertificateThumbprint +
            ' /fd SHA256 /tr $q' + $TimestampUrl + '$q /td SHA256 $f'
        $installerArgs += @("/SAuraPublisher=$signCommand", '/DSignedRelease')
    }
    & $InnoCompiler @installerArgs (Join-Path $PSScriptRoot 'installer/Aura.iss')
    if ($LASTEXITCODE) { throw 'Inno Setup compilation failed' }

    $name = "AURA-$version-win-x64-setup.exe"
    $setup = Join-Path $work.FullName $name
    if ($CertificateThumbprint) {
        & $SignTool verify /pa $setup
        if ($LASTEXITCODE) { throw 'Installer signature verification failed' }
    }

    $archiveName = "AURA-$version-win-x64.zip"
    $archive = Join-Path $work.FullName $archiveName
    if ($legacyMigration) {
        # 1.2.1 extracts this archive over its installation and starts Aura.exe.
        [IO.Compression.ZipFile]::CreateFromDirectory($publish, $archive)
    } elseif ($Release) {
        $digest = (Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash
        $message = [Text.Encoding]::UTF8.GetBytes("AURA-WINDOWS-UPDATE-V2`n$version`nwindows-x64`n$digest`n")
        $sig = $updateKey.SignData($message, [Security.Cryptography.HashAlgorithmName]::SHA256,
            [Security.Cryptography.DSASignatureFormat]::IeeeP1363FixedFieldConcatenation)
        $detached = Join-Path $work.FullName 'setup.sig'
        $payload = Join-Path $work.FullName 'setup.exe'
        [IO.File]::WriteAllBytes($detached, $sig)
        Copy-Item -LiteralPath $setup -Destination $payload
        Compress-Archive -LiteralPath $payload,$detached -DestinationPath $archive
    }

    if ($Release) {
        $bundle = Join-Path $work.FullName "server-upload-windows-$version.zip"
        Compress-Archive -LiteralPath $setup,$archive -DestinationPath $bundle
        foreach ($file in @($setup, $archive, $bundle)) {
            Copy-Item -LiteralPath $file -Destination $destination -Force
        }
        Write-Host "Server bundle: $(Join-Path $destination (Split-Path $bundle -Leaf))"
    } else {
        # The production catalog recognizes filenames beginning with AURA-<version>.
        Copy-Item -LiteralPath $setup -Destination (Join-Path $destination "QA-$name") -Force
        if ($legacyMigration) {
            Copy-Item -LiteralPath $archive -Destination (Join-Path $destination "QA-$archiveName") -Force
        }
        Write-Host "Test installer: $(Join-Path $destination "QA-$name")"
    }
} finally {
    if ($updateKey) { $updateKey.Dispose() }
    if ($work.Parent.FullName -eq $destination -and $work.Name -match '^\.aura-package-[0-9a-f]{32}$') {
        $work.Delete($true)
    }
}
