import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
maplibregl.setWorkerUrl(workerUrl);
const $ = (id) => document.getElementById(id), KENOSHA = [-87.8152, 42.5836];
const wide = () => matchMedia('(min-width:761px)').matches;
const playUrl = (lon, lat, name) => `play.html?lon=${lon.toFixed(6)}&lat=${lat.toFixed(6)}${name ? `&name=${encodeURIComponent(name)}` : ''}`;
const ofm = 'https://tiles.openfreemap.org', at = (...s) => ['interpolate', ['linear'], ['zoom'], ...s], text = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']];

const map = new maplibregl.Map({
  container: 'globe', center: [-96, 34], zoom: wide() ? 2.1 : 0.9, maxZoom: 17.5, attributionControl: { compact: true }, fadeDuration: 150,
  style: { version: 8, projection: { type: 'globe' }, glyphs: `${ofm}/fonts/{fontstack}/{range}.pbf`,
    sky: { 'sky-color': '#0b1013', 'horizon-color': '#7fb2d8', 'fog-color': '#0b1013', 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.9, 5, 0.6, 7, 0] },
    sources: { marble: { type: 'image', url: new URL('img/earth.jpg', document.baseURI).href, coordinates: [[-180, 85.0511], [180, 85.0511], [180, -85.0511], [-180, -85.0511]] }, ofm: { type: 'vector', url: `${ofm}/planet` } },
    layers: [
      { id: 'space', type: 'background', paint: { 'background-color': '#16242b' } },
      { id: 'marble', type: 'raster', source: 'marble', paint: { 'raster-opacity': at(5, 1, 7.5, 0.12), 'raster-fade-duration': 0, 'raster-contrast': 0.08, 'raster-brightness-min': 0.03 } },
      { id: 'park', type: 'fill', source: 'ofm', 'source-layer': 'landcover', minzoom: 7, filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass']]], paint: { 'fill-color': '#1d3a2c', 'fill-opacity': 0.7 } },
      { id: 'water', type: 'fill', source: 'ofm', 'source-layer': 'water', minzoom: 5, paint: { 'fill-color': '#1f5066', 'fill-opacity': at(5, 0, 7.5, 1) } },
      { id: 'border', type: 'line', source: 'ofm', 'source-layer': 'boundary', filter: ['<=', ['get', 'admin_level'], 4], paint: { 'line-color': '#fff', 'line-opacity': ['match', ['get', 'admin_level'], 2, 0.5, 0.22], 'line-width': 0.8 } },
      { id: 'minor', type: 'line', source: 'ofm', 'source-layer': 'transportation', minzoom: 11, filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'tertiary']]], paint: { 'line-color': '#8fa0a6', 'line-width': at(11, 0.3, 17, 7) } },
      { id: 'major', type: 'line', source: 'ofm', 'source-layer': 'transportation', minzoom: 5, filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary']]], paint: { 'line-color': '#e9ede9', 'line-opacity': at(5, 0.25, 9, 0.9), 'line-width': at(5, 0.4, 17, 11) } },
      { id: 'house', type: 'fill', source: 'ofm', 'source-layer': 'building', minzoom: 13, paint: { 'fill-color': '#4a5a60' } },
      { id: 'road-name', type: 'symbol', source: 'ofm', 'source-layer': 'transportation_name', minzoom: 13, layout: { 'symbol-placement': 'line', 'text-field': text, 'text-font': ['Noto Sans Regular'], 'text-size': 12 }, paint: { 'text-color': '#fff', 'text-halo-color': '#16242b', 'text-halo-width': 1.4 } },
      { id: 'town', type: 'symbol', source: 'ofm', 'source-layer': 'place', minzoom: 3, filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'village', 'state']]], layout: { 'text-field': text, 'text-font': ['Noto Sans Bold'], 'text-size': at(3, 11, 10, 17), 'symbol-sort-key': ['get', 'rank'] }, paint: { 'text-color': '#fff', 'text-halo-color': 'rgba(11,16,19,.85)', 'text-halo-width': 1.4 } },
      { id: 'country', type: 'symbol', source: 'ofm', 'source-layer': 'place', maxzoom: 6, filter: ['==', ['get', 'class'], 'country'], layout: { 'text-field': text, 'text-font': ['Noto Sans Bold'], 'text-size': 13 }, paint: { 'text-color': '#fff', 'text-halo-color': 'rgba(11,16,19,.85)', 'text-halo-width': 1.4 } },
    ] },
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: false }), 'top-right');
map.getCanvas().setAttribute('aria-label', 'Globe. Arrow keys move, plus and minus zoom, Enter chooses the centre.');
if (wide()) map.setPadding({ left: Math.min(520, innerWidth * 0.34), top: 0, right: 0, bottom: 0 });
map.on('error', (e) => console.warn('map', e.error?.message));

const sign = document.createElement('a'); sign.className = 'blade'; sign.href = 'play.html'; sign.textContent = 'Kenosha'; new maplibregl.Marker({ element: sign, anchor: 'bottom', offset: [0, -4] }).setLngLat(KENOSHA).addTo(map); const hideSign = () => { sign.hidden = map.getZoom() > 11; }; map.on('zoom', hideSign);
const pin = new maplibregl.Marker({ color: '#ffb24a' });

// The globe drifts until someone takes over
let drift = !matchMedia('(prefers-reduced-motion:reduce)').matches, last = 0; for (const e of ['mousedown', 'touchstart', 'wheel', 'keydown']) $('globe').addEventListener(e, () => { drift = false; }, { passive: true });
const spin = (t) => { if (!drift) return; if (last && !document.hidden) { const c = map.getCenter(); c.lng += Math.min(60, t - last) * 0.0011; map.jumpTo({ center: c }); } last = t; requestAnimationFrame(spin); }; map.once('load', () => requestAnimationFrame(spin));

function choose(lon, lat, name, info) { drift = false; pin.setLngLat([lon, lat]).addTo(map); $('chosen').hidden = false; $('chosenName').textContent = name || `${Math.abs(lat).toFixed(3)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon).toFixed(3)}° ${lon < 0 ? 'W' : 'E'}`; $('chosenInfo').textContent = info; $('go').href = playUrl(lon, lat, name); }
map.on('click', (e) => { const { lng, lat } = e.lngLat.wrap(); let best = null, bd = Infinity; if (map.getZoom() > 5) for (const f of map.querySourceFeatures('ofm', { sourceLayer: 'place', filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'village', 'suburb', 'hamlet']]] })) { const [x, y] = f.geometry.coordinates, d = Math.hypot((x - lng) * Math.cos((lat * Math.PI) / 180), y - lat); if (d < bd) { bd = d; best = f.properties; } } const name = best && bd < 0.12 ? best['name:en'] || best['name:latin'] || best.name : ''; choose(lng, lat, name, map.getZoom() < 9 ? 'Zoom in to choose the exact street, or go now.' : 'You will start on the street nearest the pin.'); });
// Keyboard: MapLibre moves the globe with arrows and +/-, Enter drops the pin at the centre
$('globe').addEventListener('keydown', (e) => { if (e.key !== 'Enter' || e.target.closest('a, button')) return; const c = map.getCenter().wrap(); choose(c.lng, c.lat, '', map.getZoom() < 9 ? 'Zoom in to choose the exact street, or go now.' : 'You will start on the street nearest the pin.'); $('go').focus(); });
$('clear').onclick = () => { $('chosen').hidden = true; pin.remove(); };

// Search
const hits = $('hits'); let timer, seq = 0;
async function find(q) { const n = ++seq; if (q.trim().length < 2) { hits.hidden = true; return; } let list, failed = false; try { const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=8&language=en&name=${encodeURIComponent(q.trim().split(',')[0])}`); if (!r.ok) throw new Error(r.status); list = (await r.json()).results || []; } catch { failed = true; list = []; } if (n !== seq) return; const hint = q.split(',')[1]?.trim().toLowerCase(); if (hint) list.sort((a, b) => +`${b.admin1} ${b.country}`.toLowerCase().includes(hint) - +`${a.admin1} ${a.country}`.toLowerCase().includes(hint));
  hits.hidden = false; if (!list.length) { const li = document.createElement('li'), p = document.createElement('p'); p.textContent = failed ? 'Search is not answering. You can still click the globe.' : 'No town by that name. Check the spelling, or click the globe.'; li.append(p); hits.replaceChildren(li); return; }
  hits.replaceChildren(...list.map((h) => { const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('small'); b.type = 'button'; s.textContent = [h.admin1, h.country].filter(Boolean).join(', '); b.append(h.name, s); b.onclick = () => { hits.hidden = true; $('q').value = h.name; choose(h.longitude, h.latitude, h.name, 'Click the map to move the pin to an exact street.'); map.flyTo({ center: [h.longitude, h.latitude], zoom: 13, duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 3500 }); if (!wide()) $('globe').scrollIntoView({ block: 'end' }); }; li.append(b); return li; })); }
$('q').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => find(e.target.value), 280); }); $('find').addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); find($('q').value).then(() => hits.querySelector('button')?.focus()); }); document.addEventListener('click', (e) => { if (!$('find').contains(e.target)) hits.hidden = true; }); $('find').addEventListener('keydown', (e) => { if (e.key === 'Escape') hits.hidden = true; });

$('others').replaceChildren(...[['Milwaukee', -87.9103, 43.0389], ['Chicago', -87.6244, 41.8827], ['New York', -73.9855, 40.758], ['San Francisco', -122.4103, 37.8024], ['Paris', 2.3376, 48.8606], ['Amsterdam', 4.8945, 52.3702], ['Tokyo', 139.7016, 35.6595], ['Rio de Janeiro', -43.1822, -22.9711], ['Cape Town', 18.4197, -33.9078], ['Sydney', 151.2108, -33.8599]].map(([n, x, y]) => { const li = document.createElement('li'), a = document.createElement('a'); a.className = 'blade'; a.href = playUrl(x, y, n); a.textContent = n; li.append(a); return li; }));
window.__map = map;
