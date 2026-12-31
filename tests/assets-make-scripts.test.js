// unreal/scripts/assets.sh and tools/models/make.sh are the two shell
// scripts the earlier script tests (build/package/city, shots) did not
// cover. Both drive a Windows-only tool (UnrealEditor-Cmd, Blender) and
// report success from a log, so their exit codes are what a caller
// trusts. The editor, Blender and node are stubbed so this runs
// anywhere bash does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../', import.meta.url));

// A throwaway layout holding a copy of one script, a bin/ for PATH
// stubs (Git Bash pwd -W, node) and room for a stub engine/Blender.
function sandbox(scriptRel) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'earth-assets-make-'));
  const bin = path.join(root, 'bin');
  fs.mkdirSync(bin);
  const script = path.join(root, scriptRel);
  fs.mkdirSync(path.dirname(script), { recursive: true });
  fs.copyFileSync(path.join(repo, scriptRel), script);
  // Git Bash pwd -W prints the Windows form of the cwd; the plain path
  // is fine here. Bash's builtin pwd would shadow the stub, so turn it
  // off via BASH_ENV.
  fs.writeFileSync(path.join(bin, 'pwd'), '#!/bin/sh\n/bin/pwd\n', { mode: 0o755 });
  fs.writeFileSync(path.join(bin, 'bash-env'), 'enable -n pwd\n');
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    BASH_ENV: path.join(bin, 'bash-env'),
    ARGS_FILE: path.join(root, 'args.txt'),
    NODE_FILE: path.join(root, 'node.txt'),
  };
  const run = (extraEnv, ...args) => spawnSync('bash', [script, ...args],
    { env: { ...env, ...extraEnv }, encoding: 'utf8' });
  const cleanup = () => fs.rmSync(root, { recursive: true, force: true });
  return { root, bin, env, run, cleanup };
}

function stub(file, lines) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, ['#!/bin/sh', ...lines, ''].join('\n'), { mode: 0o755 });
}

// --- assets.sh -------------------------------------------------------

// Stub node (records each Tools/*.mjs it is asked to run, exits with
// NODE_CODE for the script named in NODE_FAIL) and a stub editor that
// records its arguments/environment and writes LOG_LINES to the
// -abslog path it is given, like make_assets.py would.
function assetsSandbox() {
  const s = sandbox('unreal/scripts/assets.sh');
  stub(path.join(s.bin, 'node'), [
    'echo "$1" >> "$NODE_FILE"',
    '[ "$1" = "$NODE_FAIL" ] && exit "${NODE_CODE:-1}"',
    'exit 0',
  ]);
  stub(path.join(s.root, 'ue', 'Engine', 'Binaries', 'Win64', 'UnrealEditor-Cmd.exe'), [
    'printf "%s\\n" "$@" > "$ARGS_FILE"',
    'echo "EARTH_ONLY=$EARTH_ONLY EARTH_NAMES=$EARTH_NAMES" >> "$ARGS_FILE"',
    'for a in "$@"; do case "$a" in -abslog=*) log="${a#-abslog=}";; esac; done',
    'mkdir -p "$(dirname "$log")"',
    'printf "%s\\n" "$LOG_LINES" > "$log"',
    'exit "${EDITOR_CODE:-0}"',
  ]);
  s.env.UE = path.join(s.root, 'ue');
  const nodeCalls = () => fs.existsSync(s.env.NODE_FILE)
    ? fs.readFileSync(s.env.NODE_FILE, 'utf8').trim().split('\n').filter(Boolean) : [];
  return { ...s, nodeCalls };
}

test('assets.sh exits 0 when the log says DONE and shows the ready lines', () => {
  const s = assetsSandbox();
  const r = s.run({
    LOG_LINES: 'LogPython: EARTHLOG materials ready\nEARTH ASSETS DONE',
    EARTH_ONLY: 'materials', EARTH_NAMES: 'sedan,suv',
  });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /EARTHLOG materials ready/);
  const a = fs.readFileSync(s.env.ARGS_FILE, 'utf8').trim().split('\n');
  assert.match(a[0], /\/Earth\.uproject$/);
  assert.ok(a.includes('-run=pythonscript'), a.join(' '));
  assert.ok(a.some((x) => /^-script=.*\/Tools\/make_assets\.py$/.test(x)), a.join(' '));
  assert.ok(a.some((x) => /^-abslog=.*\/Saved\/Logs\/assets\.log$/.test(x)), a.join(' '));
  // The partial-run knobs reach the editor through the environment.
  assert.equal(a[a.length - 1], 'EARTH_ONLY=materials EARTH_NAMES=sedan,suv');
  s.cleanup();
});

test('assets.sh runs pictures/trees only when their outputs are missing, sounds always', () => {
  const s = assetsSandbox();
  let r = s.run({ LOG_LINES: 'EARTH ASSETS DONE' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.deepEqual(s.nodeCalls(),
    ['Tools/pictures.mjs', 'Tools/trees.mjs', 'Tools/sounds.mjs']);
  fs.rmSync(s.env.NODE_FILE);
  fs.mkdirSync(path.join(s.root, 'build', 'unreal', 'tex'), { recursive: true });
  fs.writeFileSync(path.join(s.root, 'build', 'unreal', 'tex', 'noise.png'), '');
  fs.mkdirSync(path.join(s.root, 'build', 'unreal', 'trees'), { recursive: true });
  r = s.run({ LOG_LINES: 'EARTH ASSETS DONE' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.deepEqual(s.nodeCalls(), ['Tools/sounds.mjs']);
  s.cleanup();
});

test('assets.sh exits 1 when a material failed to compile, DONE or not', () => {
  const s = assetsSandbox();
  const r = s.run({
    LOG_LINES: 'LogMaterial: Error: Failed to compile Material M_X\nEARTH ASSETS DONE',
  });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  s.cleanup();
});

test('assets.sh exits 1 when the log never says DONE', () => {
  const s = assetsSandbox();
  const r = s.run({ LOG_LINES: 'LogPython: Error: boom', EDITOR_CODE: '3' });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  s.cleanup();
});

test('assets.sh fails before the editor when a node step fails', () => {
  const s = assetsSandbox();
  const r = s.run({
    LOG_LINES: 'EARTH ASSETS DONE', NODE_FAIL: 'Tools/sounds.mjs', NODE_CODE: '2',
  });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.ok(!fs.existsSync(s.env.ARGS_FILE), 'editor must not run on stale inputs');
  s.cleanup();
});

// --- make.sh ---------------------------------------------------------

// Stub Blender: records its arguments, prints LOG_LINES (make.sh
// redirects them to logs/NAME.log) and exits with BLENDER_CODE.
function makeSandbox() {
  const s = sandbox('tools/models/make.sh');
  const blender = path.join(s.root, 'blender-stub');
  stub(blender, [
    'printf "%s\\n" "$@" > "$ARGS_FILE"',
    'printf "%s\\n" "$LOG_LINES"',
    'exit "${BLENDER_CODE:-0}"',
  ]);
  s.env.BLENDER = blender;
  return s;
}

test('make.sh exits 0, forwards the name and shows the ok line', () => {
  const s = makeSandbox();
  const r = s.run({ LOG_LINES: 'noise\nok sedan 7006 tris' }, 'sedan');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /ok sedan 7006 tris/);
  assert.doesNotMatch(r.stdout, /noise/);
  const a = fs.readFileSync(s.env.ARGS_FILE, 'utf8').trim().split('\n');
  assert.deepEqual(a.slice(0, 4),
    ['--background', '--factory-startup', '--python-exit-code', '3']);
  assert.deepEqual(a.slice(-3), ['build.py', '--', 'sedan']);
  for (const d of ['glb', 'pics', 'logs'])
    assert.ok(fs.statSync(path.join(s.root, 'tools', 'models', d)).isDirectory(), d);
  s.cleanup();
});

test('make.sh exits with the Blender code and tails the log on a crash', () => {
  const s = makeSandbox();
  const r = s.run({ LOG_LINES: 'starting\nTraceback details here', BLENDER_CODE: '3' }, 'sedan');
  assert.equal(r.status, 3, r.stdout + r.stderr);
  assert.match(r.stdout, /Traceback details here/);
  s.cleanup();
});

test('make.sh check failure (code 4) shows the FAIL line without the tail', () => {
  const s = makeSandbox();
  const r = s.run({ LOG_LINES: 'FAIL sedan too tall\nquiet detail', BLENDER_CODE: '4' }, 'sedan');
  assert.equal(r.status, 4, r.stdout + r.stderr);
  assert.match(r.stdout, /FAIL sedan too tall/);
  assert.doesNotMatch(r.stdout, /quiet detail/);
  s.cleanup();
});

test('make.sh forwards extra arguments after the name', () => {
  const s = makeSandbox();
  const r = s.run({ LOG_LINES: 'ok sedan' }, 'sedan', '--fast');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const a = fs.readFileSync(s.env.ARGS_FILE, 'utf8').trim().split('\n');
  assert.deepEqual(a.slice(-2), ['sedan', '--fast']);
  s.cleanup();
});

test('make.sh exits 1 with a clear message when Blender is not found', () => {
  const s = sandbox('tools/models/make.sh');
  // No BLENDER override, install dirs pointing nowhere, and a PATH
  // with no blender on it (the sandbox bin/ plus the system dirs the
  // script itself needs for ls/tail/grep).
  const r = s.run({
    BLENDER: '',
    LOCALAPPDATA: path.join(s.root, 'nope'),
    PROGRAMFILES: path.join(s.root, 'nope'),
    PATH: `${s.bin}:/usr/bin:/bin`,
  }, 'sedan');
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /Blender not found\. Set BLENDER to its path\./);
  s.cleanup();
});
