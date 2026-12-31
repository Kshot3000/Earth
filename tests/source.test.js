import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Q } from '../src/geo.js';
import { decodeRing, fromBaked, fromVectorTile, clipLine, splitAtJunctions } from '../src/worker/source.js';

test('decodeRing accumulates deltas and scales', () => {
  assert.deepEqual(decodeRing([10, 20, 5, -5, -15, 0], 2), [20, 40, 30, 30, 0, 30]);
  assert.deepEqual(decodeRing([], 2), []);
  assert.deepEqual(decodeRing([Q, Q], 0.5), [Q / 2, Q / 2]);
});

test('fromBaked converts a stored tile to metre features', () => {
  const t = {
    b: [['house', 85, 0, [0, 0, 100, 0, 0, 100]]],
    r: [['residential', 0, 1, 30, 0, [10, 10, 100, 0]], ['service', -1, 0, 0, 1, [0, 0, 0, 50]]],
    n: ['Main St'],
    a: [['park', [0, 0, 10, 0, 0, 10], [2, 2, 4, 0, 0, 4]]],
    t: [100, 200, 300, 400],
    o: [['lamp', 50, 60]],
    p: [['Cafe', 'coffee shop', 70, 80]],
  };
  const f = fromBaked(t, Q); // k = 1
  assert.deepEqual(f.buildings, [{ kind: 'house', h: 8.5, min: 0, ring: [0, 0, 100, 0, 100, 100] }]);
  assert.deepEqual(f.roads[0], { cls: 'residential', name: 'Main St', oneway: 1, speed: 30, level: 0, pts: [10, 10, 110, 10], raw: [10, 10, 110, 10] });
  assert.equal(f.roads[1].name, ''); // name index -1 means unnamed
  assert.deepEqual(f.roads[1].raw, [0, 0, 0, 50]);
  assert.deepEqual(f.areas, [{ kind: 'park', rings: [[0, 0, 10, 0, 10, 10], [2, 2, 6, 2, 6, 6]] }]);
  assert.deepEqual(f.trees, [100, 200, 300, 400]);
  assert.deepEqual(f.objects, [{ kind: 'lamp', x: 50, z: 60 }]);
  assert.deepEqual(f.places, [{ name: 'Cafe', cat: 'coffee shop', x: 70, z: 80 }]);
});

test('fromBaked scales by tile size and tolerates missing sections', () => {
  assert.deepEqual(fromBaked({}, Q), { buildings: [], roads: [], areas: [], trees: [], objects: [], places: [] });
  const f = fromBaked({ t: [100, 200], o: [['bench', 100, 200]] }, Q / 2); // k = 0.5
  assert.deepEqual(f.trees, [50, 100]);
  assert.deepEqual(f.objects, [{ kind: 'bench', x: 50, z: 100 }]);
});

test('clipLine keeps inside lines and clips crossings to the square', () => {
  assert.deepEqual(clipLine([[0, 0], [100, 0], [100, 100]]), [[[0, 0], [100, 0], [100, 100]]]);
  assert.deepEqual(clipLine([[-100, 50], [100, 50]]), [[[0, 50], [100, 50]]]);
  assert.deepEqual(clipLine([[-100, 50], [1100, 50]], 1000), [[[0, 50], [1000, 50]]]);
  assert.deepEqual(clipLine([[-50, -50], [50, 50]], 100), [[[0, 0], [50, 50]]]);
  assert.deepEqual(clipLine([[0, 0], [100, 0]]), [[[0, 0], [100, 0]]]); // along the boundary
});

test('clipLine drops outside lines and splits exit/re-entry into pieces', () => {
  assert.deepEqual(clipLine([[-100, -10], [100, -10]]), []); // parallel, outside
  assert.deepEqual(clipLine([[200, 200], [300, 300]], 100), []);
  assert.deepEqual(clipLine([[50, 50], [150, 50], [150, 80], [50, 80]], 100),
    [[[50, 50], [100, 50]], [[100, 80], [50, 80]]]);
});

test('clipLine drops degenerate pieces', () => {
  assert.deepEqual(clipLine([[10, 10]]), []);
  assert.deepEqual(clipLine([[10, 10], [11, 10]]), []); // 1 m stub
  assert.deepEqual(clipLine([[10, 10], [12, 10]]), [[[10, 10], [12, 10]]]);
});

const line = (cls, pts, level = 0) => ({ cls, oneway: 0, level, pts });

test('splitAtJunctions snaps a near endpoint onto the street and splits it there', () => {
  const out = splitAtJunctions([line('residential', [[0, 100], [200, 100]]), line('residential', [[100, 200], [100, 105]])]);
  assert.deepEqual(out.map((l) => l.pts), [
    [[0, 100], [100, 100]],
    [[100, 100], [200, 100]],
    [[100, 200], [100, 100]],
  ]);
});

test('splitAtJunctions leaves crossings, distant ends and other levels alone', () => {
  // Crossing mid-segment with no endpoint near: nothing to split at.
  let out = splitAtJunctions([line('residential', [[0, 100], [200, 100]]), line('residential', [[100, 0], [100, 200]])]);
  assert.deepEqual(out.map((l) => l.pts), [[[0, 100], [200, 100]], [[100, 0], [100, 200]]]);
  // Endpoint 20 m away is beyond the 10 m snap reach.
  out = splitAtJunctions([line('residential', [[0, 100], [200, 100]]), line('residential', [[100, 200], [100, 120]])]);
  assert.deepEqual(out.map((l) => l.pts), [[[0, 100], [200, 100]], [[100, 200], [100, 120]]]);
  // A bridge over a street is not a junction with it.
  out = splitAtJunctions([line('residential', [[0, 100], [200, 100]], 1), line('residential', [[100, 200], [100, 105]])]);
  assert.deepEqual(out.map((l) => l.pts), [[[0, 100], [200, 100]], [[100, 200], [100, 105]]]);
});

test('splitAtJunctions passes footways and rail through unsplit', () => {
  const out = splitAtJunctions([
    line('footway', [[0, 100], [100, 100], [200, 100]]),
    line('rail', [[0, 300], [100, 300], [200, 300]]),
    line('residential', [[100, 200], [100, 100]]),
  ]);
  assert.deepEqual(out.map((l) => l.pts), [
    [[0, 100], [100, 100], [200, 100]],
    [[0, 300], [100, 300], [200, 300]],
    [[100, 200], [100, 100]],
  ]);
});

test('splitAtJunctions collapses duplicate points', () => {
  const out = splitAtJunctions([line('residential', [[0, 0], [0, 0], [100, 0]])]);
  assert.deepEqual(out.map((l) => l.pts), [[[0, 0], [100, 0]]]);
});

// Minimal MVT encoder so fromVectorTile can be tested without a fixture file.
const varint = (n) => { const b = []; let v = n >>> 0; while (v > 0x7f) { b.push((v & 0x7f) | 0x80); v >>>= 7; } b.push(v); return b; };
const field = (num, bytes) => [...varint((num << 3) | 2), ...varint(bytes.length), ...bytes];
const str = (s) => [...new TextEncoder().encode(s)];
const zig = (n) => (n << 1) ^ (n >> 31);
function geometry(rings, closed) {
  const out = []; let x = 0, y = 0;
  for (const ring of rings) {
    out.push(1 | (1 << 3), zig(ring[0][0] - x), zig(ring[0][1] - y)); [x, y] = ring[0];
    out.push(2 | ((ring.length - 1) << 3));
    for (const [px, py] of ring.slice(1)) { out.push(zig(px - x), zig(py - y)); x = px; y = py; }
    if (closed) out.push(7 | (1 << 3));
  }
  return out;
}
function tile(layers) {
  const bytes = [];
  for (const { name, extent = 4096, features } of layers) {
    const keys = [], values = [], feats = [];
    for (const { type, rings, closed, props = {} } of features) {
      const tags = [];
      for (const [k, v] of Object.entries(props)) {
        if (!keys.includes(k)) keys.push(k);
        const vi = values.findIndex((x) => x === v);
        tags.push(keys.indexOf(k), vi < 0 ? values.push(v) - 1 : vi);
      }
      const packed = (nums) => nums.flatMap(varint);
      feats.push(field(2, [...field(2, packed(tags)), ...varint((3 << 3) | 0), ...varint(type), ...field(4, packed(geometry(rings, closed)))]));
    }
    const value = (v) => typeof v === 'string' ? field(1, str(v)) : [...varint((5 << 3) | 0), ...varint(v)]; // string or uint64
    const layer = [...field(1, str(name)), ...feats.flat(),
      ...keys.flatMap((k) => field(3, str(k))), ...values.flatMap((v) => field(4, value(v))),
      ...varint((5 << 3) | 0), ...varint(extent), ...varint((15 << 3) | 0), ...varint(2)];
    bytes.push(...field(3, layer));
  }
  return new Uint8Array(bytes);
}
const square = (x, y, w) => [[[x, y], [x + w, y], [x + w, y + w], [x, y + w]]]; // ClosePath closes the ring

test('fromVectorTile of an empty buffer is an empty stored tile', () => {
  assert.deepEqual(fromVectorTile(new Uint8Array(0)),
    { v: 1, b: [], r: [], a: [], t: [], o: [], p: [], n: [], ocean: false });
});

test('fromVectorTile converts buildings, guessing kind from height and area', () => {
  const t = fromVectorTile(tile([{ name: 'building', features: [
    { type: 3, rings: square(100, 100, 100), closed: true, props: { render_height: 20 } }, // tall + big: civic
    { type: 3, rings: square(500, 100, 10), closed: true, props: { render_height: 5 } }, // 5 m = unknown, tiny: garage
    { type: 3, rings: square(-500, 100, 100), closed: true, props: {} }, // centroid outside: neighbour owns it
    { type: 2, rings: [[[0, 0], [100, 0]]], props: {} }, // not a polygon: ignored
  ] }]));
  assert.equal(t.b.length, 2);
  assert.equal(t.b[0][0], 'civic'); assert.equal(t.b[0][1], 200); // height stored in decimetres
  assert.equal(t.b[1][0], 'garage'); assert.equal(t.b[1][1], 0); // unknown height stored as 0
  // Ring deltas are in Q steps (extent 4096 -> scale 4), closing point dropped.
  assert.deepEqual(t.b[0][3], [400, 400, 400, 0, 0, 400, -400, 0]);
});

test('fromVectorTile converts roads with names, oneway and bridge level', () => {
  const t = fromVectorTile(tile([
    { name: 'transportation_name', features: [{ type: 2, rings: [[[0, 1000], [1000, 1000]]], props: { name: 'Main St' } }] },
    { name: 'transportation', features: [
      { type: 2, rings: [[[0, 1000], [1000, 1000]]], props: { class: 'primary', oneway: 1, brunnel: 'bridge', layer: 2 } },
      { type: 2, rings: [[[0, 2000], [1000, 2000]]], props: { class: 'minor', brunnel: 'tunnel' } }, // dropped
      { type: 2, rings: [[[0, 3000], [1000, 3000]]], props: { class: 'service', service: 'driveway' } },
    ] },
  ]));
  assert.deepEqual(t.n, ['Main St']);
  assert.deepEqual(t.r, [
    ['primary', 0, 1, 0, 2, [0, 4000, 4000, 0]],
    ['driveway', -1, 0, 0, 0, [0, 12000, 4000, 0]],
  ]);
});

test('fromVectorTile orders areas for painting and flags ocean', () => {
  const t = fromVectorTile(tile([
    { name: 'landcover', features: [{ type: 3, rings: square(0, 0, 100), closed: true, props: { class: 'wood' } }] },
    { name: 'landuse', features: [{ type: 3, rings: square(200, 0, 100), closed: true, props: { class: 'residential' } }] },
    { name: 'water', features: [
      { type: 3, rings: square(400, 0, 100), closed: true, props: { class: 'ocean' } },
      { type: 3, rings: square(600, 0, 100), closed: true, props: { class: 'river', brunnel: 'tunnel' } }, // dropped
    ] },
  ]));
  assert.equal(t.ocean, true);
  assert.deepEqual(t.a.map((a) => a[0]), ['residential', 'wood', 'ocean']);
});

test('fromVectorTile converts POIs inside the tile only', () => {
  const t = fromVectorTile(tile([{ name: 'poi', features: [
    { type: 1, rings: [[[500, 500]]], props: { name: 'Cafe', subclass: 'coffee_shop' } },
    { type: 1, rings: [[[5000, 500]]], props: { name: 'Outside', subclass: 'cafe' } },
    { type: 1, rings: [[[600, 600]]], props: { subclass: 'cafe' } }, // unnamed: dropped
  ] }]));
  assert.deepEqual(t.p, [['Cafe', 'coffee shop', 2000, 2000]]);
});
