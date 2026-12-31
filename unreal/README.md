# Earth for Windows

Unreal Engine 5.9, C++ only. Git holds code and scripts; everything in `Content/` is made on the PC that builds.

```sh
bash scripts/build.sh          # compile (UE=<engine folder> if it is not D:/Epic/UE_5.9)
bash scripts/city.sh           # bake 9 map tiles (docs/UNREAL.md)
bash scripts/assets.sh         # make textures, materials, models and tiles in Content/ (needs ffmpeg)
bash scripts/shots.sh "a 0,0,170 0,-90"   # pictures and speed, without a window
```

| Class | Does |
| --- | --- |
| `AEarthGameMode` | Starts on an empty engine map and makes the sky, the city and the player. `DefaultPawnClass` is a free camera until there is a walking player. |
| `AEarthTile` | One 1.8 km square of the map with everything on it. Comes and goes in small steps. |
| `AEarthTour` | `-EarthTour=90,120`: a camera once round the map at 90 m/s, 120 m up, to test loading. |
| `AEarthCity` | Loads the tiles near the player and lets go of the others. `GroundAt` gives the height at a point, `EachRoad` visits the centre lines, `Spawn` the start point. |
| `AEarthSky` | Light, sky, clouds and haze. `SetSun(elevation, bearing)` is for the clock and the weather. |
| `AEarthPlayer` | Walks, runs, jumps, swims, and takes a parked car (E) or a bike (B). |
| `AEarthVehicle` | Drives cars and bikes. |
| `AEarthStreets` | Moving traffic that obeys signals and stop signs, people on the sidewalks, and the signals themselves. |
| `AEarthWeather` | The real time and the live weather, handed to the sky. `-EarthHour=13.5` holds the clock, `-EarthClear` ignores the weather, `-EarthSky=overcast` (or `clear`, `rain`, `snow`, `fog`) sets it. Also feeds `MPC_World`. |
| `AEarthPlane`, `AEarthAir` | The light plane (P), and aircraft that cross the sky. |
| `AEarthPrecipitation` | Rain and snow round the camera. |
| `AEarthSound` | Wind, rain, city, birds, waves, steps, engines and the closest cars. The sounds come from `Tools/sounds.mjs`, see [docs/SOUNDS.md](../docs/SOUNDS.md). |
| `AEarthNight` | Light under the street lamps closest to the player. |
| `AEarthHUD` | Street name, weather, speed and key hints. |
| `FEarthParts` | Builds a car or a person from `SM_<name>_<node>` meshes and `City/parts.json`. |
| `AEarthShots` | Takes pictures and measures speed from the command line. |

Centimetres, X east, Y south, Z up. North is yaw -90. Models face +Y at yaw 0.

`-EarthDemo` plays by itself for about two minutes (walk, bike, borrow a parked car, then drive along the streets from second 43 to 88, then a short flight until 113) and writes `EARTHLOG demo` lines, for testing with nobody at the keyboard.

Rules for code: no maps, Blueprints or other binary assets. Load assets by path at run time (`/Game/Models/SM_<name>`) and carry on when one is missing, because a fresh clone has none.

## Credits

Map data © OpenStreetMap contributors and Overture Maps Foundation (ODbL 1.0, see [LICENSE](../LICENSE)), map tiles from OpenFreeMap © OpenMapTiles, weather by [Open-Meteo](https://open-meteo.com/) (CC BY 4.0), aerial photos courtesy of the U.S. Geological Survey, terrain heights from Terrain Tiles, photo textures from Poly Haven (CC0). The same credits are on the game's help screen (Esc, then Controls).
