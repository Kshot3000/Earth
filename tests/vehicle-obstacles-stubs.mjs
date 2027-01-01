// Stub every module src/main.js imports, so the test can load the game
// entry point in Node and call Game.obstacles() directly. Only the
// export names main.js asks for are provided, as inert stand-ins.
const EXPORTS = {
  three: [],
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
  './sim/models.js': ['loadModels', 'vehicleObject', 'Fleet', 'setHeadlights', 'COLORS', 'TRAFFIC'],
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
const VALUE = { U: '{}', COLORS: '[0]', TRAFFIC: "['sedan','bus']", PRESETS: '{}' };

export async function resolve(specifier, context, next) {
  const names = EXPORTS[specifier];
  if (names && context.parentURL?.endsWith('/src/main.js')) {
    const body = names.map((n) => `export const ${n} = ${VALUE[n] || 'class {}'};`).join('\n');
    return { url: `data:text/javascript,${encodeURIComponent(body)}`, shortCircuit: true };
  }
  return next(specifier, context);
}
