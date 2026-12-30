import { Q, FAR_Z, Z } from '../geo.js';
import { heights } from './dem.js';
import { fromBaked, fromVectorTile } from './source.js';
import { buildTile, buildFar } from './tile.js';

const LIVE = 'https://tiles.openfreemap.org/planet';
const timed = (url) => fetch(url, { signal: AbortSignal.timeout(15000) }); // a hung request must not stall its tile for good
let template = null; // resolved once; the service versions its tile paths
const getTemplate = () => (template ||= timed(LIVE).then((r) => r.json()).then((j) => { if (!j.tiles?.[0]) throw new Error('no tile template'); return j.tiles[0]; }).catch((e) => { template = null; throw e; }));

async function features(z, x, y, S, baked) {
  if (baked) try { const r = await timed(`${baked}/${z}/${x}/${y}.json`); if (r.ok) return { f: fromBaked(await r.json(), S), src: 'city' }; } catch { /* baked copy unreachable or corrupt: fall through to the live source */ }
  const url = (await getTemplate()).replace('{z}', z).replace('{x}', x).replace('{y}', y), r = await timed(url);
  if (r.status === 404 || r.status === 204) return { f: fromBaked({}, S), src: 'empty' };
  if (!r.ok) throw new Error(`map tile ${r.status}`);
  const buf = await r.arrayBuffer(); return { f: fromBaked(buf.byteLength ? fromVectorTile(buf) : {}, S), src: 'live' };
}

self.onmessage = async ({ data: q }) => {
  const { id, z, x, y, S, baked, waterLevel, lat, dry, models } = q;
  try {
    const [grid, got] = await Promise.all([heights(z, x, y), features(z, x, y, S, baked).catch((e) => ({ f: fromBaked({}, S), src: 'missing', error: String(e) }))]);
    const out = z === FAR_Z ? buildFar(got.f, grid, S, waterLevel, dry) : buildTile(got.f, grid, S, x, y, { waterLevel, lat, dry, models });
    const move = new Set(); const walk = (o) => { if (o?.buffer instanceof ArrayBuffer) move.add(o.buffer); else if (o && typeof o === 'object') for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v); }; walk(out);
    self.postMessage({ id, out, src: got.src, error: got.error }, [...move]);
  } catch (e) { self.postMessage({ id, error: String(e?.stack || e) }); }
};
