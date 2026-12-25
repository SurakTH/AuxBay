param(
    [switch]$SkipNpmInstall
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$uiDir = Join-Path $root "ui"
$uiDist = Join-Path $uiDir "dist"
$wwwroot = Join-Path $root "src\AuxBay.App\wwwroot"

Write-Host "==> Building AuxBay UI..." -ForegroundColor Cyan
Push-Location $uiDir
try {
    if (-not $SkipNpmInstall -and -not (Test-Path (Join-Path $uiDir "node_modules"))) {
        npm install
        if ($LASTEXITCODE -ne 0) { throw "npm install failed." }
    }
    npm run typecheck
    if ($LASTEXITCODE -ne 0) { throw "TypeScript typecheck failed." }
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "Vite build failed." }
}
finally {
    Pop-Location
}

Write-Host "==> Copying UI bundle to wwwroot..." -ForegroundColor Cyan
if (Test-Path $wwwroot) {
    Remove-Item -Path $wwwroot -Recurse -Force
}
New-Item -ItemType Directory -Path $wwwroot -Force | Out-Null
Copy-Item -Path (Join-Path $uiDist "*") -Destination $wwwroot -Recurse -Force

Write-Host "==> Building .NET 8 solution (Release)..." -ForegroundColor Cyan
Push-Location $root
try {
    dotnet build AuxBay.sln -c Release
    if ($LASTEXITCODE -ne 0) { throw "dotnet build failed." }
}
finally {
    Pop-Location
}

Write-Host "==> AuxBay Release build complete!" -ForegroundColor Green
Write-Host "    Executable: $root\src\AuxBay.App\bin\x64\Release\net8.0-windows10.0.19041.0\AuxBay.App.exe"
