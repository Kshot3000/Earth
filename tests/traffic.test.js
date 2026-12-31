// The pure parts of traffic: signal timing, lane offsets and paths, the street network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Network, laneOffsets, lanePath, parkedType, signalState } from '../src/sim/traffic.js';

test('signals run green, amber, red on a 44 second cycle', () => {
  assert.deepEqual([0, 17.4, 17.5, 20.9, 21, 43.9, 44].map((t) => signalState(0, 0, t)), [0, 0, 1, 1, 2, 2, 0]);
  assert.equal(signalState(0, 1, 0), 2); // the cross axis starts red
  assert.equal(signalState(1, 0, 0), 0); // each junction is offset by its id
});

test('the two axes of a junction are never green together', () => {
  for (let id = 0; id < 20; id++) for (let t = 0; t < 44; t += 0.25)
    assert.ok(!(signalState(id, 0, t) === 0 && signalState(id, 1, t) === 0), `id ${id} t ${t}`);
});

test('lane offsets by road kind and width', () => {
  assert.deepEqual(laneOffsets({ cls: 'primary_link', w: 8 }), [0]);
  assert.deepEqual(laneOffsets({ cls: 'motorway', w: 14 }), [-1.6, 1.8]);
  assert.deepEqual(laneOffsets({ cls: 'residential', w: 8, one: 1 }), [-2, 2]); // one-way: both sides
  assert.deepEqual(laneOffsets({ cls: 'primary', w: 16 }), [2.1, 5.9]); // wide: two lanes our way
  assert.deepEqual(laneOffsets({ cls: 'residential', w: 6 }), [1.5]);
  assert.deepEqual(laneOffsets({ cls: 'residential', w: 4 }), [1]); // narrow streets keep to the middle
});

const edge = (pts, back = [0, 0], ctl = [0, 0]) => ({ p: new Float64Array(pts), back, ctl });

test('a lane path is trimmed clear of both junctions and offset to the right', () => {
  assert.deepEqual(lanePath(edge([0, 0, 100, 0]), 1, 2), [1, 2, 99, 2]); // eastbound, 2 m south of centre
  assert.deepEqual(lanePath(edge([0, 0, 100, 0]), -1, 2), [99, -2, 1, -2]); // westbound flips both
  assert.deepEqual(lanePath(edge([0, 0, 100, 0], [0, 0], [0, 1]), 1, 0), [1, 0, 95, 0]); // controlled end stops 5 m back
  assert.deepEqual(lanePath(edge([0, 0, 100, 0], [9, 19]), 1, 0), [10, 0, 80, 0]); // junction setbacks honoured
});

test('a short edge still yields a path, trims scaled to fit', () => {
  assert.deepEqual(lanePath(edge([0, 0, 10, 0], [4, 4]), 1, 0), [4, 0, 6, 0]); // 5+5 would eat the street
});

test('a bent lane path keeps its corner', () => {
  assert.deepEqual(lanePath(edge([0, 0, 50, 0, 50, 50]), 1, 0), [1, 0, 50, 0, 50, 49]);
});

test('the network joins tiles at shared nodes and forgets dropped ones', () => {
  const net = new Network(), t = { x: 1000, z: 2000, edges: [{ a: 'A', b: 'B', pts: [0, 0, 10, 0] }, { a: 'B', b: 'C', pts: [10, 0, 10, 10] }] };
  net.add(t);
  assert.equal(net.edges.size, 2);
  assert.deepEqual([...t.net[0].p], [1000, 2000, 1010, 2000]); // tile-local points become world points
  assert.deepEqual(net.nodes.get('B').map((q) => q.end), [1, 0]); // B is the end of one street, the start of the next
  net.remove(t);
  assert.equal(net.edges.size, 0); assert.equal(net.nodes.size, 0); assert.equal(t.net[0].gone, true);
});

test('parked cars are mostly sedans and SUVs', () => {
  assert.deepEqual([0, 0.31, 0.32, 0.65, 0.66, 0.81, 0.82, 0.94, 0.95, 0.999].map(parkedType),
    ['sedan', 'sedan', 'suv', 'suv', 'pickup', 'pickup', 'hatchback', 'hatchback', 'van', 'van']);
});
