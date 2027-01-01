// Loader hooks for tests/exit-clear-side.test.js: src/sim/player.js imports
// three and the vehicle models for drawing, neither of which stepping out
// of a car needs. Swap them for inert stubs so it runs headless.
export async function resolve(specifier, context, next) {
  if (specifier === 'three') return { url: 'stub:three', shortCircuit: true };
  if (specifier.endsWith('/models.js')) return { url: 'stub:models', shortCircuit: true };
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (url === 'stub:three') return { format: 'module', shortCircuit: true, source: `
    export class Vector3 { constructor() { this.x = this.y = this.z = 0; } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }
  ` };
  if (url === 'stub:models') return { format: 'module', source: 'export const vehicleObject = () => ({});', shortCircuit: true };
  return next(url, context);
}
