// unreal/scripts/shots.sh must report the editor's own exit code: a crashed
// picture run used to exit 0 because the script ended with `ls Saved/Shots`.
// The editor and Git Bash's `pwd -W` are stubbed so this runs anywhere bash does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../unreal/scripts/shots.sh', import.meta.url));

function runShots(editorExit) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'earth-shots-'));
  const unreal = path.join(root, 'unreal'), bin = path.join(root, 'bin');
  const editor = path.join(root, 'ue', 'Engine', 'Binaries', 'Win64', 'UnrealEditor.exe');
  fs.mkdirSync(path.join(unreal, 'scripts'), { recursive: true });
  fs.mkdirSync(path.dirname(editor), { recursive: true });
  fs.mkdirSync(bin);
  fs.copyFileSync(script, path.join(unreal, 'scripts', 'shots.sh'));
  // Git Bash pwd -W prints the Windows form of the cwd; the plain path is fine here.
  // Bash's builtin pwd would shadow the stub, so turn it off via BASH_ENV.
  fs.writeFileSync(path.join(bin, 'pwd'), '#!/bin/sh\n/bin/pwd\n', { mode: 0o755 });
  fs.writeFileSync(path.join(bin, 'bash-env'), 'enable -n pwd\n');
  fs.writeFileSync(editor, [
    '#!/bin/sh',
    'for a in "$@"; do case "$a" in -abslog=*) log=${a#-abslog=};; esac; done',
    'echo "EARTHLOG fake shot done" > "$log"',
    'echo png > "$(dirname "$log")/../Shots/a.png"',
    `exit ${editorExit}`,
    '',
  ].join('\n'), { mode: 0o755 });
  // No Saved/ at all: the script must make Saved/Shots and Saved/Logs itself.
  const r = spawnSync('bash', [path.join(unreal, 'scripts', 'shots.sh'), 'street 0,0,170 0,-90'], {
    env: { ...process.env, UE: path.join(root, 'ue'), PATH: `${bin}:${process.env.PATH}`, BASH_ENV: path.join(bin, 'bash-env') },
    encoding: 'utf8',
  });
  fs.rmSync(root, { recursive: true, force: true });
  return r;
}

test('shots.sh exits with the editor code when the editor fails', () => {
  const r = runShots(3);
  assert.equal(r.status, 3, r.stdout + r.stderr);
  assert.match(r.stdout, /EARTHLOG fake shot done/);
  assert.match(r.stdout, /a\.png/);
});

test('shots.sh exits 0 and lists the pictures when the editor succeeds', () => {
  const r = runShots(0);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /EARTHLOG fake shot done/);
  assert.match(r.stdout, /a\.png/);
});
