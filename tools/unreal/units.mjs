// Shared by the Unreal exporter and its checks.
// Game space is metres, x east, y up, z south. Unreal space is centimetres, X east, Y south, Z up.

export const round1 = (v) => { const n = Math.round(v * 10) / 10; return n === 0 ? 0 : n; };

/** Game heading in radians. 0 faces +Z, which is south, and becomes Unreal +Y.
 *  Models face +Y at yaw 0, so east is yaw -90. The player pawn faces +X, so north for the player is yaw -90.
 *  Parked cars add half a turn, so the result is wrapped to -180..180. */
export function headingToYaw(h) {
  let deg = (((-h * 180) / Math.PI) % 360 + 360) % 360;
  if (deg > 180) deg -= 360;
  return round1(deg === 180 ? -180 : deg);
}

/** A point in a tile, plus the tile's north-west corner in metres from the start, to Unreal centimetres. */
export const toUnrealCm = (x, y, z, originX = 0, originZ = 0) => [round1((x + originX) * 100), round1((z + originZ) * 100), round1(y * 100)];

/** Model scale in game axes [x, y, z]. Unreal order is X, Y (was z), Z (was y). A negative X is a mirrored house. */
export const modelScale = (s, mirror) => [s[0] * (mirror ? -1 : 1), s[2], s[1]].map((v) => +(+v).toFixed(4));

/** One glTF point, metres, y up, to Unreal centimetres. Same turn the importer uses: (x, z, y). */
export const gltfToUnrealCm = (x, y, z) => [x, z, y].map((v) => round1(v * 100));

/** Manifest size is metres [across, up, along]. Unreal wants centimetres [across, along, up]. */
export const manifestSizeCm = (size) => [size[0], size[2], size[1]].map((v) => round1(v * 100));
