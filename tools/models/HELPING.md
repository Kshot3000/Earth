# Helping with the 3D models

Earth is a browser game where people walk, drive and fly through the real world, starting with Kenosha, Wisconsin. Its 3D models are made by short Python scripts that run in Blender 5.3. This page is all you need to make one.

## What is open

These three are free to take. Hermes makes everything else (trees and street objects), so please leave the rest. Done, with thanks to Sol: bungalow, two_flat, storefront, city_bus, school_bus, helicopter, airliner.

Sizes are metres: length x width x height. The front faces +X. `specs.json` holds the exact limits and the node and material names each model needs.

1. **semi**, 7.2 x 2.5 x 3.8. American highway tractor without a trailer: long bonnet, sleeper cab, exhaust stacks, fifth wheel, no brand. Two back axles: the second one has the nodes `wheel_RL2` and `wheel_RR2`.
2. **van**, 5.6 x 2.4 x 2.5. Tall delivery van with a short bonnet, a sliding door on the right side and no windows behind the front doors.
3. **police**, 4.95 x 2.15 x 1.62. Start from `models/sedan.py`. Black and white in `paint` and `trim`, a light bar on the roof with `light_blue` and `light_rear`, a push bar in front. No text or badges.

### Extra rules for vehicles and aircraft

- The game knows only these materials: `paint`, `glass`, `trim`, `tire`, `rim`, `light_front`, `light_rear`. Any other name turns black. The game recolours `paint`.
- Vehicles: at most 15,000 triangles. `make.sh` also builds a light copy for far away, at most 1,500 triangles. For that copy `build(m)` runs a second time with `kit.LOD = True`, and the kit leaves out small parts by itself.
- Wheels are made with `m.wheel('wheel_FL', ...)` and so on, for FL, FR, RL and RR. See `models/sedan.py`.
- Bodies are a `loft`. Lamps, grilles, doors and gaps are cut into the skin with `area`, so they follow its curve. Wings, fins and rotor blades use `wing`. See `models/light_plane.py`.

## How to make one

1. Start from the branch `hermes/models`, or from `main` if that branch is gone, and make your own branch, for example `sol/semi`.
2. Read `kit.py`, which has every shape you can use, and a finished script: `models/sedan.py` for vehicles, `models/light_plane.py` for aircraft.
3. Write `models/<name>.py` with one function, `build(m)`.
4. Run `bash make.sh <name>` in this folder. It builds the model, checks it and draws `pics/<name>.png` from four sides. Repeat until it says `RESULT PASS`.
5. Open the picture and compare it with the description. Fix what looks least real and build again, at least twice.
6. Commit only `models/<name>.py` and open a pull request into `main`. The finished `.glb` and the manifest entry are added after review.

## How the space works

- Metres. X is forward, Y is left, Z is up, the ground is z = 0, the middle of the model is x = 0, y = 0.
- `both(fn)` calls `fn(1)` for the left side and `fn(-1)` for the right.
- For buildings, all parts go in one node (`body`). Useful there: `box`, `sheet` (walls, roof halves), `rod`, `lathe`, and the materials `brick`, `cream_brick`, `siding`, `shingle`, `concrete`, `wood`, `white`, `trim`, `glass`.
- Windows and doors need depth: set the glass 5 to 10 cm back, with a frame, sill and lintel.
- Parts that touch overlap by 1 to 2 cm. Nothing floats, and no two faces lie in the same plane.
- Do not change `kit.py`, `build.py` or `specs.json`. If something is missing, say so in the pull request.

## Rules

- Original work only. Never trace, copy or measure from Google Street View, Google Maps or Google 3D imagery, and never copy another person's model.
- No real brands, logos, shop names or people.
- No textures or image files.
- Keep keys, passwords, email addresses and personal file paths out of the files. This repository is public.
