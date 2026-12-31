import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { glb } from '../tools/unreal/glb.mjs';
import { readPng, writePng } from '../tools/unreal/png.mjs';
import { gltfToUnrealCm, headingToYaw, manifestSizeCm, modelScale, round1, toUnrealCm } from '../tools/unreal/units.mjs';

// The exporter helpers are pure byte/unit plumbing: every tile, picture and
// placement the Windows build reads passes through them, but until now they
// were only exercised indirectly by unreal-export.test.js. These pin the
// formats themselves — glb chunk/accessor layout, PNG filters, conversions.

const parseGlb = (buf) => {
  const jl = buf.readUInt32LE(12);
  return { jl, json: JSON.parse(buf.toString('utf8', 20, 20 + jl)), binAt: 28 + jl };
};
const tri = (over = {}) => ({
  name: 'tri', material: 'M_A',
  pos: new Float32Array([0, 0, 0, 1, 0, 0, 0, 2, 3]),
  nor: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]),
  idx: new Uint32Array([0, 1, 2]),
  ...over,
});

test('units: round1 keeps one decimal and never returns -0', () => {
  assert.equal(round1(1.25), 1.3);
  assert.equal(round1(-1.25), -1.2); // Math.round halves go toward +Infinity
  assert.equal(round1(123.456), 123.5);
  assert.ok(Object.is(round1(-0.04), 0));
  assert.ok(Object.is(round1(0), 0));
});

test('units: headingToYaw wraps to -180..180 and folds +180 to -180', () => {
  assert.equal(headingToYaw(0), 0); // south
  assert.equal(headingToYaw(Math.PI / 2), -90); // east
  assert.equal(headingToYaw(-Math.PI / 2), 90); // west
  assert.equal(headingToYaw(Math.PI), -180); // north, never +180
  assert.equal(headingToYaw(-Math.PI), -180);
  assert.equal(headingToYaw(Math.PI * 2), 0);
  assert.equal(headingToYaw(Math.PI * 4.5), -90); // extra whole turns wrap away
  assert.equal(headingToYaw(-Math.PI * 3), -180);
  assert.equal(headingToYaw(0.1), -5.7); // one decimal, sign flipped
});

test('units: toUnrealCm adds the tile origin and swaps y/z into centimetres', () => {
  assert.deepEqual(toUnrealCm(1, 2, 3), [100, 300, 200]);
  assert.deepEqual(toUnrealCm(1, 2, 3, 10, 20), [1100, 2300, 200]); // origin is x/z only, height untouched
  assert.deepEqual(toUnrealCm(-0.0001, 0, 0), [0, 0, 0]); // no -0 centimetres
  assert.deepEqual(toUnrealCm(1.234, 5.678, 9.101), [123.4, 910.1, 567.8]);
});

test('units: modelScale reorders axes, mirrors X, and trims to 4 decimals', () => {
  assert.deepEqual(modelScale([1.2, 1, 1.4], false), [1.2, 1.4, 1]);
  assert.deepEqual(modelScale([1.2, 1, 1.4], true), [-1.2, 1.4, 1]);
  assert.deepEqual(modelScale([1.234567, 2, 3], false), [1.2346, 3, 2]);
  assert.deepEqual(gltfToUnrealCm(1, 2, 3), [100, 300, 200]);
  assert.deepEqual(manifestSizeCm([2.14, 1.45, 4.87]), [214, 487, 145]); // across, along, up
});

test('glb: header, JSON and BIN chunks are well formed and 4-aligned', () => {
  const buf = glb([tri()]);
  assert.equal(buf.toString('latin1', 0, 4), 'glTF');
  assert.equal(buf.readUInt32LE(4), 2);
  assert.equal(buf.readUInt32LE(8), buf.length, 'declared length is the file length');
  const { jl, json, binAt } = parseGlb(buf);
  assert.equal(jl % 4, 0);
  assert.equal(buf.toString('latin1', 16, 20), 'JSON');
  assert.equal(buf.toString('latin1', binAt - 4, binAt), 'BIN\0');
  assert.equal(buf.readUInt32LE(binAt - 8), json.buffers[0].byteLength);
  assert.equal(binAt + json.buffers[0].byteLength, buf.length);
  assert.equal(json.asset.version, '2.0');
  for (const v of json.bufferViews) assert.equal(v.byteOffset % 4, 0, 'buffer view alignment');
});

test('glb: nodes, meshes and materials keep order and dedupe by name', () => {
  const buf = glb([tri(), tri({ name: 'second' }), tri({ name: 'third', material: 'M_B' })]);
  const { json } = parseGlb(buf);
  assert.deepEqual(json.materials.map((m) => m.name), ['M_A', 'M_B']);
  assert.ok(json.materials.every((m) => m.doubleSided));
  assert.deepEqual(json.nodes.map((n) => n.name), ['tri', 'second', 'third']);
  assert.deepEqual(json.nodes.map((n) => n.mesh), [0, 1, 2]);
  assert.deepEqual(json.scenes[0].nodes, [0, 1, 2]);
  assert.deepEqual(json.meshes.map((m) => m.primitives[0].material), [0, 0, 1]);
});

test('glb: accessors describe positions, normals and indices exactly', () => {
  const buf = glb([tri()]);
  const { json, binAt } = parseGlb(buf);
  const prim = json.meshes[0].primitives[0];
  const pos = json.accessors[prim.attributes.POSITION];
  assert.equal(pos.componentType, 5126); // float32
  assert.equal(pos.type, 'VEC3');
  assert.equal(pos.count, 3);
  assert.deepEqual(pos.min, [0, 0, 0]);
  assert.deepEqual(pos.max, [1, 2, 3]);
  const nor = json.accessors[prim.attributes.NORMAL];
  assert.equal(nor.count, 3);
  assert.equal(nor.min, undefined, 'only POSITION carries bounds');
  const idx = json.accessors[prim.indices];
  assert.equal(idx.componentType, 5125); // uint32
  assert.equal(idx.type, 'SCALAR');
  assert.equal(idx.count, 3);
  const view = json.bufferViews[idx.bufferView];
  assert.equal(view.target, 34963); // ELEMENT_ARRAY_BUFFER
  assert.deepEqual([...new Uint32Array(buf.buffer, buf.byteOffset + binAt + view.byteOffset, 3)], [0, 1, 2]);
  assert.equal(json.bufferViews[pos.bufferView].target, 34962); // ARRAY_BUFFER
});

test('glb: uv sets and vertex colours become TEXCOORD_n and normalized COLOR_0', () => {
  const buf = glb([tri({
    uvs: [new Float32Array([0, 0, 1, 0, 0, 1]), new Float32Array([0.5, 0.5, 0.5, 0.5, 0.5, 0.5])],
    col: new Uint8Array([255, 0, 0, 255, 0, 255, 0, 128, 0, 0, 255, 0]),
  })]);
  const { json, binAt } = parseGlb(buf);
  const at = json.meshes[0].primitives[0].attributes;
  assert.equal(json.accessors[at.TEXCOORD_0].type, 'VEC2');
  assert.equal(json.accessors[at.TEXCOORD_1].count, 3);
  const col = json.accessors[at.COLOR_0];
  assert.equal(col.componentType, 5121); // uint8
  assert.equal(col.type, 'VEC4');
  assert.equal(col.normalized, true);
  const view = json.bufferViews[col.bufferView];
  assert.deepEqual([...buf.subarray(binAt + view.byteOffset, binAt + view.byteOffset + 12)],
    [255, 0, 0, 255, 0, 255, 0, 128, 0, 0, 255, 0]);
});

test('glb: a subarray view writes only its own window, not the whole buffer', () => {
  const big = new Float32Array([9, 9, 9, 0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const buf = glb([tri({ pos: big.subarray(3) })]);
  const { json } = parseGlb(buf);
  const pos = json.accessors[json.meshes[0].primitives[0].attributes.POSITION];
  assert.deepEqual(pos.min, [0, 0, 0]);
  assert.deepEqual(pos.max, [1, 1, 0]);
  assert.equal(json.bufferViews[pos.bufferView].byteLength, 36);
});

// PNG chunk builder for hand-filtered images readPng must decode.
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crcOf = (b) => { let c = 0xffffffff; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, d) => {
  const b = Buffer.alloc(d.length + 12);
  b.writeUInt32BE(d.length, 0); b.write(type, 4, 'latin1'); d.copy(b, 8);
  b.writeUInt32BE(crcOf(b.subarray(4, 8 + d.length)), 8 + d.length);
  return b;
};
const pngOf = (w, h, colorType, raw, bitDepth = 8, interlace = 0) => {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = bitDepth; head[9] = colorType; head[12] = interlace;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
};

test('png: writePng emits a signed file with valid chunk CRCs', () => {
  const buf = writePng(2, 2, new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255]), 3);
  assert.deepEqual([...buf.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const types = [];
  for (let at = 8; at < buf.length;) {
    const n = buf.readUInt32BE(at), type = buf.toString('latin1', at + 4, at + 8);
    types.push(type);
    assert.equal(buf.readUInt32BE(at + 8 + n), crcOf(buf.subarray(at + 4, at + 8 + n)), `${type} CRC`);
    at += n + 12;
  }
  assert.deepEqual(types, ['IHDR', 'IDAT', 'IEND']);
  assert.equal(buf[8 + 8 + 9], 2, 'RGB colour type'); // IHDR data starts at 16, colour type at +9
  assert.equal(writePng(1, 1, new Uint8Array([7]), 1)[25], 0, 'one channel writes greyscale (the kind picture)');
  assert.equal(writePng(1, 1, new Uint8Array([7, 8, 9, 10]), 4)[25], 6, 'four channels write RGBA');
});

test('png: RGB and RGBA pictures round-trip through readPng', () => {
  const rgb = new Uint8Array([10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180]);
  const back = readPng(writePng(3, 2, rgb, 3));
  assert.equal(back.width, 3);
  assert.equal(back.height, 2);
  for (let i = 0; i < 6; i++) assert.deepEqual([...back.data.subarray(i * 4, i * 4 + 4)], [...rgb.subarray(i * 3, i * 3 + 3), 255], 'alpha filled opaque');
  const rgba = new Uint8Array([1, 2, 3, 4, 250, 251, 252, 253, 0, 128, 255, 64, 90, 80, 70, 60]);
  assert.deepEqual([...readPng(writePng(2, 2, rgba, 4)).data], [...rgba]);
});

test('png: readPng undoes every filter type, Paeth included', () => {
  // 3x5 RGB; each row uses a different filter. Expected pixels are computed
  // here by filtering known rows, so the decoder is checked against the spec.
  const w = 3, h = 5, ch = 3, row = w * ch;
  const px = Buffer.from(Array.from({ length: row * h }, (_, i) => (i * 37 + 11) % 256));
  const paeth = (a, b, c) => { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };
  const raw = Buffer.alloc((row + 1) * h);
  for (let y = 0; y < h; y++) {
    const f = y; // filters 0,1,2,3,4 down the rows
    raw[y * (row + 1)] = f;
    for (let i = 0; i < row; i++) {
      const a = i >= ch ? px[y * row + i - ch] : 0, b = y ? px[(y - 1) * row + i] : 0, c = y && i >= ch ? px[(y - 1) * row + i - ch] : 0;
      raw[y * (row + 1) + 1 + i] = px[y * row + i] - [0, a, b, (a + b) >> 1, paeth(a, b, c)][f];
    }
  }
  const back = readPng(pngOf(w, h, 2, raw));
  for (let i = 0; i < w * h; i++) assert.deepEqual([...back.data.subarray(i * 4, i * 4 + 3)], [...px.subarray(i * 3, i * 3 + 3)], `pixel ${i}`);
});

test('png: readPng joins split IDAT chunks and refuses unsupported formats', () => {
  const px = new Uint8Array([9, 8, 7, 6, 5, 4]);
  const whole = writePng(2, 1, px, 3);
  // Rebuild with the IDAT payload split in two, as other encoders may emit.
  const idatAt = whole.indexOf('IDAT') - 4, idatLen = whole.readUInt32BE(idatAt);
  const payload = whole.subarray(idatAt + 8, idatAt + 8 + idatLen);
  const split = Buffer.concat([whole.subarray(0, idatAt), chunk('IDAT', payload.subarray(0, 3)), chunk('IDAT', payload.subarray(3)), whole.subarray(idatAt + 12 + idatLen)]);
  assert.deepEqual([...readPng(split).data], [9, 8, 7, 255, 6, 5, 4, 255]);
  const raw = Buffer.from([0, 1, 2, 3]);
  assert.throws(() => readPng(pngOf(1, 1, 3, raw)), /unsupported PNG/, 'palette');
  assert.throws(() => readPng(pngOf(1, 1, 0, raw)), /unsupported PNG/, 'greyscale height tiles are not read back');
  assert.throws(() => readPng(pngOf(1, 1, 2, raw, 16)), /unsupported PNG/, '16-bit');
  assert.throws(() => readPng(pngOf(1, 1, 2, raw, 8, 1)), /unsupported PNG/, 'interlaced');
});
