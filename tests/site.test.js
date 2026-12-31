import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// src/site.js is the landing page: a MapLibre globe, a town search and a list
// of places to try. MapLibre, its CSS and the Vite worker URL are stubbed by
// tests/site-stubs.mjs (the stub map records everything on globalThis.__site);
// the DOM, fetch, matchMedia and requestAnimationFrame are stubbed here, so
// the page logic itself runs headless.
register('./site-stubs.mjs', import.meta.url);

const els = {}, docListeners = {}, raf = [], fetched = [];
function mkEl(tag = 'div') {
  return {
    tag, children: [], listeners: {}, textContent: '', className: '', href: '', value: '',
    hidden: false, type: '', focused: 0, scrolled: 0,
    append(...nodes) { this.children.push(...nodes); },
    replaceChildren(...nodes) { this.children = nodes; },
    addEventListener(ev, fn) { (this.listeners[ev] ??= []).push(fn); },
    querySelector(sel) {
      for (const c of this.children) {
        if (c && typeof c === 'object') {
          if (c.tag === sel) return c;
          const hit = c.querySelector?.(sel); if (hit) return hit;
        }
      }
      return null;
    },
    contains(target) { return target === this || this.children.some((c) => c && typeof c === 'object' && c.contains?.(target)); },
    scrollIntoView() { this.scrolled++; },
    focus() { this.focused++; },
  };
}
globalThis.document = {
  getElementById: (id) => (els[id] ??= mkEl()),
  createElement: (tag) => mkEl(tag),
  baseURI: 'https://earth.example/', hidden: false,
  addEventListener: (ev, fn) => { (docListeners[ev] ??= []).push(fn); },
};
globalThis.window = globalThis;
globalThis.innerWidth = 1200;
globalThis.addEventListener = () => {};
globalThis.matchMedia = (q) => ({ matches: q.includes('min-width') }); // wide screen, motion allowed
globalThis.requestAnimationFrame = (fn) => { raf.push(fn); return raf.length; };
let fetchImpl = async () => ({ ok: true, json: async () => ({ results: [] }) });
globalThis.fetch = (url) => { fetched.push(String(url)); return fetchImpl(String(url)); };

let map, sign, pin;
before(async () => {
  await import('../src/site.js');
  map = globalThis.__site.maps[0];
  [sign, pin] = globalThis.__site.markers;
});
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0)); };
const submit = async (q) => { els.q.value = q; els.find.listeners.submit[0]({ preventDefault() {} }); await flush(); };
const clickMap = (lng, lat) => map.handlers.click[0]({ lngLat: { wrap: () => ({ lng, lat }) } });

test('the globe is built wide-screen first, with the marble, labels and worker wired', () => {
  assert.equal(globalThis.__site.workerUrl, 'stub-worker-url');
  assert.equal(globalThis.__map, map);
  assert.equal(map.opts.container, 'globe');
  assert.deepEqual(map.opts.center, [-96, 34]);
  assert.equal(map.opts.zoom, 2.1, 'wide screen starts further out');
  assert.equal(map.opts.maxZoom, 17.5);
  assert.deepEqual(map.opts.attributionControl, { compact: true });
  const style = map.opts.style;
  assert.equal(style.version, 8);
  assert.deepEqual(style.projection, { type: 'globe' });
  assert.equal(style.glyphs, 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf');
  assert.equal(style.sources.marble.url, 'https://earth.example/img/earth.jpg');
  assert.deepEqual(style.sources.marble.coordinates, [[-180, 85.0511], [180, 85.0511], [180, -85.0511], [-180, -85.0511]]);
  assert.equal(style.sources.ofm.url, 'https://tiles.openfreemap.org/planet');
  assert.deepEqual(style.layers.map((l) => l.id),
    ['space', 'marble', 'park', 'water', 'border', 'minor', 'major', 'house', 'road-name', 'town', 'country']);
  assert.equal(map.addedControls.length, 1);
  assert.deepEqual(map.addedControls[0][0].opts, { visualizePitch: false });
  assert.equal(map.addedControls[0][1], 'top-right');
  assert.ok(Math.abs(map.padding.left - 408) < 1e-9, 'panel takes 34% of 1200px, capped at 520');
  assert.deepEqual([map.padding.top, map.padding.right, map.padding.bottom], [0, 0, 0]);
});

test('the Kenosha sign sits on Kenosha and hides once zoomed past town level', () => {
  const el = sign.opts.element;
  assert.equal(el.tag, 'a'); assert.equal(el.className, 'blade');
  assert.equal(el.href, 'play.html'); assert.equal(el.textContent, 'Kenosha');
  assert.deepEqual(sign.lngLat, [-87.8152, 42.5836]);
  assert.equal(sign.map, map);
  map.zoom = 11; map.handlers.zoom[0](); assert.equal(el.hidden, false);
  map.zoom = 11.5; map.handlers.zoom[0](); assert.equal(el.hidden, true);
});

test('the globe drifts east until the visitor takes over', () => {
  map.onceHandlers.load[0]();
  assert.equal(raf.length, 1, 'drift starts on load');
  raf.shift()(1000); // first frame only sets the clock
  assert.equal(map.jumps.length, 0);
  raf.shift()(1016);
  assert.ok(Math.abs(map.center.lng - (-96 + 16 * 0.0011)) < 1e-9, '16 ms of drift');
  raf.shift()(3000); // a long frame is capped, not a leap
  assert.ok(Math.abs(map.center.lng - (-96 + 76 * 0.0011)) < 1e-9, 'frame capped at 60 ms');
  document.hidden = true;
  raf.shift()(3016);
  assert.ok(Math.abs(map.center.lng - (-96 + 76 * 0.0011)) < 1e-9, 'no drift while the tab is hidden');
  document.hidden = false;
  els.globe.listeners.mousedown[0]();
  const queued = raf.length;
  raf.shift()(3032);
  assert.equal(raf.length, queued - 1, 'taking over stops the drift loop');
});

test('the other-places list links straight into the game', () => {
  const items = els.others.children;
  assert.equal(items.length, 10);
  const links = items.map((li) => li.children[0]);
  assert.deepEqual(links.map((a) => a.textContent),
    ['Milwaukee', 'Chicago', 'New York', 'San Francisco', 'Paris', 'Amsterdam', 'Tokyo', 'Rio de Janeiro', 'Cape Town', 'Sydney']);
  assert.ok(links.every((a) => a.className === 'blade'));
  assert.equal(links[0].href, 'play.html?lon=-87.910300&lat=43.038900&name=Milwaukee');
  assert.equal(links[7].href, 'play.html?lon=-43.182200&lat=-22.971100&name=Rio%20de%20Janeiro');
  assert.equal(links[9].href, 'play.html?lon=151.210800&lat=-33.859900&name=Sydney');
});

test('clicking near a town chooses that town by name', () => {
  map.zoom = 12;
  map.features = [
    { geometry: { coordinates: [-87.7, 42.7] }, properties: { name: 'Farther' } },
    { geometry: { coordinates: [-87.91, 42.61] }, properties: { 'name:en': 'Nearville', name: 'Near' } },
  ];
  clickMap(-87.9, 42.6);
  assert.deepEqual(map.featureQueries.at(-1), ['ofm', { sourceLayer: 'place', filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'village', 'suburb', 'hamlet']]] }]);
  assert.equal(els.chosen.hidden, false);
  assert.equal(els.chosenName.textContent, 'Nearville');
  assert.equal(els.chosenInfo.textContent, 'You will start on the street nearest the pin.');
  assert.equal(els.go.href, 'play.html?lon=-87.900000&lat=42.600000&name=Nearville');
  assert.deepEqual(pin.lngLat, [-87.9, 42.6]);
  assert.equal(pin.map, map);
});

test('clicking empty country falls back to coordinates, hemisphere letters and all', () => {
  map.zoom = 10; map.features = [];
  clickMap(151.21, -33.86);
  assert.equal(els.chosenName.textContent, '33.860° S, 151.210° E');
  assert.equal(els.go.href, 'play.html?lon=151.210000&lat=-33.860000', 'no name, no name parameter');
  map.zoom = 6;
  clickMap(-87.9, 42.6);
  assert.equal(els.chosenName.textContent, '42.600° N, 87.900° W');
  assert.equal(els.chosenInfo.textContent, 'Zoom in to choose the exact street, or go now.');
});

test('zoomed right out, a click does not even ask for places', () => {
  map.zoom = 5;
  const before = map.featureQueries.length;
  clickMap(0, 0);
  assert.equal(map.featureQueries.length, before);
  assert.equal(els.chosenInfo.textContent, 'Zoom in to choose the exact street, or go now.');
});

test('pick again hides the choice and lifts the pin', () => {
  const removed = pin.removed;
  els.clear.onclick();
  assert.equal(els.chosen.hidden, true);
  assert.equal(pin.removed, removed + 1);
  assert.equal(pin.map, null);
});

test('search asks Open-Meteo for the town before the comma and sorts by the hint after it', async () => {
  fetchImpl = async () => ({ ok: true, json: async () => ({ results: [
    { name: 'Springfield', admin1: 'Missouri', country: 'United States', longitude: -93.2923, latitude: 37.209 },
    { name: 'Springfield', admin1: 'Illinois', country: 'United States', longitude: -89.6501, latitude: 39.7817 },
  ] }) });
  fetched.length = 0;
  await submit('Springfield, Illinois');
  assert.deepEqual(fetched, ['https://geocoding-api.open-meteo.com/v1/search?count=8&language=en&name=Springfield']);
  assert.equal(els.hits.hidden, false);
  const buttons = els.hits.children.map((li) => li.children[0]);
  assert.equal(buttons.length, 2);
  assert.equal(buttons[0].children[0], 'Springfield');
  assert.equal(buttons[0].children[1].textContent, 'Illinois, United States', 'the hint puts Illinois first');
  assert.equal(buttons[1].children[1].textContent, 'Missouri, United States');
  assert.equal(buttons[0].focused, 1, 'submitting focuses the first hit');

  buttons[0].onclick();
  assert.equal(els.hits.hidden, true);
  assert.equal(els.q.value, 'Springfield');
  assert.equal(els.chosenName.textContent, 'Springfield');
  assert.equal(els.go.href, 'play.html?lon=-89.650100&lat=39.781700&name=Springfield');
  assert.deepEqual(map.flies.at(-1), { center: [-89.6501, 39.7817], zoom: 13, duration: 3500 });
});

test('typing debounces the search instead of asking per keystroke', async () => {
  fetched.length = 0;
  els.q.value = 'Kenosha';
  els.q.listeners.input[0]({ target: els.q });
  els.q.listeners.input[0]({ target: els.q });
  assert.equal(fetched.length, 0, 'nothing asked yet');
  await new Promise((r) => setTimeout(r, 340));
  assert.equal(fetched.length, 1, 'one ask after the pause');
  assert.match(fetched[0], /name=Kenosha$/);
});

test('a one-letter search asks nothing and hides the list', async () => {
  fetched.length = 0; els.hits.hidden = false;
  await submit(' K ');
  assert.equal(fetched.length, 0);
  assert.equal(els.hits.hidden, true);
});

test('no match and a dead search service each say so, and still offer the globe', async () => {
  fetchImpl = async () => ({ ok: true, json: async () => ({}) });
  await submit('Nowhereville');
  assert.equal(els.hits.hidden, false);
  assert.equal(els.hits.children[0].children[0].textContent, 'No town by that name. Check the spelling, or click the globe.');

  fetchImpl = async () => { throw new Error('down'); };
  await submit('Kenosha');
  assert.equal(els.hits.children[0].children[0].textContent, 'Search is not answering. You can still click the globe.');

  fetchImpl = async () => ({ ok: false, status: 503, json: async () => ({}) });
  await submit('Kenosha');
  assert.equal(els.hits.children[0].children[0].textContent, 'Search is not answering. You can still click the globe.');
});

test('a slow earlier search never overwrites a newer one', async () => {
  const pending = [];
  fetchImpl = () => new Promise((resolve) => pending.push(resolve));
  els.q.value = 'Alpha'; els.find.listeners.submit[0]({ preventDefault() {} });
  els.q.value = 'Beta'; els.find.listeners.submit[0]({ preventDefault() {} });
  pending[1]({ ok: true, json: async () => ({ results: [{ name: 'Beta', admin1: '', country: 'B-land', longitude: 1, latitude: 2 }] }) });
  await flush();
  assert.equal(els.hits.children[0].children[0].children[0], 'Beta');
  pending[0]({ ok: true, json: async () => ({ results: [{ name: 'Alpha', admin1: '', country: 'A-land', longitude: 3, latitude: 4 }] }) });
  await flush();
  assert.equal(els.hits.children[0].children[0].children[0], 'Beta', 'the stale answer is dropped');
});

test('Escape and clicking away close the search list; clicking in the form does not', () => {
  els.hits.hidden = false;
  els.find.listeners.keydown[0]({ key: 'Escape' });
  assert.equal(els.hits.hidden, true);
  els.hits.hidden = false;
  docListeners.click[0]({ target: els.find });
  assert.equal(els.hits.hidden, false);
  docListeners.click[0]({ target: els.globe });
  assert.equal(els.hits.hidden, true);
});

test('map errors are logged, not thrown at the visitor', () => {
  const real = console.warn, seen = [];
  console.warn = (...a) => seen.push(a);
  try { map.handlers.error[0]({ error: new Error('tile gone') }); map.handlers.error[0]({}); }
  finally { console.warn = real; }
  assert.deepEqual(seen, [['map', 'tile gone'], ['map', undefined]]);
});
