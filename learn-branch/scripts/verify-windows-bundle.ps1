[CmdletBinding()]
param(
    [string]$Bundles = 'nsis',
    [ValidatePattern('^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$')]
    [string]$Version,
    [switch]$RequireSignature,
    [switch]$RequireUnsigned
)

$ErrorActionPreference = 'Stop'
$securityModule = Join-Path $PSHOME 'Modules\Microsoft.PowerShell.Security\Microsoft.PowerShell.Security.psd1'
$utilityModule = Join-Path $PSHOME 'Modules\Microsoft.PowerShell.Utility\Microsoft.PowerShell.Utility.psd1'
Import-Module -Name $securityModule -ErrorAction Stop
Import-Module -Name $utilityModule -ErrorAction Stop
if ($RequireSignature -and $RequireUnsigned) {
    throw 'RequireSignature and RequireUnsigned are mutually exclusive.'
}
$projectRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$tauriConfigPath = Join-Path $projectRoot 'src-tauri\tauri.conf.json'
$targetRoot = Join-Path $projectRoot 'src-tauri\target\release'
$reviewRoot = Join-Path $projectRoot '..\.codex_review\m3-windows'
$bundleList = @($Bundles.Split(',') | ForEach-Object { $_.Trim().ToLowerInvariant() } | Where-Object { $_ })
if ($bundleList.Count -eq 0 -or @($bundleList | Where-Object { $_ -notin @('nsis', 'msi') }).Count -gt 0) {
    throw "Bundles must be a comma-separated list containing only nsis and msi; got '$Bundles'."
}

if (-not $Version) {
    $Version = (Get-Content -LiteralPath $tauriConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json).version
}

$artifacts = foreach ($bundle in $bundleList) {
    $directory = Join-Path $targetRoot "bundle\$bundle"
    $filter = if ($bundle -eq 'nsis') { "*_${Version}_*-setup.exe" } else { "*_${Version}_*.msi" }
    $matches = @(Get-ChildItem -LiteralPath $directory -Filter $filter -File -ErrorAction SilentlyContinue)
    if ($matches.Count -ne 1) {
        throw "Expected exactly one $bundle artifact for version $Version; found $($matches.Count)."
    }
    $matches[0]
}

$releaseExecutable = Join-Path $targetRoot 'learn-branch.exe'
if (-not (Test-Path -LiteralPath $releaseExecutable -PathType Leaf)) {
    throw "Release executable not found: $releaseExecutable"
}

$files = @($releaseExecutable) + @($artifacts.FullName)
$allowTestSigning = $env:WINDOWS_ALLOW_TEST_SIGNING -eq 'true'
$expectedThumbprint = if ([string]::IsNullOrWhiteSpace($env:WINDOWS_CERTIFICATE_THUMBPRINT)) {
    ''
}
else {
    $env:WINDOWS_CERTIFICATE_THUMBPRINT.Replace(' ', '').ToUpperInvariant()
}
$results = foreach ($path in $files) {
    $item = Get-Item -LiteralPath $path
    $signature = Get-AuthenticodeSignature -LiteralPath $path
    if ($RequireUnsigned -and $signature.Status -ne 'NotSigned') {
        throw "Expected an unsigned Alpha artifact for $path, got $($signature.Status)."
    }
    if ($RequireSignature -and $signature.Status -ne 'Valid') {
        $isExpectedTestSignature =
            $allowTestSigning -and
            $signature.Status -eq 'UnknownError' -and
            $null -ne $signature.SignerCertificate -and
            $signature.SignerCertificate.Thumbprint -eq $expectedThumbprint
        if (-not $isExpectedTestSignature) {
            throw "Expected a valid Authenticode signature for $path, got $($signature.Status)."
        }
    }

    [ordered]@{
        path = $item.FullName.Substring($projectRoot.Length + 1).Replace('\', '/')
        bytes = $item.Length
        sha256 = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
        signatureStatus = $signature.Status.ToString()
        signerSubject = $signature.SignerCertificate.Subject
        signerThumbprint = $signature.SignerCertificate.Thumbprint
    }
}

$fileVersion = (Get-Item -LiteralPath $releaseExecutable).VersionInfo
if ($fileVersion.ProductName -ne 'LearnBranch') {
    throw "Unexpected product name in release executable: $($fileVersion.ProductName)"
}
if ($fileVersion.ProductVersion -ne $Version) {
    throw "Unexpected product version in release executable: $($fileVersion.ProductVersion); expected $Version."
}
if ($fileVersion.FileVersion -ne $Version) {
    throw "Unexpected file version in release executable: $($fileVersion.FileVersion); expected $Version."
}

New-Item -ItemType Directory -Path $reviewRoot -Force | Out-Null
$manifest = [ordered]@{
    schemaVersion = 1
    generatedAt = (Get-Date).ToUniversalTime().ToString('o')
    version = $Version
    productName = $fileVersion.ProductName
    productVersion = $fileVersion.ProductVersion
    fileVersion = $fileVersion.FileVersion
    distributionMode = if ($RequireUnsigned) { 'unsigned-alpha' } elseif ($RequireSignature) { 'signed' } else { 'development' }
    artifacts = $results
}
$manifestPath = Join-Path $reviewRoot "artifact-manifest-$Version.json"
$manifest | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $manifestPath -Encoding UTF8
$manifest | ConvertTo-Json -Depth 8
