import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Hud } from '../src/ui/hud.js';

// Minimal DOM/canvas stubs: Hud only touches elements by id, creates divs,
// buttons and smalls, and draws the minimap on a 2d context.
function harness() {
  const els = {}, calls = [];
  const make = (tag) => ({
    tag, children: [], hidden: true, className: '', dataset: {}, style: {},
    _text: '', sets: 0, onclick: null, parent: null,
    get textContent() { return this._text; },
    set textContent(v) { this._text = v; this.sets++; },
    get firstChild() { return this.children[0] ?? null; },
    get firstElementChild() { return this.children[0] ??= make('span'); },
    append(...kids) { for (const k of kids) { if (typeof k === 'object') k.parent = this; this.children.push(k); } },
    replaceChildren(...kids) { this.children = []; this.append(...kids); },
    remove() { const p = this.parent; if (p) p.children.splice(p.children.indexOf(this), 1); this.parent = null; },
  });
  const el = (id) => els[id] ??= make('div');
  const ctx = new Proxy({ calls }, {
    get: (t, k) => k in t ? t[k] : (...a) => calls.push([k, ...a]),
    set: (t, k, v) => { calls.push(['set', k, v]); t[k] = v; return true; },
  });
  el('mini').getContext = (kind) => { assert.equal(kind, '2d'); return ctx; };
  globalThis.document = {
    getElementById: el, createElement: make, exits: 0,
    exitPointerLock() { this.exits++; },
  };
  globalThis.Path2D = class { constructor() { this.ops = []; } moveTo(x, y) { this.ops.push(['m', x, y]); } lineTo(x, y) { this.ops.push(['l', x, y]); } closePath() { this.ops.push(['z']); } };
  const game = {
    metric: false, cancelled: 0, pauses: [],
    quests: { cancel: () => game.cancelled++ },
    input: { pause: (v) => game.pauses.push(v) },
    player: { x: 0, z: 0, yaw: 0, h: 0, mode: 'foot' },
    world: { height: () => 7, tiles: new Map() },
  };
  return { hud: new Hud(game), game, el, ctx, calls };
}

test('constructor wires the job close button to cancel the errand', () => {
  const { game, el } = harness();
  el('jobX').onclick();
  assert.equal(game.cancelled, 1);
});

test('text only writes when the value changes', () => {
  const { hud, el } = harness();
  hud.text('a', 'one'); hud.text('a', 'one'); hud.text('a', 'two');
  assert.equal(el('a').textContent, 'two');
  assert.equal(el('a').sets, 2);
});

test('show toggles hidden only when it disagrees', () => {
  const { hud, el } = harness();
  el('x').hidden = true;
  hud.show('x', true); assert.equal(el('x').hidden, false);
  hud.show('x', true); assert.equal(el('x').hidden, false);
  hud.show('x', false); assert.equal(el('x').hidden, true);
  hud.show('x', false); assert.equal(el('x').hidden, true);
});

test('notes stack newest last, cap at three, and expire', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { hud, el } = harness();
  const a = hud.note('a'), b = hud.note('b', 'warn', 1000);
  hud.note('c'); hud.note('d');
  assert.deepEqual(el('notes').children.map((n) => n.children[0]), ['b', 'c', 'd']);
  assert.equal(b.className, 'warn');
  assert.equal(a.parent, null);
  t.mock.timers.tick(999);
  assert.equal(el('notes').children.length, 3);
  t.mock.timers.tick(1);
  assert.deepEqual(el('notes').children.map((n) => n.children[0]), ['c', 'd']);
});

test('stamp capitalises the category and pluralises the count', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { hud, el } = harness();
  hud.stamp('Library', 'library', 1);
  hud.stamp('Mystery', '', 3);
  const [one, many] = el('notes').children;
  assert.equal(one.className, 'stamp');
  assert.equal(one.children[0], 'Library');
  assert.equal(one.children[1].textContent, 'Library. 1 place found');
  assert.equal(many.children[1].textContent, 'Place. 3 places found');
});

test('goodwill updates the counter and notes signed changes with a reason', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { hud, el } = harness();
  hud.goodwill(12, 5, 'Helped Maya');
  assert.equal(el('goodN').textContent, '12');
  assert.equal(el('notes').children[0].children[0], 'Helped Maya. +5 Goodwill');
  hud.goodwill(9, -3, 'Careless driving');
  assert.equal(el('notes').children[1].children[0], 'Careless driving. -3 Goodwill');
  hud.goodwill(9, 0);
  assert.equal(el('notes').children.length, 2);
});

test('job and prompt show with text and hide without clearing it', () => {
  const { hud, el } = harness();
  hud.job('Drive Maya home');
  assert.equal(el('job').hidden, false);
  assert.equal(el('jobText').textContent, 'Drive Maya home');
  hud.job(null);
  assert.equal(el('job').hidden, true);
  assert.equal(el('jobText').textContent, 'Drive Maya home');
  hud.prompt('Press E');
  assert.equal(el('prompt').hidden, false);
  assert.equal(el('promptText').textContent, 'Press E');
  hud.prompt('');
  assert.equal(el('prompt').hidden, true);
});

test('talk unpauses input, exits pointer lock, and digits pick options', () => {
  const { hud, game, el } = harness();
  const picked = [];
  hud.talk('Maya', 'Hello', [['Yes', () => picked.push('yes')], ['No', () => picked.push('no')]]);
  assert.deepEqual(game.pauses, [false]);
  assert.equal(document.exits, 1);
  assert.equal(el('talk').hidden, false);
  assert.equal(el('talkName').textContent, 'Maya');
  assert.equal(el('talkText').textContent, 'Hello');
  assert.deepEqual(el('talkOpts').children.map((b) => [b.textContent, b.dataset.n]), [['Yes', 1], ['No', 2]]);
  hud.digit(2); hud.digit(9); hud.digit(0);
  assert.deepEqual(picked, ['no']);
  el('talkOpts').children[0].onclick();
  assert.deepEqual(picked, ['no', 'yes']);
  hud.closeTalk();
  assert.equal(el('talk').hidden, true);
  hud.digit(1);
  assert.deepEqual(picked, ['no', 'yes']);
});

function cam(v) {
  return { position: { clone: () => ({ set(x, y, z) { this.at = [x, y, z]; return this; }, project() { Object.assign(this, v); return this; } }) } };
}

test('marker hides with no target and off-screen, else projects with distance', () => {
  const { hud, game, el } = harness();
  hud.marker(null, cam({ x: 0, y: 0, z: 0 }), 800, 600);
  assert.equal(el('marker').hidden, true);
  game.player.x = 0; game.player.z = 0;
  const v = { x: 2, y: 0, z: 0 }; // Hud caches its scratch vector, so mutate it
  hud.marker({ x: 300, z: 400 }, cam(v), 800, 600);
  assert.equal(el('marker').hidden, true);
  assert.equal(el('jobDist').textContent, '0.3 mi'); // 500 m, still reported
  Object.assign(v, { x: 0.5, y: -0.5, z: 0 });
  hud.marker({ x: 300, z: 400 }, cam(v), 800, 600);
  const m = el('marker');
  assert.equal(m.hidden, false);
  assert.equal(m.firstElementChild.textContent, '0.3 mi');
  assert.equal(m.style.transform, 'translate(-50%,-100%) translate(600px,450px)');
});

test('marker uses metric wording and the target height when given', () => {
  const { hud, game, el } = harness();
  game.metric = true;
  let seen;
  const c = { position: { clone: () => ({ set(x, y, z) { seen = [x, y, z]; return this; }, project() { this.x = 0; this.y = 0; this.z = 0; return this; } }) } };
  hud.marker({ x: 60, z: 80 }, c, 100, 100);
  assert.deepEqual(seen, [60, 10.2, 80]); // world height 7 + 3.2
  assert.equal(el('jobDist').textContent, '100 m');
  hud.marker({ x: 60, y: 20, z: 80 }, c, 100, 100);
  assert.deepEqual(seen, [60, 23.2, 80]);
});

test('map draws ready nearby tiles once, caching their paths', () => {
  const { hud, game, calls } = harness();
  const tile = {
    ready: true, x: -100, z: -100, S: 200,
    waters: [{ rings: [[0, 0, 10, 0, 10, 10]] }],
    edges: [
      { cls: 'alley', w: 3, pts: [0, 0, 5, 5] },
      { cls: 'residential', w: 6, pts: [1, 1, 6, 6] },
      { cls: 'primary', w: 12, pts: [2, 2, 7, 7] },
    ],
  };
  game.world.tiles.set('a', tile);
  game.world.tiles.set('b', { ...tile, ready: false });
  game.world.tiles.set('c', { ...tile, x: 100000, z: 100000 });
  hud.map(null);
  const paths = tile.mapPaths;
  assert.deepEqual(paths.w.ops, [['m', 0, 0], ['l', 10, 0], ['l', 10, 10], ['z']]);
  assert.deepEqual(paths.pw.ops, [['m', 0, 0], ['l', 5, 5]]);
  assert.deepEqual(paths.a.ops, [['m', 1, 1], ['l', 6, 6]]);
  assert.deepEqual(paths.b.ops, [['m', 2, 2], ['l', 7, 7]]);
  assert.equal(calls.filter(([k]) => k === 'fill').length, 2); // water + player arrow, no target
  hud.map(null);
  assert.equal(tile.mapPaths, paths); // cached, not rebuilt
});

test('map clamps a far target to the rim and scales by travel mode', () => {
  const { hud, game, calls } = harness();
  game.player.mode = 'foot'; // radius 210 m
  hud.map({ x: 2100, z: 0 });
  const arc = calls.find(([k]) => k === 'arc');
  assert.ok(Math.abs(arc[1] - 210 * 0.86) < 1e-9);
  assert.equal(arc[2], 0);
  calls.length = 0;
  game.player.mode = 'plane'; // radius 1500 m: same target now inside
  hud.map({ x: 1000, z: 0 });
  assert.equal(calls.find(([k]) => k === 'arc')[1], 1000);
});

test('map rotates heading-up and draws the player arrow last', () => {
  const { hud, game, calls } = harness();
  game.player.yaw = 0.5; game.player.h = 0.2; game.player.x = 10; game.player.z = 20;
  hud.map(null);
  const names = calls.map(([k]) => k);
  assert.deepEqual(names.slice(0, 4), ['setTransform', 'clearRect', 'set', 'fillRect']);
  assert.ok(calls.some(([k, v]) => k === 'rotate' && Math.abs(v - (0.5 + Math.PI)) < 1e-12));
  assert.ok(calls.some(([k, v]) => k === 'rotate' && Math.abs(v - 0.3) < 1e-12));
  assert.deepEqual(names.slice(-8), ['beginPath', 'moveTo', 'lineTo', 'lineTo', 'lineTo', 'closePath', 'fill', 'stroke']);
});
