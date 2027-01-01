import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const game = read('../src/ui/game.css');
const site = read('../src/ui/site.css');
const index = read('../index.html');
const play = read('../play.html');

// the interactive pieces print drops, pinned to markup the pages
// actually have so the rules can never point at a removed element
test('landing print hides the globe, search, chosen panel and place links', () => {
  for (const id of ['globe', 'find', 'chosen']) assert.match(index, new RegExp(`id="${id}"`));
  assert.match(index, /class="places"/);
  assert.ok(site.includes('@media print{') && site.includes('#globe,#find,#chosen,.places{display:none}'));
});

test('landing print is black on white with the intro flowing at the top', () => {
  assert.match(site, /@media print\{:root\{background:#fff;color:#000\}/);
  assert.match(site, /\.pick\{height:auto;min-height:0;overflow:visible\}/);
  assert.match(site, /\.intro\{position:static;transform:none;width:auto/);
  assert.match(site, /footer\{opacity:1\}/);
});

test('play print drops the HUD, touch, loading and talk overlays', () => {
  for (const id of ['hud', 'touch', 'load', 'talk']) assert.match(play, new RegExp(`id="${id}"`));
  assert.ok(game.includes('@media print{') && game.includes('#hud,#touch,#load,#talk{display:none}'));
  assert.match(game, /html,body\{overflow:visible;background:#fff\}/);
});
