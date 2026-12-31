@echo off
setlocal
cd /d "%~dp0"
if not exist "platform-tools\adb.exe" (
  echo Downloading Android platform-tools...
  powershell -NoProfile -Command "Invoke-WebRequest -Uri 'https://dl.google.com/android/repository/platform-tools-latest-windows.zip' -OutFile 'platform-tools.zip'"
  powershell -NoProfile -Command "Expand-Archive -Force 'platform-tools.zip' '.'"
  del platform-tools.zip
)
where python >nul 2>nul
if errorlevel 1 (
  echo Python 3 is required. Install from https://www.python.org/downloads/ and tick "Add to PATH".
  exit /b 1
)
python fire7_setup.py %*
endlocal
