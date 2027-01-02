#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
OS="$(uname -s)"
ADB_BIN="./platform-tools/adb"
if [ ! -x "$ADB_BIN" ]; then
  echo "Downloading Android platform-tools..."
  if [ "$OS" = "Darwin" ]; then
    URL="https://dl.google.com/android/repository/platform-tools-latest-darwin.zip"
  else
    URL="https://dl.google.com/android/repository/platform-tools-latest-linux.zip"
  fi
  curl -fsSL -o platform-tools.zip "$URL"
  unzip -qo platform-tools.zip
  rm -f platform-tools.zip
fi
PYTHON="${PYTHON:-python3}"
exec "$PYTHON" fire7_setup.py "$@"
