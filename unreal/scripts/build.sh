#!/usr/bin/env bash
# Compiles the game. Usage: bash scripts/build.sh [EarthEditor|Earth]   UE= points at another engine folder.
# -NoUBA: Unreal's build accelerator can leave the compiler hanging.
set -euo pipefail
cd "$(dirname "$0")/.."
UE="${UE:-D:/Epic/UE_5.9}"
"$UE/Engine/Build/BatchFiles/Build.bat" "${1:-EarthEditor}" Win64 Development -Project="$(pwd -W)/Earth.uproject" -WaitMutex -NoLiveCoding -NoUBA
