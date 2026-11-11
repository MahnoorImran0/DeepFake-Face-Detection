# Fix numpy._core.umath import errors on Windows
$ErrorActionPreference = "Stop"

$python = Join-Path $env:LOCALAPPDATA "Programs\Python\Python312\python.exe"
if (-not (Test-Path $python)) {
    throw "Python not found at $python"
}

$svc = Join-Path $PSScriptRoot "..\src\detection-service"
Write-Host "Using Python: $python"
Write-Host "Fixing NumPy + OpenCV in: $svc"

Set-Location $svc

Write-Host "Removing broken packages..."
& $python -m pip uninstall -y numpy opencv-python-headless opencv-python 2>$null

Write-Host "Installing stable NumPy 1.26.4..."
& $python -m pip install --no-cache-dir "numpy==1.26.4"

Write-Host "Installing OpenCV..."
& $python -m pip install --no-cache-dir "opencv-python-headless==4.10.0.84"

Write-Host "Installing other detection-service deps..."
& $python -m pip install -r requirements-base.txt

Write-Host "Ensuring TensorFlow..."
& $python -m pip install --no-cache-dir "tensorflow==2.21.0"

Write-Host "Verifying imports..."
& $python -c @"
import numpy
import cv2
import tensorflow as tf
print('numpy', numpy.__version__)
print('tensorflow', tf.__version__)
print('opencv OK')
"@

Write-Host ""
Write-Host "Done. Now run:"
Write-Host "  cd $((Join-Path $PSScriptRoot '..') | Resolve-Path)"
Write-Host "  npm run detection-service"
