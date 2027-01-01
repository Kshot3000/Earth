// Loader hooks for tests/nav-lights.test.js: src/sim/air.js imports
// three and the model loader, neither of which lights() needs beyond
// sprites that remember where they were put.
export async function resolve(specifier, context, next) {
  if (specifier.endsWith('/air.js') || specifier.startsWith('node:')) return next(specifier, context);
  return { url: `stub:${specifier}`, shortCircuit: true };
}

export async function load(url, context, next) {
  if (!url.startsWith('stub:')) return next(url, context);
  const source = `
    export const AdditiveBlending = 2;
    export class CanvasTexture {}
    export class SpriteMaterial { constructor(o) { Object.assign(this, o); } }
    export class Sprite {
      constructor(material) {
        this.material = material;
        this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
        this.scale = { setScalar(v) { this.x = v; } };
      }
    }
    export const vehicleObject = () => ({});
  `;
  return { format: 'module', shortCircuit: true, source };
}
