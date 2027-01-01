// Stub traffic.js's imports so the test can drive Traffic.update in Node.
const THREE = 'export class Matrix4 {}';
const MODELS = 'export const TRAFFIC = []; export const COLORS = [0];';
const PEOPLE = 'export const look = () => ({});';
export async function resolve(specifier, context, next) {
  if (!context.parentURL?.endsWith('/src/sim/traffic.js')) return next(specifier, context);
  const body = specifier === 'three' ? THREE : specifier === './models.js' ? MODELS : specifier === './people.js' ? PEOPLE : null;
  if (body) return { url: `data:text/javascript,${encodeURIComponent(body)}`, shortCircuit: true };
  return next(specifier, context);
}
