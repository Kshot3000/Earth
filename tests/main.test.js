import { test, before } from 'node:test';
import assert from 'node:assert/strict';

// src/main.js is the game entry point: importing it builds a Game, exposes it
// as window.game and starts booting. Headless there is no WebGL canvas, so
// boot stops in setupRenderer and lands in the error path — which is itself
// worth pinning. The Game methods that only read fields (temp, option,
// obstacles, hud wording, adapt, ...) are then driven directly with stub
// fields, the same way the other module tests stub their neighbours.

const els = {}, listeners = {};
const mkEl = () => ({
  textContent: '', innerHTML: '', hidden: false, style: {}, dataset: {},
  classList: { add() {} }, addEventListener() {}, replaceChildren() {},
  append() {}, querySelector: () => null,
});
globalThis.document = {
  getElementById: (id) => (els[id] ??= mkEl()),
  baseURI: 'https://earth.example/play.html', title: '', hidden: false,
  documentElement: { dataset: {} }, createElement: () => mkEl(),
  addEventListener: (ev, fn) => { listeners[ev] = fn; },
};
globalThis.window = globalThis;
globalThis.location = { search: '?lon=-87.8&lat=42.58&name=Testville', href: 'https://earth.example/play.html?lon=-87.8&lat=42.58' };
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.sessionStorage = { removeItem() {} };
globalThis.matchMedia = () => ({ matches: false });
Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-US' }, configurable: true });
globalThis.innerWidth = 1200; globalThis.innerHeight = 800; globalThis.devicePixelRatio = 1;
globalThis.addEventListener = () => {};
const fetched = [];
globalThis.fetch = async (url) => {
  fetched.push(String(url));
  if (String(url).includes('open-meteo')) return { ok: true, json: async () => ({ current: { temperature_2m: 20, weather_code: 0, cloud_cover: 5, wind_speed_10m: 10, wind_direction_10m: 270, visibility: 30000 }, utc_offset_seconds: -21600, timezone_abbreviation: 'CST' }) };
  return { ok: true, json: async () => ({ cities: [{ name: 'Kenosha', spawn: [-87.8152, 42.5836], tiles: [0, 0, 999999, 999999] }] }) };
};

let g, U, COLORS;
before(async () => {
  await import('../src/main.js');
  ({ U } = await import('../src/render/shared.js'));
  ({ COLORS } = await import('../src/sim/models.js'));
  g = globalThis.game;
  for (let i = 0; i < 100 && !/could not/.test(els.loadStep?.textContent || ''); i++) await new Promise((r) => setTimeout(r, 10));
});

// Fresh stub fields per test so order never matters.
function reset() {
  g.player = { x: 0, z: 0, y: 0, h: 0, v: 0, mode: 'foot', type: null, air: false, yaw: 0, first: false };
  g.world = { tiles: new Map(), height: () => 0, waterAt: () => null, nearestStreet: () => null, tileAt: () => null, blocked: () => false };
  g.ui = { opts: null, notes: [], note(t) { this.notes.push(t); }, text() {}, show() {}, map() {}, prompt() {}, digit() {} };
  g.audio = { bursts: [], burst(...a) { this.bursts.push(a); }, start() {}, horn() {}, step() {}, bump() {}, tone() {}, blip() {}, ctx: null };
  g.quests = { job: null, near: () => null, talk() {}, pick() {}, add() {}, bump() {}, target: () => null };
  g.peds = { list: [] };
  g.traffic = { cars: [], t: 0 };
  g.air = { parked: [] };
  g.scene = { removed: [], remove(o) { this.removed.push(o); } };
  g.models = { plane: {} };
  g.metric = false; g.paused = false; g.scale = 1; g.wasSlow = false; g.dips = 0;
  document.hidden = false;
}

test('boot reads the URL place, then the no-WebGL error path offers another place', () => {
  assert.deepEqual(g.spawn, [-87.8, 42.58]);
  assert.equal(g.placeName, 'Testville');
  assert.equal(document.title, 'Earth: Testville');
  assert.equal(g.quality, 1, 'fine pointer, no saved setting');
  assert.equal(g.metric, false, 'en-US reads miles');
  assert.equal(g.wxMode, 'live'); assert.equal(g.timeMode, 'live');
  assert.ok(fetched.some((u) => u.endsWith('/data/index.json')));
  assert.ok(fetched.some((u) => u.includes('api.open-meteo.com')), 'live weather asked for the spawn');
  assert.match(els.loadStep.textContent, /could not/);
  assert.match(els.loadTip.innerHTML, /Pick another place/);
});

test('temp rounds and converts only for imperial', () => {
  reset();
  assert.equal(g.temp(20), '68°F'); assert.equal(g.temp(0), '32°F'); assert.equal(g.temp(-40), '-40°F');
  g.metric = true;
  assert.equal(g.temp(20.4), '20°C'); assert.equal(g.temp(-1.6), '-2°C');
});

test('now is live, or the chosen local hour at the weather offset', () => {
  reset();
  g.timeMode = 'live'; g.weather = { offset: -21600 };
  assert.ok(Math.abs(g.now() - Date.now()) < 5000);
  g.timeMode = '13';
  assert.ok(Math.abs(g.localHour() - (13 + 20 / 60)) < 0.01, 'fixed at 13:20 local');
  g.timeMode = 'live';
});

test('addCars unpacks tile cars into world coords with a type and a palette colour', () => {
  reset();
  const t = { x: 100, z: 200, cars: new Float32Array([1, 2, 3, 0.5, 0.25, -4, 5, -6, 1.5, 0.75]) };
  g.addCars(t);
  assert.equal(t.parked.length, 2);
  assert.deepEqual([t.parked[0].x, t.parked[0].y, t.parked[0].z, t.parked[0].h], [101, 2, 203, 0.5]);
  assert.deepEqual([t.parked[1].x, t.parked[1].z], [96, 194]);
  for (const c of t.parked) { assert.equal(typeof c.type, 'string'); assert.ok(COLORS.includes(c.color)); }
  g.addCars(t); assert.equal(t.parked.length, 2, 're-adding replaces, never doubles');
});

test('nearestCar and closePerson respect radius and scared people', () => {
  reset();
  const far = { x: 30, z: 0, type: 'sedan' }, near = { x: 3, z: 4, type: 'suv' };
  g.world.tiles.set('a', { parked: [far, near] });
  g.world.tiles.set('b', {}); // tile without parked yet
  assert.equal(g.nearestCar(), null, '5 m is outside the default 4.2 m reach');
  assert.equal(g.nearestCar(6).c, near);
  assert.equal(g.nearestCar(6).t, g.world.tiles.get('a'));
  g.peds.list = [{ x: 1, z: 0, scare: true }, { x: 2, z: 0, name: 'Ada' }];
  assert.equal(g.closePerson(2.6).name, 'Ada', 'scared person skipped');
  assert.equal(g.closePerson(1.5), null);
});

test('option gates on talk, speed and mode, and offers the nearest thing on foot', () => {
  reset();
  g.ui.opts = [{}]; assert.equal(g.option(), null, 'no prompt while talking');
  g.ui.opts = null;
  g.player.mode = 'car'; g.player.v = 9; assert.equal(g.option(), null, 'too fast to get out');
  g.player.v = 0; assert.deepEqual([g.option().text, g.option().quiet], ['Get out', false]);
  g.player.v = 2; assert.equal(g.option().quiet, true, 'rolling slowly: prompt hidden, E still works');
  g.player.mode = 'bike'; g.player.v = 0; assert.equal(g.option().text, 'Get off');
  g.player.mode = 'plane'; assert.equal(g.option().text, 'Climb out');
  g.player.mode = 'foot';
  g.quests.near = () => ({ id: 1 }); assert.equal(g.option().text, 'Pick up litter');
  g.quests.near = () => null;
  g.peds.list = [{ x: 1, z: 0, name: 'Ada' }]; assert.equal(g.option().text, 'Talk to Ada');
  g.peds.list = [{ x: 1, z: 0 }]; assert.equal(g.option().text, 'Say hello');
  g.peds.list = [];
  const bike = { x: 2, z: 0, type: 'bicycle', color: 1, h: 0 };
  g.world.tiles.set('a', { parked: [bike] });
  const o = g.option(); assert.equal(o.text, 'Ride this bike');
  let sat = null; g.sit = (...a) => { sat = a; };
  o.go();
  assert.deepEqual(sat, ['bicycle', 1, 2, 0, 0]);
  assert.equal(g.world.tiles.get('a').parked.length, 0, 'borrowed bike leaves the parked list');
});

test('option offers a parked plane and entering removes it from the apron', () => {
  reset();
  const pl = { position: { x: 3, z: 0 }, rotation: { y: 1.2 } };
  g.air.parked = [pl];
  let entered = null; g.player.enter = (...a) => { entered = a; };
  const o = g.option(); assert.equal(o.text, 'Fly this plane');
  o.go();
  assert.deepEqual(g.scene.removed, [pl]); assert.equal(g.air.parked.length, 0);
  assert.deepEqual(entered, ['plane', g.models.plane, 0xf2f2ee, 3, 0, 1.2]);
  assert.match(g.ui.notes[0], /Hold W/);
});

test('use does nothing while talking, otherwise runs the option', () => {
  reset();
  let ran = 0;
  g.quests.near = () => ({}); g.quests.pick = () => { ran++; };
  g.ui.opts = [{}]; g.use(); assert.equal(ran, 0);
  g.ui.opts = null; g.use(); assert.equal(ran, 1);
});

test('getOut parks the vehicle back on its tile, planes excepted', () => {
  reset();
  const tile = { parked: [] };
  g.world.tileAt = () => tile;
  g.player.exit = () => ({ x: 1, y: 2, z: 3, h: 0.5, type: 'sedan', color: 7 });
  g.getOut();
  assert.deepEqual(tile.parked, [{ x: 1, y: 2, z: 3, h: 0.5, type: 'sedan', color: 7 }]);
  g.player.exit = () => ({ x: 0, y: 0, z: 0, h: 0, type: 'plane', color: 0 });
  g.getOut(); assert.equal(tile.parked.length, 1, 'plane is not parked as a car');
  assert.equal(g.audio.bursts.length, 2, 'door thud either way');
});

test('adapt steps resolution down under load, back up when fast, never while hidden', () => {
  reset();
  let resizes = 0; g.resize = () => { resizes++; };
  const run = (frames) => { g.fc = frames - 1; g.ft = performance.now() - 5000; g.adapt(performance.now()); };
  run(100); // 20 fps
  assert.equal(g.scale, 0.85); assert.equal(resizes, 1);
  run(400); // 80 fps
  assert.equal(g.scale, 0.95); assert.equal(resizes, 2);
  document.hidden = true; run(50);
  assert.equal(g.scale, 0.95, 'hidden tab does not adapt');
  document.hidden = false;
  run(100); run(100); run(100); // three more dips: wasSlow latches
  assert.equal(g.wasSlow, true);
  const s = g.scale; run(400);
  assert.equal(g.scale, s, 'after repeated dips it stops scaling back up');
  g.scale = 0.55; run(50);
  assert.equal(g.scale, 0.55, 'floor respected');
});

test('obstacles gather trees, lamps, signals, parked and traffic near the player only', () => {
  reset();
  const tile = {
    ready: true, x: 0, z: 0, S: 1000,
    trees: new Float32Array([1, 0, 1, 0, 0, 500, 0, 500, 0, 0]),
    lamps: new Float32Array([2, 0, 2, 0, 0]),
    signals: new Float32Array([3, 0, 3, 0, 0, 0, 0]),
    parked: [{ x: 4, z: 0, h: 0, type: 'sedan' }, { x: 4, z: 4, h: 0, type: 'bicycle' }],
  };
  g.world.tiles.set('a', tile);
  g.world.tiles.set('b', { ...tile, ready: false });
  const car = { x: 6, z: 0, h: 0, v: 10 };
  g.traffic.cars = [car, { x: 100, z: 0, h: 0, v: 10 }];
  const obs = g.obstacles();
  assert.equal(obs.filter((o) => o.r === 0.28).length, 1, 'near tree only');
  assert.equal(obs.filter((o) => o.r === 0.14).length, 2, 'lamp + signal');
  assert.equal(obs.filter((o) => o.r === 0.9).length, 3, 'parked sedan as three circles, bicycle none');
  const hits = obs.filter((o) => o.hit);
  assert.equal(hits.length, 3, 'near traffic car only');
  hits[0].hit(null, 2, 1, 0);
  assert.equal(car.v, 3, 'hit slows the traffic car');
  assert.ok(car.px > 0, 'and shoves it');
});

test('natural is true off-street and on a footway verge, false on the carriageway', () => {
  reset();
  assert.equal(g.natural(), true, 'no street near');
  g.world.nearestStreet = () => ({ d: 20, e: { w: 8, walk: false } });
  assert.equal(g.natural(), true, 'well clear of the road');
  g.world.nearestStreet = () => ({ d: 1, e: { w: 8, walk: false } });
  assert.equal(g.natural(), false, 'standing in the road');
  g.world.nearestStreet = () => ({ d: 3, e: { w: 4, walk: true } });
  assert.equal(g.natural(), true, 'verge beside a footway');
  g.world.nearestStreet = () => ({ d: 1, e: { w: 4, walk: true } });
  assert.equal(g.natural(), false, 'on the footway itself');
});

test('hud words street, clock and dash for foot, car and plane', () => {
  reset();
  const texts = {}, shown = {};
  g.ui.text = (k, v) => { texts[k] = v; };
  g.ui.show = (k, v) => { shown[k] = v; };
  g.weather = { offset: -21600, tz: 'CST' }; g.timeMode = 'live';
  g.world.nearestStreet = () => ({ e: { name: 'Main St', speed: 50 } });
  g.hud();
  assert.equal(texts.street, 'Main St'); assert.equal(shown.dash, false);
  assert.match(texts.clock, /CST$/);
  g.player.mode = 'car'; g.player.v = 10;
  g.hud();
  assert.equal(shown.dash, true); assert.equal(texts.speed, '22'); assert.equal(texts.unit, 'mph');
  assert.equal(texts.extra, 'Limit 31');
  g.metric = true; g.hud();
  assert.equal(texts.speed, '36'); assert.equal(texts.unit, 'km/h'); assert.equal(texts.extra, 'Limit 50');
  g.player.mode = 'plane'; g.player.y = 200; g.player.throttle = 0.7; g.player.stall = false;
  g.hud();
  assert.equal(texts.street, 'Testville', 'high up the street label is the place');
  assert.match(texts.extra, /200 m up, throttle 70%/);
  g.player.stall = true; g.hud();
  assert.match(texts.extra, /^Stalling/);
});

test('lights paint lamp and headlight pools at night, nothing by day', () => {
  reset();
  let painted = -1;
  g.world.pools = new Float32Array(900 * 8);
  g.world.updateLights = (p, n) => { painted = n; };
  g.world.tiles.set('a', { ready: true, x: 0, z: 0, S: 1000, lamps: new Float32Array([10, 0, 10, 0, 0, 20, 0, 20, 0, 1]) });
  g.traffic.cars = [{ x: 5, z: 5, h: 0 }];
  U.uNight.value = 1;
  g.lights();
  assert.equal(painted, 2 + 2, 'two lamps plus head/tail pools for the traffic car');
  assert.ok(g.world.pools[2] > 0, 'pool radius written');
  U.uNight.value = 0;
  g.lights();
  assert.equal(painted, 0, 'daytime paints none');
});

test('setWaypoint only sets the job line when no errand is running', () => {
  reset();
  const jobs = []; g.ui.job = (t) => jobs.push(t);
  g.setWaypoint({ name: 'Bakery' });
  assert.deepEqual(jobs, ['Find Bakery']); assert.equal(g.waypoint.name, 'Bakery');
  g.quests.job = {}; g.setWaypoint(null);
  assert.equal(jobs.length, 1, 'errand keeps its job line');
  assert.equal(g.waypoint, null);
});

test('ride on foot re-places the player; ride a car sits them on the nearest street', () => {
  reset();
  let placed = null; g.player.place = (...a) => { placed = a; };
  g.player.x = 7; g.player.z = 8; g.player.h = 1;
  g.ride('foot');
  assert.deepEqual(placed, [7, 8, 1]);
  let sat = null; g.sit = (...a) => { sat = a; };
  g.world.nearestStreet = () => ({ x: 10, z: 20, dx: 1, dz: 0, e: { w: 8 } });
  g.ride('sedan');
  assert.equal(sat[0], 'sedan');
  assert.deepEqual([sat[2], sat[3]], [10, 20 + 1.8], 'offset to the kerb side');
  assert.ok(COLORS.includes(sat[1]));
});

test('standSomewhere stays on open ground, else steps to the kerb', () => {
  reset();
  let placed = null; g.player.place = (...a) => { placed = a; };
  g.standSomewhere();
  assert.deepEqual(placed, [0, 0, 0], 'open spawn, no street: stand at the pin');
  g.world.blocked = () => true;
  g.world.nearestStreet = () => ({ x: 5, z: 6, dx: 0, dz: 1, d: 3, e: { walk: false, w: 8 } });
  g.standSomewhere();
  assert.deepEqual(placed, [5 - 1.5, 6, 0], 'blocked spawn: kerb beside the street, facing along it');
});

test('hook throttles repeat notes and suspends audio while hidden', () => {
  reset();
  const added = [], bumps = [];
  g.quests.add = (...a) => added.push(a);
  g.audio.bump = (v) => bumps.push(v);
  let suspended = 0, resumed = 0;
  g.audio.ctx = { suspend: () => { suspended++; }, resume: () => { resumed++; } };
  g.hook();
  g.player.v = 20; g.player.onLand(); g.player.onLand();
  assert.equal(added.length, 1, 'smooth-landing credit throttled');
  g.player.onBump(9); g.player.onBump(9);
  assert.equal(bumps.filter((v) => v === 9).length, 2, 'every bump thuds');
  assert.equal(added.filter((a) => a[0] === -3).length, 1, 'Goodwill dock throttled');
  g.player.onWater(); g.player.onWater();
  assert.equal(g.ui.notes.filter((n) => /water/.test(n)).length, 1);
  document.hidden = true; listeners.visibilitychange();
  assert.equal(suspended, 1);
  document.hidden = false; listeners.visibilitychange();
  assert.equal(resumed, 1);
});
