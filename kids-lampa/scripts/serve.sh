#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
"$ROOT/scripts/build-web.sh"
cd "$ROOT/web/dist"
echo "Kids Lampa: http://127.0.0.1:4173  (viewport 1024x600)"
python3 -m http.server 4173
