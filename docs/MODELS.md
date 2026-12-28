# 3D models

The engine is three.js. Every model has a built-in stand-in; adding it to `public/models/manifest.json` replaces the stand-in.

- One `<name>.glb` per model in `public/models/`. Metres, +Y up, front facing +Z, origin on the ground at the centre.
- No external or embedded textures, no real logos, only original work. Never trace Google imagery or 3D tiles.
- Vehicles: under 15,000 triangles and 500 KB, plus `<name>_lod.glb` under 1,500 triangles. One mesh per material. Wheels are separate nodes `wheel_FL`, `wheel_FR`, `wheel_RL`, `wheel_RR` with origins at the axle.
- Aircraft: spinning parts are nodes named `prop` or `rotor`.
- Street objects: under 1,500 triangles, at most 3 materials.
- Material names: `paint` (recoloured by the game), `glass`, `trim`, `tire`, `rim`, `light_front`, `light_rear`; trees use `bark` and `leaf`.
- Buildings (`kind: "building"`): front facing +Z. The game puts `bungalow`, `two_flat` and `storefront` on real footprints within a sixth of the model's width and depth in the Midwest and Northeast, and shows them up close; `pier_light` and `lighthouse` stand on their own Kenosha footprints. Other building names load but need a rule in `FITS` (`src/worker/buildings.js`). Materials outside the vehicle list keep the colour in the file; `glass` lights up at night.
- Street objects (`kind: "street"`): `street_light`, `hydrant`, `bench` and `power_pole` replace the built-in ones. A street light's lamp uses `light_front`.
- Blender scripts that make the models go in `tools/models/`.

`manifest.json`:

```json
{ "models": [ { "name": "sedan", "file": "sedan.glb", "lod": "sedan_lod.glb", "kind": "vehicle", "size": [1.8, 1.45, 4.7], "triangles": 12000 } ] }
```
