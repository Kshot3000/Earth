# 3D models

The engine is three.js. Every model has a built-in stand-in; adding it to `public/models/manifest.json` replaces the stand-in.

- One `<name>.glb` per model in `public/models/`. Metres, +Y up, front facing +Z, origin on the ground at the centre.
- No external or embedded textures, no real logos, only original work. Never trace Google imagery or 3D tiles.
- Vehicles: under 15,000 triangles and 500 KB, plus `<name>_lod.glb` under 1,500 triangles. One mesh per material. Wheels are separate nodes `wheel_FL`, `wheel_FR`, `wheel_RL`, `wheel_RR` with origins at the axle.
- Aircraft: spinning parts are nodes named `prop` or `rotor`.
- People (`kind: "person"`): the names in `KINDS` (`src/sim/people.js`), each with a light copy used from 22 m away. Nodes `body`, `head`, `upper_arm_L`, `forearm_L`, `thigh_L`, `shin_L` and their `_R` twins set the joints; materials `skin`, `hair`, `jacket`, `trousers` and `shoes` are recoloured per person.  Names ending in `_2` wear a long coat, so they take short steps and never run or cycle.
- Street objects (`kind: "street"`): the names in `DELIVERED` (`src/render/furniture.js`). `street_light`, `hydrant`, `bench` and `power_pole` replace the built-in ones; `bus_shelter` stands at mapped stops, `mailbox` on some corners, `sailboat` and `fishing_boat` at narrow docks with the waterline 0.45 m above the origin. Lamps use `light_front`; `glass` is see-through.
- Material names: `paint` (recoloured by the game), `glass`, `trim`, `tire`, `rim`, `light_front`, `light_rear`; trees use `bark` and `leaf`.
- Buildings (`kind: "building"`): front facing +Z. `FITS` in `src/worker/buildings.js` lists the ones the game uses and how far each may stretch to match a real footprint in the Midwest and Northeast; they show up close, and a plain building stands in farther away. `pier_light` and `lighthouse` stand on their own Kenosha footprints. Names without a rule in `FITS` are not downloaded. Materials outside the vehicle list keep the colour in the file, except `brick` and `siding`, which the game tints per building; `glass` lights up at night.
- People (`kind: "person"`): the names in `KINDS` (`src/sim/people.js`), each with a light copy used from 22 m away. Nodes `body`, `head`, `upper_arm_L`, `forearm_L`, `thigh_L`, `shin_L` and their `_R` twins set the joints; materials `skin`, `hair`, `jacket`, `trousers` and `shoes` are recoloured per person.  Names ending in `_2` wear a long coat, so they take short steps and never run or cycle.
- Street objects (`kind: "street"`): the names in `DELIVERED` (`src/render/furniture.js`). `street_light`, `hydrant`, `bench` and `power_pole` replace the built-in ones; `bus_shelter` stands at mapped stops, `mailbox` on some corners, `sailboat` and `fishing_boat` at narrow docks with the waterline 0.45 m above the origin. Lamps use `light_front`; `glass` is see-through.
- Blender scripts that make the models go in `tools/models/`.

`manifest.json`:

```json
{ "models": [ { "name": "sedan", "file": "sedan.glb", "lod": "sedan_lod.glb", "kind": "vehicle", "size": [1.8, 1.45, 4.7], "triangles": 12000 } ] }
```
