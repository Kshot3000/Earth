import { test } from 'node:test';
import assert from 'node:assert/strict';

// src/worker/index.js is the tile worker entry point: it resolves the live
// tile template once, prefers a baked city copy, falls back to live vector
// tiles, builds detail (z14) or far (z12) tiles and posts the result back
// with every typed-array buffer in the transfer list. Heights come from
// dem.js; answering its Terrarium fetches 404 gives flat ground, which is
// all these tests need. Each load() imports a fresh copy of the module
// (query string) so the cached template starts empty.

let seq = 0;
async function load(route) {
  const posts = [], calls = [];
  globalThis.self = { postMessage: (m, t) => posts.push({ m, t }) };
  globalThis.fetch = async (url) => {
    calls.push(url);
    if (url.includes('terrarium')) return { ok: false, status: 404 };
    return route(url);
  };
  await import(`../src/worker/index.js?case=${seq++}`);
  const handler = globalThis.self.onmessage;
  const send = async (q) => {
    const before = posts.length;
    await handler({ data: { id: 1, z: 14, x: 100, y: 200, S: 1000, waterLevel: 0, lat: 42, dry: 0, models: [], ...q } });
    assert.equal(posts.length, before + 1, 'exactly one reply per message');
    return posts.at(-1);
  };
  return { posts, calls, send };
}

const planet = (tiles = ['https://tiles.example/{z}/{x}/{y}.pbf']) => ({ ok: true, status: 200, json: async () => ({ tiles }) });
const live = (status, body) => ({
  ok: status >= 200 && status < 300, status,
  json: async () => body,
  arrayBuffer: async () => (body instanceof ArrayBuffer ? body : new ArrayBuffer(0)),
});

test('live 404 is an empty detail tile; template resolved once, coords substituted', async () => {
  const { calls, send } = await load((url) => (url.endsWith('/planet') ? planet() : live(404)));
  const { m } = await send({ id: 'a' });
  assert.equal(m.id, 'a'); assert.equal(m.src, 'empty'); assert.equal(m.error, undefined);
  assert.ok(m.out.terrain.pos.length > 0 && m.out.grid.length === 131 * 131);
  assert.deepEqual(m.out.places, []);
  await send({ id: 'b', x: 101 });
  assert.equal(calls.filter((u) => u.endsWith('/planet')).length, 1, 'template fetched once');
  assert.ok(calls.includes('https://tiles.example/14/100/200.pbf'));
  assert.ok(calls.includes('https://tiles.example/14/101/200.pbf'));
});

test('live 204 is also an empty tile', async () => {
  const { send } = await load((url) => (url.endsWith('/planet') ? planet() : live(204)));
  const { m } = await send({});
  assert.equal(m.src, 'empty'); assert.equal(m.error, undefined); assert.ok(m.out.terrain);
});

test('baked copy wins and live is never asked', async () => {
  const baked = { p: [['Bakery', 'shop', 8192, 4096]] }; // stored coords are Q=16384 across
  const { calls, send } = await load((url) => {
    assert.ok(url.startsWith('https://baked.example/'), `unexpected fetch ${url}`);
    return { ok: true, status: 200, json: async () => baked };
  });
  const { m } = await send({ baked: 'https://baked.example' });
  assert.equal(m.src, 'city');
  assert.deepEqual(m.out.places, [{ name: 'Bakery', cat: 'shop', x: 500, z: 250 }]); // scaled by S/Q
  assert.ok(calls.includes('https://baked.example/14/100/200.json'));
});

test('baked miss falls through to live; empty live body is a live empty tile', async () => {
  const { calls, send } = await load((url) => {
    if (url.startsWith('https://baked.example/')) return live(404);
    if (url.endsWith('/planet')) return planet();
    return live(200, new ArrayBuffer(0));
  });
  const { m } = await send({ baked: 'https://baked.example' });
  assert.equal(m.src, 'live'); assert.equal(m.error, undefined); assert.deepEqual(m.out.places, []);
  assert.ok(calls.some((u) => u.includes('tiles.example')));
});

test('live server error still builds a tile, reported as missing with the error', async () => {
  const { send } = await load((url) => (url.endsWith('/planet') ? planet() : live(500)));
  const { m } = await send({});
  assert.equal(m.src, 'missing');
  assert.match(m.error, /map tile 500/);
  assert.ok(m.out.terrain.pos.length > 0, 'empty tile still built so the world has ground');
});

test('unreadable live body is missing, not a crash', async () => {
  const junk = new Uint8Array([255, 255, 255, 255, 15]).buffer;
  const { send } = await load((url) => (url.endsWith('/planet') ? planet() : live(200, junk)));
  const { m } = await send({});
  assert.equal(m.src, 'missing'); assert.ok(m.error); assert.ok(m.out.terrain);
});

test('baked fetch throwing is missing (no live fallback once baked was asked)', async () => {
  const { calls, send } = await load((url) => { throw new Error(`down: ${url}`); });
  const { m } = await send({ baked: 'https://baked.example' });
  assert.equal(m.src, 'missing'); assert.match(m.error, /down:/);
  assert.ok(!calls.some((u) => u.endsWith('/planet')), 'live template not consulted');
  assert.ok(m.out.terrain);
});

test('a failed template lookup is retried on the next message', async () => {
  let planets = 0;
  const { send } = await load((url) => {
    if (url.endsWith('/planet')) { planets++; if (planets === 1) throw new Error('offline'); return planet(); }
    return live(404);
  });
  const first = await send({ id: 1 });
  assert.equal(first.m.src, 'missing'); assert.match(first.m.error, /offline/);
  const second = await send({ id: 2 });
  assert.equal(second.m.src, 'empty'); assert.equal(second.m.error, undefined);
  assert.equal(planets, 2, 'failure cleared the cached template promise');
});

test('far zoom builds the far tile shape only', async () => {
  const { send } = await load((url) => (url.endsWith('/planet') ? planet() : live(404)));
  const { m, t } = await send({ z: 12, x: 25, y: 50, S: 4000, dry: 1 });
  assert.equal(m.src, 'empty');
  assert.deepEqual(Object.keys(m.out).sort(), ['areas', 'terrain', 'water']);
  assert.ok(t.length > 0 && t.every((b) => b instanceof ArrayBuffer));
});

test('transfer list holds every typed-array buffer in the reply, once each', async () => {
  const { send } = await load((url) => (url.endsWith('/planet') ? planet() : live(404)));
  const { m, t } = await send({});
  const wanted = new Set();
  const walk = (o) => {
    if (ArrayBuffer.isView(o)) wanted.add(o.buffer);
    else if (o && typeof o === 'object') for (const v of Object.values(o)) walk(v);
  };
  walk(m.out);
  assert.ok(wanted.size > 10, 'detail tile carries many buffers');
  assert.equal(new Set(t).size, t.length, 'no buffer transferred twice');
  for (const b of wanted) assert.ok(t.includes(b), 'every buffer is transferred, none copied');
  assert.ok(t.includes(m.out.grid.buffer) && t.includes(m.out.terrain.pos.buffer));
});

test('a failure after the build replies with id and error only', async () => {
  const posts = [];
  globalThis.self = {
    postMessage: (m, t) => { if (!posts.length) { posts.push(null); throw new Error('clone failed'); } posts.push({ m, t }); },
  };
  globalThis.fetch = async (url) => (url.includes('terrarium') ? { ok: false, status: 404 }
    : url.endsWith('/planet') ? planet() : live(404));
  await import(`../src/worker/index.js?case=${seq++}`);
  await globalThis.self.onmessage({ data: { id: 9, z: 14, x: 100, y: 200, S: 1000, waterLevel: 0, lat: 42, dry: 0, models: [] } });
  const { m, t } = posts.at(-1);
  assert.equal(m.id, 9);
  assert.match(m.error, /clone failed/);
  assert.equal(m.out, undefined); assert.equal(m.src, undefined); assert.equal(t, undefined);
});
