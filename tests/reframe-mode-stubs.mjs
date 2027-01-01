// Stub every module src/main.js imports, so the test can load the game
// entry point in Node and call Game.draw() directly. vehicleObject and
// THREE.Group are working stand-ins that record what ride() parks.
const EXPORTS = {
  'three/addons/postprocessing/EffectComposer.js': ['EffectComposer'],
  'three/addons/postprocessing/UnrealBloomPass.js': ['UnrealBloomPass'],
  'three/addons/postprocessing/OutputPass.js': ['OutputPass'],
  './render/textures.js': ['loadTextures'],
  './render/post.js': ['ScenePass'],
  './geo.js': ['sunPosition', 'moonPosition', 'lonLatToTile'],
  './world.js': ['World'],
  './render/shared.js': ['U'],
  './render/materials.js': ['lit', 'setModelReach'],
  './render/sky.js': ['Sky'],
  './render/trees.js': ['Trees', 'Grass'],
  './render/rain.js': ['Precipitation'],
  './sim/people.js': ['Crowd'],
  './sim/traffic.js': ['Network', 'Traffic', 'Pedestrians', 'parkedType', 'signalState'],
  './sim/air.js': ['AirTraffic'],
  './render/furniture.js': ['Furniture'],
  './render/fixed.js': ['Fixed'],
  './render/signs.js': ['addSigns'],
  './sim/player.js': ['Player'],
  './sim/quests.js': ['Quests'],
  './weather.js': ['fetchWeather', 'fallbackWeather', 'toScene', 'PRESETS'],
  './audio.js': ['Audio'],
  './ui/input.js': ['createInput'],
  './ui/hud.js': ['Hud'],
};
const VALUE = { U: '{ uCam: { value: { copy() {} } }, uNight: { value: 0 }, uTime: { value: 0 } }', PRESETS: '{}' };
const THREE = `
export class Vector3 { constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;} set(x,y,z){this.x=x;this.y=y;this.z=z;return this;} copy(o){this.x=o.x;this.y=o.y;this.z=o.z;return this;} }
export class Matrix4 { compose() { return this; } }
export class Quaternion { setFromAxisAngle() { return this; } }
export class Group { constructor(){this.children=[];this.parent=null;this.position=new Vector3();this.rotation={x:0,y:0,z:0};} add(o){o.parent=this;this.children.push(o);} remove(o){o.parent=null;this.children=this.children.filter((c)=>c!==o);} }
`;
const MODELS = `
export const COLORS = [0];
export const TRAFFIC = ['sedan', 'bus'];
export const loadModels = async () => ({});
export const setHeadlights = () => {};
export class Fleet {}
export function vehicleObject(model, color) {
  const o = { model, color, parent: null, position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }, rotation: { x: 0, y: 0, z: 0 } };
  (globalThis.__bikesMade ||= []).push(o);
  return o;
}
`;

export async function resolve(specifier, context, next) {
  if (!context.parentURL?.endsWith('/src/main.js')) return next(specifier, context);
  if (specifier === 'three') return { url: `data:text/javascript,${encodeURIComponent(THREE)}`, shortCircuit: true };
  if (specifier === './sim/models.js') return { url: `data:text/javascript,${encodeURIComponent(MODELS)}`, shortCircuit: true };
  const names = EXPORTS[specifier];
  if (names) {
    const body = names.map((n) => `export const ${n} = ${VALUE[n] || 'class {}'};`).join('\n');
    return { url: `data:text/javascript,${encodeURIComponent(body)}`, shortCircuit: true };
  }
  return next(specifier, context);
}
