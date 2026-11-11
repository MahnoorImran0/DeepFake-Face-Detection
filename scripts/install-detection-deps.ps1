# Install Python deps for the detection service (Windows)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$svc = Join-Path $root "src\detection-service"

function Get-PythonExe {
    foreach ($candidate in @("python", "py")) {
        $cmd = Get-Command $candidate -ErrorAction SilentlyContinue
        if ($cmd -and $cmd.Source -notmatch "WindowsApps") {
            return $cmd.Source
        }
    }
    $defaultPath = Join-Path $env:LOCALAPPDATA "Programs\Python\Python312\python.exe"
    if (Test-Path $defaultPath) {
        return $defaultPath
    }
    throw "Python not found. Install from https://www.python.org/downloads/ and check 'Add Python to PATH'."
}

$python = Get-PythonExe
Write-Host "Using Python: $python"

Write-Host "Step 1/2: Installing base packages..."
Set-Location $svc
& $python -m pip install -r requirements-base.txt

Write-Host "Step 2/2: Installing TensorFlow (~350MB, may take 10-20 min)..."
& $python -m pip install --default-timeout=1000 --retries 5 tensorflow

Write-Host "Done. Start the service with: npm run detection-service"
