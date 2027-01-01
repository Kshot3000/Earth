import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Paint, buildNodes, drawRoads } from '../src/worker/ground.js';

// A closed way (a loop road) has both ends at the same junction node, so the
// node holds two entries for the one road, one per end, pointing different
// ways. The junction setback for each end must be judged from that end's own
// direction: here the loop leaves the junction heading east, parallel to the
// primary road (no setback), but comes back from the north, across it
// (setback of half the primary's width, so markings and sidewalks stop
// clear of the junction).
test('a loop road gets a setback per end, from that end\'s direction', () => {
  const loop = {
    cls: 'residential', level: 0,
    pts: [0, 0, 100, 0, 100, 100, 0, 100, 0, 0],
    raw: [0, 0, 0, 0], // raw holds just the two endpoints
  };
  const primary = { cls: 'primary', level: 0, pts: [0, 0, 200, 0], raw: [0, 0, 20, 0] };
  const roads = [loop, primary];
  const nodes = buildNodes(roads);
  const junction = nodes.get('0,0');
  assert.equal(junction.roads.length, 3); // both loop ends plus the primary
  assert.deepEqual(junction.roads.map((e) => [e.end, e.dx, e.dz]),
    [[0, 1, 0], [1, 0, 1], [0, 1, 0]]);
  drawRoads(new Paint(), roads, nodes, true);
  assert.equal(loop.back[0], 0); // leaves east, parallel to the primary
  assert.equal(loop.back[1], primary.width / 2); // returns from the north, across it
});

test('an ordinary road through a junction keeps its setbacks', () => {
  const mk = (pts, raw) => ({ cls: 'residential', level: 0, pts, raw });
  const roads = [
    mk([0, 500, 500, 500], [0, 50, 50, 50]),
    mk([500, 500, 1000, 500], [50, 50, 100, 50]),
    mk([500, 0, 500, 500], [50, 0, 50, 50]),
    mk([500, 500, 500, 1000], [50, 50, 50, 100]),
  ];
  const nodes = buildNodes(roads);
  drawRoads(new Paint(), roads, nodes, true);
  // Each arm stops half a road width short of the crossing arms.
  for (const r of roads) assert.equal(Math.max(...r.back), r.width / 2);
});
