// Loader hooks for tests/traffic-angle-wrap.test.js: src/sim/traffic.js imports
// three and the model/people modules for drawing, none of which the
// following logic needs. Swap them for inert stubs so it runs headless.
export async function resolve(specifier, context, next) {
  if (specifier === 'three') return { url: 'stub:three', shortCircuit: true };
  if (specifier.endsWith('/models.js')) return { url: 'stub:models', shortCircuit: true };
  if (specifier.endsWith('/people.js')) return { url: 'stub:people', shortCircuit: true };
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (url === 'stub:three') return { format: 'module', shortCircuit: true, source: `
    export class Matrix4 { compose() {} }
    export class Euler { set() { return this; } }
    export class Quaternion { setFromEuler() { return this; } }
    export class Vector3 { set() { return this; } }
  ` };
  if (url === 'stub:models') return { format: 'module', source: 'export const TRAFFIC = {}; export const COLORS = [0];', shortCircuit: true };
  if (url === 'stub:people') return { format: 'module', source: 'export const look = () => ({});', shortCircuit: true };
  return next(url, context);
}
