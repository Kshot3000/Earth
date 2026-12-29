import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Frame } from '../src/geo.js';
import { N } from '../src/worker/dem.js';
import { fromBaked } from '../src/worker/source.js';
import { buildTile } from '../src/worker/tile.js';
import { glb } from '../tools/unreal/glb.mjs';
import { writePng } from '../tools/unreal/png.mjs';
import { meshesFromTile, normals, partsFromGlb, placementFromTile, rasterize, solid } from '../tools/unreal/export.mjs';
import { beyond } from '../tools/unreal/beyond.mjs';
import { borderMarks, borderPaint, onNeighbour, roadsAround } from '../tools/unreal/borders.mjs';
import { landmarks } from '../tools/unreal/landmarks.mjs';
import { extras } from '../tools/unreal/extras.mjs';
import { inside } from '../src/worker/buildings.js';
import { farMeshes } from '../tools/unreal/far.mjs';
import { checkCity, checkExport, checkGlb, checkParts, checkPictures, checkTile, glbDocument } from '../tools/unreal/check.mjs';
import { animals, MIDWEST } from '../tools/unreal/animals.mjs';
import { gltfToUnrealCm, headingToYaw, manifestSizeCm, modelScale } from '../tools/unreal/units.mjs';

const manifest = JSON.parse(fs.readFileSync(new URL('../public/models/manifest.json', import.meta.url)));
const sizes = Object.fromEntries(manifest.models.filter((m) => m.kind === 'building').map((m) => [m.name, m.size]));
const spawn = [-87.8152, 42.5836], frame = new Frame(...spawn), S = frame.S;

function built(id) {
  const [x, y] = id.split('/').map(Number);
  const raw = JSON.parse(fs.readFileSync(new URL(`../public/data/us/wi/kenosha/14/${id}.json`, import.meta.url)));
  const grid = new Float32Array((N + 3) ** 2).fill(180);
  const t = buildTile(fromBaked(raw, S), grid, S, x, y, { waterLevel: 176.3, lat: spawn[1], models: sizes });
  const [ox, oz] = frame.tileOrigin(x, y);
  return { x, y, ox, oz, t, map: fromBaked(raw, S), place: placementFromTile(t, x, y, ox, oz, S) };
}

test('headings land on Unreal yaw, and a mirrored house flips X', () => {
  assert.equal(headingToYaw(0), 0); // south, model +Y
  assert.equal(headingToYaw(Math.PI / 2), -90); // east, model +X
  assert.equal(headingToYaw(Math.PI), -180); // north
  assert.equal(headingToYaw(-Math.PI / 2), 90); // west
  assert.equal(headingToYaw(Math.PI * 1.5), 90); // a parked car turned an extra half turn
  assert.equal(headingToYaw(Math.PI * 2), 0);
  assert.deepEqual(modelScale([1.2, 1, 1.4], false), [1.2, 1.4, 1]);
  assert.deepEqual(modelScale([1.2, 1, 1.4], true), [-1.2, 1.4, 1]);
  assert.deepEqual(gltfToUnrealCm(1, 2, 3), [100, 300, 200]);
  assert.deepEqual(manifestSizeCm([2.14, 1.45, 4.87]), [214, 487, 145]);
});

test('a car keeps across, along and up, and its wheels stay named', () => {
  const sedan = manifest.models.find((m) => m.name === 'sedan');
  const part = partsFromGlb(sedan, fs.readFileSync(new URL('../public/models/sedan.glb', import.meta.url)));
  const [wide, high, long] = sedan.size.map((v) => Math.round(v * 100));
  assert.deepEqual(part.size, [wide, long, high]);
  assert.ok(long > 450 && wide > 180 && wide < 230 && high > 130 && high < 160, `centimetres ${part.size}`);
  for (const name of ['body', 'wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR']) assert.equal(part.nodes[name].length, 3, name);
  assert.ok(part.nodes.wheel_FL[2] > 20 && part.nodes.wheel_FL[2] < 80, `axle height ${part.nodes.wheel_FL[2]}`);
  const man = partsFromGlb(manifest.models.find((m) => m.name === 'man'), fs.readFileSync(new URL('../public/models/man.glb', import.meta.url)));
  assert.ok(man.size[1] < man.size[2], 'a person is taller than they are deep');
  assert.ok(man.nodes.head && man.nodes.thigh_L && man.nodes.shin_L);
});

test('the harbor tile keeps the lake to the east, in metres inside the glb', () => {
  const { t, place } = built('4195/6045');
  assert.ok(t.water.idx.length > 0, 'this tile meets Lake Michigan');
  let maxX = -Infinity;
  for (let i = 0; i < t.water.pos.length; i += 3) maxX = Math.max(maxX, t.water.pos[i]);
  assert.ok(Math.abs(maxX - S) < 1, `the lake reaches the east edge at x ${maxX}, tile is ${S}`);
  const file = glb(meshesFromTile(t, S));
  assert.deepEqual(checkGlb(file, place.size), []);
  const doc = glbDocument(file);
  const terrain = doc.nodes.find((node) => node.name === 'terrain');
  const pos = doc.accessors[doc.meshes[terrain.mesh].primitives[0].attributes.POSITION];
  assert.ok(pos.max[0] > 1000 && pos.max[0] < 2000 && pos.max[2] > 1000, `terrain max ${pos.max}`);
  assert.ok(doc.nodes.some((node) => node.name === 'water'));
});

test('a downtown tile is already in the units the Windows traffic code reads', () => {
  const { place } = built('4195/6046');
  const city = { city: 'Kenosha, Wisconsin', lon: spawn[0], lat: spawn[1], tiles: ['4195_6046'], tileSize: place.size, waterLevel: 17630, spawn: [0, 0, 18000], groundPixels: 64 };
  assert.deepEqual(checkCity(city), []);
  assert.deepEqual(checkTile(place, city), [], checkTile(place, city).slice(0, 8).join('\n'));
  assert.equal(place.origin[2], 0);
  assert.ok(place.models.length > 50 && place.roads.length > 20);
  assert.ok(place.models.some((m) => m.scale[0] < 0), 'an L-shaped lot mirrors the house');
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const r of place.roads) for (const [x, y] of r.line) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  assert.ok(Math.max(maxX - minX, maxY - minY) > place.size * 0.5, 'roads cross the tile in centimetres, not metres');
  assert.ok(place.models.some((m) => m.at[2] > 1000), 'ground height is centimetres');
  assert.ok(place.roads.some((r) => r.control.some((v) => v > 0)), 'a junction has a signal or a stop');
  const metres = structuredClone(place);
  metres.roads[0].width /= 100;
  assert.ok(checkTile(metres, city).some((e) => e.includes('width')));
  const scalar = structuredClone(place);
  scalar.roads[0].control = 1;
  assert.ok(checkTile(scalar, city).some((e) => e.includes('control')));
});

test('ground pictures keep their size, and a short bake is accepted or refused as a whole', () => {
  const { t, place } = built('4195/6046');
  const [rgb, kind] = rasterize([t.areas, t.pave], S, 16);
  assert.equal(rgb.length, 16 * 16 * 3);
  assert.equal(kind.length, 16 * 16);
  const px = 16, tileSize = place.size;
  const city = { city: 'Kenosha, Wisconsin', lon: spawn[0], lat: spawn[1], tiles: [`${place.tile[0]}_${place.tile[1]}`], tileSize, waterLevel: 17630, spawn: [0, 0, 18000], groundPixels: px };
  const quad = (scale) => {
    const pos = new Float32Array([0, 1, 0, scale, 1, 0, scale, 1, scale, 0, 1, scale]);
    const nor = new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]);
    const idx = new Uint32Array([0, 1, 2, 0, 2, 3]);
    return glb([{ name: 'terrain', material: 'M_Ground', pos, nor, idx }]);
  };
  assert.deepEqual(checkGlb(quad(S), tileSize), []);
  assert.ok(checkGlb(quad(S * 100), tileSize).some((e) => e.includes('centimetres') || e.includes('spans')));
  assert.deepEqual(checkPictures(writePng(px, px, rgb, 3), writePng(px, px, kind, 1), px), []);
  const sedan = manifest.models.find((m) => m.name === 'sedan');
  const parts = { sedan: partsFromGlb(sedan, fs.readFileSync(new URL('../public/models/sedan.glb', import.meta.url))) };
  assert.deepEqual(checkParts(parts), []);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'earth-unreal-'));
  const id = city.tiles[0];
  fs.writeFileSync(path.join(dir, 'city.json'), JSON.stringify(city));
  fs.writeFileSync(path.join(dir, 'parts.json'), JSON.stringify(parts));
  fs.writeFileSync(path.join(dir, `${id}.json`), JSON.stringify(place));
  fs.writeFileSync(path.join(dir, `${id}.glb`), quad(S));
  fs.writeFileSync(path.join(dir, `${id}_ground.png`), writePng(px, px, rgb, 3));
  fs.writeFileSync(path.join(dir, `${id}_kind.png`), writePng(px, px, kind, 1));
  assert.deepEqual(checkExport(dir), [], checkExport(dir).join('\n'));
  const bad = JSON.parse(fs.readFileSync(path.join(dir, 'city.json')));
  bad.tileSize = S;
  fs.writeFileSync(path.join(dir, 'city.json'), JSON.stringify(bad));
  assert.ok(checkExport(dir).some((e) => e.includes('tileSize')));
  fs.rmSync(dir, { recursive: true });
});

test('a tile also comes as light meshes for the far view, facing outward', () => {
  const { t } = built('4195/6046'), { far, leaves } = farMeshes(t, t, S, { normals, solid });
  assert.deepEqual(checkGlb(glb(far), built('4195/6046').place.size), []);
  assert.deepEqual(far.map((m) => m.name), ['terrain', 'water', 'buildings', 'conifers']);
  assert.equal(leaves.length, 1);
  assert.ok(far.concat(leaves).every((m) => m.idx.every((i) => i < m.pos.length / 3)), 'an index points past the last corner');
  // The top of the ground looks up; a tree's corners look away from its middle.
  assert.ok(far[0].nor[1] > 0.5);
  const { pos, nor, idx } = leaves[0], at = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], [a, b, c] = [idx[0], idx[1], idx[2]].map(at);
  const u = b.map((v, k) => v - a[k]), v = c.map((q, k) => q - a[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  assert.ok(n[0] * nor[idx[1] * 3] + n[1] * -0.35 + n[2] * nor[idx[1] * 3 + 2] > 0);
});

test('sports fields, barns and houses get what normally stands there, never on a street or in a house', () => {
  const box = (x, z, w, d) => [x, z, x + w, z, x + w, z + d, x, z + d], arc = [100, 100]; for (let i = 0; i <= 8; i++) arc.push(100 + 90 * Math.cos(i * Math.PI / 16), 100 + 90 * Math.sin(i * Math.PI / 16));
  const f = { objects: [], roads: [{ cls: 'residential', pts: [300, 600, 900, 600], raw: [0, 0, 1, 1], level: 0 }], areas: [{ kind: 'pitch', rings: [arc] }, { kind: 'pitch', rings: [box(300, 100, 23.8, 11)] }, { kind: 'pitch', rings: [box(500, 100, 100, 60)] }, { kind: 'playground', rings: [box(700, 100, 25, 20)] }],
    buildings: [...Array.from({ length: 20 }, (_, i) => ({ kind: 'house', ring: box(320 + i * 28, 570, 12, 10) })), ...Array.from({ length: 8 }, (_, i) => ({ kind: 'barn', ring: box(200 + i * 80, 900, 24, 12) }))] };
  const list = extras(f, [], S, 5), of = (k) => list.filter((o) => o.kind === k);
  const [stop] = of('backstop'); assert.equal(of('backstop').length, 1); assert.ok(Math.hypot(stop.x - 100, stop.z - 100) < 5 && Math.sin(stop.a) > 0.6 && Math.cos(stop.a) > 0.6, 'the backstop stands at home plate and looks into the field');
  assert.equal(of('tennis_net').length, 1); assert.ok(of('chain_fence').length > 20);
  const goals = of('soccer_goal'); assert.equal(goals.length, 2); for (const g of goals) assert.ok(Math.sin(g.a) * (550 - g.x) > 0, 'a goal looks away from the field');
  assert.equal(of('playground_set').length, 1); assert.ok(of('silo').length + of('grain_bin').length > 2);
  const units = of('ac_unit'); assert.ok(units.length > 8); for (const u of units) assert.ok(u.z < 581 && !f.buildings.some((b) => inside(u.x, u.z, b.ring)));
  for (const o of list) assert.ok(Math.abs(o.z - 600) > 3 || o.x < 300 || o.x > 900, `${o.kind} stands on the street`);
});

test('the Wind Point lighthouse stands on its real spot and looks at the lake', () => {
  const [m, more] = landmarks(4198, 6033, S); assert.equal(more, undefined); assert.equal(m.name, 'wind_point_light');
  assert.ok(Math.abs(Math.sin(m.a) - 1) < 1e-9, 'its front looks east'); assert.ok(m.x > 0 && m.x < S && m.z > 0 && m.z < S);
  assert.deepEqual(landmarks(4195, 6046, S), []);
});

test('a street just over the border still paints its edge, lines and sidewalk here, and nothing stands on it', () => {
  const Q = 16384, k = Q / S, street = (z) => ({ cls: 'primary', name: '', oneway: 0, speed: 0, level: 0, pts: [100, z, 900, z], raw: [100 * k, z * k, 900 * k, z * k].map(Math.round) });
  const town = Array(200).fill({}), maps = (dx, dy) => (dx || dy > 0 ? null : { buildings: town, roads: dy ? [street(S - 1)] : [] });
  const around = roadsAround(maps, S), px = 1024, empty = { pos: new Float32Array(), col: new Uint8Array(), idx: new Uint32Array() };
  assert.equal(around.length, 1); assert.ok(Math.abs(around[0].pts[1] + 1) < 1e-6 && !around[0].own);
  const kind = rasterize([borderPaint(around)], S, px)[1], at = (x, z) => kind[Math.floor(z / S * px) * px + Math.floor(x / S * px)];
  assert.ok(at(500, 1) > 200, 'no asphalt at the border'); assert.equal(at(500, 40), 0, 'the band reaches too far in');
  assert.ok(borderMarks(around, empty, S).idx.length > 0);
  const blocked = onNeighbour(around, S); assert.ok(blocked(500, 1)); assert.ok(!blocked(500, 14)); assert.ok(!blocked(950, 1));
});

test('the country beyond the map starts at the height of its edge and leaves the map itself open', () => {
  const height = (x) => (x > S * 1.5 ? 174 : 200 + x / 1000), { land, water } = beyond([0, 0], [[0, 0], [1, 0]], height, 176.3, S);
  const at = (m, i) => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]];
  for (const m of [land, water]) for (let t = 0; t < m.idx.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at(m, m.idx[t + k])), x = (a[0] + b[0] + c[0]) / 3, z = (a[2] + b[2] + c[2]) / 3;
    assert.ok(x < 0 || x > 2 * S || z < 0 || z > S, 'a triangle lies on the map');
    assert.ok((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0, 'a triangle looks down');
  }
  for (let i = 0; i < land.pos.length / 3; i++) { const [x, y, z] = at(land, i); if (x === 0 && z >= 0 && z <= S) assert.ok(Math.abs(y - 200) < 0.01); }
  for (let i = 0; i < water.pos.length / 3; i++) assert.ok(at(water, i)[0] > S, 'the lake reaches inland');
});

test('a map in the shape of an L is filled up by the land beyond, without a step at the border', () => {
  const { land } = beyond([0, 0], [[0, 0], [0, 1], [1, 1]], (x, z) => 200 + x / 100 + z / 200, 176.3, S); let inCorner = 0;
  for (let t = 0; t < land.idx.length; t += 3) {
    const v = [0, 1, 2].map((k) => land.idx[t + k] * 3), x = v.reduce((a, i) => a + land.pos[i] / 3, 0), z = v.reduce((a, i) => a + land.pos[i + 2] / 3, 0);
    assert.ok(x < 0 || z < 0 || x > 2 * S || z > 2 * S || (x > S && z < S), 'a triangle lies on the map');
    if (x > S && x < 2 * S && z > 0 && z < S) inCorner++;
  }
  assert.equal(inCorner, 32 * 32 * 2);
  for (let i = 0; i < land.pos.length; i += 3) { const [x, y, z] = land.pos.slice(i, i + 3); if ((Math.abs(x - S) < 0.01 && z >= 0 && z <= S) || (Math.abs(z - S) < 0.01 && x >= S && x <= 2 * S)) assert.ok(Math.abs(y - (200 + x / 100 + z / 200)) < 0.01, `${x} ${y} ${z}`); }
});

test('animals live where they would, the same ones on every export', () => {
  const { t, map } = built('4195/6046'), homes = animals(map, t, S, 7, 176.3);
  assert.deepEqual(animals(built('4195/6046').map, t, S, 7, 176.3), homes);
  assert.ok(homes.length > 5, 'downtown by the harbor has birds and squirrels');
  for (const h of homes) assert.ok(MIDWEST.includes(h.kind) && h.r > 1 && h.n > 0 && h.x > 0 && h.x < S && h.z > 0 && h.z < S, JSON.stringify(h));
  assert.ok(!homes.some((h) => /deer|cow|horse/.test(h.kind)), 'no farm animals downtown');
  assert.ok(homes.every((h) => h.kind !== 'mallard' || h.level > 0), 'ducks know how high the water is');
  assert.deepEqual(animals(map, t, S, 7, 176.3, []), [], 'a region without a list has none');
});
