#!/usr/bin/env python3
"""Turns Poly Haven photo textures (CC0) into the detail layers the game multiplies onto its own colours.

<name>_c.webp: colour divided by its local average, so 50% grey means "no change" and tiling is hard to see.
<name>_n.webp: normal x, normal y, roughness.   Needs: pip install pillow numpy scipy
"""
import io, pathlib, urllib.request
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

LAYERS = {'asphalt': 'asphalt_04', 'concrete': 'concrete_floor_worn_001', 'grass': 'leafy_grass', 'brick': 'brick_wall_11', 'shingle': 'grey_roof_01', 'plaster': 'concrete_wall_008', 'bark': 'bark_brown_02', 'sand': 'sand_01'}
OUT = pathlib.Path(__file__).resolve().parents[2] / 'public/tex'

def get(asset, kind):
    url = f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{asset}/{asset}_{kind}_1k.jpg'
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'texture-fetch'})) as r:
        return np.asarray(Image.open(io.BytesIO(r.read())).convert('RGB').resize((1024, 1024)), np.float32) / 255

for name, asset in LAYERS.items():
    col, nor, arm = (get(asset, k) for k in ('diff', 'nor_gl', 'arm'))
    low = np.stack([gaussian_filter(col[..., c], 90, mode='wrap') for c in range(3)], -1)
    d = col / np.maximum(low, .02) * (.45 + .55 * arm[..., :1])
    grey = d.mean(-1, keepdims=True); d = grey + (d - grey) * .6
    d = d / d.mean((0, 1)) * .5
    Image.fromarray((d.clip(0, 1) * 255).astype('uint8')).save(OUT / f'{name}_c.webp', quality=82)
    n = np.stack([nor[..., 0], nor[..., 1], arm[..., 1]], -1)
    Image.fromarray((n.clip(0, 1) * 255).astype('uint8')).save(OUT / f'{name}_n.webp', quality=80)
    print(name, asset)
