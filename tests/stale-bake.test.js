import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { pruneBake } from '../tools/unreal/export.mjs';

test('pruneBake removes tile files an earlier bake left behind', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'earth-bake-'));
  const stale = ['9_9.glb', '9_9_far.glb', '9_9_leaves.glb', '9_9_ground.png', '9_9_kind.png', '9_9.json'];
  const written = new Set(['1_2.glb', '1_2.json', 'beyond.glb', 'city.json', 'parts.json']);
  for (const name of [...stale, ...written, 'notes.txt']) fs.writeFileSync(path.join(out, name), 'x');
  // A tile that turned to open lake writes no far/leaves mesh this time.
  fs.writeFileSync(path.join(out, '1_2_far.glb'), 'old');
  fs.mkdirSync(path.join(out, 'tex'));
  fs.writeFileSync(path.join(out, 'tex', 'noise.png'), 'x');

  pruneBake(out, written);

  assert.deepEqual(fs.readdirSync(out).sort(), [...written, 'notes.txt', 'tex'].sort());
  assert.equal(fs.existsSync(path.join(out, 'tex', 'noise.png')), true);
});

test('city.sh clears placement JSON from an earlier, larger bake', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'earth-city-'));
  fs.mkdirSync(path.join(root, 'unreal', 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(root, 'unreal', 'Content', 'City'), { recursive: true });
  fs.mkdirSync(path.join(root, 'node_modules'));
  fs.mkdirSync(path.join(root, 'bin'));
  fs.copyFileSync(new URL('../unreal/scripts/city.sh', import.meta.url), path.join(root, 'unreal', 'scripts', 'city.sh'));
  fs.writeFileSync(path.join(root, 'unreal', 'Content', 'City', '9_9.json'), 'old tile');
  fs.writeFileSync(path.join(root, 'unreal', 'Content', 'City', 'keep.txt'), 'x');
  // Stand in for the exporter: this bake has one tile.
  fs.writeFileSync(path.join(root, 'bin', 'node'), '#!/bin/sh\nmkdir -p build/unreal\nprintf x > build/unreal/city.json\nprintf x > build/unreal/1_2.json\n', { mode: 0o755 });

  execFileSync('bash', [path.join(root, 'unreal', 'scripts', 'city.sh'), '1'], {
    env: { ...process.env, PATH: `${path.join(root, 'bin')}:${process.env.PATH}` },
  });

  assert.deepEqual(fs.readdirSync(path.join(root, 'unreal', 'Content', 'City')).sort(), ['1_2.json', 'city.json', 'keep.txt']);
});
