#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VERSION="$(node -p "require('$ROOT/extension/manifest.json').version")"
mkdir -p "$ROOT/dist"

OUT="$ROOT/dist/vibeannotater-extension-$VERSION.zip"
rm -f "$OUT"
(cd "$ROOT/extension" && zip -qr "$OUT" . -x '.*' -x '__MACOSX/*')
echo "$OUT"

STORE="$ROOT/dist/vibeannotater-extension-$VERSION-webstore.zip"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
cp -R "$ROOT/extension/." "$STAGE/"
node -e "
const fs = require('fs');
const p = process.argv[1];
const m = JSON.parse(fs.readFileSync(p, 'utf8'));
delete m.key;
if (m.description.length > 132) throw new Error('description is ' + m.description.length + ' characters; the Chrome Web Store allows 132');
fs.writeFileSync(p, JSON.stringify(m, null, 2) + '\n');
" "$STAGE/manifest.json"
rm -f "$STORE"
(cd "$STAGE" && zip -qr "$STORE" . -x '.*' -x '__MACOSX/*')
echo "$STORE"
