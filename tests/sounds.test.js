import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// unreal/Tools/sounds.mjs synthesises every game sound and sound_scenes.mjs mixes
// scenes from them. Both write under build/ relative to their own folder, so run
// copies in a temp layout and judge the .wav files they leave behind.
const here = path.dirname(fileURLToPath(import.meta.url));
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'earth-sounds-'));
fs.mkdirSync(path.join(root, 'unreal/Tools'), { recursive: true });
for (const f of ['sounds.mjs', 'sound_scenes.mjs']) fs.copyFileSync(path.join(here, '../unreal/Tools', f), path.join(root, 'unreal/Tools', f));
const run = (f) => execFileSync(process.execPath, [path.join(root, 'unreal/Tools', f)], { encoding: 'utf8' });
const said = run('sounds.mjs');
const dir = path.join(root, 'build/unreal/sounds');
const hash = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex');
const before = Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith('.wav')).map((f) => [f, hash(f)]));
run('sounds.mjs'); // same seed, so a second run must land on the same bytes
const scenesSaid = run('sound_scenes.mjs');

function wav(file) {
  const b = fs.readFileSync(file), n = (b.length - 44) / 2;
  assert.equal(b.toString('ascii', 0, 4), 'RIFF', file); assert.equal(b.readUInt32LE(4), b.length - 8, file);
  assert.equal(b.toString('ascii', 8, 16), 'WAVEfmt ', file); assert.equal(b.readUInt32LE(16), 16, file);
  assert.equal(b.readUInt16LE(20), 1, file); // PCM
  assert.equal(b.readUInt16LE(22), 1, file); // mono
  assert.equal(b.readUInt32LE(24), 44100, file); assert.equal(b.readUInt32LE(28), 88200, file);
  assert.equal(b.readUInt16LE(32), 2, file); assert.equal(b.readUInt16LE(34), 16, file);
  assert.equal(b.toString('ascii', 36, 40), 'data', file); assert.equal(b.readUInt32LE(40), n * 2, file);
  const x = Float64Array.from({ length: n }, (_, i) => b.readInt16LE(44 + i * 2) / 32767);
  let peak = 0, sum = 0, step = 0, clipped = 0;
  for (let i = 0; i < n; i++) { peak = Math.max(peak, Math.abs(x[i])); sum += x[i] * x[i]; if (i) step = Math.max(step, Math.abs(x[i] - x[i - 1])); if (Math.abs(x[i]) >= 1) clipped++; }
  return { x, n, peak, rms: Math.sqrt(sum / n), step, clipped };
}

// name: [samples, target RMS from the save() call]. Loops are LONG (2^19) or MID
// (2^17); names ending in a number are one-shots.
const SOUNDS = {
  wind: [524288, 0.16], rain: [524288, 0.13], city: [524288, 0.12], waves: [524288, 0.13], birds: [524288, 0.045],
  tires: [131072, 0.16], engine_low: [131072, 0.2], engine_high: [131072, 0.2], propeller: [131072, 0.2],
  step_1: [9000, 0.09], step_2: [9000, 0.09], step_3: [9000, 0.09], step_4: [9000, 0.09], door_1: [16000, 0.13],
};
test('sounds.mjs writes the whole set at the levels it promises', () => {
  assert.match(said, /^14 sounds in build\/unreal\/sounds$/m);
  assert.deepEqual(fs.readdirSync(dir).filter((f) => f.endsWith('.wav')).sort(), Object.keys(SOUNDS).map((k) => k + '.wav').sort());
  for (const [name, [samples, loud]] of Object.entries(SOUNDS)) {
    const w = wav(path.join(dir, name + '.wav'));
    assert.equal(w.n, samples, name);
    assert.ok(w.peak <= 0.981, `${name} peak ${w.peak}`); // save() caps at 0.98
    assert.ok(w.rms <= loud + 0.001 && w.rms >= loud * 0.9, `${name} rms ${w.rms} vs ${loud}`); // under only when the cap bites
    if (/\d$/.test(name)) assert.ok(Math.abs(w.x[0]) < 0.001 && Math.abs(w.x[w.n - 1]) < 0.001, `${name} must start and end silent`);
    else assert.ok(Math.abs(w.x[0] - w.x[w.n - 1]) <= w.step, `${name} loop seam clicks`); // no worse than any step inside
  }
});
test('the synthesis is deterministic', () => {
  for (const [f, h] of Object.entries(before)) assert.equal(hash(f), h, f);
});

const SCENES = { walk_downtown: 16, beach: 16, car_start_60mph_stop: 22, car_30mph_in_rain: 12, street_in_rain: 12, plane: 12 };
test('sound_scenes.mjs mixes six scenes that fade and never clip', () => {
  assert.match(scenesSaid, /^6 scenes in build\/unreal\/sounds\/scenes$/m);
  const out = path.join(dir, 'scenes');
  assert.deepEqual(fs.readdirSync(out).sort(), Object.keys(SCENES).map((k) => k + '.wav').sort());
  for (const [name, seconds] of Object.entries(SCENES)) {
    const w = wav(path.join(out, name + '.wav'));
    assert.equal(w.n, seconds * 44100, name);
    assert.equal(w.clipped, 0, `${name} has ${w.clipped} samples pinned at full scale`);
    assert.ok(w.peak <= 0.981, `${name} peak ${w.peak}`);
    assert.ok(w.rms > 0.05, `${name} rms ${w.rms} is near silent`);
    assert.ok(Math.abs(w.x[0]) < 0.001 && Math.abs(w.x[w.n - 1]) < 0.001, `${name} must fade in and out`);
  }
});
