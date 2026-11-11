@echo off
setlocal EnableDelayedExpansion

set "PYTHON=%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
if not exist "%PYTHON%" (
  echo Python not found at %PYTHON%
  exit /b 1
)

set TF_ENABLE_ONEDNN_OPTS=0
set TF_CPP_MIN_LOG_LEVEL=2

echo Using Python: %PYTHON%
echo Stopping old processes on port 8000...
for /f "tokens=5" %%P in ('netstat -ano ^| findstr ":8000" ^| findstr "LISTENING"') do (
  echo   Killing PID %%P
  taskkill /F /PID %%P >nul 2>&1
)
timeout /t 2 /nobreak >nul

cd /d "%~dp0..\src\detection-service"
echo Starting detection service at http://127.0.0.1:8000
"%PYTHON%" -m uvicorn main:app --host 127.0.0.1 --port 8000
