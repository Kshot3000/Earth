#!/usr/bin/env bash
# Bakes the city (see docs/UNREAL.md) and puts its placement files where the game reads them. Usage: bash scripts/city.sh [radius]
set -euo pipefail
cd "$(dirname "$0")/../.."
[ -d node_modules ] || npm ci
node tools/unreal/export.mjs --radius "${1:-1}" --px 8192 --out build/unreal
mkdir -p unreal/Content/City
cp build/unreal/*.json unreal/Content/City/
