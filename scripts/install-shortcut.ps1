param(
    [switch]$SkipDesktop
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$exe = Join-Path $root "src\AuxBay.App\bin\x64\Release\net8.0-windows10.0.19041.0\AuxBay.App.exe"
$ico = Join-Path $root "src\AuxBay.App\Assets\auxbay.ico"

if (-not (Test-Path $exe)) {
    throw "AuxBay executable not found at $exe. Run scripts\build.ps1 first."
}

$shell = New-Object -ComObject WScript.Shell
$workDir = Split-Path -Parent $exe

function Create-Shortcut([string]$lnkPath) {
    $dir = Split-Path -Parent $lnkPath
    if (-not (Test-Path $dir)) {
        New-Item -ItemType Directory -Path $dir -Force | Out-Null
    }
    $sc = $shell.CreateShortcut($lnkPath)
    $sc.TargetPath = $exe
    $sc.WorkingDirectory = $workDir
    $sc.Description = "AuxBay — Second-Monitor Hardware Instrument"
    if (Test-Path $ico) {
        $sc.IconLocation = "$ico,0"
    }
    $sc.Save()
    Write-Host "Created shortcut: $lnkPath" -ForegroundColor Green
}

$startMenuPath = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\AuxBay.lnk"
Create-Shortcut $startMenuPath

if (-not $SkipDesktop) {
    $desktopPath = Join-Path ([Environment]::GetFolderPath("Desktop")) "AuxBay.lnk"
    Create-Shortcut $desktopPath
}
