// Stub sky.js's three/shared imports so the test can drive set() in Node.
const THREE = `
export class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  lerp(v, t) { this.x += (v.x - this.x) * t; this.y += (v.y - this.y) * t; this.z += (v.z - this.z) * t; return this; }
  lengthSq() { return this.x ** 2 + this.y ** 2 + this.z ** 2; }
  normalize() { const l = Math.sqrt(this.lengthSq()) || 1; this.x /= l; this.y /= l; this.z /= l; return this; }
}
export class Color {
  fromArray(a) { [this.r, this.g, this.b] = a; return this; }
  setRGB(r, g, b) { this.r = r; this.g = g; this.b = b; return this; }
  addScalar(s) { this.r += s; this.g += s; this.b += s; return this; }
  multiplyScalar(s) { this.r *= s; this.g *= s; this.b *= s; return this; }
}
`;
const SHARED = 'export const U = { uNight: { value: 0 }, uTime: { value: 0 }, uNoise: { value: null }, uWind: { value: null } };';
export async function resolve(specifier, context, next) {
  if (!context.parentURL?.endsWith('/src/render/sky.js')) return next(specifier, context);
  const body = specifier === 'three' ? THREE : specifier === './shared.js' ? SHARED : null;
  if (body) return { url: `data:text/javascript,${encodeURIComponent(body)}`, shortCircuit: true };
  return next(specifier, context);
}
