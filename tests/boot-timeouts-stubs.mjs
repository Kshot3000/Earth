// Stub textures.js's imports so the test can drive loadTextures in Node.
const THREE = `
export class DataArrayTexture { constructor(data, w, h, d) { this.data = data; } }
export const RepeatWrapping = 1, LinearFilter = 2, LinearMipmapLinearFilter = 3;
`;
const SHARED = 'export const U = { uTexA: { value: null }, uTexB: { value: null }, uTexOn: { value: 0 } };';
export async function resolve(specifier, context, next) {
  if (!context.parentURL?.endsWith('/src/render/textures.js')) return next(specifier, context);
  const body = specifier === 'three' ? THREE : specifier === './shared.js' ? SHARED : null;
  if (body) return { url: `data:text/javascript,${encodeURIComponent(body)}`, shortCircuit: true };
  return next(specifier, context);
}
