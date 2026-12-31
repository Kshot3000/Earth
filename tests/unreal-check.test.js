import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pngHeader, glbDocument, checkCity, checkParts, checkTile, checkGlb, checkPictures, checkExport } from '../tools/unreal/check.mjs';
import { normals, solid, rasterize, meshesFromTile, placementFromTile, partsFromGlb } from '../tools/unreal/export.mjs';

// The bake checker and the exporter's pure helpers: the contract between
// tools/unreal/export.mjs and the Windows game (centimetres in JSON, metres
// in glTF, road control/nodes/back as pairs). A valid bake passes clean and
// each broken field is named, so a bad export fails here, not in Unreal.

const glb = (doc) => {
  const json = Buffer.from(JSON.stringify(doc));
  const pad = (4 - (json.length % 4)) % 4;
  const buf = Buffer.alloc(20 + json.length + pad, 0x20);
  buf.write('glTF', 0, 'latin1'); buf.writeUInt32LE(2, 4); buf.writeUInt32LE(buf.length, 8);
  buf.writeUInt32LE(json.length + pad, 12); buf.write('JSON', 16, 'latin1');
  json.copy(buf, 20);
  return buf;
};
const png = (w, h, depth, color) => {
  const buf = Buffer.alloc(33);
  buf[0] = 137; buf.write('PNG', 1, 'latin1');
  buf.writeUInt32BE(w, 16); buf.writeUInt32BE(h, 20); buf[24] = depth; buf[25] = color;
  return buf;
};
const terrainDoc = (over = {}) => ({
  nodes: [{ name: 'terrain', mesh: 0 }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
  accessors: [
    { type: 'VEC3', min: [0, -5, 0], max: [1000, 50, 1000] },
    { componentType: 5125 },
  ],
  materials: [{ name: 'M_Ground' }],
  ...over,
});
const city = (over = {}) => ({
  city: 'Kenosha', lon: -87.8, lat: 42.6, tiles: ['1_2', '1_3'], lake: ['1_3'],
  tileSize: 100_000, waterLevel: 17_600, spawn: [0, 0, 19_000], groundPixels: 4096, ...over,
});
const tile = (over = {}) => ({
  tile: [1, 2], origin: [0, 0, 0], size: 100_000,
  models: [], trees: [], lamps: [], signals: [], stops: [], parked: [], objects: [], signs: [], animals: [],
  roads: [], ...over,
});
const road = (over = {}) => ({
  class: 'residential', from: 'a', to: 'b', width: 600, oneway: 0, control: [0, 1],
  nodes: [1, 2], back: [0, 500], walk: true, kmh: 30, level: 0, line: [[0, 0], [1000, 1000]], ...over,
});

test('pngHeader: reads IHDR size/depth/colour, rejects short or non-PNG buffers', () => {
  assert.deepEqual(pngHeader(png(4096, 2048, 8, 2)), { w: 4096, h: 2048, depth: 8, color: 2 });
  assert.equal(pngHeader(null), null);
  assert.equal(pngHeader(Buffer.alloc(25)), null);
  const bad = png(16, 16, 8, 0); bad[0] = 0;
  assert.equal(pngHeader(bad), null);
});

test('glbDocument: parses the JSON chunk, names each malformed header', () => {
  assert.deepEqual(glbDocument(glb({ nodes: [] })), { nodes: [] });
  assert.throws(() => glbDocument(null), /not a glb/);
  assert.throws(() => glbDocument(Buffer.alloc(28)), /not a glb/);
  const v1 = glb({ nodes: [], meshes: [] }); v1.writeUInt32LE(1, 4);
  assert.throws(() => glbDocument(v1), /not version 2/);
  const noJson = glb({ nodes: [], meshes: [] }); noJson.write('BIN\0', 16, 'latin1');
  assert.throws(() => glbDocument(noJson), /JSON chunk is missing/);
  const short = glb({ nodes: [], meshes: [] }); short.writeUInt32LE(9999, 12);
  assert.throws(() => glbDocument(short), /JSON chunk is short/);
});

test('checkCity: a valid city passes, tileSize bounds are inclusive', () => {
  assert.deepEqual(checkCity(city()), []);
  assert.deepEqual(checkCity(city({ tileSize: 80_000 })), []);
  assert.deepEqual(checkCity(city({ tileSize: 400_000 })), []);
  assert.deepEqual(checkCity(city({ lake: undefined })), []);
});

test('checkCity: every broken field is named once', () => {
  const errs = checkCity({});
  assert.equal(errs.length, 7); // everything but the optional lake list
  assert.ok(errs.some((e) => /city name/.test(e)));
  assert.ok(errs.some((e) => /tileSize undefined is not a z14 tile/.test(e)));
  assert.ok(errs.some((e) => /spawn must be \[0, 0/.test(e)));
  assert.equal(checkCity(null).length, 7);
  assert.ok(checkCity(city({ tiles: ['1-2'] })).some((e) => /x_y ids/.test(e)));
  assert.ok(checkCity(city({ lake: ['9_9'] })).some((e) => /lake names a tile/.test(e)));
  assert.ok(checkCity(city({ spawn: [1, 0, 100] })).some((e) => /spawn/.test(e)));
  assert.ok(checkCity(city({ groundPixels: 15 })).some((e) => /groundPixels/.test(e)));
  assert.ok(checkCity(city({ groundPixels: 16.5 })).some((e) => /groundPixels/.test(e)));
});

test('checkParts: sizes are centimetres strictly inside 5..20000, nodes are triples', () => {
  assert.deepEqual(checkParts({}), []);
  assert.deepEqual(checkParts({ house: { size: [1000, 2000, 500], nodes: { door: [0, 0, 100] } } }), []);
  assert.ok(checkParts({ house: { size: [5, 2000, 500], nodes: {} } }).some((e) => /house: size/.test(e)));
  assert.ok(checkParts({ house: { size: [20_000, 2000, 500], nodes: {} } }).some((e) => /house: size/.test(e)));
  assert.ok(checkParts({ house: { size: [1000, 2000, 500] } }).some((e) => /nodes are missing/.test(e)));
  assert.ok(checkParts({ house: { size: [1000, 2000, 500], nodes: { door: [0, 0] } } }).some((e) => /node door/.test(e)));
  assert.equal(checkParts(null).length, 1);
  assert.equal(checkParts([]).length, 1);
});

test('checkTile: an empty valid tile passes; origin/size must match the city', () => {
  assert.deepEqual(checkTile(tile(), city()), []);
  assert.deepEqual(checkTile(tile({ roads: [road()] }), city()), []);
  assert.ok(checkTile(tile({ origin: [0, 0, 5] }), city()).some((e) => /origin must be centimetres with Z 0/.test(e)));
  assert.ok(checkTile(tile({ size: 99_000 }), city()).some((e) => /does not match city tileSize/.test(e)));
  assert.ok(checkTile(tile({ tile: [1.5, 2] }), city()).some((e) => /tile must be \[x, y\]/.test(e)));
  const noRoads = tile(); delete noRoads.roads;
  assert.ok(checkTile(noRoads, city()).some((e) => /roads must be a list/.test(e)));
  const noTrees = tile(); delete noTrees.trees;
  assert.ok(checkTile(noTrees, city()).some((e) => /trees must be a list/.test(e)));
});

test('checkTile: placements may overhang the edge by the 200 m margin, no more', () => {
  const at = (x, y) => tile({ objects: [{ kind: 'bench', at: [x, y, 0] }] });
  assert.deepEqual(checkTile(at(-20_000, 120_000), city()), []);
  assert.ok(checkTile(at(-20_001, 0), city()).some((e) => /sits outside the tile/.test(e)));
  assert.ok(checkTile(at(0, 120_001), city()).some((e) => /sits outside the tile/.test(e)));
  assert.ok(checkTile(tile({ objects: [{ kind: 'bench', at: [0, 0] }] }), city()).some((e) => /at must be/.test(e)));
  assert.ok(checkTile(tile({ lamps: [{ at: [0, 0, 0], yaw: 181 }] }), city()).some((e) => /yaw 181/.test(e)));
  assert.deepEqual(checkTile(tile({ lamps: [{ at: [0, 0, 0], yaw: -180 }] }), city()), []);
});

test('checkTile: per-kind fields (model scale, tree kind, signal axis, parked pick, animal home)', () => {
  const model = (over) => tile({ models: [{ name: 'house', at: [0, 0, 0], scale: [1, 1, 1], seed: 3, ...over }] });
  assert.deepEqual(checkTile(model({ scale: [-1, 1, 1] }), city()), []); // mirrored house
  assert.ok(checkTile(model({ scale: [1, 0, 1] }), city()).some((e) => /scale/.test(e)));
  assert.ok(checkTile(model({ scale: [21, 1, 1] }), city()).some((e) => /scale/.test(e)));
  assert.ok(checkTile(model({ name: '' }), city()).some((e) => /has no name/.test(e)));
  assert.ok(checkTile(model({ seed: 'x' }), city()).some((e) => /seed/.test(e)));
  assert.ok(checkTile(tile({ trees: [{ at: [0, 0, 0], kind: 5, scale: 1 }] }), city()).some((e) => /kind 5/.test(e)));
  assert.ok(checkTile(tile({ trees: [{ at: [0, 0, 0], kind: 0, scale: 5 }] }), city()).some((e) => /tree size/.test(e)));
  assert.ok(checkTile(tile({ signals: [{ at: [0, 0, 0], node: 1, axis: 2, arm: 100 }] }), city()).some((e) => /axis must be 0 or 1/.test(e)));
  assert.ok(checkTile(tile({ signals: [{ at: [0, 0, 0], node: 1, axis: 0, arm: 5001 }] }), city()).some((e) => /arm/.test(e)));
  assert.ok(checkTile(tile({ parked: [{ at: [0, 0, 0], pick: 1.1 }] }), city()).some((e) => /pick/.test(e)));
  assert.ok(checkTile(tile({ objects: [{ at: [0, 0, 0] }] }), city()).some((e) => /has no kind/.test(e)));
  assert.deepEqual(checkTile(tile({ animals: [{ kind: 'deer', at: [0, 0, 0], r: 5000, n: 4 }] }), city()), []);
  assert.ok(checkTile(tile({ animals: [{ kind: 'deer', at: [0, 0, 0], r: 100, n: 4 }] }), city()).some((e) => /animals\[0\]/.test(e)));
  assert.ok(checkTile(tile({ animals: [{ kind: 'deer', at: [0, 0, 0], r: 5000, n: 40 }] }), city()).some((e) => /animals\[0\]/.test(e)));
});

test('checkTile: road pairs and ranges are pinned (control/nodes/back, width, oneway, kmh, level)', () => {
  const withRoad = (over) => checkTile(tile({ roads: [road(over)] }), city());
  assert.ok(withRoad({ control: [0, 3] }).some((e) => /control must be a pair/.test(e)));
  assert.ok(withRoad({ control: [0] }).some((e) => /control must be a pair/.test(e)));
  assert.ok(withRoad({ nodes: [1.5, 2] }).some((e) => /nodes must be a pair/.test(e)));
  assert.ok(withRoad({ back: [0, 100_001] }).some((e) => /back must be a pair/.test(e)));
  assert.ok(withRoad({ width: 99 }).some((e) => /width 99 is not centimetres/.test(e)));
  assert.ok(withRoad({ oneway: 2 }).some((e) => /oneway/.test(e)));
  assert.ok(withRoad({ walk: 'yes' }).some((e) => /walk must be/.test(e)));
  assert.ok(withRoad({ kmh: 141 }).some((e) => /kmh/.test(e)));
  assert.ok(withRoad({ level: 8 }).some((e) => /level/.test(e)));
  assert.ok(withRoad({ from: 3 }).some((e) => /junction ids/.test(e)));
  assert.ok(withRoad({ line: [[0, 0]] }).some((e) => /line needs two points/.test(e)));
  assert.ok(withRoad({ line: [[0, 0], [200_000, 0]] }).some((e) => /line point .* sits outside/.test(e)));
});

test('checkGlb: terrain in metres with 32-bit indices and M_Ground passes', () => {
  assert.deepEqual(checkGlb(glb(terrainDoc()), 100_000), []);
  assert.deepEqual(checkGlb(glb(terrainDoc({
    nodes: [{ name: 'terrain', mesh: 0 }, { name: 'water' }, { name: 'buildings_3' }, { name: 'conifers' }],
  })), 100_000), []);
  assert.deepEqual(checkGlb(Buffer.from('nope'), 100_000), ['glb: not a glb']);
});

test('checkGlb: centimetre terrain, wrong indices/material and stray meshes are named', () => {
  const cm = terrainDoc(); cm.accessors[0].max = [100_000, 5000, 100_000];
  const errs = checkGlb(glb(cm), 100_000);
  assert.ok(errs.some((e) => /expected metres/.test(e)));
  assert.ok(errs.some((e) => /look like centimetres/.test(e)));
  const idx = terrainDoc(); idx.accessors[1].componentType = 5123;
  assert.ok(checkGlb(glb(idx), 100_000).some((e) => /unsigned 32-bit/.test(e)));
  const mat = terrainDoc(); mat.materials[0].name = 'M_Other';
  assert.ok(checkGlb(glb(mat), 100_000).some((e) => /M_Ground/.test(e)));
  const stray = terrainDoc({ nodes: [{ name: 'terrain', mesh: 0 }, { name: 'spaceship' }] });
  assert.ok(checkGlb(glb(stray), 100_000).some((e) => /unexpected mesh spaceship/.test(e)));
  assert.deepEqual(checkGlb(glb({ nodes: [] }), 100_000), ['glb: terrain mesh is missing']);
  const noBounds = terrainDoc(); delete noBounds.accessors[0].max;
  assert.ok(checkGlb(glb(noBounds), 100_000).some((e) => /bounds are missing/.test(e)));
});

test('checkPictures: ground is RGB, kind is greyscale, both at the baked size', () => {
  assert.deepEqual(checkPictures(png(4096, 4096, 8, 2), png(4096, 4096, 8, 0), 4096), []);
  assert.ok(checkPictures(png(2048, 2048, 8, 2), png(4096, 4096, 8, 0), 4096).some((e) => /ground\.png: expected 4096px RGB, got 2048px/.test(e)));
  assert.ok(checkPictures(png(4096, 4096, 8, 2), png(4096, 4096, 8, 2), 4096).some((e) => /kind\.png: expected 4096px greyscale/.test(e)));
  assert.ok(checkPictures(null, null, 4096).every((e) => /got nothing/.test(e)));
});

test('checkExport: missing bake, missing files and bad JSON are reported, not thrown', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'earth-check-'));
  assert.deepEqual(checkExport(path.join(dir, 'nope')), [`no bake at ${path.join(dir, 'nope')}`]);
  assert.deepEqual(checkExport(dir), ['missing city.json', 'missing parts.json']);
  fs.writeFileSync(path.join(dir, 'city.json'), '{oops');
  fs.writeFileSync(path.join(dir, 'parts.json'), '{}');
  assert.deepEqual(checkExport(dir), ['city.json is not JSON']);
  fs.writeFileSync(path.join(dir, 'city.json'), JSON.stringify(city({ tiles: ['1_2'], lake: [] })));
  fs.writeFileSync(path.join(dir, 'parts.json'), '{oops');
  assert.deepEqual(checkExport(dir), ['parts.json is not JSON']);
});

test('checkExport: a complete minimal bake passes; errors are capped at 40 plus a count', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'earth-check-'));
  fs.writeFileSync(path.join(dir, 'city.json'), JSON.stringify(city({ tiles: ['1_2'], lake: [], groundPixels: 16 })));
  fs.writeFileSync(path.join(dir, 'parts.json'), '{}');
  fs.writeFileSync(path.join(dir, '1_2.json'), JSON.stringify(tile()));
  fs.writeFileSync(path.join(dir, '1_2.glb'), glb(terrainDoc()));
  fs.writeFileSync(path.join(dir, '1_2_ground.png'), png(16, 16, 8, 2));
  fs.writeFileSync(path.join(dir, '1_2_kind.png'), png(16, 16, 8, 0));
  assert.deepEqual(checkExport(dir), []);
  const many = Array.from({ length: 30 }, (_, i) => `${i}_0`);
  fs.writeFileSync(path.join(dir, 'city.json'), JSON.stringify(city({ tiles: many, lake: [] })));
  const errs = checkExport(dir);
  assert.equal(errs.length, 41);
  assert.match(errs[40], /^\.\.\. \d+ more$/);
});

test('normals: face normal per vertex, shared vertices averaged and normalised, degenerate faces point up', () => {
  const flat = normals(new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1]), [0, 1, 2]);
  assert.deepEqual([...flat], [0, -1, 0, 0, -1, 0, 0, -1, 0]); // winding decides the sign
  const bent = normals(new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0]), [0, 1, 2, 0, 3, 1]);
  const len = Math.hypot(bent[0], bent[1], bent[2]);
  assert.ok(Math.abs(len - 1) < 1e-6 && bent[1] < 0 && bent[2] !== 0);
  assert.deepEqual([...normals(new Float32Array([0, 0, 0, 1, 0, 0]), [0, 0, 0])], [0, 1, 0, 0, 1, 0]);
});

test('solid: normals normalised, colour widened to RGBA, info split across UV1 and UV2', () => {
  const m = {
    pos: new Float32Array(9), nor: new Float32Array([0, 2, 0, 3, 4, 0, 0, 0, 0]),
    col: new Uint8Array([10, 20, 30, 40, 50, 60, 70, 80, 90]),
    uv: new Float32Array(6), info: new Float32Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
    idx: [0, 1, 2],
  };
  const s = solid('buildings_0', 'M_Facade', m);
  assert.equal(s.name, 'buildings_0');
  assert.deepEqual([...s.nor].map((v) => +v.toFixed(6)), [0, 1, 0, 0.6, 0.8, 0, 0, 0, 0]);
  assert.deepEqual([...s.col], [10, 20, 30, 255, 40, 50, 60, 255, 70, 80, 90, 255]);
  assert.deepEqual([...s.uvs[1]], [1, 2, 5, 6, 9, 10]);
  assert.deepEqual([...s.uvs[2]], [3, 4, 7, 8, 11, 12]);
});

test('rasterize: full cover fills colour and kind, later layers paint over, empty stays zero', () => {
  const cover = (col) => ({ pos: new Float32Array([0, 0, 20, 0, 0, 20]), col: new Uint8Array([...col, 0, 0, 0, 0, 0, 0, 0, 0]), idx: [0, 1, 2] });
  const [rgb, kind] = rasterize([cover([200, 100, 50, 255])], 10, 2);
  assert.deepEqual([...rgb], Array.from({ length: 4 }, () => [200, 100, 50]).flat());
  assert.deepEqual([...kind], [255, 255, 255, 255]);
  const [over] = rasterize([cover([200, 0, 0, 128]), cover([0, 0, 90, 255])], 10, 2);
  assert.deepEqual([...over.slice(0, 3)], [0, 0, 90]);
  const [emptyRgb, emptyKind] = rasterize([], 10, 2);
  assert.ok(emptyRgb.every((v) => v === 0) && emptyKind.every((v) => v === 0));
});

test('rasterize: a band layer only paints near the tile border', () => {
  const layer = { pos: new Float32Array([0, 0, 20, 0, 0, 20]), col: new Uint8Array([9, 9, 9, 128, 0, 0, 0, 0, 0, 0, 0, 0]), idx: [0, 1, 2], band: 1 };
  const [rgb, kind] = rasterize([layer], 10, 10);
  const at = (x, y) => kind[y * 10 + x];
  assert.equal(at(0, 0), 128);
  assert.equal(at(0, 5), 128); // border column still painted mid-tile
  assert.equal(at(5, 5), 0);   // interior left alone
  assert.equal(rgb[(5 * 10 + 5) * 3], 0);
});

const solidInput = () => ({
  pos: new Float32Array(9), nor: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]),
  col: new Uint8Array(9), uv: new Float32Array(6), info: new Float32Array(12), idx: [0, 1, 2],
});
const builtTile = (over = {}) => ({
  terrain: { pos: new Float32Array([0, 0, 0, 100, 0, 0, 0, 0, 100]), idx: [0, 1, 2] },
  water: { pos: new Float32Array(9), idx: [], bank: new Float32Array(9), bankIdx: [] },
  buildings: [], decks: { ...solidInput(), idx: [] }, marks: null, grid: null, ...over,
});

test('meshesFromTile: terrain always, water/bank/buildings/decks only when they have triangles', () => {
  const dry = meshesFromTile(builtTile(), 100);
  assert.deepEqual(dry.map((m) => m.name), ['terrain']);
  assert.equal(dry[0].material, 'M_Ground');
  assert.deepEqual([...dry[0].uvs[0]], [0, 0, 1, 0, 0, 1]); // uv is position across the tile
  const wet = meshesFromTile(builtTile({
    water: { pos: new Float32Array(9), idx: [0, 1, 2], bank: new Float32Array(9), bankIdx: [0, 1, 2] },
    buildings: [{ ...solidInput(), idx: [] }, solidInput()],
    decks: solidInput(),
  }), 100);
  assert.deepEqual(wet.map((m) => m.name), ['terrain', 'water', 'bank', 'buildings_1', 'decks']);
  assert.deepEqual(wet.map((m) => m.material), ['M_Ground', 'M_Water', 'M_Bank', 'M_Facade', 'M_Facade']);
});

test('placementFromTile: placements land in Unreal centimetres with yaw, scale and pairs converted', () => {
  const t = {
    models: [{ name: 'house', x: 10, y: 2, z: 20, h: 0, s: [1, 2, 3], mirror: false, seed: 7 }],
    trees: new Float32Array([1, 2, 3, 1.5, 2]),
    lamps: new Float32Array([4, 5, 6, Math.PI / 2, 1]),
    signals: new Float32Array([7, 8, 9, 0, 42, 1, 12.345]),
    stops: new Float32Array([1, 1, 1, Math.PI * 0.75]),
    cars: new Float32Array([2, 2, 2, 0, 0.123456]),
    misc: [
      { kind: 'bench', x: 0, y: 0, z: 0, a: [1, 0] },
      { kind: 'sailboat', x: 0, y: 0, z: 0, a: null },
      { kind: 'sailboat', x: 1, y: 0, z: 0, a: null },
    ],
    signs: [{ t: 'STOP', x: 3, y: 4, z: 5, nx: 0, nz: 1, w: 1.234 }],
    edges: [{ cls: 'residential', name: 'Main St', w: 6, one: 0, speed: 30, level: 0, walk: true, a: 'a', b: 'b', ctl: [0, 1], back: [0, 5], ids: [1, 2], pts: [0, 0, 10, 20] }],
  };
  const p = placementFromTile(t, 1, 2, 100, 200, 1000);
  assert.deepEqual(p.tile, [1, 2]);
  assert.deepEqual(p.origin, [10_000, 20_000, 0]);
  assert.equal(p.size, 100_000);
  assert.deepEqual(p.models, [{ name: 'house', at: [11_000, 22_000, 200], yaw: 0, scale: [1, 3, 2], seed: 7 }]);
  assert.deepEqual(p.trees, [{ at: [10_100, 20_300, 200], scale: 1.5, kind: 2 }]);
  assert.deepEqual(p.lamps, [{ at: [10_400, 20_600, 500], yaw: -90, tall: true }]);
  assert.deepEqual(p.signals, [{ at: [10_700, 20_900, 800], yaw: 0, node: 42, axis: 1, arm: 1234.5 }]);
  assert.deepEqual(p.stops, [{ at: [10_100, 20_100, 100], yaw: -135 }]);
  assert.deepEqual(p.parked, [{ at: [10_200, 20_200, 200], yaw: 0, pick: 0.1235 }]);
  assert.deepEqual(p.objects.map((o) => [o.kind, o.yaw]), [['bench', -90], ['motorboat', 0], ['cabin_cruiser', 0]]);
  assert.deepEqual(p.animals, []); // main() fills these
  assert.deepEqual(p.signs, [{ text: 'STOP', at: [10_300, 20_500, 400], yaw: 0, width: 123.4 }]);
  assert.deepEqual(p.roads, [{
    class: 'residential', name: 'Main St', width: 600, oneway: 0, kmh: 30, level: 0, walk: true,
    from: 'a', to: 'b', control: [0, 1], back: [0, 500], nodes: [1, 2],
    line: [[10_000, 20_000], [11_000, 22_000]],
  }]);
  // and the checker accepts what the exporter wrote
  assert.deepEqual(checkTile(p, city()), []);
});

test('partsFromGlb: node translations accumulate down the tree, size swaps to Unreal order', () => {
  const doc = {
    scene: 0, scenes: [{ nodes: [0] }],
    nodes: [
      { name: 'body', translation: [1, 2, 3], children: [1] },
      { name: 'wheel', translation: [0.5, -1, 0.25] },
    ],
  };
  const parts = partsFromGlb({ size: [2, 1.5, 4.5] }, glb(doc));
  assert.deepEqual(parts.size, [200, 450, 150]); // [across, along, up] centimetres
  assert.deepEqual(parts.nodes.body, [100, 300, 200]); // glTF (x, y up, z) -> Unreal (X, Y south, Z up)
  assert.deepEqual(parts.nodes.wheel, [150, 325, 100]);
  const bare = partsFromGlb({ size: [1, 1, 1] }, glb({ scenes: [{ nodes: [0] }], nodes: [{}] }));
  assert.deepEqual(bare.nodes, {}); // unnamed nodes carry no pivot
});
