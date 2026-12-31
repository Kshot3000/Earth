#!/usr/bin/env python3
"""Turns Poly Haven photo textures (CC0) into the detail layers the game multiplies onto its own colours.

<name>_c.webp: colour divided by its local average, scaled so the multiplier the shader applies,
pow(tex * 2, 2.2), averages exactly 1 per channel in linear light; tiling is hard to see.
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
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'texture-fetch'}), timeout=60) as r:
        return np.asarray(Image.open(io.BytesIO(r.read())).convert('RGB').resize((1024, 1024)), np.float32) / 255

for name, asset in LAYERS.items():
    col, nor, arm = (get(asset, k) for k in ('diff', 'nor_gl', 'arm'))
    low = np.stack([gaussian_filter(col[..., c], 90, mode='wrap') for c in range(3)], -1)
    d = col / np.maximum(low, .02) * (.45 + .55 * arm[..., :1])
    grey = d.mean(-1, keepdims=True); d = grey + (d - grey) * .6
    # Normalise in linear light, not sRGB: photoC multiplies by pow(tex * 2, 2.2), so an sRGB
    # mean of .5 still averages above 1 wherever the layer has contrast (bark ~1.17, shingle
    # ~1.15) and textured surfaces brighten. Iterate on the clipped values that get saved.
    for _ in range(8):
        d = d / (((2 * d.clip(0, 1)) ** 2.2).mean((0, 1)) ** (1 / 2.2))
    Image.fromarray((d.clip(0, 1) * 255).astype('uint8')).save(OUT / f'{name}_c.webp', quality=82)
    n = np.stack([nor[..., 0], nor[..., 1], arm[..., 1]], -1)
    Image.fromarray((n.clip(0, 1) * 255).astype('uint8')).save(OUT / f'{name}_n.webp', quality=80)
    print(name, asset)
