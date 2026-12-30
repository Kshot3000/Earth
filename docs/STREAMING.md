# Plan: a map that loads as you move

Steps 1 and 2 are done and tested. Steps 3 and 4 are written: the export takes all 88 tiles and makes a light mesh of each for the far view. All of Kenosha is 88 tiles of 1.8 km; Racine (121 tiles) and Milwaukee (276) are baked too.

## What changes

1. **Each tile becomes its own actor.** `AEarthTile` holds the ground, the 16 building blocks and its own sets of houses, trees, lamps and parked cars. Today one set covers the whole map, so no part of it can be taken away.
2. **Two rings round the player.**
   - Near, up to about 2.7 km to the middle of the tile: everything, as now. That is 9 to 12 tiles.
   - Far, from 11 km to 12.5 km: one simple mesh for each tile, with the ground and the outlines of the buildings. No collision, no trees, no small objects. It is baked by the exporter.
   - A tile loads at 2.7 km and goes at 3.6 km, so driving back and forth over a border does not load it again and again.
3. **Loading happens in the background.** Meshes and textures load asynchronously. The placement files are read on another thread. The game thread gets at most 2 ms a frame to switch parts on.
4. **Streets, traffic, people, signals and lamps follow the tiles.** Streets already join by junction id, so a tile can add its streets and take them away. Cars on a street that goes away disappear, which is always out of sight.
5. **Nobody falls through.** The tile under the player loads first. If it is not ready, the player, the car or the plane waits.

## Speed needed

The plane flies at up to about 90 m/s, so it crosses a tile in 20 seconds. Each crossing brings 3 to 5 new tiles. That leaves at least 4 seconds for a tile.

## Size

| | 9 tiles now | 88 tiles, all of Kenosha |
| --- | --- | --- |
| Ground pictures at 8192 | about 0.4 GB | about 3.5 GB |
| Ground pictures at 4096 | about 0.1 GB | about 0.9 GB |

These are estimates from the texture format, not measurements. Decided: 8192 for downtown and the lakefront (11 tiles), 4096 elsewhere (53 tiles), 512 for the 16 tiles of open lake.

## Order of work

| Step | Result | Passes when |
| --- | --- | --- |
| 1 | The same 9 tiles as separate actors | Same pictures, no slower than now |
| 2 | Background loading and unloading, still 9 tiles | No frame over 50 ms on a drive and a flight across all tiles |
| 3 | All 88 tiles baked | Drive from the harbor to I-94 without a stop |
| 4 | The far ring | From the plane the city goes on to the horizon |
| 5 | Racine | The same with a second city, and memory stays flat. The map data is in `public/data/us/wi/racine` (121 tiles) and joins Kenosha without a gap: `export.mjs --city us/wi/kenosha,us/wi/racine --radius all` makes one map of 209 tiles |
| 6 | Milwaukee | The same with 485 tiles. Add `,us/wi/milwaukee` to `--city` |

## Later

The map uses one flat projection with Kenosha in the middle. That is fine for southeast Wisconsin. For the rest of the country each region needs its own middle, and long trips switch from one to the next.
