// Loader hooks for tests/parked-oneway-side.test.js: src/worker/tile.js
// imports earcut and the building builder, neither of which street parking
// needs. Swap them for inert stubs so it runs headless.
export async function resolve(specifier, context, next) {
  if (specifier === 'earcut') return { url: 'stub:earcut', shortCircuit: true };
  if (specifier.endsWith('/buildings.js')) return { url: 'stub:buildings', shortCircuit: true };
  return next(specifier, context);
}
export async function load(url, context, next) {
  if (url === 'stub:earcut') return { format: 'module', source: 'export default () => [];', shortCircuit: true };
  if (url === 'stub:buildings') return { format: 'module', shortCircuit: true, source: `
    export const addBuilding = (m, b) => ({ ring: b.ring, base: 0, top: 3, kind: b.kind });
    export const fitModel = () => null;
    export const foundation = () => {};
    export const inside = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
    export const ringArea = (p) => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += (p[j] + p[i]) * (p[j + 1] - p[i + 1]); return a / 2; };
  ` };
  return next(url, context);
}
