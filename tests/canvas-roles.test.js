import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');
const canvas = (id) => html.match(new RegExp(`<canvas[^>]*id="${id}"[^>]*>([\\s\\S]*?)</canvas>`));

test('the game view canvas is named for assistive tech', () => {
  const m = canvas('view');
  assert.ok(m, 'view canvas exists');
  assert.match(m[0], /role="img"/);
  assert.match(m[0], /aria-label="Game view"/);
});

test('the minimap canvas is named for assistive tech', () => {
  const m = canvas('mini');
  assert.ok(m, 'mini canvas exists');
  assert.match(m[0], /role="img"/);
  assert.match(m[0], /aria-label="Map"/);
});

test('both canvases carry fallback text for browsers without canvas', () => {
  for (const id of ['view', 'mini']) {
    assert.match(canvas(id)[1], /does not support/, id);
  }
});
