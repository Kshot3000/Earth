#!/usr/bin/env bash
# Bakes the city (see docs/UNREAL.md) and puts its placement files where the game reads them. Usage: bash scripts/city.sh [radius]. Every tile unless a radius is given. CITY=us/wi/kenosha bakes one city alone.
set -euo pipefail
cd "$(dirname "$0")/../.."
[ -d node_modules ] || npm ci
node tools/unreal/export.mjs --city "${CITY:-us/wi/kenosha,us/wi/racine}" --radius "${1:-all}" --px 8192 --px-far 4096 --out build/unreal
mkdir -p unreal/Content/City
cp build/unreal/*.json unreal/Content/City/
