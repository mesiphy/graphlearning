[CmdletBinding()]
param(
    [ValidateSet('nsis', 'msi')]
    [string[]]$Bundles = @('nsis'),
    [ValidatePattern('^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$')]
    [string]$Version,
    [switch]$RequireSignature,
    [switch]$RequireUnsigned
)

$ErrorActionPreference = 'Stop'
$projectRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$reviewRoot = Join-Path $projectRoot '..\.codex_review\m3-windows'
$configPath = Join-Path $reviewRoot 'tauri.build.conf.json'

New-Item -ItemType Directory -Path $reviewRoot -Force | Out-Null

$overlay = [ordered]@{}
if ($Version) {
    $overlay.version = $Version
}

$thumbprint = $env:WINDOWS_CERTIFICATE_THUMBPRINT
if ($RequireSignature -and $RequireUnsigned) {
    throw 'RequireSignature and RequireUnsigned are mutually exclusive.'
}
if ($RequireSignature -and [string]::IsNullOrWhiteSpace($thumbprint)) {
    throw 'WINDOWS_CERTIFICATE_THUMBPRINT is required when -RequireSignature is used.'
}
if ($RequireUnsigned -and -not [string]::IsNullOrWhiteSpace($thumbprint)) {
    throw 'WINDOWS_CERTIFICATE_THUMBPRINT must be unset when -RequireUnsigned is used.'
}

if (-not [string]::IsNullOrWhiteSpace($thumbprint)) {
    $windows = [ordered]@{
        certificateThumbprint = $thumbprint.Replace(' ', '').ToUpperInvariant()
        digestAlgorithm = 'sha256'
    }

    if (-not [string]::IsNullOrWhiteSpace($env:WINDOWS_TIMESTAMP_URL)) {
        $windows.timestampUrl = $env:WINDOWS_TIMESTAMP_URL
        $windows.tsp = $env:WINDOWS_TIMESTAMP_TSP -eq 'true'
    }

    $overlay.bundle = [ordered]@{ windows = $windows }
}

if ($overlay.Count -gt 0) {
    $overlay | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $configPath -Encoding UTF8
}

$bundleArgument = $Bundles -join ','
$arguments = @('run', 'tauri', 'build', '--', '--bundles', $bundleArgument)
if ($overlay.Count -gt 0) {
    $arguments += @('--config', $configPath)
}

Push-Location $projectRoot
try {
    & npm.cmd @arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Tauri Windows bundle failed with exit code $LASTEXITCODE."
    }

    if (-not [string]::IsNullOrWhiteSpace($thumbprint)) {
        $releaseExecutable = Join-Path $projectRoot 'src-tauri\target\release\learn-branch.exe'
        $signature = Get-AuthenticodeSignature -LiteralPath $releaseExecutable
        if ($signature.SignerCertificate.Thumbprint -ne $thumbprint.Replace(' ', '').ToUpperInvariant()) {
            $signTool = Get-ChildItem -LiteralPath 'C:\Program Files (x86)\Windows Kits\10\bin' `
                -Filter 'signtool.exe' -Recurse -ErrorAction Stop |
                Where-Object FullName -Match '\\x64\\signtool\.exe$' |
                Sort-Object FullName -Descending |
                Select-Object -First 1 -ExpandProperty FullName
            if (-not $signTool) {
                throw 'Windows SDK signtool.exe was not found.'
            }

            $signArguments = @(
                'sign', '/sha1', $thumbprint.Replace(' ', '').ToUpperInvariant(),
                '/fd', 'sha256'
            )
            if (-not [string]::IsNullOrWhiteSpace($env:WINDOWS_TIMESTAMP_URL)) {
                if ($env:WINDOWS_TIMESTAMP_TSP -eq 'true') {
                    $signArguments += @('/tr', $env:WINDOWS_TIMESTAMP_URL, '/td', 'sha256')
                }
                else {
                    $signArguments += @('/t', $env:WINDOWS_TIMESTAMP_URL)
                }
            }
            $signArguments += $releaseExecutable
            & $signTool @signArguments
            if ($LASTEXITCODE -ne 0) {
                throw "Post-bundle signing failed with exit code $LASTEXITCODE."
            }
        }
    }

    $verifyArguments = @{
        Bundles = ($Bundles -join ',')
    }
    if ($Version) {
        $verifyArguments.Version = $Version
    }
    if ($RequireSignature) {
        $verifyArguments.RequireSignature = $true
    }
    if ($RequireUnsigned) {
        $verifyArguments.RequireUnsigned = $true
    }

    & (Join-Path $PSScriptRoot 'verify-windows-bundle.ps1') @verifyArguments
}
finally {
    Pop-Location
}
