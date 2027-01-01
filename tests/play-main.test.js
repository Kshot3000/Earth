import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const play = fs.readFileSync(new URL('../play.html', import.meta.url), 'utf8');

test('the play page has exactly one main landmark', () => {
  assert.equal(play.split('<main>').length - 1, 1);
  assert.equal(play.split('</main>').length - 1, 1);
});

test('the canvas, loading screen, HUD and talk dialog sit inside main', () => {
  const main = play.slice(play.indexOf('<main>'), play.indexOf('</main>'));
  for (const id of ['view', 'load', 'hud', 'talk']) {
    assert.match(main, new RegExp(`id="${id}"`), `#${id} inside <main>`);
  }
});

test('the pause-menu dialog stays outside main', () => {
  assert.ok(play.indexOf('</main>') < play.indexOf('<dialog id="menu">'));
});
