// Loader hooks for tests/park-plane.test.js: src/main.js imports three,
// the renderer, the sim and the UI, none of which getOut() needs. Swap
// every neighbour for an inert stub so it runs headless; vehicleObject
// returns a plain object recording where it was put, and the three stub's
// WebGLRenderer throws so boot lands in the error path, as headless it
// would anyway.
export async function resolve(specifier, context, next) {
  if (specifier.endsWith('/main.js') || specifier.startsWith('node:')) return next(specifier, context);
  return { url: `stub:${specifier}`, shortCircuit: true };
}

export async function load(url, context, next) {
  if (!url.startsWith('stub:')) return next(url, context);
  const source = `
    export class WebGLRenderer { constructor() { throw new Error('no WebGL in tests'); } }
    export class Scene {}
    export class PerspectiveCamera {}
    export class Group {}
    export class Matrix4 {}
    export class Quaternion {}
    export class Vector3 { set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }
    export class WebGLRenderTarget {}
    export class EffectComposer {}
    export class ScenePass {}
    export class UnrealBloomPass {}
    export class OutputPass {}
    export class World {}
    export class Sky {}
    export class Trees {}
    export class Grass {}
    export class Precipitation {}
    export class Fleet {}
    export class Crowd {}
    export class Network {}
    export class Traffic {}
    export class Pedestrians {}
    export class AirTraffic {}
    export class Furniture {}
    export class Fixed {}
    export class Player {}
    export class Quests {}
    export class Audio {}
    export class Hud {}
    export const U = {};
    export const COLORS = [0xffffff];
    export const TRAFFIC = [];
    export const PRESETS = {};
    export const loadTextures = async () => null;
    export const sunPosition = () => ({ az: 0, el: 0 });
    export const moonPosition = () => ({ az: 0, el: 0, phase: 0 });
    export const lonLatToTile = () => [0, 0];
    export const lit = () => {};
    export const setModelReach = () => {};
    export const setHeadlights = () => {};
    export const loadModels = async () => ({});
    export const vehicleObject = (model, color) => ({
      model, color,
      position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
      rotation: { y: 0 },
    });
    export const parkedType = () => 'sedan';
    export const signalState = () => 0;
    export const addSigns = async () => {};
    export const fetchWeather = async () => ({ offset: 0, tz: '', live: true });
    export const fallbackWeather = () => ({ offset: 0, tz: '', live: false });
    export const toScene = () => ({});
    export const createInput = () => ({});
  `;
  return { format: 'module', shortCircuit: true, source };
}
