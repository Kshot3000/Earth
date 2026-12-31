// unreal/scripts/build.sh, package.sh and city.sh drive the Windows build:
// their exit codes and argument forwarding are what a caller (or a human
// reading the terminal) trusts. The engine batch files, node and npm are
// stubbed so this runs anywhere bash does, like the shots.sh test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const scriptsDir = fileURLToPath(new URL('../unreal/scripts/', import.meta.url));

// A throwaway repo layout: unreal/scripts/<name>.sh, a stub engine under ue/,
// and a bin/ for PATH stubs (Git Bash pwd -W, node, npm).
function sandbox(name) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'earth-scripts-'));
  const unreal = path.join(root, 'unreal'), bin = path.join(root, 'bin');
  fs.mkdirSync(path.join(unreal, 'scripts'), { recursive: true });
  fs.mkdirSync(bin);
  fs.copyFileSync(path.join(scriptsDir, name), path.join(unreal, 'scripts', name));
  // Git Bash pwd -W prints the Windows form of the cwd; the plain path is fine
  // here. Bash's builtin pwd would shadow the stub, so turn it off via BASH_ENV.
  fs.writeFileSync(path.join(bin, 'pwd'), '#!/bin/sh\n/bin/pwd\n', { mode: 0o755 });
  fs.writeFileSync(path.join(bin, 'bash-env'), 'enable -n pwd\n');
  const env = {
    ...process.env,
    UE: path.join(root, 'ue'),
    PATH: `${bin}:${process.env.PATH}`,
    BASH_ENV: path.join(bin, 'bash-env'),
    ARGS_FILE: path.join(root, 'args.txt'),
  };
  const run = (...args) => spawnSync('bash', [path.join(unreal, 'scripts', name), ...args],
    { env, encoding: 'utf8' });
  const args = () => fs.readFileSync(env.ARGS_FILE, 'utf8').trim().split('\n');
  const cleanup = () => fs.rmSync(root, { recursive: true, force: true });
  return { root, unreal, bin, env, run, args, cleanup };
}

// A stub engine batch file that records its arguments and exits with `code`,
// optionally writing `logLines` to stdout (package.sh redirects it to a log).
function stubBatch(root, rel, code, logLines = []) {
  const file = path.join(root, 'ue', 'Engine', 'Build', 'BatchFiles', rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, [
    '#!/bin/sh',
    'printf "%s\\n" "$@" > "$ARGS_FILE"',
    ...logLines.map((l) => `echo ${JSON.stringify(l)}`),
    `exit ${code}`,
    '',
  ].join('\n'), { mode: 0o755 });
}

test('build.sh exits with the Build.bat code and defaults to EarthEditor', () => {
  const s = sandbox('build.sh');
  stubBatch(s.root, 'Build.bat', 5);
  const r = s.run();
  assert.equal(r.status, 5, r.stdout + r.stderr);
  const a = s.args();
  assert.equal(a[0], 'EarthEditor');
  assert.deepEqual(a.slice(1, 3), ['Win64', 'Development']);
  assert.match(a[3], /^-Project=.*\/Earth\.uproject$/);
  assert.ok(a.includes('-NoUBA'), a.join(' '));
  s.cleanup();
});

test('build.sh forwards a target argument and exits 0 on success', () => {
  const s = sandbox('build.sh');
  stubBatch(s.root, 'Build.bat', 0);
  const r = s.run('Earth');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(s.args()[0], 'Earth');
  s.cleanup();
});

test('package.sh exits with the RunUAT code, not the summary grep', () => {
  const s = sandbox('package.sh');
  stubBatch(s.root, 'RunUAT.bat', 7, [
    'BUILD FAILED',
    'error C2065: undeclared identifier',
    'error C2065: undeclared identifier',
    'AutomationTool exiting with ExitCode=7',
    'some unrelated chatter',
  ]);
  const r = s.run();
  assert.equal(r.status, 7, r.stdout + r.stderr);
  // Summary lines are printed once each; chatter is not.
  assert.equal(r.stdout.match(/error C2065/g).length, 1, r.stdout);
  assert.match(r.stdout, /BUILD FAILED/);
  assert.doesNotMatch(r.stdout, /unrelated chatter/);
  const a = s.args();
  assert.equal(a[0], 'BuildCookRun');
  assert.ok(a.includes('-clientconfig=Development'), a.join(' '));
  assert.ok(a.some((x) => /^-archivedirectory=.*\/Builds$/.test(x)), a.join(' '));
  s.cleanup();
});

test('package.sh forwards a config argument and exits 0 on success', () => {
  const s = sandbox('package.sh');
  stubBatch(s.root, 'RunUAT.bat', 0, ['BUILD SUCCESSFUL']);
  const r = s.run('Shipping');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /BUILD SUCCESSFUL/);
  assert.ok(s.args().includes('-clientconfig=Shipping'), s.args().join(' '));
  s.cleanup();
});

// Stub node/npm for city.sh: node records its arguments and, unless told to
// fail, writes one tile JSON into the --out folder like the real exporter.
function stubNodeNpm(s, nodeCode) {
  fs.writeFileSync(path.join(s.bin, 'node'), [
    '#!/bin/sh',
    'printf "%s\\n" "$@" > "$ARGS_FILE"',
    `if [ ${nodeCode} -ne 0 ]; then exit ${nodeCode}; fi`,
    'out=; prev=',
    'for a in "$@"; do [ "$prev" = --out ] && out=$a; prev=$a; done',
    'mkdir -p "$out"',
    'echo "{}" > "$out/tile.json"',
    '',
  ].join('\n'), { mode: 0o755 });
  fs.writeFileSync(path.join(s.bin, 'npm'),
    '#!/bin/sh\necho ran >> "$ARGS_FILE.npm"\n', { mode: 0o755 });
}

test('city.sh bakes every tile by default and copies the JSON into Content/City', () => {
  const s = sandbox('city.sh');
  stubNodeNpm(s, 0);
  const r = s.run();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const a = s.args();
  assert.equal(a[0], 'tools/unreal/export.mjs');
  assert.deepEqual(a.slice(a.indexOf('--radius'), a.indexOf('--radius') + 2), ['--radius', 'all']);
  assert.ok(fs.existsSync(path.join(s.unreal, 'Content', 'City', 'tile.json')));
  // No node_modules in the sandbox, so npm ci must have run.
  assert.ok(fs.existsSync(`${s.env.ARGS_FILE}.npm`));
  s.cleanup();
});

test('city.sh forwards a radius and skips npm ci when node_modules exists', () => {
  const s = sandbox('city.sh');
  stubNodeNpm(s, 0);
  fs.mkdirSync(path.join(s.root, 'node_modules'));
  const r = s.run('3000');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const a = s.args();
  assert.deepEqual(a.slice(a.indexOf('--radius'), a.indexOf('--radius') + 2), ['--radius', '3000']);
  assert.ok(!fs.existsSync(`${s.env.ARGS_FILE}.npm`));
  s.cleanup();
});

test('city.sh fails when the exporter fails and copies nothing', () => {
  const s = sandbox('city.sh');
  stubNodeNpm(s, 4);
  const r = s.run();
  assert.equal(r.status, 4, r.stdout + r.stderr);
  assert.ok(!fs.existsSync(path.join(s.unreal, 'Content', 'City', 'tile.json')));
  s.cleanup();
});
