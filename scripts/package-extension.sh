#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VERSION="$(node -p "require('$ROOT/extension/manifest.json').version")"
mkdir -p "$ROOT/dist"
OUT="$ROOT/dist/vibeannotater-extension-$VERSION.zip"
rm -f "$OUT"
(cd "$ROOT/extension" && zip -qr "$OUT" . -x '.*' -x '__MACOSX/*')
echo "$OUT"
