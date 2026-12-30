#!/usr/bin/env bash
# Makes Content/ from Tools/make_assets.py. EARTH_ONLY=materials and EARTH_NAMES=sedan,suv do a part of it.
set -uo pipefail
cd "$(dirname "$0")/.."
UE="${UE:-D:/Epic/UE_5.9}"; LOG="$(pwd -W)/Saved/Logs/assets.log"
[ -f ../build/unreal/tex/noise.png ] || node Tools/pictures.mjs
[ -d ../build/unreal/trees ] || node Tools/trees.mjs
node Tools/sounds.mjs
rm -f "$LOG"
"$UE/Engine/Binaries/Win64/UnrealEditor-Cmd.exe" "$(pwd -W)/Earth.uproject" -run=pythonscript -AllowCommandletRendering -script="$(pwd -W)/Tools/make_assets.py" -unattended -nosplash -nopause -abslog="$LOG" > /dev/null 2>&1
grep -E "LogPython: (Error|Warning)|EARTHLOG .*ready|EARTHLOG no |Failed to compile|error X?[0-9]*:|\(Node|LogMaterial: (Warning|Error)|\.ush" "$LOG" | cut -c1-260 | sort -u | head -40
[ -f "$LOG" ] && ! grep -q "Failed to compile Material" "$LOG" && grep -q "EARTH ASSETS DONE" "$LOG"
