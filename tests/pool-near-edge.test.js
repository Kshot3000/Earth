import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// The spawn pools judged an edge by its first point only, so a long road
// or footpath passing right by the player but starting further away
// never entered the pool and spawned nobody. Distance is now measured
// to the nearest point of the edge polyline. three/models/people are
// stubbed by pool-near-edge-stubs.mjs; density 0 keeps spawning off so
// only the pool selection runs.
register('./pool-near-edge-stubs.mjs', import.meta.url);
const { Traffic, Pedestrians } = await import('../src/sim/traffic.js');

const edge = (p) => ({ p, cls: 'residential', w: 7, len: 2000, walk: true, one: 0, back: [0, 0], ctl: [0, 0], ids: [0, 0], a: 'a', b: 'b' });
const net = (e) => ({ edges: new Set([e]), nodes: new Map() });
const world = { floor: () => 0, blocked: () => false };
const pos = { x: 0, z: 0 };

test('traffic pool takes a long road passing the player, however far its start', () => {
  const t = new Traffic(net(edge([-1000, 0, 1000, 0])), world, {});
  t.update(0.1, pos, [], 0, 1);
  assert.equal(t.pool.length, 1);
});

test('pedestrian pool takes a long footpath passing the player', () => {
  const p = new Pedestrians(net(edge([-1000, 30, 1000, 30])), world);
  p.update(0.1, pos, 0, []);
  assert.equal(p.pool.length, 1);
});

test('a road that stays clear of the player stays out of both pools', () => {
  const e = edge([-1000, 900, 1000, 900]);
  const t = new Traffic(net(e), world, {});
  t.update(0.1, pos, [], 0, 1);
  assert.equal(t.pool.length, 0);
  const p = new Pedestrians(net(e), world);
  p.update(0.1, pos, 0, []);
  assert.equal(p.pool.length, 0);
});
