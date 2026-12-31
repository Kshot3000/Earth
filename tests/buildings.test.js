import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KIND, FITS, ringArea, inside, rectangles, addBuilding, foundation, fitModel } from '../src/worker/buildings.js';

// A recording mesh: buildings.js only calls v/tri/face/box/tube and reads n.
const mesh = () => {
  const m = { n: 0, verts: [], tris: [], faces: [], boxes: [], tubes: [] };
  m.v = (x, y, z, nx, ny, nz, u, v, info, col) => { m.verts.push({ x, y, z, nx, ny, nz, u, v, info, col }); return m.n++; };
  m.tri = (a, b, c) => m.tris.push([a, b, c]);
  m.face = (pts, info, col, uv) => m.faces.push({ pts, info, col, uv });
  m.box = (...a) => m.boxes.push(a);
  m.tube = (...a) => m.tubes.push(a);
  return m;
};
const rect = (x0, z0, x1, z1) => [x0, z0, x1, z0, x1, z1, x0, z1];
const flat = () => 0;
const road = [0, 1, 10, 4, 'Main']; // the street lies toward +z
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ~ ${b}`);

test('kind codes are the facade shader contract', () => {
  assert.deepEqual(KIND, { house: 0, garage: 1, apartment: 2, retail: 3, civic: 4, industrial: 5, church: 6, school: 7, barn: 8, canopy: 9, lighthouse: 10 });
});

test('ringArea signs by winding, inside is a plain ray cast', () => {
  assert.equal(ringArea(rect(0, 0, 10, 8)), 80);
  assert.equal(ringArea([0, 0, 0, 8, 10, 8, 10, 0]), -80);
  assert.equal(inside(5, 4, rect(0, 0, 10, 8)), true);
  assert.equal(inside(15, 4, rect(0, 0, 10, 8)), false);
  assert.equal(inside(-1, 4, rect(0, 0, 10, 8)), false);
  const L = [0, 0, 12, 0, 12, 6, 6, 6, 6, 12, 0, 12];
  assert.equal(inside(3, 9, L), true);
  assert.equal(inside(9, 9, L), false); // the missing corner
});

test('rectangles covers a rectangle and an L exactly, rotated or not', () => {
  const one = rectangles(rect(0, 0, 12, 8));
  assert.equal(one.cover, 1);
  assert.equal(one.rects.length, 1);
  near(one.rects[0][2] - one.rects[0][0], 12, 1e-9);
  near(one.rects[0][3] - one.rects[0][1], 8, 1e-9);
  const L = rectangles([0, 0, 12, 0, 12, 6, 6, 6, 6, 12, 0, 12]);
  assert.equal(L.cover, 1);
  assert.equal(L.rects.length, 2);
  const c = Math.cos(0.5), s = Math.sin(0.5);
  const rot = rect(0, 0, 12, 8).reduce((a, v, i, arr) => (i % 2 ? a : [...a, v * c - arr[i + 1] * s, v * s + arr[i + 1] * c]), []);
  const R = rectangles(rot);
  assert.equal(R.cover, 1);
  near(R.c, c, 1e-9); near(R.s, s, 1e-9);
});

test('rectangles gives up (cover 0) on a shape no rectangle fits', () => {
  const tri = rectangles([0, 0, 10, 0, 5, 8]);
  assert.equal(tri.cover, 0); // below the 0.82 gate, so addBuilding keeps it flat
});

test('a house: walls, front marked +0.5, door on the street wall, porch ring', () => {
  const m = mesh();
  const out = addBuilding(m, { ring: rect(-5, -4, 5, 4), kind: 'house' }, flat, road, 1);
  assert.equal(out.base, -0.4);
  assert.equal(out.top, 3.1); // floor 0.35 + one 2.75 storey
  assert.equal(out.area, 80);
  assert.deepEqual([out.cx, out.cz], [0, 0]);
  assert.equal(out.door.z, 4);
  assert.deepEqual([out.door.nx, out.door.nz, out.door.l], [0, 1, 10]);
  const wallInfo = m.verts.filter((_, i) => i % 4 === 0).map((v) => v.info);
  assert.deepEqual(wallInfo.map((i) => i[0]), [0, 0, 0.5, 0]); // only the front wall is +0.5
  assert.deepEqual(wallInfo.map((i) => i[2]), [10, 8, 10, 8]); // wall lengths for the shader
  near(wallInfo[0][3], 1.0275); // floors + floor height / 100
  assert.ok(out.porch && out.porch.length === 8);
  assert.ok(m.faces.length > 0); // pitched roof faces
});

test('house storeys follow mapped height, and the seed is deterministic', () => {
  const tall = addBuilding(mesh(), { ring: rect(-5, -4, 5, 4), kind: 'house', h: 6 }, flat, road, 1);
  assert.equal(tall.top, 0.35 + 2 * 2.75);
  const a = mesh(), b = mesh();
  const oa = addBuilding(a, { ring: rect(-5, -4, 5, 4), kind: 'house' }, flat, road, 42);
  const ob = addBuilding(b, { ring: rect(-5, -4, 5, 4), kind: 'house' }, flat, road, 42);
  assert.equal(oa.seed, ob.seed);
  assert.equal(JSON.stringify(a.verts), JSON.stringify(b.verts));
  assert.equal(JSON.stringify(a.faces), JSON.stringify(b.faces));
});

test('no road means no front and no door', () => {
  const m = mesh();
  const out = addBuilding(m, { ring: rect(-5, -4, 5, 4), kind: 'house' }, flat, null, 1);
  assert.equal(out.door, null);
  assert.equal(out.porch, null);
  assert.ok(m.verts.every((v) => v.info[0] === 0));
});

test('flat-roof kinds: parapet, cap bands, roof units, awning', () => {
  const m = mesh();
  const retail = addBuilding(m, { ring: rect(-10, -6, 10, 6), kind: 'retail', h: 5 }, flat, road, 7);
  assert.equal(retail.top, 5.05);
  const wallTop = Math.max(...m.verts.slice(0, 16).map((v) => v.y));
  near(wallTop, 5.75); // top + 0.7 parapet
  assert.equal(m.verts.at(-1).info[0], 20); // FLAT roof code
  assert.equal(m.faces.length, 14); // 12 cap-band faces + 2 awning faces
  assert.ok(m.faces.every((f) => f.info[0] === 23)); // PLAIN
  const ind = mesh();
  const out = addBuilding(ind, { ring: rect(-20, -15, 20, 15), kind: 'industrial' }, flat, road, 7);
  assert.equal(out.top, 7.55); // default 7.5 m shed
  assert.ok(ind.boxes.length >= 1); // roof units on a big flat roof
  assert.ok(ind.boxes.every((b) => b[8][0] === 22)); // METAL
});

test('canopy floats on posts; an upper part (min) starts at its floor', () => {
  const m = mesh();
  const can = addBuilding(m, { ring: rect(-8, -5, 8, 5), kind: 'canopy' }, flat, road, 7);
  assert.equal(can.top, 5.05);
  assert.equal(m.boxes.length, 4); // four posts
  assert.ok(m.verts.every((v) => v.info[0] === 23)); // no facade shader on a canopy
  const up = mesh();
  addBuilding(up, { ring: rect(-5, -4, 5, 4), kind: 'retail', h: 5, min: 5 }, flat, road, 7);
  near(Math.min(...up.verts.map((v) => v.y)), 5.05); // floor + min
});

test('slope: base below the lowest corner, floor above the highest', () => {
  const out = addBuilding(mesh(), { ring: rect(-5, -4, 5, 4), kind: 'retail', h: 5 }, (x) => x * 0.1, road, 7);
  near(out.base, -0.9); // lo -0.5, sunk 0.4
  near(out.top, 5.55); // hi 0.5 + 0.05 + 5
});

test('church gets a tower, barn a metal roof, garage a low pitch', () => {
  const ch = mesh();
  const church = addBuilding(ch, { ring: rect(-6, -10, 6, 10), kind: 'church' }, flat, road, 7);
  assert.equal(church.top, 6.35); // max(5, 9 * 0.7) over floor 0.05
  assert.equal(ch.boxes.length, 1); // the tower
  assert.equal(ch.boxes[0][8][0], KIND.church);
  const ba = mesh();
  addBuilding(ba, { ring: rect(-8, -6, 8, 6), kind: 'barn', h: 8 }, flat, road, 7);
  assert.ok(ba.faces.some((f) => f.info[0] === 22)); // METAL roof
  const ga = mesh();
  const garage = addBuilding(ga, { ring: rect(-3, -3, 3, 3), kind: 'garage' }, flat, road, 7);
  assert.equal(garage.top, 2.65);
  assert.ok(ga.faces.some((f) => f.info[0] === 21)); // SHINGLE roof
});

test('lighthouse: built-in pier light, or a delivered model when one fits', () => {
  const m = mesh();
  const built = addBuilding(m, { ring: rect(-2, -2, 2, 2), kind: 'lighthouse', h: 20 }, flat, null, 7);
  assert.equal(built.top, 15);
  assert.equal(m.tubes.length, 9);
  assert.ok(m.tubes.some((t) => t[6][0] === 24)); // LAMP glass
  const fixed = addBuilding(mesh(), { ring: rect(-2, -2, 2, 2), kind: 'lighthouse', h: 20 }, flat, null, 7, { lighthouse: 1 });
  assert.equal(fixed.top, 17);
  assert.deepEqual([fixed.model.name, fixed.model.x, fixed.model.h], ['lighthouse', 3, Math.PI / 2]);
  const pier = addBuilding(mesh(), { ring: rect(-2, -2, 2, 2), kind: 'lighthouse', h: 10 }, flat, null, 7, { pier_light: 1 });
  assert.equal(pier.model.name, 'pier_light');
  assert.equal(pier.top, 15);
});

test('foundation only when the slope leaves a real gap, inset 0.4 m', () => {
  const m = mesh();
  foundation(m, rect(-5, -4, 5, 4), { y: 1, low: 0 });
  assert.equal(m.faces.length, 4);
  assert.deepEqual(m.faces[0].pts, [[-4.6, -0.3, 3.6], [4.6, -0.3, 3.6], [4.6, 1.02, 3.6], [-4.6, 1.02, 3.6]]);
  const small = mesh(); foundation(small, rect(-5, -4, 5, 4), { y: 1, low: 0.98 });
  assert.equal(small.faces.length, 0);
  const none = mesh(); foundation(none, rect(-5, -4, 5, 4), { y: 1 });
  assert.equal(none.faces.length, 0);
});

test('fitModel places an exact-size model facing the street', () => {
  const sizes = { bungalow: [10, 4, 8] };
  const fit = fitModel({ ring: rect(-5, -4, 5, 4), kind: 'house', h: 4 }, flat, road, 1, sizes);
  assert.equal(fit.name, 'bungalow');
  assert.deepEqual([fit.x, fit.y, fit.z, fit.h], [0, 0, 0, 0]);
  assert.deepEqual(fit.s, [1, 1, 1]);
  assert.equal(fitModel({ ring: rect(-5, -4, 5, 4), kind: 'house', h: 4 }, flat, null, 1, sizes), null); // no street
  assert.equal(fitModel({ ring: rect(-5, -4, 5, 4), kind: 'house', h: 4 }, (x) => x * 0.5, road, 1, sizes), null); // too steep
  assert.equal(fitModel({ ring: rect(-5, -4, 5, 4), kind: 'house', h: 4 }, flat, road, 999, sizes), null); // SHARE gate
  assert.equal(fitModel({ ring: rect(-5, -4, 5, 4), kind: 'house', h: 4 }, flat, road, 1, { bungalow: [20, 4, 16] }), null); // stretch
  assert.equal(fitModel({ ring: rect(-5, -4, 5, 4), kind: 'house', h: 9 }, flat, road, 1, sizes), null); // height band
  assert.equal(fitModel({ ring: rect(-5, -4, 5, 4), kind: 'retail', h: 4 }, flat, road, 1, sizes), null); // wrong kind
});

test('fitModel prefers the L-shaped model on an L-shaped lot, mirrored to match', () => {
  const L = [-6, -6, 6, -6, 6, 0, 0, 0, 0, 6, -6, 6];
  const fit = fitModel({ ring: L, kind: 'house', h: 4 }, flat, road, 1, { house_l_ranch: [12, 4, 12], bungalow: [12, 4, 12] });
  assert.equal(fit.name, 'house_l_ranch');
  assert.equal(fit.wing, true);
  assert.equal(fit.mirror, true);
  assert.deepEqual(fit.yard, [4.3, 7.6, 1]);
});

test('every FITS entry names real kinds and sane limits', () => {
  assert.ok(Object.keys(FITS).length >= 40);
  for (const [name, f] of Object.entries(FITS)) {
    assert.ok(f.kinds.length > 0, name);
    for (const k of f.kinds) assert.ok(k in KIND, `${name}: ${k}`);
    if (f.h) assert.ok(f.h[0] < f.h[1], name);
    if (f.lo) assert.ok(f.lo < 1 && f.hi > 1, name);
    if (f.fill) assert.ok(f.fill > 0.5 && f.fill <= 1, name);
  }
});
