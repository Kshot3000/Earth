import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// A car you get out of stays parked in its tile for the next borrower,
// but a plane you climb out of used to vanish: getOut() returned early
// for planes, so the plane you borrowed at the airport, landed and
// climbed out of was gone and could not be flown again. It now stays
// parked where you left it, registered with the tile so streaming the
// tile out cleans it up like the airport planes. Neighbours of main.js
// are stubbed by park-plane-stubs.mjs; boot fails at the stub renderer
// and the Game methods are driven directly.
register('./park-plane-stubs.mjs', import.meta.url);

const els = {};
const mkEl = () => ({
  textContent: '', innerHTML: '', hidden: false, style: {}, dataset: {},
  classList: { add() {} }, addEventListener() {}, replaceChildren() {},
  append() {}, querySelector: () => null,
});
globalThis.document = {
  getElementById: (id) => (els[id] ??= mkEl()),
  baseURI: 'https://earth.example/play.html', title: '', hidden: false,
  documentElement: { dataset: {} }, createElement: () => mkEl(),
  addEventListener() {},
};
globalThis.window = globalThis;
globalThis.location = { search: '?lon=-87.8&lat=42.58&name=Testville', href: 'https://earth.example/play.html' };
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.sessionStorage = { removeItem() {} };
globalThis.matchMedia = () => ({ matches: false });
Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-US' }, configurable: true });
globalThis.innerWidth = 1200; globalThis.innerHeight = 800; globalThis.devicePixelRatio = 1;
globalThis.addEventListener = () => {};
globalThis.fetch = async () => ({
  ok: true,
  json: async () => ({ cities: [{ name: 'Kenosha', spawn: [-87.8152, 42.5836], tiles: [0, 0, 999999, 999999] }] }),
});

let g;
before(async () => {
  await import('../src/main.js');
  g = globalThis.game;
  for (let i = 0; i < 100 && !/could not/.test(els.loadStep?.textContent || ''); i++) await new Promise((r) => setTimeout(r, 10));
});

// A player who has just climbed out, reporting `info` from exit().
function leaving(info, tile) {
  g.player = { exit: () => info };
  g.world = { tileAt: () => tile };
  g.audio = { burst() {} };
  g.models = { plane: { size: [11, 2.7, 8.4] } };
  g.scene = { added: [], add(o) { this.added.push(o); } };
  g.air = { parked: [] };
}

test('climbing out of a plane leaves it parked where it stands', () => {
  const tile = { planes: [], parked: [] };
  leaving({ type: 'plane', color: 0xe9dfca, x: 120, y: 34, z: -56, h: 1.25 }, tile);
  g.getOut();
  assert.equal(g.air.parked.length, 1, 'the plane is borrowable again');
  const o = g.air.parked[0];
  assert.deepEqual([o.position.x, o.position.y, o.position.z], [120, 34, -56]);
  assert.equal(o.rotation.y, 1.25, 'heading kept, so it can take off the way it landed');
  assert.equal(o.color, 0xe9dfca);
  assert.equal(o.model, g.models.plane);
  assert.deepEqual(g.scene.added, [o], 'and it is drawn');
  assert.deepEqual(tile.planes, [o], 'the tile owns it, so dropTile cleans it up');
  assert.deepEqual(tile.parked, [], 'planes are not parked cars');
});

test('climbing out away from a loaded tile still parks the plane', () => {
  leaving({ type: 'plane', color: 0xf2f2ee, x: 0, y: 10, z: 0, h: 0 }, null);
  g.getOut();
  assert.equal(g.air.parked.length, 1);
  assert.equal(g.scene.added.length, 1);
});

test('getting out of a car still parks the car, not a plane', () => {
  const tile = { planes: [], parked: [] };
  leaving({ type: 'sedan', color: 0x334455, x: 5, y: 2, z: 7, h: -0.5 }, tile);
  g.getOut();
  assert.deepEqual(tile.parked, [{ x: 5, y: 2, z: 7, h: -0.5, type: 'sedan', color: 0x334455 }]);
  assert.deepEqual(g.air.parked, []);
  assert.deepEqual(g.scene.added, []);
});
