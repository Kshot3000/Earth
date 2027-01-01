import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Towers and boats are placed with a long reach (1700 m / 500 m), but
// Furniture.update culled whole tiles at 330 m before the misc loop
// ever tested that reach, so a watertower in a neighbouring tile was
// invisible until the player came within 330 m of the tile edge.
// furniture.js cannot be imported headless without three, so these pin
// the update() source the way the page tests pin the HTML.

const src = fs.readFileSync(new URL('../src/render/furniture.js', import.meta.url), 'utf8');
const update = src.slice(src.indexOf('update(p, world'), src.indexOf('signals(t, force)'));

test('long-reach kinds outrange the tile gate', () => {
  const reach = Object.fromEntries([...src.matchAll(/(\w+): (\d+)/g)].map((m) => [m[1], +m[2]]));
  assert.ok(reach.watertower > 330 && reach.tower > 330, 'towers reach past the gate');
  assert.ok(reach.sailboat > 330 && reach.fishing_boat > 330, 'boats reach past the gate');
});

test('the misc loop is not behind the 330 m tile gate', () => {
  assert.ok(!/t\.S \+ R\) continue/.test(update), 'no whole-tile continue before misc');
  const close = update.indexOf('if (close)'), misc = update.indexOf('for (const o of t.misc)');
  assert.ok(close >= 0 && misc > close, 'lamps/stops/signals keep the gate, misc runs after it');
  assert.match(update, /near\(o\.x, o\.z, REACH\[o\.kind\] \|\| 200\)/, 'misc still bounded by its own reach');
});
