#!/usr/bin/env bash
# bash make.sh NAME : builds models/NAME.py into glb/NAME.glb, checks it, and draws pics/NAME.png
# Set BLENDER to the path of Blender 5.3 if it is not found.
cd "$(dirname "$0")" || exit 1
mkdir -p glb pics logs
BLENDER="${BLENDER:-$(ls -d "$LOCALAPPDATA/Programs/Blender Foundation"/blender-*/blender.exe "$PROGRAMFILES/Blender Foundation"/*/blender.exe /Applications/Blender.app/Contents/MacOS/Blender 2>/dev/null | tail -1)}"
[ -n "$BLENDER" ] || BLENDER="$(command -v blender)"
[ -n "$BLENDER" ] || { echo "Blender not found. Set BLENDER to its path."; exit 1; }
"$BLENDER" --background --factory-startup --python-exit-code 3 --python build.py -- "$@" > "logs/$1.log" 2>&1
code=$?
grep -E "^(ok|FAIL|RESULT)|Error|error:|File \".*(models|kit)" "logs/$1.log"
[ $code -eq 0 ] || { [ $code -eq 4 ] || tail -12 "logs/$1.log"; }
exit $code
