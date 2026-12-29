#!/usr/bin/env bash
# Makes the game that starts with a double-click: Builds/Windows/Earth.exe. The folder can be copied to another PC.
set -uo pipefail
cd "$(dirname "$0")/.."
UE="${UE:-D:/Epic/UE_5.9}"; HERE="$(pwd -W)"; mkdir -p Saved/Logs
"$UE/Engine/Build/BatchFiles/RunUAT.bat" BuildCookRun -project="$HERE/Earth.uproject" -platform=Win64 -clientconfig="${1:-Development}" -build -cook -stage -pak -iostore -compressed -prereqs -archive -archivedirectory="$HERE/Builds" -nop4 -utf8output -unattended -UbtArgs="-NoUBA" > Saved/Logs/package.log 2>&1; R=$?
grep -E "BUILD (SUCC|FAIL)|error C[0-9]+|[A-Z][a-zA-Z]+: Error:|AutomationTool exiting" Saved/Logs/package.log | cut -c1-260 | sort -u | head -30
exit $R
