// Famous buildings that the map leaves out or draws too plainly, at their real place. Each has a model of its own.
import { lonLatToTile } from '../../src/geo.js';

// `at` is the middle of the model, `front` the way its +X side looks in degrees from north, `clear` keeps trees that many metres away.
export const LANDMARKS = [
  // Wind Point lighthouse near Racine. The tower stands at 42.78117 N, 87.75839 W (public domain USGS aerial picture), 14.5 m east and 2 m south of the model's middle.
  { name: 'wind_point_light', at: [-87.758572, 42.781189], front: 90, clear: 20 },
];

/** The landmarks on one tile, in tile metres, with their heading as the browser code counts it. */
export function landmarks(tx, ty, S, list = LANDMARKS) {
  return list.map((m) => ({ ...m, p: lonLatToTile(...m.at) })).filter(({ p }) => Math.floor(p[0]) === tx && Math.floor(p[1]) === ty)
    .map((m) => ({ name: m.name, x: (m.p[0] - tx) * S, z: (m.p[1] - ty) * S, a: Math.PI * (1 - m.front / 180), clear: m.clear }));
}
