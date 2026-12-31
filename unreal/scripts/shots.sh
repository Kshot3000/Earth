#!/usr/bin/env bash
# Runs the game without a window, takes pictures and measures speed. Pictures land in Saved/Shots.
#   bash scripts/shots.sh "street 0,0,170 0,-90; harbour 60000,0,3000 -10,180"      name X,Y,height pitch,yaw
#   EXTRA="-EarthDemo -EarthHour=13 -EarthSnap=6,18,35" bash scripts/shots.sh                 pictures of the game playing itself
set -uo pipefail
cd "$(dirname "$0")/.."
UE="${UE:-D:/Epic/UE_5.9}"; LOG="$(pwd -W)/Saved/Logs/shots.log"; mkdir -p Saved/Shots Saved/Logs; rm -f Saved/Shots/*.png
SHOTS=(); [ -n "${1:-}" ] && SHOTS=("-EarthShots=$1")
"$UE/Engine/Binaries/Win64/UnrealEditor.exe" "$(pwd -W)/Earth.uproject" -game -RenderOffscreen -windowed -ResX="${W:-1920}" -ResY="${H:-1080}" -ForceRes -nosound -unattended -nosplash -abslog="$LOG" "${SHOTS[@]}" ${EXTRA:-} ${CMDS:+"-ExecCmds=$CMDS"}; R=$?
grep -oE "EARTHLOG.*|Fatal error.*|LogMaterial: Warning.*|Error: .*" "$LOG" | sort -u | head -30; ls Saved/Shots
exit $R
