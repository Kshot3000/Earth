// Loader hooks for tests/site.test.js: src/site.js imports MapLibre, its CSS
// and a Vite worker URL, none of which Node can load. Swap those three for
// stubs that record what the page asks of the map on globalThis.__site, so
// the landing page logic itself can run headless under `node --test`.
export async function resolve(specifier, context, next) {
  if (specifier === 'maplibre-gl') return { url: 'stub:maplibre-gl', shortCircuit: true };
  if (specifier.endsWith('.css')) return { url: 'stub:css', shortCircuit: true };
  if (specifier.includes('?worker&url')) return { url: 'stub:worker', shortCircuit: true };
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (url === 'stub:css') return { format: 'module', source: '', shortCircuit: true };
  if (url === 'stub:worker') return { format: 'module', source: "export default 'stub-worker-url';", shortCircuit: true };
  if (url === 'stub:maplibre-gl') return { format: 'module', shortCircuit: true, source: `
    const S = globalThis.__site ??= { maps: [], markers: [], controls: [], workerUrl: null };
    export function setWorkerUrl(u) { S.workerUrl = u; }
    export class NavigationControl { constructor(opts) { this.opts = opts; S.controls.push(this); } }
    export class Marker {
      constructor(opts = {}) { this.opts = opts; this.lngLat = null; this.map = null; this.removed = 0; S.markers.push(this); }
      setLngLat(ll) { this.lngLat = ll; return this; }
      addTo(map) { this.map = map; return this; }
      remove() { this.map = null; this.removed++; }
    }
    export class Map {
      constructor(opts) {
        this.opts = opts; this.handlers = {}; this.onceHandlers = {}; this.zoom = opts.zoom;
        this.center = { lng: opts.center[0], lat: opts.center[1] };
        this.features = []; this.featureQueries = []; this.padding = null; this.addedControls = [];
        this.jumps = []; this.flies = []; S.maps.push(this);
      }
      addControl(c, pos) { this.addedControls.push([c, pos]); }
      setPadding(p) { this.padding = p; }
      on(ev, fn) { (this.handlers[ev] ??= []).push(fn); }
      once(ev, fn) { (this.onceHandlers[ev] ??= []).push(fn); }
      getZoom() { return this.zoom; }
      getCenter() { return this.center; }
      jumpTo(o) { this.jumps.push(o); this.center = o.center; }
      flyTo(o) { this.flies.push(o); }
      querySourceFeatures(source, opts) { this.featureQueries.push([source, opts]); return this.features; }
    }
  ` };
  return next(url, context);
}
