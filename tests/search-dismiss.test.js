import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// Dismissing the town-search results must stay dismissed. Escape and
// clicking away used to only hide the list: the 280 ms debounce timer
// still fired, and an in-flight geocoding reply still landed, either of
// which reopened the list after the visitor had closed it. MapLibre, its
// CSS and the Vite worker URL are stubbed by search-dismiss-stubs.mjs;
// the DOM and fetch are stubbed here.
register('./search-dismiss-stubs.mjs', import.meta.url);

const els = {}, docListeners = [];
function mkEl(tag = 'div') {
  return {
    tag, children: [], listeners: {}, textContent: '', className: '', href: '', value: '',
    hidden: false, type: '', focused: 0,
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
    scrollIntoView() {},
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
globalThis.matchMedia = (q) => ({ matches: q.includes('min-width') });
globalThis.requestAnimationFrame = () => 0;
let fetched = 0, fetchImpl = async () => ({ ok: true, json: async () => ({ results: [] }) });
globalThis.fetch = (url) => { fetched++; return fetchImpl(String(url)); };

const TOWN = { name: 'Kenosha', admin1: 'Wisconsin', country: 'United States', longitude: -87.8152, latitude: 42.5836 };
const reply = (results) => ({ ok: true, json: async () => ({ results }) });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const flush = async () => { for (let i = 0; i < 5; i++) await wait(0); };
const escape = () => els.find.listeners.keydown[0]({ key: 'Escape' });
const submit = (q) => { els.q.value = q; els.find.listeners.submit[0]({ preventDefault() {} }); };

before(async () => {
  await import('../src/site.js');
  els.find.children = [els.q, els.hits];
  els.hits.hidden = true;
});

test('Escape before the debounce fires cancels the search', async () => {
  fetched = 0;
  els.q.value = 'Kenosha';
  els.q.listeners.input[0]({ target: els.q });
  escape();
  await wait(400); // past the 280 ms debounce
  assert.equal(fetched, 0, 'the pending timer still ran the search');
  assert.equal(els.hits.hidden, true, 'the dismissed list reopened');
});

test('Escape while the geocoder is answering drops the late reply', async () => {
  let land;
  fetchImpl = () => new Promise((r) => { land = () => r(reply([TOWN])); });
  submit('Kenosha');
  escape();
  land();
  await flush();
  assert.equal(els.hits.hidden, true, 'the late reply reopened the dismissed list');
});

test('clicking away while the geocoder is answering drops the late reply', async () => {
  let land;
  fetchImpl = () => new Promise((r) => { land = () => r(reply([TOWN])); });
  submit('Kenosha');
  docListeners.click[0]({ target: els.globe });
  land();
  await flush();
  assert.equal(els.hits.hidden, true, 'the late reply reopened the dismissed list');
});

test('a search that is not dismissed still shows its results', async () => {
  fetchImpl = async () => reply([TOWN]);
  submit('Kenosha');
  await flush();
  assert.equal(els.hits.hidden, false);
  assert.equal(els.hits.children.length, 1);
  escape();
  assert.equal(els.hits.hidden, true);
});
