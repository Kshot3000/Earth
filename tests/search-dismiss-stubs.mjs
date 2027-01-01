// Loader hooks for tests/search-dismiss.test.js: src/site.js imports
// MapLibre, its CSS and a Vite worker URL, none of which Node can load.
// Swap those three for inert stubs so the landing-page logic itself can
// run headless under `node --test`.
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
    export function setWorkerUrl() {}
    export class NavigationControl {}
    export class Marker {
      setLngLat() { return this; }
      addTo() { return this; }
      remove() {}
    }
    export class Map {
      constructor(opts) { this.opts = opts; this.zoom = opts.zoom; this.center = { lng: opts.center[0], lat: opts.center[1] }; }
      addControl() {}
      setPadding() {}
      on() {}
      once() {}
      getZoom() { return this.zoom; }
      getCenter() { return this.center; }
      jumpTo() {}
      flyTo() {}
      querySourceFeatures() { return []; }
    }
  ` };
  return next(url, context);
}
