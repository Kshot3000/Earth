"""Lake boulder 3: tall, with one steep side.
A block with its corners and edges broken off along flat planes, as quarried limestone breaks. The numbers are fixed, so every build is the same."""
import random
import bmesh
from mathutils import Matrix, Vector

SIZE = (1.3, 1.25, 1.15)


def build(m):
    rng = random.Random(23)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for _ in range(17):
        # A plane that faces out of the block and takes off what lies beyond it.
        way = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-.3, 1))).normalized()
        reach = sum(abs(c) for c in way) / 2          # how far the corner stands out
        at = way * reach * rng.uniform(.62, .85)
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        cut = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=at, plane_no=way, clear_outer=True)
        edges = [e for e in cut['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        if edges:
            bmesh.ops.contextual_create(bm, geom=edges)
    bmesh.ops.transform(bm, matrix=Matrix(((1, 0, -.28), (.12, 1, 0), (0, .06, 1))).to_4x4(), verts=bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.02)
    # To the exact size, standing on z 0.
    lo = [min(v.co[i] for v in bm.verts) for i in range(3)]
    hi = [max(v.co[i] for v in bm.verts) for i in range(3)]
    for v in bm.verts:
        for i in range(3):
            v.co[i] = ((v.co[i] - lo[i]) / (hi[i] - lo[i]) - (0 if i == 2 else .5)) * SIZE[i]
    bmesh.ops.triangulate(bm, faces=bm.faces)
    m._add(bm, 'concrete', sharp=2)
