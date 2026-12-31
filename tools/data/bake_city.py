#!/usr/bin/env python3
"""Bake one city from Overture Maps open data into the game's tile format.

  pip install pyarrow shapely
  python3 tools/data/bake_city.py --id us/wi/kenosha --name "Kenosha, Wisconsin" \
      --bbox -87.96 42.53 -87.78 42.65 --spawn -87.8152 42.5836 --water-level 176.3

Writes public/data/<id>/14/<x>/<y>.json, public/data/<id>/12/... (coarse, for the distance)
and refreshes public/data/index.json. The tile format is described in docs/TILES.md.
"""
import argparse, collections, json, math, os, pathlib
import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as pafs, pyarrow.parquet as pq
import shapely, shapely.geometry as sg, shapely.ops as so, shapely.strtree as st

ROOT = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'data'
Q = 16384  # integer steps across one tile
THEMES = {'segment': 'transportation', 'building': 'buildings', 'land_use': 'base', 'water': 'base',
          'land': 'base', 'infrastructure': 'base', 'place': 'places'}

def merc(lon, lat, z):
    n = 2 ** z
    return ((lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)

def unmerc(x, y, z):
    n = 2 ** z
    return (x / n * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n)))))

def write_atomic(path, text):
    # Temp sibling + rename: an interrupted bake never leaves a truncated
    # tile/index/cache file behind for the game (or the next bake) to load.
    tmp = path.with_name(path.name + '.tmp')
    tmp.write_text(text); os.replace(tmp, path)

def load(kind, box, release, cache):
    path = cache / f'{kind}.parquet'
    if not path.exists():
        cache.mkdir(parents=True, exist_ok=True)
        kw = {'proxy_options': os.environ['HTTPS_PROXY']} if os.environ.get('HTTPS_PROXY') else {}
        s3 = pafs.S3FileSystem(anonymous=True, region='us-west-2', **kw)
        w, s, e, n = box
        f = (pc.field('bbox', 'xmin') < e) & (pc.field('bbox', 'xmax') > w) & (pc.field('bbox', 'ymin') < n) & (pc.field('bbox', 'ymax') > s)
        t = ds.dataset(f'overturemaps-us-west-2/release/{release}/theme={THEMES[kind]}/type={kind}/', filesystem=s3).to_table(filter=f)
        tmp = path.with_name(path.name + '.tmp')
        pq.write_table(t, tmp); os.replace(tmp, path)
    rows = pq.read_table(path).to_pylist()
    for r in rows:
        r['geom'] = shapely.from_wkb(r.pop('geometry'))
    print(f'{kind}: {len(rows)}')
    return rows

AREA = {  # Overture class -> ground kind
    'grass': 'grass', 'park': 'park', 'dog_park': 'park', 'pitch': 'pitch', 'farmland': 'farm', 'meadow': 'meadow',
    'retail': 'commercial', 'commercial': 'commercial', 'industrial': 'industrial', 'works': 'industrial', 'residential': 'residential',
    'brownfield': 'dirt', 'construction': 'dirt', 'landfill': 'dirt', 'bunker': 'sand', 'tee': 'golf', 'fairway': 'golf', 'green': 'golf', 'rough': 'park',
    'golf_course': 'park', 'playground': 'playground', 'school': 'park', 'college': 'park', 'university': 'park', 'cemetery': 'park', 'track': 'track',
    'garden': 'park', 'flowerbed': 'park', 'recreation_ground': 'park', 'nature_reserve': 'meadow', 'pedestrian': 'plaza', 'stadium': 'park',
    'wood': 'wood', 'forest': 'wood', 'grassland': 'meadow', 'wetland': 'wetland', 'scrub': 'meadow', 'beach': 'sand', 'sand': 'sand', 'rock': 'rock',
    'parking': 'parking', 'pier': 'pier', 'breakwater': 'rock', 'platform': 'plaza', 'runway': 'runway', 'taxiway': 'runway', 'apron': 'runway', 'helipad': 'runway',
}
AREA_ORDER = ['residential', 'commercial', 'industrial', 'farm', 'meadow', 'park', 'grass', 'golf', 'wood', 'wetland', 'dirt', 'sand', 'track', 'pitch', 'playground', 'plaza', 'water', 'rock', 'runway', 'parking', 'pier']
OBJECT = {'traffic_signals': 'signal', 'street_lamp': 'lamp', 'bench': 'bench', 'fire_hydrant': 'hydrant', 'power_pole': 'pole', 'power_tower': 'tower',
          'stop': 'stop', 'fountain': 'fountain', 'water_tower': 'watertower', 'bus_stop': 'busstop', 'artwork': 'art'}

def building_kind(b, area):
    s, c = b['subtype'], b['class']
    if c in ('garage', 'garages', 'shed', 'carport'): return 'garage'
    if c == 'roof': return 'canopy'
    if c in ('barn', 'silo', 'greenhouse') or s == 'agricultural': return 'barn'
    if s == 'religious': return 'church'
    if s == 'education': return 'school'
    if c in ('apartments', 'dormitory', 'hotel'): return 'apartment'
    if s == 'residential': return 'house'
    if s in ('industrial',) or c in ('warehouse', 'storage_tank'): return 'industrial'
    if s in ('civic', 'medical', 'entertainment') or c == 'office': return 'civic'
    if s == 'commercial': return 'retail'
    return None

def rings_of(g):
    if g.geom_type == 'Polygon': return [g]
    return [p for p in getattr(g, 'geoms', []) if p.geom_type == 'Polygon']

def lines_of(g):
    if g.geom_type == 'LineString': return [g]
    return [p for p in getattr(g, 'geoms', []) if p.geom_type == 'LineString']

def delta(coords, ox, oy, closed=False):
    """Absolute first point, then deltas. Coordinates are tile units, y grows south."""
    pts = []
    for c in coords:
        p = (round(c[0] - ox), round(c[1] - oy))
        if not pts or p != pts[-1]: pts.append(p)
    if closed and len(pts) > 1 and pts[0] == pts[-1]: pts.pop()
    out, px, py = [], 0, 0
    for x, y in pts:
        out += [x - px, y - py]; px, py = x, y
    return out, len(pts)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--id', required=True); ap.add_argument('--name', required=True)
    ap.add_argument('--bbox', nargs=4, type=float, required=True, metavar=('W', 'S', 'E', 'N'))
    ap.add_argument('--spawn', nargs=2, type=float, required=True, metavar=('LON', 'LAT'))
    ap.add_argument('--water-level', type=float, help='metres, for a big lake on the city shore')
    ap.add_argument('--lighthouse', nargs=2, type=float, metavar=('LON', 'LAT'), help='an old tower whose footprint the source does not label')
    ap.add_argument('--release', default='2026-12-16.0'); ap.add_argument('--cache')
    a = ap.parse_args()
    x0, y1 = (math.floor(v) for v in merc(a.bbox[0], a.bbox[1], 14))
    x1, y0 = (math.floor(v) for v in merc(a.bbox[2], a.bbox[3], 14))
    w, n = unmerc(x0, y0, 14); e, s = unmerc(x1 + 1, y1 + 1, 14)
    cache = pathlib.Path(a.cache or f'/tmp/earth-bake/{a.id}')
    data = {k: load(k, (w, s, e, n), a.release, cache) for k in THEMES}

    def proj(g):  # lon/lat -> global tile units at z14
        def f(c):
            out = c.copy()
            for i, (lon, lat) in enumerate(c[:, :2]):
                mx, my = merc(lon, lat, 14); out[i] = (mx * Q, my * Q)
            return out
        return shapely.transform(shapely.force_2d(g), f)
    for rows in data.values():
        for r in rows: r['g'] = proj(r['geom'])
    mpu = 40075016.686 * math.cos(math.radians((s + n) / 2)) / 2 ** 14 / Q  # metres per unit
    tiles = {(x, y): dict(v=1, b=[], r=[], a=[], t=[], o=[], p=[], n=[]) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)}
    tile_at = lambda p: tiles.get((math.floor(p.x / Q), math.floor(p.y / Q)))
    names = collections.defaultdict(dict)

    # Ground areas
    areas = []
    for kind in ('land_use', 'land', 'infrastructure'):
        for r in data[kind]:
            k = AREA.get(r['class'])
            if r['class'] in ('runway', 'taxiway') and r['g'].geom_type == 'LineString':
                g = r['g'].buffer((23 if r['class'] == 'runway' else 7.5) / mpu, cap_style='flat')
            elif r['class'] in ('pier', 'breakwater') and r['g'].geom_type == 'LineString': g = r['g'].buffer(2.5 / mpu, cap_style='flat')
            else: g = r['g']
            if k:
                for p in rings_of(shapely.make_valid(g)): areas.append((k, p))
    solid = so.unary_union([p for k, p in areas if k in ('pier', 'rock')])
    for r in data['water']:
        if r['class'] in ('fairway', 'bay', 'spring'): continue
        g = r['g']
        if g.geom_type.endswith('LineString'):
            if r['class'] not in ('river', 'canal', 'stream') or r.get('is_intermittent'): continue
            g = g.buffer((6 if r['class'] == 'river' else 1.2) / mpu)
        for p in rings_of(shapely.make_valid(g).difference(solid)): areas.append(('water', p))
    areas.sort(key=lambda t: (AREA_ORDER.index(t[0]), -t[1].area))
    zone = [(k, p) for k, p in areas if k in ('residential', 'commercial', 'industrial', 'farm')]
    zone_tree = st.STRtree([p for _, p in zone])
    zones = lambda pt: {zone[i][0] for i in zone_tree.query(pt, 'intersects')}
    tower = proj(sg.Point(a.lighthouse)) if a.lighthouse else None
    def put_areas(z, target, tol):
        f = 2 ** (14 - z)
        for k, p in areas:
            if z < 14 and p.area * mpu * mpu < 4000: continue
            p = p.simplify(tol)
            bx = p.bounds
            for tx in range(math.floor(bx[0] / Q / f), math.floor(bx[2] / Q / f) + 1):
                for ty in range(math.floor(bx[1] / Q / f), math.floor(bx[3] / Q / f) + 1):
                    t = target.get((tx, ty))
                    if t is None: continue
                    # 1% overlap hides seams between tiles
                    c = shapely.make_valid(p).intersection(sg.box(tx * Q * f, ty * Q * f, (tx + 1) * Q * f, (ty + 1) * Q * f))
                    for q in rings_of(c):
                        rs = []
                        for ring in [q.exterior, *q.interiors]:
                            d, m = delta([(cx / f, cy / f) for cx, cy in ring.coords], tx * Q, ty * Q, True)
                            if m > 2: rs.append(d)
                        if rs: t['a'].append([k, *rs])
    put_areas(14, tiles, 0.6 / mpu)

    # Buildings, with kinds inferred from the surroundings where the source has none
    buildings = [b for b in data['building'] if b['g'].geom_type in ('Polygon', 'MultiPolygon') and not b['is_underground']]
    btree = st.STRtree([b['g'] for b in buildings])
    shop = collections.defaultdict(list)
    for p in data['place']:
        if p['confidence'] < 0.75 or p['operating_status'] == 'permanently_closed': continue
        cat = p.get('basic_category') or ''
        hit = btree.query(p['g'], 'intersects')
        t = tile_at(p['g'])
        if t is not None and p['names']:
            c = p['g']; t['p'].append([p['names']['primary'], cat.replace('_', ' '), round(c.x % Q), round(c.y % Q)])
        for i in hit: shop[i].append(cat)
    for i, b in enumerate(buildings):
        g = max(rings_of(b['g']), key=lambda q: q.area)
        c = g.centroid; t = tile_at(c)
        if t is None: continue
        g = g.simplify(0.25 / mpu); m2 = g.area * mpu * mpu
        if m2 < 7: continue
        z = zones(c); kind = building_kind(b, m2)
        if kind is None:
            if m2 < 62: kind = 'garage'
            elif 'industrial' in z and m2 > 300: kind = 'industrial'
            elif 'farm' in z and m2 > 260: kind = 'barn'
            elif not z and m2 > 260 and not shop[i] and len(btree.query(c.buffer(150 / mpu))) < 10: kind = 'barn'  # a big building in open country
            elif m2 < 340 and 'commercial' not in z and len(shop[i]) < 2: kind = 'house'
            elif m2 > 4500: kind = 'industrial' if not shop[i] else 'retail'
            elif shop[i] or 'commercial' in z: kind = 'retail'
            elif m2 < 420: kind = 'house'
            else: kind = 'apartment' if 'residential' in z or not z else 'retail'
        h = b['height'] or (b['num_floors'] or 0) * 3.2
        if b['names'] and 'Pierhead Light' in (b['names']['primary'] or ''): kind, h = 'lighthouse', 15
        if tower is not None and m2 < 25 and g.distance(tower) * mpu < 3: kind, h = 'lighthouse', 17
        d, k = delta(shapely.geometry.polygon.orient(g).exterior.coords, math.floor(c.x / Q) * Q, math.floor(c.y / Q) * Q, True)
        if k > 2: t['b'].append([kind, round(h * 10), round((b['min_height'] or 0) * 10), d])

    # Roads and rails, split at real junctions, then at tile borders
    for r in data['segment']:
        g, cls, sub = r['g'], r['class'], r['subclass']
        if r['subtype'] not in ('road', 'rail') or g.geom_type != 'LineString': continue
        if cls in ('steps', 'bridleway', 'unknown') and r['subtype'] == 'road': cls = 'path' if cls == 'steps' else 'service'
        kind = 'rail' if r['subtype'] == 'rail' and cls != 'tram' else cls
        if sub in ('driveway', 'alley', 'parking_aisle', 'sidewalk', 'crosswalk'): kind = sub
        if sub == 'link': kind = cls + '_link'
        ow = 0
        for x in r['access_restrictions'] or []:
            wh = x['when'] or {}
            if x['access_type'] == 'denied' and wh.get('heading') and not wh.get('mode') and not x['between']: ow = 1 if wh['heading'] == 'backward' else -1
        sp = 0
        for x in r['speed_limits'] or []:
            if x['max_speed']: sp = round(x['max_speed']['value'] * (1.609 if x['max_speed']['unit'] == 'mph' else 1))
        flags = lambda name: [x['between'] or [0, 1] for x in r['road_flags'] or [] if name in (x['values'] or [])]
        level = [(x['between'] or [0, 1], x['value']) for x in r['level_rules'] or [] if x['value']]
        bridge, tunnel = flags('is_bridge'), flags('is_tunnel')
        cuts = {0.0, 1.0} | {c['at'] for c in r['connectors'] or []} | {v for b in bridge + tunnel for v in b} | {v for b, _ in level for v in b}
        cuts = sorted(cuts); name = (r['names'] or {}).get('primary') or ''
        for p, q in zip(cuts, cuts[1:]):
            if q - p < 1e-7: continue
            mid = (p + q) / 2; inside = lambda L: any(u <= mid <= v for u, v in L)
            if inside(tunnel): continue
            lv = max([v for b, v in level if b[0] <= mid <= b[1]] or [1 if inside(bridge) else 0], default=0)
            piece = so.substring(g, p, q, normalized=True)
            if piece.geom_type != 'LineString': continue
            # keep junction ends exact, thin the middle
            piece = shapely.simplify(piece, 0.15 / mpu)
            bx = piece.bounds
            for tx in range(math.floor(bx[0] / Q), math.floor(bx[2] / Q) + 1):
                for ty in range(math.floor(bx[1] / Q), math.floor(bx[3] / Q) + 1):
                    t = tiles.get((tx, ty))
                    if t is None: continue
                    for ln in lines_of(piece.intersection(sg.box(tx * Q, ty * Q, (tx + 1) * Q, (ty + 1) * Q))):
                        d, k = delta(ln.coords, tx * Q, ty * Q)
                        if k < 2: continue
                        ids = names[(tx, ty)]; ni = -1
                        if name:
                            ni = ids.setdefault(name, len(ids))
                        t['r'].append([kind, ni, ow, sp, max(0, lv), d])
    for k, ids in names.items(): tiles[k]['n'] = list(ids)

    for kind in ('land', 'infrastructure'):
        for r in data[kind]:
            g = r['g']
            if r['class'] == 'tree_row' and g.geom_type == 'LineString':
                m = max(1, int(g.length * mpu / 9)); pts = [g.interpolate(i / m, normalized=True) for i in range(m + 1)]; k = 'tree'
            else:
                k = 'tree' if r['class'] == 'tree' else OBJECT.get(r['class'])
                if not k: continue
                pts = [g if g.geom_type == 'Point' else g.centroid]
            for p in pts:
                t = tile_at(p)
                if t is None: continue
                if k == 'tree': t['t'] += [round(p.x % Q), round(p.y % Q)]
                else: t['o'].append([k, round(p.x % Q), round(p.y % Q)])

    out = ROOT / a.id; total = 0
    far = {(x, y): dict(v=1, a=[]) for x in range(x0 // 4, x1 // 4 + 1) for y in range(y0 // 4, y1 // 4 + 1)}
    put_areas(12, far, 6 / mpu)
    written = set()
    for z, group in ((14, tiles), (12, far)):
        for (x, y), t in group.items():
            f = out / str(z) / str(x) / f'{y}.json'; f.parent.mkdir(parents=True, exist_ok=True)
            write_atomic(f, json.dumps(t, separators=(',', ':'), ensure_ascii=False)); total += f.stat().st_size
            written.add(f)
    # A re-bake with a smaller bbox must not leave orphan tiles shipping.
    for z in (14, 12):
        for f in (out / str(z)).rglob('*.json'):
            if f not in written:
                f.unlink()
                try: f.parent.rmdir()
                except OSError: pass
    runways = []
    for r in data['infrastructure']:
        if r['class'] == 'runway' and r['geom'].geom_type == 'LineString':
            c = r['geom'].coords; runways.append([round(v, 6) for v in (*c[0][:2], *c[-1][:2])])
    idx = ROOT / 'index.json'; cities = json.loads(idx.read_text())['cities'] if idx.exists() else []
    cities = [c for c in cities if c['id'] != a.id] + [dict(id=a.id, name=a.name, tiles=[x0, y0, x1, y1], spawn=a.spawn, bbox=[round(v, 5) for v in (w, s, e, n)],
              waterLevel=a.water_level, runways=runways, release=a.release)]
    write_atomic(idx, json.dumps(dict(cities=cities), indent=1))
    print(f'{len(tiles)} tiles, {total / 1e6:.1f} MB'); print(collections.Counter(b[0] for t in tiles.values() for b in t['b']))

if __name__ == '__main__': main()
