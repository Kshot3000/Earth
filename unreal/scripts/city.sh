#!/usr/bin/env bash
# Bakes the city (see docs/UNREAL.md) and puts its placement files where the game reads them. Usage: bash scripts/city.sh [radius]. Every tile of the city unless a radius is given.
set -euo pipefail
cd "$(dirname "$0")/../.."
[ -d node_modules ] || npm ci
node tools/unreal/export.mjs --radius "${1:-all}" --px 8192 --px-far 4096 --out build/unreal
mkdir -p unreal/Content/City
rm -f unreal/Content/City/*.json
cp build/unreal/*.json unreal/Content/City/
