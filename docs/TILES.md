# City tiles

`tools/data/bake_city.py` turns Overture Maps open data into the tiles the game loads. A baked city is sharper than the live map: exact street junctions, building heights and kinds, trees, signals and business names. Everywhere else, `src/worker/source.js` converts live OpenFreeMap vector tiles into the same format.

```sh
pip install pyarrow shapely
python3 tools/data/bake_city.py --id us/wi/kenosha --name "Kenosha, Wisconsin" --bbox -87.96 42.53 -87.737 42.65 --spawn -87.8152 42.5836 --water-level 176.3 --lighthouse -87.81572 42.58944
```

Files are `public/data/<id>/14/<x>/<y>.json` (detail) and `/12/` (distance: areas only). Coordinates are integers from 0 to 16384 across the tile, y pointing south. Every shape is delta encoded: first point, then steps.

| Key | Rows |
| --- | --- |
| `v` | format version, 1 |
| `b` | buildings: kind, height in dm (0 if unknown), base height in dm, ring |
| `r` | roads: class, index into `n` or -1, one-way (1, 0, -1), limit in km/h, bridge level, line |
| `a` | ground areas in drawing order: kind, outer ring, holes |
| `t` | trees: x, y, x, y |
| `o` | street objects: kind, x, y |
| `p` | places: name, category, x, y |
| `n` | street names |

Racine was baked with `--id us/wi/racine --bbox -87.978 42.6503 -87.737 42.827 --spawn -87.7829 42.7261 --water-level 176.3`. Milwaukee: `--id us/wi/milwaukee --bbox -88.066 42.8277 -87.803 43.1971 --spawn -87.9100 43.0389 --water-level 176.3`. Neighbours must touch without a gap or an overlap; the map they make together may have any shape.

Pages allows 1 GB for the whole site. Kenosha takes about 6.5 MB and all three cities about 71 MB, so bake cities one at a time and check the total.
