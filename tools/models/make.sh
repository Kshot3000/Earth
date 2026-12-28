#!/usr/bin/env bash
# bash make.sh NAME : builds models/NAME.py into glb/NAME.glb, checks it, and draws pics/NAME.png
cd "$(dirname "$0")" || exit 1
BLENDER="$(ls -d "$LOCALAPPDATA/Programs/Blender Foundation"/blender-*/blender.exe | tail -1)"
"$BLENDER" --background --factory-startup --python-exit-code 3 --python build.py -- "$@" > "logs/$1.log" 2>&1
code=$?
grep -E "^(ok|FAIL|RESULT)|Error|error:|File \".*(models|kit)" "logs/$1.log"
[ $code -eq 0 ] || { [ $code -eq 4 ] || tail -12 "logs/$1.log"; }
exit $code
