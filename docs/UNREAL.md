# Earth for Windows (Unreal Engine)

The browser's map code also bakes Kenosha for Unreal. Run it on any machine with Node 22 and internet (it downloads ground heights):

```sh
npm ci
node tools/unreal/export.mjs --radius 1 --out build/unreal   # 9 tiles round downtown; --radius all takes the whole city
```

`build/` is not committed. Every tile is about 1.8 km across.

| File | Holds |
| --- | --- |
| `city.json` | tile list, tiles that are all water (`lake`), tile size, water level, start point, size of each ground picture (`pixels`) |
| `parts.json` | size and part pivots of every car, plane and person, for `SM_<name>_<node>` |
| `<tile>.glb` | `terrain`, `water`, `bank`, `buildings_0..15`, `decks` (bridges and piers), `marks` (lane lines, crosswalks, parking lines), in metres, relative to the tile's north-west corner |
| `<tile>_far.glb` | the same tile for a view from kilometres away: coarse ground, water, plain buildings, conifers as simple shapes. Becomes one mesh. Not for open lake |
| `beyond.glb` | land and lake outside the map, out to 60 km, from the real heights along its edge |
| `<tile>_leaves.glb` | the other trees in that style, apart because the game hides them in winter |
| `<tile>_ground.png` | sRGB ground colour with streets, walks and driveways (`--px` downtown and along the lake, `--px-far` elsewhere, 512 on the open lake) |
| `<tile>_kind.png` | linear mask: 0 water, 128 grass or earth, about 190 to 220 gravel and mixed ground, 255 paved |
| `<tile>.json` | everything that is placed |

**Units.** The JSON is already in Unreal's: centimetres, X east, Y south, Z up, yaw in degrees from -180 to 180. The start point is X 0, Y 0. Put each tile's meshes at `origin`; its Z is 0. On import, glTF (x, y, z) in metres must become Unreal (x, z, y) in centimetres. Check it with one tile: Lake Michigan is east, +X.

**Animals.** `animals` are homes: `kind`, the middle `at`, how far they stray `r` in centimetres and how many `n`. `tools/unreal/animals.mjs` picks them from the map, with one list of kinds for each region. AEarthAnimals decides who is out from the hour, the cold and the rain, shows those near the player and leaves out every kind without a model. `-EarthAnimals=all` brings out every home at any hour, and the log line `a home of <kind> at x,y m` says where to look for each.

**Placements.** `models` name a file in `public/models`; `scale` is X, Y, Z in Unreal's order, and a negative X means a mirrored house. Models face +Y at yaw 0, so east is yaw -90. The player faces +X, so north for the player is yaw -90. `buildings_*` leaves out every lot that has a model, so place all of them. On a slope the floor of a model lies at the ground in front, and `buildings_*` holds the concrete foundation below it. `objects` name a model too and may have a `scale`; boulders lie along every stone shore that touches water. What the map does not list is placed by rule in `tools/unreal/extras.mjs`: nets, goals, backstops and fences on sports fields (told apart by their shape and size), playground sets, picnic tables, bins, silos and grain bins beside barns, air conditioners behind houses and transformer boxes along residential streets. Famous buildings that the map leaves out stand in `tools/unreal/landmarks.mjs`. Unreal skips a kind that has no model yet. `trees` have `kind` 0 and 1 broadleaf, 2 and 3 conifer, 4 palm. `roads` hold the centre lines for traffic: `from` and `to` are junction ids shared between tiles. `control` and `nodes` are pairs, one value for each end of the street (`control` is 0 none, 1 signal, 2 stop). `back` is the same kind of pair, how far the junction reaches into the street, in centimetres.

**Borders.** The map cuts streets at the edge of a tile. `tools/unreal/borders.mjs` paints the band along each border from all the tiles around it, so a street that runs along the border is whole on both sides.

Check a finished bake without Unreal:

```sh
node tools/unreal/check.mjs build/unreal
```

`npm test` runs those checks on one baked Kenosha tile and does not download heights.

**Materials.** `M_Ground` uses the two pictures and blends close-up grass and asphalt detail by the mask. `M_Facade` draws windows from the wall data: UV0 is metres along and up the wall, UV1 is (kind, seed), UV2 is two more values, and the vertex colour is the paint. Kinds are listed at the top of `src/worker/buildings.js`; the browser version is `FACADE` in `src/render/materials.js`.
