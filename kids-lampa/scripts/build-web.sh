#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WEB="$ROOT/web"
DIST="$WEB/dist"
rm -rf "$DIST"
mkdir -p "$DIST/css" "$DIST/js"
cp "$WEB/index.html" "$DIST/"
cp "$WEB/css/kids.css" "$DIST/css/"
cp "$WEB/js/"*.js "$DIST/js/"
if [ -f "$WEB/config.json" ]; then
  cp "$WEB/config.json" "$DIST/config.json"
else
  cp "$WEB/config.example.json" "$DIST/config.json"
fi
# Copy into APK assets
APP_ASSETS="$ROOT/android/kids-app/src/main/assets/www"
rm -rf "$APP_ASSETS"
mkdir -p "$APP_ASSETS"
cp -a "$DIST/." "$APP_ASSETS/"
echo "Built $DIST"
