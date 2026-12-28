# Helping with the 3D models

Earth is a browser game where people walk, drive and fly through the real world, starting with Kenosha, Wisconsin. Its 3D models are made by short Python scripts that run in Blender 5.3. This page is all you need to make one.

## What is open

These three houses are free to take. Hermes makes the vehicles, street objects, trees and landmarks, so please leave those.

Sizes are metres: length (front to back) x width x height. The front of the house faces +X.

1. **bungalow**, 13 x 8 x 6.2. A Kenosha bungalow from the 1920s: brick below, front porch with square pillars and steps, low gable roof with a dormer.
2. **two_flat**, 15 x 7.6 x 9.5. Two-storey brick house with one flat on each floor: bay windows on the left half of the front, a porch on the right half, flat roof with a cornice.
3. **storefront**, 18 x 8 x 8.5. Two-storey brick shop on a main street: large shop windows, recessed door, plain sign band without words, three tall windows above, cornice.

Each house: at most 10,000 triangles, 8 materials and 300 KB, all in one node (`body`). `specs.json` holds these limits.

## How to make one

1. Start from the branch `hermes/models`, or from `main` if that branch is gone, and make your own branch, for example `sol/houses`.
2. Read `kit.py`, which has every shape you can use, and `models/sedan.py` as an example of a finished script.
3. Write `models/<name>.py` with one function, `build(m)`.
4. Run `bash make.sh <name>` in this folder. It builds the model, checks it and draws `pics/<name>.png` from four sides. Repeat until it says `RESULT PASS`.
5. Open the picture and compare it with the description. Fix what looks least real and build again, at least twice.
6. Commit only `models/<name>.py` and open a pull request into `main`. The finished `.glb` and the manifest entry are added after review.

## How the space works

- Metres. X is forward, Y is left, Z is up, the ground is z = 0, the middle of the model is x = 0, y = 0.
- `both(fn)` calls `fn(1)` for the left side and `fn(-1)` for the right.
- Useful for houses: `box`, `sheet` (walls, roof halves), `rod`, `lathe`, and the materials `brick`, `cream_brick`, `siding`, `shingle`, `concrete`, `wood`, `white`, `trim`, `glass`.
- Windows and doors need depth: set the glass 5 to 10 cm back, with a frame, sill and lintel.
- Parts that touch overlap by 1 to 2 cm. Nothing floats, and no two faces lie in the same plane.
- Do not change `kit.py`, `build.py` or `specs.json`. If something is missing, say so in the pull request.

## Rules

- Original work only. Never trace, copy or measure from Google Street View, Google Maps or Google 3D imagery, and never copy another person's model.
- No real brands, logos, shop names or people.
- No textures or image files.
- Keep keys, passwords, email addresses and personal file paths out of the files. This repository is public.
