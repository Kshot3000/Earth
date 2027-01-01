// Loader hooks for tests/fixed-nearest.test.js: src/render/fixed.js
// imports three and the materials module for drawing, neither of which
// the placement order needs. Swap them for inert stubs that record
// where each instance was put.
export async function resolve(specifier, context, next) {
  if (specifier === 'three') return { url: 'stub:three', shortCircuit: true };
  if (specifier.endsWith('/materials.js')) return { url: 'stub:materials', shortCircuit: true };
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (url === 'stub:three') return { format: 'module', shortCircuit: true, source: `
    export class Matrix4 { compose(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; } }
    export class Quaternion { setFromAxisAngle() { return this; } }
    export class Vector3 { set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }
    export class Color { constructor(r, g, b) { this.r = r; this.g = g; this.b = b; } }
    export class InstancedMesh {
      constructor(geo, mat, max) { this.max = max; this.count = max; this.userData = {}; this.instanceMatrix = {}; this.placed = []; }
      setMatrixAt(i, m) { this.placed[i] = { x: m.x, y: m.y, z: m.z }; }
      setColorAt() { this.instanceColor = {}; }
    }
  ` };
  if (url === 'stub:materials') return { format: 'module', source: 'export const MODEL_REACH = 170;', shortCircuit: true };
  return next(url, context);
}
