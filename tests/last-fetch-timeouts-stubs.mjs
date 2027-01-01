// Stub world.js's rendering imports so the test can drive photo() in Node.
const THREE = `
export const DoubleSide = 2, GLSL3 = 3, SRGBColorSpace = 'srgb';
export const LinearMipmapLinearFilter = 1, LinearFilter = 2, RepeatWrapping = 3;
export class RawShaderMaterial { constructor(o) { Object.assign(this, o); } }
export class BufferGeometry { setAttribute() {} setIndex() {} }
export class BufferAttribute { constructor(a, n) { this.array = a; this.itemSize = n; } }
export class Sphere { constructor(c, r) { this.center = c; this.radius = r; } }
export class Vector3 { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } copy(v) { return this.set(v.x, v.y, v.z); } }
export class Vector2 { constructor(x = 0, y = 0) { this.x = x; this.y = y; } set(x, y) { this.x = x; this.y = y; return this; } }
export class Vector4 { constructor(x = 0, y = 0, z = 0, w = 0) { this.x = x; this.y = y; this.z = z; this.w = w; } set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; } }
export class Color { setRGB() { return this; } }
export class WebGLRenderTarget { constructor(w, h) { this.width = w; this.height = h; this.texture = { anisotropy: 0 }; } }
export class OrthographicCamera { constructor() { this.position = new Vector3(); this.up = new Vector3(); } lookAt() {} updateMatrixWorld() {} }
export class Texture { constructor(image) { this.image = image; } dispose() {} }
export class DataTexture extends Texture {}
export class Group { constructor() { this.children = []; this.position = new Vector3(); } add(o) { this.children.push(o); } remove() {} traverse() {} }
export class Mesh { constructor(geo, mat) { this.geometry = geo; this.material = mat; this.position = new Vector3(); this.userData = {}; } }
export class InstancedMesh extends Mesh { dispose() {} }
export class Scene extends Group {}
export class Matrix4 {}
export class Quaternion {}
export class Euler {}
export class PlaneGeometry extends BufferGeometry {}
`;
const MATERIALS = `
export const groundMaterial = () => ({}), buildingMaterial = () => ({}),
  waterMaterial = () => ({}), bankMaterial = () => ({});
`;
const SHARED = 'export const U = new Proxy({}, { get: () => ({ value: null }) });';
export async function resolve(specifier, context, next) {
  if (!context.parentURL?.endsWith('/src/world.js')) return next(specifier, context);
  const body = specifier === 'three' ? THREE
    : specifier === './render/materials.js' ? MATERIALS
    : specifier === './render/shared.js' ? SHARED : null;
  if (body) return { url: `data:text/javascript,${encodeURIComponent(body)}`, shortCircuit: true };
  return next(specifier, context);
}
