# Quick check: is the detection service reachable?
$ErrorActionPreference = "Continue"

Write-Host "Checking detection service at http://127.0.0.1:8000/health ..."
try {
    $health = Invoke-RestMethod -Uri "http://127.0.0.1:8000/health" -TimeoutSec 5
    Write-Host "OK: detection service is running -> $($health | ConvertTo-Json -Compress)"
} catch {
    Write-Host "FAIL: detection service is NOT running."
    Write-Host "Start it in a separate terminal with:"
    Write-Host "  cd $((Join-Path $PSScriptRoot '..') | Resolve-Path)"
    Write-Host "  npm run detection-service"
    Write-Host ""
    Write-Host "Terminal 1 must stay open and show:"
    Write-Host "  Application startup complete."
}
