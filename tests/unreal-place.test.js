import test from 'node:test';
import assert from 'node:assert/strict';
import { LANDMARKS, landmarks } from '../tools/unreal/landmarks.mjs';
import { boulders } from '../tools/unreal/shore.mjs';
import { tightBox, obstacles, extras } from '../tools/unreal/extras.mjs';
import { MIDWEST, animals } from '../tools/unreal/animals.mjs';
import { farMeshes } from '../tools/unreal/far.mjs';
import { lonLatToTile } from '../src/geo.js';
import { N } from '../src/worker/dem.js';

// The placement helpers behind the Unreal export: landmarks at their real
// place, boulders along stone shores, rule-placed extras, animal homes and
// the far tile meshes. All pure functions of map-shaped inputs, so they pin
// down exactly here; the export itself is covered elsewhere.

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test('landmarks: Wind Point light lands on its own tile only, heading converted', () => {
  assert.equal(LANDMARKS.length, 1);
  const [lon, lat] = LANDMARKS[0].at;
  const [tx, ty] = lonLatToTile(lon, lat).map(Math.floor);
  const [m] = landmarks(tx, ty, 2000);
  assert.equal(m.name, 'wind_point_light');
  assert.equal(m.clear, 20);
  assert.ok(m.x >= 0 && m.x < 2000 && m.z >= 0 && m.z < 2000);
  assert.ok(near(m.a, Math.PI / 2)); // front 90 (east) in browser heading
  assert.deepEqual(landmarks(tx + 1, ty, 2000), []);
  assert.deepEqual(landmarks(tx, ty + 1, 2000), []);
});

test('landmarks: a custom list scales by tile size and converts front', () => {
  const at = [0, 0], [px, py] = lonLatToTile(...at);
  const list = [{ name: 'x', at, front: 0, clear: 5 }, { name: 'y', at, front: 180, clear: 1 }];
  const out = landmarks(Math.floor(px), Math.floor(py), 100, list);
  assert.equal(out.length, 2);
  assert.ok(near(out[0].x, (px % 1) * 100) && near(out[0].z, (py % 1) * 100));
  assert.ok(near(out[0].a, Math.PI)); // front north
  assert.ok(near(out[1].a, 0)); // front south
});

test('tightBox: axis-aligned and rotated rectangles fill their box', () => {
  const r = tightBox([0, 0, 30, 0, 30, 10, 0, 10]);
  assert.deepEqual([r.x, r.z, r.c, r.s, r.l, r.w, r.fill], [15, 5, 1, 0, 30, 10, 1]);
  const rot = tightBox([0, 0, 30, 40, 22, 46, -8, 6]); // 50 by 10, long side (0.6, 0.8)
  assert.ok(near(rot.x, 11) && near(rot.z, 23) && near(rot.c, 0.6) && near(rot.s, 0.8));
  assert.ok(near(rot.l, 50) && near(rot.w, 10) && near(rot.fill, 1));
});

test('tightBox: triangle fills half its hypotenuse box; degenerate ring is null', () => {
  const t = tightBox([0, 0, 10, 0, 0, 10]);
  assert.ok(near(t.l, Math.SQRT2 * 10) && near(t.w, Math.SQRT2 * 5) && near(t.fill, 0.5, 1e-12));
  assert.equal(tightBox([5, 5, 5, 5]), null);
});

test('obstacles: buildings, parking and roads block; park and open ground do not', () => {
  const f = {
    buildings: [{ kind: 'house', ring: [100, 100, 120, 100, 120, 120, 100, 120] }],
    areas: [
      { kind: 'parking', rings: [[200, 200, 240, 200, 240, 240, 200, 240]] },
      { kind: 'park', rings: [[300, 300, 340, 300, 340, 340, 300, 340]] },
    ],
    roads: [{ cls: 'residential', width: 8.8, pts: [0, 500, 1000, 500] }],
  };
  const free = obstacles(f, 1000);
  assert.equal(free(500, 100, 1), true);
  assert.equal(free(110, 110, 1), false); // inside the house
  assert.equal(free(125, 110, 1), true); // 5 m clear of its wall
  assert.equal(free(125, 110, 8), false); // but not 8 m clear
  assert.equal(free(125, 110, 8, f.buildings[0].ring), true); // own building exempt
  assert.equal(free(220, 220, 1), false); // parking
  assert.equal(free(320, 320, 1), true); // park is not an obstacle
  assert.equal(free(500, 500, 1), false); // road centre
  assert.equal(free(500, 510, 1), true); // past half width 4.4 + room
  assert.equal(free(0.5, 500, 1), false); // tile edge
  assert.equal(free(999, 100, 1), true);
});

test('boulders: rows along a water edge, deterministic, none without water', () => {
  const rocks = [[100, 100, 300, 100, 300, 130, 100, 130]];
  const waters = [{ level: 5, rings: [[0, 130, 400, 130, 400, 400, 0, 400]] }];
  const b = boulders(rocks, waters, () => 10, 1000, 42);
  assert.ok(b.length > 100);
  assert.deepEqual(b, boulders(rocks, waters, () => 10, 1000, 42));
  assert.notDeepEqual(b, boulders(rocks, waters, () => 10, 1000, 43));
  for (const o of b) {
    assert.ok(['boulder', 'boulder_2', 'boulder_3'].includes(o.kind));
    assert.ok(o.x >= 0 && o.x < 1000 && o.z >= 0 && o.z < 1000);
    assert.ok(o.scale >= 0.8 && o.scale <= 1.5);
    assert.ok(o.y === 9.3 || near(o.y, 9.75)); // ground 10 sunk 0.7 (water row) or 0.25
  }
  assert.deepEqual(boulders(rocks, [], () => 10, 1000, 42), []);
  // Water with a hole over the shore counts as dry there.
  const holed = [{ level: 5, rings: [[0, 130, 400, 130, 400, 400, 0, 400], [0, 130, 400, 130, 400, 200, 0, 200]] }];
  assert.deepEqual(boulders(rocks, holed, () => 10, 1000, 42), []);
});

const tile = () => ({ buildings: [], areas: [], roads: [], objects: [] });

test('extras: soccer pitch gets two goals facing in, basketball court two hoops', () => {
  const f = tile(); f.areas = [{ kind: 'pitch', rings: [[100, 100, 200, 100, 200, 160, 100, 160]] }];
  assert.deepEqual(extras(f, [], 1000, 7), [
    { kind: 'soccer_goal', x: 197, z: 130, a: -Math.PI / 2 },
    { kind: 'soccer_goal', x: 103, z: 130, a: Math.PI / 2 },
  ]);
  const g = tile(); g.areas = [{ kind: 'pitch', rings: [[100, 100, 128, 100, 128, 116, 100, 116]] }];
  const hoops = extras(g, [], 1000, 7);
  assert.deepEqual(hoops.map((o) => [o.kind, o.x, o.z]), [['basketball_hoop', 127.4, 108], ['basketball_hoop', 100.6, 108]]);
});

test('extras: tennis court gets a net and a fence with a gap; empty tile gets nothing', () => {
  const f = tile(); f.areas = [{ kind: 'pitch', rings: [[100, 100, 124, 100, 124, 111, 100, 111]] }];
  const out = extras(f, [], 1000, 7);
  const nets = out.filter((o) => o.kind === 'tennis_net');
  assert.equal(nets.length, 1);
  assert.deepEqual([nets[0].x, nets[0].z], [112, 105.5]);
  assert.ok(out.filter((o) => o.kind === 'chain_fence').length > 20);
  assert.deepEqual(extras(tile(), [], 1000, 7), []);
});

test('extras: playground set with tables and a bin; utility boxes along a residential street', () => {
  const f = tile(); f.areas = [{ kind: 'playground', rings: [[100, 100, 140, 100, 140, 130, 100, 130]] }];
  assert.deepEqual(extras(f, [], 1000, 7).map((o) => o.kind).sort(),
    ['picnic_table', 'picnic_table', 'playground_set', 'trash_can']);
  const g = tile(); g.roads = [{ cls: 'residential', pts: [50, 500, 950, 500], raw: [0, 0, 1, 1] }];
  const boxes = extras(g, [], 1000, 7);
  assert.ok(boxes.length >= 4 && boxes.every((o) => o.kind === 'utility_box'));
  // Offset half width (4.4) + 5.2 from the centre line, facing the street.
  assert.ok(boxes.every((o) => near(Math.abs(o.z - 500), 9.6, 1e-9)));
  for (let i = 1; i < boxes.length; i++) assert.ok(boxes[i].x - boxes[i - 1].x >= 40);
});

test('animals: a pond gets geese on the bank and mallards on the water', () => {
  const f = { buildings: [], areas: [], roads: [] };
  const t = { waters: [{ level: 3, rings: [[200, 200, 500, 200, 500, 500, 200, 500]] }], trees: [] };
  const out = animals(f, t, 1000, 7, 0);
  assert.ok(out.some((o) => o.kind === 'goose') && out.some((o) => o.kind === 'mallard'));
  for (const o of out) {
    assert.ok(o.x > 0 && o.x < 1000 && o.z > 0 && o.z < 1000 && o.r > 0 && o.n >= 1);
    if (o.kind === 'mallard') assert.equal(o.level, 3);
    else assert.equal('level' in o, false);
  }
  assert.deepEqual(out, animals(f, t, 1000, 7, 0)); // seeded, deterministic
  // The live list filters kinds out; a tiny pond homes nothing.
  assert.ok(animals(f, t, 1000, 7, 0, ['goose']).every((o) => o.kind === 'goose'));
  const small = { waters: [{ level: 3, rings: [[200, 200, 220, 200, 220, 220, 200, 220]] }], trees: [] };
  assert.deepEqual(animals(f, small, 1000, 7, 0), []);
  assert.equal(MIDWEST.length, 12);
  assert.ok(MIDWEST.includes('gull') && MIDWEST.includes('cat'));
});

test('animals: squirrels home on trees, spaced apart', () => {
  const trees = [];
  for (let i = 0; i < 200; i++) trees.push(100 + (i % 20) * 40, 0, 100 + Math.floor(i / 20) * 40, 1, 0);
  const out = animals({ buildings: [], areas: [], roads: [] }, { waters: [], trees }, 1000, 7, 0);
  assert.ok(out.length > 0 && out.every((o) => o.kind === 'squirrel' && o.r === 5 && o.n >= 1 && o.n <= 2));
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++)
    assert.ok(Math.hypot(out[i].x - out[j].x, out[i].z - out[j].z) >= 45);
});

test('farMeshes: coarse ground with a skirt, water, buildings, conifers and leaves apart', () => {
  const pos = new Float32Array((N + 1) * (N + 1) * 3);
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const o = (j * (N + 1) + i) * 3; pos[o] = i * 10; pos[o + 1] = 5; pos[o + 2] = j * 10;
  }
  const t = {
    terrain: { pos },
    water: { pos: new Float32Array([0, 1, 0, 10, 1, 0, 0, 1, 10]), idx: new Uint32Array([0, 1, 2]) },
    trees: new Float32Array([100, 5, 100, 1, 0, 200, 5, 200, 1, 3, 300, 5, 300, 2, 9]),
  };
  const plain = { buildings: [{
    pos: new Float32Array([0, 0, 0, 10, 0, 0, 0, 10, 0, 20, 0, 0, 21, 0, 0, 20, 1, 0]),
    nor: new Float32Array(18), uv: new Float32Array(12),
    info: new Float32Array([23, 0, 0, 0, 23, 0, 0, 0, 23, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]),
    col: new Uint8Array(18).fill(9), idx: new Uint32Array([0, 1, 2, 3, 4, 5]),
  }] };
  const normals = (p) => new Float32Array(p.length).fill(0.5);
  const solid = (name, material, m) => ({ name, material, ...m });
  const { far, leaves } = farMeshes(t, plain, 1280, { normals, solid });
  assert.deepEqual(far.map((m) => [m.name, m.material]),
    [['terrain', 'M_Ground'], ['water', 'M_Water'], ['buildings', 'M_Facade'], ['conifers', 'M_Facade']]);
  const ground = far[0];
  assert.equal(ground.pos.length / 3, 65 * 65 + 4 * 64); // half-step grid plus skirt rim
  let minY = Infinity; for (let i = 1; i < ground.pos.length; i += 3) minY = Math.min(minY, ground.pos[i]);
  assert.equal(minY, -3); // 5 - 8 skirt
  assert.ok(ground.idx.every((i) => i < ground.pos.length / 3));
  assert.equal(far[2].idx.length, 6); // both triangles kept (plain one is large)
  // Kind 0 is leaves; kinds 3 and 9 (clamped to 3) are conifers, 6 verts each.
  assert.equal(far[3].pos.length / 3, 12);
  assert.deepEqual(leaves.map((m) => [m.name, m.pos.length / 3]), [['leaves', 6]]);
});

test('farMeshes: empty water, buildings and trees leave terrain alone; small plain trim drops', () => {
  const pos = new Float32Array((N + 1) * (N + 1) * 3);
  const t = { terrain: { pos }, water: { pos: new Float32Array(0), idx: new Uint32Array(0) }, trees: new Float32Array(0) };
  const normals = (p) => new Float32Array(p.length);
  const solid = (name, material, m) => ({ name, material, ...m });
  const empty = farMeshes(t, { buildings: [] }, 1280, { normals, solid });
  assert.deepEqual(empty.far.map((m) => m.name), ['terrain']);
  assert.deepEqual(empty.leaves, []);
  // A plain-wall triangle under 3 m2 is trim and drops out entirely.
  const plain = { buildings: [{
    pos: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), nor: new Float32Array(9),
    uv: new Float32Array(6), info: new Float32Array([23, 0, 0, 0, 23, 0, 0, 0, 23, 0, 0, 0]),
    col: new Uint8Array(9), idx: new Uint32Array([0, 1, 2]),
  }] };
  assert.deepEqual(farMeshes(t, plain, 1280, { normals, solid }).far.map((m) => m.name), ['terrain']);
});
