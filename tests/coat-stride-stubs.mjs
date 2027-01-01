// Loader hooks for tests/coat-stride.test.js: src/sim/people.js imports
// three, the geometry utils and the shared render patcher for drawing,
// none of which Crowd.add's kind/stride choice needs. Swap them for
// inert stubs so it runs headless; the instanced attribute stub keeps
// the written pose readable.
export async function resolve(specifier, context, next) {
  if (specifier === 'three') return { url: 'stub:three', shortCircuit: true };
  if (specifier.startsWith('three/')) return { url: 'stub:utils', shortCircuit: true };
  if (specifier.endsWith('/render/shared.js')) return { url: 'stub:shared', shortCircuit: true };
  return next(specifier, context);
}
export async function load(url, context, next) {
  if (url === 'stub:three') return { format: 'module', shortCircuit: true, source: `
    export const DynamicDrawUsage = 1, DoubleSide = 2;
    export class Vector3 { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } setScalar(s) { this.x = this.y = this.z = s; return this; } }
    export class Color { set() { this.r = this.g = this.b = 0; return this; } }
    export class Matrix4 { compose() { return this; } }
    export class Quaternion { setFromAxisAngle() { return this; } }
    export class MeshStandardMaterial { constructor(o) { Object.assign(this, o); } }
    export class MeshDepthMaterial { constructor(o) { Object.assign(this, o); } }
    export class InstancedBufferAttribute {
      constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; }
      setUsage() { return this; }
      setXYZ(i, x, y, z) { this.array.set([x, y, z], i * this.itemSize); }
      setXYZW(i, x, y, z, w) { this.array.set([x, y, z, w], i * this.itemSize); }
    }
    export class InstancedMesh {
      constructor(geometry, material, count) { this.geometry = geometry; this.material = material; this.count = count; this.instanceMatrix = {}; }
      setMatrixAt() {}
    }
  ` };
  if (url === 'stub:utils') return { format: 'module', source: 'export const mergeGeometries = (g) => g[0];', shortCircuit: true };
  if (url === 'stub:shared') return { format: 'module', source: 'export const patch = (m) => m; export const U = { uTime: { value: 0 } };', shortCircuit: true };
  return next(url, context);
}
