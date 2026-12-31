import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TREE, axisOf, carveWater, terrainMesh, waterMesh, buildFar, buildTile } from '../src/worker/tile.js';

const S = 1000, W = 131; // tile metres; DEM grid is (128+3) square
const grid = (h = 10) => new Float32Array(W * W).fill(h);
const rect = (x0, z0, x1, z1) => [x0, z0, x1, z0, x1, z1, x0, z1];
const empty = () => ({ areas: [], buildings: [], roads: [], objects: [], trees: [], places: [] });
const road = (pts, raw, cls = 'residential', extra = {}) => ({ pts, raw, cls, level: 0, oneway: 0, name: 'Main', speed: 8, ...extra });
const near = (a, b, eps = 1e-4) => assert.ok(Math.abs(a - b) < eps, `${a} ~ ${b}`);

test('tree kind codes and signal axis', () => {
  assert.deepEqual(TREE, { broad: 0, tall: 1, spruce: 2, pine: 3, palm: 4 });
  assert.equal(axisOf(1, 0), 1); assert.equal(axisOf(0, 1), 0);
  assert.equal(axisOf(1, 1), 0); assert.equal(axisOf(-2, 1), 1); // ties go north-south
});

test('carveWater sinks a lake to level-2.5 and skips other areas', () => {
  const g = grid(10);
  const areas = [{ kind: 'park', rings: [rect(0, 0, 100, 100)] }, { kind: 'water', rings: [rect(100, 100, 300, 300)] }];
  const out = carveWater(areas, g, S, null);
  assert.equal(out.length, 1); assert.equal(out[0], areas[1]);
  assert.equal(areas[1].level, 10);
  assert.equal(Math.min(...g), 7.5); assert.equal(Math.max(...g), 10);
});

test('carveWater: ocean is 0, nearby waterLevel snaps, far one does not', () => {
  let areas = [{ kind: 'ocean', rings: [rect(0, 0, 500, 500)] }];
  assert.equal(carveWater(areas, grid(10), S, 5)[0].level, 0);
  areas = [{ kind: 'water', rings: [rect(100, 100, 300, 300)] }];
  assert.equal(carveWater(areas, grid(10), S, 11)[0].level, 11);
  areas = [{ kind: 'water', rings: [rect(100, 100, 300, 300)] }];
  assert.equal(carveWater(areas, grid(10), S, 20)[0].level, 10);
});

test('carveWater leaves islands (holes) and tiny ponds still get a level', () => {
  const g = grid(10);
  const areas = [{ kind: 'water', rings: [rect(100, 100, 400, 400), rect(200, 200, 300, 300)] }];
  carveWater(areas, g, S, null);
  assert.equal(g[33 * W + 33], 10); // island centre untouched
  assert.equal(g[20 * W + 20], 7.5); // open water sunk
  const tiny = [{ kind: 'water', rings: [rect(500, 500, 501, 501)] }];
  assert.equal(carveWater(tiny, grid(7), S, null)[0].level, 7); // from ring heights
});

test('terrainMesh is a 129x129 grid with flat normals on flat ground', () => {
  const t = terrainMesh(grid(10), S);
  assert.equal(t.pos.length, 129 * 129 * 3);
  assert.equal(t.nor.length, 129 * 129 * 4);
  assert.equal(t.idx.length, 128 * 128 * 6);
  assert.deepEqual([...t.pos.slice(0, 3)], [0, 10, 0]);
  assert.deepEqual([...t.pos.slice(-3)], [1000, 10, 1000]);
  assert.deepEqual([...t.nor.slice(0, 4)], [0, 127, 0, 0]);
  assert.deepEqual([...t.idx.slice(0, 6)], [0, 129, 1, 1, 129, 130]);
});

test('terrainMesh normals tilt against a slope', () => {
  const g = new Float32Array(W * W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) g[j * W + i] = i; // rises toward +x
  const t = terrainMesh(g, S), o = 64 * 129 + 64;
  assert.equal(t.pos[o * 3 + 1], 65);
  assert.ok(t.nor[o * 4] < 0); assert.ok(t.nor[o * 4 + 1] > 0 && t.nor[o * 4 + 1] < 127);
  assert.equal(t.nor[o * 4 + 2], 0);
});

test('waterMesh triangulates at level and builds banks down to level-1.5', () => {
  const wm = waterMesh([{ level: 5, rings: [rect(100, 100, 300, 300)] }], () => 10, S);
  assert.equal(wm.pos.length, 12); // 4 corners
  for (let i = 1; i < wm.pos.length; i += 3) assert.equal(wm.pos[i], 5);
  assert.equal(wm.idx.length, 6);
  assert.ok(wm.bank.length > 0); assert.equal(wm.bankIdx.length % 3, 0);
  const ys = [...wm.bank].filter((_, i) => i % 3 === 1);
  near(Math.max(...ys), 10.02); near(Math.min(...ys), 3.5);
});

test('waterMesh skips banks on the tile edge and honours holes', () => {
  const edge = waterMesh([{ level: 5, rings: [rect(0, 0, 300, 300)] }], () => 10, S);
  const inner = waterMesh([{ level: 5, rings: [rect(100, 100, 400, 400)] }], () => 10, S);
  assert.ok(edge.bank.length < inner.bank.length);
  const holed = waterMesh([{ level: 5, rings: [rect(100, 100, 400, 400), rect(200, 200, 300, 300)] }], () => 3, S);
  assert.equal(holed.pos.length, 24); // outer + hole corners
  assert.ok(holed.idx.length > 6);
  near(holed.bank[1], 5.02); // bank top never below the water
});

test('buildFar paints base + areas, dry base is bare earth', () => {
  const f = { areas: [{ kind: 'park', rings: [rect(0, 0, 100, 100)] }, { kind: 'water', rings: [rect(100, 100, 300, 300)] }] };
  const far = buildFar(f, grid(10), S, null, false);
  assert.deepEqual(Object.keys(far).sort(), ['areas', 'terrain', 'water']);
  assert.deepEqual([...far.areas.col.slice(0, 4)], [92, 106, 62, 128]);
  assert.equal(far.water.pos.length, 12);
  const dry = buildFar({ areas: [] }, grid(10), S, null, true);
  assert.deepEqual([...dry.areas.col.slice(0, 4)], [186, 160, 122, 128]);
  assert.deepEqual([...dry.areas.pos], [0, 0, 0, 1000, 1000, 1000, 1000, 0]);
});

test('buildTile on an empty tile returns every layer, all empty', () => {
  const bt = buildTile(empty(), grid(10), S, 3, 4, {});
  assert.equal(bt.buildings.length, 16); // 4x4 blocks
  assert.equal(bt.solids.length, 0); assert.equal(bt.trees.length, 0);
  assert.equal(bt.lamps.length, 0); assert.equal(bt.edges.length, 0);
  assert.equal(bt.models.length, 0); assert.equal(bt.misc.length, 0);
  assert.equal(bt.marks, undefined); // only with opt.marks
  assert.equal(bt.areas.pos.length, 8); // base quad only
  assert.equal(bt.pave.pos.length, 0);
  assert.equal(buildTile(empty(), grid(10), S, 3, 4, { marks: true }).marks.pos.length, 0);
});

test('buildTile places a house, its porch solid, lamps, objects and in-bounds trees', () => {
  const f = empty();
  f.roads = [road([0, 500, 1000, 500], [0, 8192, 16384, 8192])];
  f.buildings = [{ ring: rect(480, 440, 500, 460), kind: 'house', h: 4 }];
  f.trees = [100, 100, 200, 200, -5, 100, 100, 1500]; // last two out of tile
  f.objects = [{ kind: 'lamp', x: 100, z: 490 }, { kind: 'bench', x: 120, z: 480 }, { kind: 'signal', x: 500, z: 500 }];
  const bt = buildTile(f, grid(10), S, 3, 4, {});
  assert.equal(bt.solids.length, 2); assert.equal(bt.solids[0].kind, 'house');
  assert.ok(bt.buildings.some((b) => b.pos.length > 0));
  assert.equal(bt.lamps.length, 5); near(bt.lamps[0], 100); near(bt.lamps[2], 490);
  assert.deepEqual(bt.misc.map((m) => m.kind), ['bench']); // lamp/signal are not misc
  const mapped = [...bt.trees].filter((_, i) => i % 5 === 0);
  assert.ok(mapped.includes(100) && mapped.includes(200));
  for (let i = 0; i < bt.trees.length; i += 5) {
    assert.ok(bt.trees[i] > 0 && bt.trees[i] < S && bt.trees[i + 2] > 0 && bt.trees[i + 2] < S);
    near(bt.trees[i + 1], 9.9); // sunk 0.1 into the ground
  }
  assert.equal(bt.edges.length, 1);
  assert.equal(bt.edges[0].a, '49152,73728'); assert.equal(bt.edges[0].b, '65536,73728'); // raw + tile*Q
  assert.equal(bt.edges[0].w, 8.8); assert.deepEqual(bt.edges[0].ctl, [0, 0]);
});

test('a four-way primary junction gets signals on both axes', () => {
  const cross = (clsA, clsB, objects = []) => {
    const f = empty();
    f.roads = [road([0, 500, 500, 500], [0, 8192, 8192, 8192], clsA), road([500, 500, 1000, 500], [8192, 8192, 16384, 8192], clsA),
      road([500, 0, 500, 500], [8192, 0, 8192, 8192], clsB), road([500, 500, 500, 1000], [8192, 8192, 8192, 16384], clsB)];
    f.objects = objects;
    return buildTile(f, grid(10), S, 3, 4, {});
  };
  let bt = cross('primary', 'primary', [{ kind: 'signal', x: 505, z: 505 }]);
  assert.equal(bt.signals.length, 28); // 4 approaches x 7
  assert.equal(bt.stops.length, 0);
  assert.deepEqual(bt.edges.map((e) => e.ctl), [[0, 1], [1, 0], [0, 1], [1, 0]]);
  const axes = [0, 1, 2, 3].map((i) => bt.signals[i * 7 + 5]).sort();
  assert.deepEqual(axes, [0, 0, 1, 1]);
  bt = cross('primary', 'primary'); // no mapped signal: inferred from road classes
  assert.equal(bt.signals.length, 28);
  bt = cross('primary', 'residential'); // side street stops instead
  assert.equal(bt.signals.length, 0); assert.equal(bt.stops.length, 8);
  assert.deepEqual(bt.edges.map((e) => e.ctl), [[0, 0], [0, 0], [0, 2], [2, 0]]);
});

test('bridges and piers get decks; sand over the threshold is a beach', () => {
  const f = empty();
  f.areas = [{ kind: 'water', rings: [rect(0, 600, 1000, 1000)] }, { kind: 'pier', rings: [rect(480, 580, 500, 700)] }, { kind: 'sand', rings: [rect(0, 550, 500, 600)] }];
  f.roads = [road([0, 500, 1000, 500], [0, 8192, 16384, 8192], 'primary', { level: 1 })];
  const bt = buildTile(f, grid(10), S, 3, 4, { waterLevel: 9 });
  assert.equal(bt.deckList.length, 2);
  assert.ok(bt.deckList[0].path.length > 0); near(bt.deckList[0].path[1], 10.12);
  assert.deepEqual(bt.deckList[1].ring, rect(480, 580, 500, 700)); near(bt.deckList[1].y, 10.35);
  assert.deepEqual(bt.waters.map((w) => w.level), [9]);
  assert.equal(bt.beaches.length, 1);
  const small = empty(); small.areas = [{ kind: 'sand', rings: [rect(0, 550, 30, 580)] }];
  assert.equal(buildTile(small, grid(10), S, 3, 4, {}).beaches.length, 0);
});

test('runways and footways are listed, neither is a drivable edge', () => {
  const f = empty();
  f.roads = [road([0, 200, 1000, 200], [0, 3276, 16384, 3276], 'runway'), road([0, 300, 1000, 300], [0, 4915, 16384, 4915], 'footway')];
  const bt = buildTile(f, grid(10), S, 3, 4, {});
  assert.deepEqual(bt.runways, [[0, 200, 1000, 200]]);
  assert.deepEqual(bt.footways, [{ pts: [0, 300, 1000, 300], w: 1.7 }]);
  assert.equal(bt.edges.length, 0);
});

test('urban tiles get street lamps and parked cars; woodland fills with trees', () => {
  const f = empty();
  f.roads = [road([0, 500, 1000, 500], [0, 8192, 16384, 8192])];
  for (let i = 0; i < 151; i++) f.buildings.push({ ring: rect(10 + (i % 20) * 45, 100 + Math.floor(i / 20) * 40, 20 + (i % 20) * 45, 110 + Math.floor(i / 20) * 40), kind: 'house', h: 4 });
  const bt = buildTile(f, grid(10), S, 3, 4, {});
  assert.ok(bt.lamps.length >= 5); assert.ok(bt.cars.length >= 5);
  assert.equal(bt.solids.length, 151);
  const wood = empty(); wood.areas = [{ kind: 'wood', rings: [rect(100, 100, 300, 300)] }];
  const park = empty(); park.areas = [{ kind: 'park', rings: [rect(100, 100, 300, 300)] }];
  assert.ok(buildTile(wood, grid(10), S, 3, 4, {}).trees.length > buildTile(park, grid(10), S, 3, 4, {}).trees.length * 4);
});

test('business names sign the shop front; fuel canopies get pump islands', () => {
  const f = empty();
  f.roads = [road([0, 500, 1000, 500], [0, 8192, 16384, 8192])];
  f.buildings = [{ ring: rect(460, 430, 540, 470), kind: 'retail', h: 5 }];
  f.places = [{ name: 'Bakery', x: 500, z: 450, cat: 'bakery' }];
  const bt = buildTile(f, grid(10), S, 3, 4, {});
  assert.equal(bt.signs.length, 1); assert.equal(bt.signs[0].t, 'Bakery');
  near(bt.signs[0].x, 500); near(bt.signs[0].z, 470.12); assert.equal(bt.signs[0].nz, 1);
  const gas = empty();
  gas.buildings = [{ ring: rect(400, 400, 440, 430), kind: 'canopy' }];
  gas.places = [{ name: 'Gas', x: 420, z: 415, cat: 'gas station' }];
  const gb = buildTile(gas, grid(10), S, 3, 4, {});
  assert.equal(gb.misc.filter((m) => m.kind === 'fuel_island').length, 10); // 5 along x 2 rows
  assert.equal(gb.solids.length, 10); // pump islands are solid, canopy is not
  const noFuel = empty(); noFuel.buildings = gas.buildings;
  assert.equal(buildTile(noFuel, grid(10), S, 3, 4, {}).misc.length, 0);
});

test('boats moor along a narrow dock in water, at water level', () => {
  const f = empty();
  f.areas = [{ kind: 'water', rings: [rect(0, 600, 1000, 1000)] }, { kind: 'pier', rings: [rect(498, 600, 502, 800)] }];
  const bt = buildTile(f, grid(10), S, 3, 4, { waterLevel: 9 });
  const boats = bt.misc.filter((m) => /boat/.test(m.kind));
  assert.ok(boats.length > 0);
  for (const b of boats) { near(b.y, 8.55); assert.ok(Math.abs(b.x - 500) > 2); }
});

test('the same tile builds identically twice (seeded by tile coords)', () => {
  const make = () => {
    const f = empty();
    f.roads = [road([0, 500, 1000, 500], [0, 8192, 16384, 8192])];
    f.trees = [100, 100, 200, 200];
    return buildTile(f, grid(10), S, 3, 4, { lat: 10 });
  };
  const a = make(), b = make();
  assert.deepEqual([...a.trees], [...b.trees]);
  assert.deepEqual([...a.cars], [...b.cars]);
  assert.deepEqual([...a.lamps], [...b.lamps]);
});
