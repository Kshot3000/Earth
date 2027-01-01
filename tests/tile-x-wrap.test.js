import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { wrapTileX, Z, FAR_Z } from '../src/geo.js';

// Beside the antimeridian the stream wants tile x = 2^z (east side) or
// x = -1 (west side). Those are fine as local keys, but no tile server
// has them: the request itself must wrap to the tile on the other side
// of the line, or that side of the street is a hole.

test('a detail tile just east across the antimeridian is requested as tile 0', () => {
  assert.equal(wrapTileX(2 ** Z, Z), 0);
  assert.equal(wrapTileX(2 ** Z + 1, Z), 1);
});

test('a detail tile just west across the antimeridian is requested as the last tile', () => {
  assert.equal(wrapTileX(-1, Z), 2 ** Z - 1);
  assert.equal(wrapTileX(-2, Z), 2 ** Z - 2);
});

test('far tiles wrap at their own zoom, and ordinary tiles are unchanged', () => {
  assert.equal(wrapTileX(2 ** FAR_Z, FAR_Z), 0);
  assert.equal(wrapTileX(-1, FAR_Z), 2 ** FAR_Z - 1);
  assert.equal(wrapTileX(4193, Z), 4193);
  assert.equal(wrapTileX(0, Z), 0);
  assert.equal(wrapTileX(2 ** Z - 1, Z), 2 ** Z - 1);
});

test('the world wraps the tile x it asks the worker and the photo service for', () => {
  const src = fs.readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  assert.match(src, /x: wrapTileX\(x, z\)/);
  assert.match(src, /tx = wrapTileX\(tx, z\)/);
});
