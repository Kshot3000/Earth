// Tests for the city baker tools/data/bake_city.py, which normally downloads
// Overture parquet with pyarrow and cuts geometry with shapely. A python3
// harness stubs both libraries, imports the module, and prints its pure
// helpers' results as JSON: mercator tile maths, the delta point encoding
// every baked tile uses, building-kind classification, ring/line picking,
// and the AREA / AREA_ORDER / OBJECT / THEMES tables. main() itself still
// needs the real libraries and the network.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const repo = new URL('..', import.meta.url).pathname;

const harness = String.raw`
import importlib.util, json, sys, types

for name in ('pyarrow', 'pyarrow.compute', 'pyarrow.dataset', 'pyarrow.fs',
             'pyarrow.parquet', 'shapely', 'shapely.geometry', 'shapely.ops',
             'shapely.strtree'):
    sys.modules[name] = types.ModuleType(name)

spec = importlib.util.spec_from_file_location('bake_city', sys.argv[1])
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

class Geom:
    def __init__(self, kind, geoms=()):
        self.geom_type = kind
        self.geoms = list(geoms)

poly, line, point = Geom('Polygon'), Geom('LineString'), Geom('Point')
multi_poly = Geom('MultiPolygon', [poly, Geom('Polygon')])
mixed = Geom('GeometryCollection', [poly, line, point, Geom('MultiPolygon', [Geom('Polygon')])])
multi_line = Geom('MultiLineString', [line, Geom('LineString')])

kinds = [(s, c) for s, c in [
    ('residential', 'garage'), ('residential', 'shed'), ('residential', 'carport'),
    ('residential', 'roof'), ('commercial', 'barn'), ('commercial', 'silo'),
    ('agricultural', 'house'), ('religious', 'house'), ('education', 'house'),
    ('residential', 'apartments'), ('residential', 'hotel'), ('residential', 'house'),
    ('industrial', 'house'), ('commercial', 'warehouse'), ('commercial', 'storage_tank'),
    ('civic', 'house'), ('medical', 'x'), ('entertainment', 'x'), ('commercial', 'office'),
    ('commercial', 'shop'), ('x', 'y'), (None, None),
]]

kenosha = m.merc(-87.8152, 42.5836, 14)
print(json.dumps({
    'q': m.Q,
    'mercOrigin': m.merc(0, 0, 14),
    'mercNW': m.merc(-180, 85.05112878, 1),
    'mercSE': m.merc(180, -85.05112878, 1),
    'mercKenosha': kenosha,
    'roundTrip': m.unmerc(*kenosha, 14),
    'unmercOrigin': m.unmerc(8192, 8192, 14),
    'unmercNW': m.unmerc(0, 0, 14),
    'deltaBasic': m.delta([(10, 20), (13, 18), (13, 18), (20, 20)], 0, 0),
    'deltaOrigin': m.delta([(16394, 20), (16400, 25)], 16384, 0),
    'deltaClosed': m.delta([(0, 0), (10, 0), (10, 10), (0, 0)], 0, 0, True),
    'deltaOpenKeepsClose': m.delta([(0, 0), (10, 0), (0, 0)], 0, 0),
    'deltaRoundsAndDedupes': m.delta([(5.4, 5.6), (5.49, 5.51)], 5, 5),
    'deltaEmpty': m.delta([], 0, 0),
    'deltaSingleClosed': m.delta([(3, 4), (3, 4)], 0, 0, True),
    'buildingKinds': [m.building_kind({'subtype': s, 'class': c}, 100) for s, c in kinds],
    'buildingKindAreaIgnored': [m.building_kind({'subtype': 'x', 'class': 'y'}, a) for a in (0, 62, 100000)],
    'rings': [len(m.rings_of(g)) for g in (poly, multi_poly, mixed, line, point)],
    'lines': [len(m.lines_of(g)) for g in (line, multi_line, mixed, poly, point)],
    'areaValues': sorted(set(m.AREA.values())),
    'areaOrder': m.AREA_ORDER,
    'areaCount': len(m.AREA),
    'object': m.OBJECT,
    'themes': m.THEMES,
}))
`;

let out;
before(() => {
  const script = path.join(repo, 'tools/data/bake_city.py');
  out = JSON.parse(execFileSync('python3', ['-c', harness, script], { encoding: 'utf8' }));
});

const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

test('tile units per tile side', () => {
  assert.equal(out.q, 16384);
});

test('mercator: origin, corners and a known spawn', () => {
  assert.deepEqual(out.mercOrigin, [8192, 8192]);
  assert.ok(near(out.mercNW[0], 0) && near(out.mercNW[1], 0, 1e-9));
  assert.ok(near(out.mercSE[0], 2) && near(out.mercSE[1], 2, 1e-9));
  // Kenosha spawn from the docstring lands in tile 4195/6046 at z14
  assert.equal(Math.floor(out.mercKenosha[0]), 4195);
  assert.equal(Math.floor(out.mercKenosha[1]), 6046);
});

test('unmerc inverts merc', () => {
  assert.ok(near(out.roundTrip[0], -87.8152) && near(out.roundTrip[1], 42.5836));
  assert.deepEqual(out.unmercOrigin, [0, 0]);
  assert.ok(near(out.unmercNW[0], -180) && near(out.unmercNW[1], 85.05112878, 1e-7));
});

test('delta: absolute first point, then steps, duplicates dropped', () => {
  assert.deepEqual(out.deltaBasic, [[10, 20, 3, -2, 7, 2], 3]);
  assert.deepEqual(out.deltaOrigin, [[10, 20, 6, 5], 2]);
  assert.deepEqual(out.deltaRoundsAndDedupes, [[0, 1], 1]);
  assert.deepEqual(out.deltaEmpty, [[], 0]);
});

test('delta: closed rings drop the repeated first point, open lines keep it', () => {
  assert.deepEqual(out.deltaClosed, [[0, 0, 10, 0, 0, 10], 3]);
  assert.deepEqual(out.deltaOpenKeepsClose, [[0, 0, 10, 0, -10, 0], 3]);
  assert.deepEqual(out.deltaSingleClosed, [[3, 4], 1]);
});

test('building_kind: class wins over subtype where the table says so', () => {
  assert.deepEqual(out.buildingKinds, [
    'garage', 'garage', 'garage',
    'canopy', 'barn', 'barn',
    'barn', 'church', 'school',
    'apartment', 'apartment', 'house',
    'industrial', 'industrial', 'industrial',
    'civic', 'civic', 'civic', 'civic',
    'retail', null, null,
  ]);
});

test('building_kind: unknown kinds fall through to the caller, area unused', () => {
  assert.deepEqual(out.buildingKindAreaIgnored, [null, null, null]);
});

test('rings_of / lines_of pick only their own geometry type', () => {
  // a nested MultiPolygon inside a collection is not unpacked further
  assert.deepEqual(out.rings, [1, 2, 1, 0, 0]);
  assert.deepEqual(out.lines, [1, 2, 1, 0, 0]);
});

test('every ground kind the baker emits has a drawing order', () => {
  assert.equal(out.areaCount, 48);
  for (const kind of out.areaValues) assert.ok(out.areaOrder.includes(kind), kind);
  // 'water' is ordered too, though it comes from the water theme, not AREA
  assert.deepEqual(out.areaOrder.filter((k) => !out.areaValues.includes(k)), ['water']);
  assert.equal(new Set(out.areaOrder).size, out.areaOrder.length);
});

test('object and theme tables name the kinds the game expects', () => {
  assert.deepEqual(out.object, {
    traffic_signals: 'signal', street_lamp: 'lamp', bench: 'bench',
    fire_hydrant: 'hydrant', power_pole: 'pole', power_tower: 'tower',
    stop: 'stop', fountain: 'fountain', water_tower: 'watertower',
    bus_stop: 'busstop', artwork: 'art',
  });
  assert.deepEqual(out.themes, {
    segment: 'transportation', building: 'buildings', land_use: 'base',
    water: 'base', land: 'base', infrastructure: 'base', place: 'places',
  });
});
