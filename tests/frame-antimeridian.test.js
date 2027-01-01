import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Frame } from '../src/geo.js';

// Frame.toWorld/tileOrigin subtracted tile x raw, so beside the
// antimeridian a point or tile just across ±180 landed a whole world
// (~40,000 km) away instead of a few streets. The x difference now
// wraps the short way round; ordinary frames are unchanged.

test('a point just east across the antimeridian is a short walk east', () => {
  const f = new Frame(179.99, 0);
  const [x, z] = f.toWorld(-179.99, 0);
  assert.ok(x > 2000 && x < 2500, `expected ~2.2 km east, got ${x}`);
  assert.equal(z, 0);
});

test('a point just west across the antimeridian is a short walk west', () => {
  const f = new Frame(-179.99, 0);
  const [x] = f.toWorld(179.99, 0);
  assert.ok(x < -2000 && x > -2500, `expected ~2.2 km west, got ${x}`);
});

test('tile 0 sits just east of a frame at the antimeridian, and same-side maths is unchanged', () => {
  const f = new Frame(179.99, 0);
  const [tx] = f.tileOrigin(0, 8192);
  assert.ok(tx > 0 && tx < 2000, `expected tile 0 ~1.1 km east, got ${tx}`);
  const g = new Frame(-87.8152, 42.5836);
  const [x, z] = g.toWorld(-87.8052, 42.5836);
  assert.ok(x > 700 && x < 900, `expected ~0.8 km east in Kenosha, got ${x}`);
  assert.ok(Math.abs(z) < 1);
});
