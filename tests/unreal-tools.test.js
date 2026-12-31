// Tests for the Unreal asset generators unreal/Tools/trees.mjs and pictures.mjs.
// Both are scripts that write under build/ relative to themselves, so each test
// copies the real script (and the exporter helper it imports) into a temp tree
// with the same layout and runs it there. pictures.mjs shells out to ffmpeg;
// FFMPEG points at a stub that records its arguments instead.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { readPng } from '../tools/unreal/png.mjs';

const repo = new URL('..', import.meta.url).pathname;
function stage(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'earth-tools-'));
  for (const f of files) {
    fs.mkdirSync(path.join(root, path.dirname(f)), { recursive: true });
    fs.copyFileSync(path.join(repo, f), path.join(root, f));
  }
  return root;
}
const run = (root, script, env = {}) => execFileSync(process.execPath, [path.join(root, script)], { env: { ...process.env, ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

// ---- trees.mjs: 4 kinds (maple, elm, spruce, pine) x 3 variants, bare broadleaves
let trees; // name -> parsed glTF json, plus the raw buffer
before(() => {
  const root = stage(['unreal/Tools/trees.mjs', 'tools/unreal/glb.mjs']);
  run(root, 'unreal/Tools/trees.mjs');
  const dir = path.join(root, 'build/unreal/trees');
  trees = new Map(fs.readdirSync(dir).map((f) => {
    const buf = fs.readFileSync(path.join(dir, f));
    assert.equal(buf.toString('latin1', 0, 4), 'glTF', f);
    assert.equal(buf.readUInt32LE(4), 2, f);
    assert.equal(buf.readUInt32LE(8), buf.length, `${f} header length`);
    const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)));
    return [f.replace(/\.glb$/, ''), { buf, json }];
  }));
});
const parts = (name) => trees.get(name).json.meshes.map((m) => {
  const p = m.primitives[0], j = trees.get(name).json;
  return { name: m.name, material: j.materials[p.material].name, tris: j.accessors[p.indices].count / 3, verts: j.accessors[p.attributes.POSITION].count, min: j.accessors[p.attributes.POSITION].min, max: j.accessors[p.attributes.POSITION].max };
});

test('trees writes every kind and variant, bare copies for the broadleaves only', () => {
  const want = [];
  for (let v = 0; v < 3; v++) for (let k = 0; k < 4; k++) { want.push(`tree_${k}_${v}`); if (k < 2) want.push(`tree_${k}_${v}_bare`); }
  assert.deepEqual([...trees.keys()].sort(), want.sort());
});

test('each tree is wood plus leaves or needles, in the materials the importer expects', () => {
  for (let v = 0; v < 3; v++) {
    for (const k of [0, 1]) assert.deepEqual(parts(`tree_${k}_${v}`).map((p) => [p.name, p.material]), [['wood', 'bark'], ['leaves', 'leaf']]);
    for (const k of [2, 3]) assert.deepEqual(parts(`tree_${k}_${v}`).map((p) => [p.name, p.material]), [['wood', 'bark'], ['needles', 'needle']]);
    for (const k of [0, 1]) assert.deepEqual(parts(`tree_${k}_${v}_bare`).map((p) => [p.name, p.material]), [['wood', 'bark']]);
  }
});

test('the bare tree is the same wood as the leafy one, trunk flare below ground', () => {
  for (let v = 0; v < 3; v++) for (const k of [0, 1]) {
    const [wood] = parts(`tree_${k}_${v}`), [bare] = parts(`tree_${k}_${v}_bare`);
    assert.equal(bare.tris, wood.tris);
    assert.deepEqual(bare.min, wood.min);
    assert.deepEqual(bare.max, wood.max);
    assert.ok(wood.min[1] < -0.3 && wood.min[1] > -0.45, `flare starts below ground: ${wood.min[1]}`);
  }
});

test('species heights and sizes stay in their bands', () => {
  // top of the canopy, metres: maple ~12.5, elm ~16, spruce ~11, pine ~13.4
  const top = [[12, 13], [15, 17], [10.5, 11.5], [13, 13.6]];
  for (let v = 0; v < 3; v++) for (let k = 0; k < 4; k++) {
    const ps = parts(`tree_${k}_${v}`), hi = Math.max(...ps.map((p) => p.max[1]));
    assert.ok(hi > top[k][0] && hi < top[k][1], `tree_${k}_${v} top ${hi}`);
    const width = Math.max(...ps.map((p) => p.max[0] - p.min[0]));
    assert.ok(width > 4 && width < 13, `tree_${k}_${v} canopy width ${width}`);
  }
});

test('triangle counts are the seeded ones (same trees every run)', () => {
  for (let v = 0; v < 3; v++) {
    assert.deepEqual(parts(`tree_0_${v}`).map((p) => p.tris), [105640, 64800]);
    assert.deepEqual(parts(`tree_1_${v}`).map((p) => p.tris), [112668, 69120]);
    assert.equal(parts(`tree_2_${v}`)[0].tris, 10134);
    assert.equal(parts(`tree_3_${v}`)[0].tris, 4374);
    for (const k of [2, 3]) { const n = parts(`tree_${k}_${v}`)[1].tris; assert.ok(n > 100000 && n < 120000, `tree_${k}_${v} needles ${n}`); }
  }
});

test('indices point inside their mesh and normals are unit length', () => {
  for (const name of ['tree_0_0', 'tree_2_0']) {
    const { buf, json } = trees.get(name), bin = 28 + buf.readUInt32LE(12);
    for (const m of json.meshes) {
      const p = m.primitives[0], verts = json.accessors[p.attributes.POSITION].count;
      const iv = json.bufferViews[json.accessors[p.indices].bufferView];
      const idx = new Uint32Array(buf.buffer, buf.byteOffset + bin + iv.byteOffset, json.accessors[p.indices].count);
      assert.ok(idx.every((i) => i < verts), `${name} ${m.name} index out of range`);
      const nv = json.bufferViews[json.accessors[p.attributes.NORMAL].bufferView];
      const nor = new Float32Array(buf.buffer, buf.byteOffset + bin + nv.byteOffset, verts * 3);
      for (let i = 0; i < verts; i += 977) {
        const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
        assert.ok(Math.abs(l - 1) < 0.01, `${name} ${m.name} normal ${i} length ${l}`);
      }
    }
  }
});

// ---- pictures.mjs: webp photo layers to PNG, plus the tiling noise
function pictures(ffmpeg) {
  const root = stage(['unreal/Tools/pictures.mjs', 'tools/unreal/png.mjs']);
  fs.mkdirSync(path.join(root, 'public/tex'), { recursive: true });
  for (const f of ['bark.webp', 'grass.webp', 'notes.txt']) fs.writeFileSync(path.join(root, 'public/tex', f), 'x');
  const log = path.join(root, 'ffmpeg.log');
  const stub = path.join(root, 'ffmpeg');
  fs.writeFileSync(stub, `#!/bin/sh\necho "$@" >> ${log}\nfor last; do :; done\nprintf PNG > "$last"\n`, { mode: 0o755 });
  run(root, 'unreal/Tools/pictures.mjs', { FFMPEG: ffmpeg || stub });
  return { root, calls: fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n') : [] };
}

test('pictures converts every webp layer to a same-named png, nothing else', () => {
  const { root, calls } = pictures();
  assert.equal(calls.length, 2);
  for (const name of ['bark', 'grass']) {
    const call = calls.find((c) => c.includes(`${name}.webp`));
    assert.ok(call, name);
    assert.match(call, new RegExp(`^-y -loglevel error -i .*public/tex/${name}\\.webp -pix_fmt rgb24 .*build/unreal/tex/${name}\\.png$`));
    assert.ok(fs.existsSync(path.join(root, 'build/unreal/tex', `${name}.png`)));
  }
  assert.ok(!calls.some((c) => c.includes('notes')));
});

test('the noise picture is 256x256, four channels each stretched over the full range', () => {
  const { root } = pictures();
  const img = readPng(fs.readFileSync(path.join(root, 'build/unreal/tex/noise.png')));
  assert.equal(img.width, 256);
  assert.equal(img.height, 256);
  for (let c = 0; c < 4; c++) {
    let lo = 255, hi = 0, sum = 0;
    for (let i = c; i < img.data.length; i += 4) { lo = Math.min(lo, img.data[i]); hi = Math.max(hi, img.data[i]); sum += img.data[i]; }
    assert.equal(lo, 0, `channel ${c} low`);
    assert.equal(hi, 255, `channel ${c} high`);
    const mean = sum / (256 * 256);
    assert.ok(mean > 110 && mean < 145, `channel ${c} mean ${mean}`);
  }
});

test('the noise tiles: the wrap seam is no rougher than an inside step', () => {
  const { root } = pictures();
  const { data } = readPng(fs.readFileSync(path.join(root, 'build/unreal/tex/noise.png')));
  for (let c = 0; c < 4; c++) {
    let seam = 0, inner = 0;
    for (let y = 0; y < 256; y++) {
      seam += Math.abs(data[(y * 256 + 255) * 4 + c] - data[y * 256 * 4 + c]);
      inner += Math.abs(data[(y * 256 + 128) * 4 + c] - data[(y * 256 + 127) * 4 + c]);
    }
    assert.ok(seam <= inner * 1.5 + 256, `channel ${c} seam ${seam / 256} vs inner ${inner / 256}`);
  }
});

test('a failing ffmpeg fails pictures instead of leaving a half-made set', () => {
  assert.throws(() => pictures('/bin/false'));
});
