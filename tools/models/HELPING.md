# Helping with the 3D models

Earth lets people walk, drive and fly through the real world, starting with Kenosha, Wisconsin. It is now a Windows game made with Unreal Engine 5.9. Its 3D models are made by short Python scripts that run in Blender 5.3. This page is all you need to make one.

## What is open

The open work and who does it is in [docs/TEAM.md](../../docs/TEAM.md). Each task is a GitHub issue. Please leave models that belong to someone else.

Sizes are metres: length (X, front to back) x width (Y) x height (Z). The front faces +X. `specs.json` holds the exact limits and the node and material names each model needs.

### Extra rules for vehicles and aircraft

- Use only these materials: `paint`, `glass`, `trim`, `tire`, `rim`, `light_front`, `light_rear`, plus what the issue names. The game recolours `paint`.
- Vehicles: at most 15,000 triangles. `make.sh` also builds a light copy for far away, at most 1,500 triangles. For that copy `build(m)` runs a second time with `kit.LOD = True`, and the kit leaves out small parts by itself.
- Wheels are made with `m.wheel('wheel_FL', ...)` and so on, for FL, FR, RL and RR. See `models/sedan.py`.
- Bodies are a `loft`. Lamps, grilles, doors and gaps are cut into the skin with `area`, so they follow its curve. Wings, fins and rotor blades use `wing`. See `models/light_plane.py`.

## How to make one

1. Start a new branch from the latest `claude/project-thread-a4l3zf`, for example `sol/semi`. That is the Windows game's working branch; `main` is the old website and lacks the newest limits.
2. Read `kit.py`, which has every shape you can use, and a finished script: `models/sedan.py` for vehicles, `models/light_plane.py` for aircraft.
3. Write `models/<name>.py` with one function, `build(m)`.
4. Run `bash make.sh <name>` in this folder. It builds the model, checks it and draws `pics/<name>.png` from four sides. Repeat until it says `RESULT PASS`.
5. Open the picture and compare it with the description. Fix what looks least real and build again, at least twice.
6. Commit only `models/<name>.py` and open a pull request into `claude/project-thread-a4l3zf`, not into `main`. The finished `.glb` and the manifest entry are added after review.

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
