"""Baseball backstop, open to +X: a U of three panels.

Middle panel 4 m wide at x = -1.7, y -2 to +2. Side panels run
from its ends forward and out to (1.7, +/-3.95). Steel posts
r .05, rails at the bottom, middle and top. The top metre of
the middle panel leans 0.5 m forward (top at x = -1.2, z = 5).

Mesh is thin diagonal strips in 'trim', clipped in each
panel's local (u, v) rectangle and mapped to 3D, exactly as
in chain_fence but with a general corner function so the
leaning band and the angled side panels use the same code.
Each diagonal is a seg-3 open lathe: 6 triangles.
"""

import math


def _clip(du, dv, c, u0, u1, v0, v1):
    """End points (u, v) of the line -dv*u + du*v = c, clipped
    to the rectangle. Returns None if it misses."""
    pts = []
    if du:
        for u in (u0, u1):
            v = (c + dv * u) / du
            if v0 - 1e-9 <= v <= v1 + 1e-9:
                pts.append((u, min(max(v, v0), v1)))
    if dv:
        for v in (v0, v1):
            u = (du * v - c) / dv
            if u0 - 1e-9 <= u <= u1 + 1e-9:
                pts.append((min(max(u, u0), u1), v))
    if len(pts) < 2:
        return None
    pts.sort(key=lambda p: du * p[0] + dv * p[1])
    return pts[0], pts[-1]


def _mesh(m, point, length, height, step=.55):
    """Diagonal mesh in one panel. point(u, v) maps metres
    along the panel (u 0..length) and up (v 0..height) to 3D."""
    for du, dv in ((1, 1), (1, -1)):
        cs = [-dv * u + du * v for u in (0.0, length)
              for v in (0.0, height)]
        lo, hi = min(cs), max(cs)
        n = max(1, round((hi - lo) / step))
        for i in range(n):
            seg = _clip(du, dv, lo + (i + .5) * (hi - lo) / n,
                        0.0, length, 0.0, height)
            if not seg or seg[0] == seg[1]:
                continue
            a, b = point(*seg[0]), point(*seg[1])
            d = math.dist(a, b)
            if d < .05:
                continue
            m.lathe([(0, .0055), (d, .0055)], 'trim', a,
                    (b[0] - a[0], b[1] - a[1], b[2] - a[2]),
                    seg=3, caps=False)


def _post(m, x, y, height=5.0):
    m.box(x, y, .015, .14, .14, .03, 'steel', 0)
    m.lathe([(0, .05), (height, .05)], 'steel', (x, y, 0),
            seg=8, caps=False)


def build(m):
    # Posts: the three middle posts stand to z 4 then lean
    # forward to z 5 at x = -1.2; the two front posts are
    # straight to z 5. The middle end posts serve both the
    # middle and the side panels.
    for y in (-2.0, 0.0, 2.0):
        _post(m, -1.7, y, height=4.0)
        m.lathe([(0, .05), (math.sqrt(1.25), .05)], 'steel',
                (-1.7, y, 4.0), (.5, 0, 1), seg=8, caps=False)
    for s in (1, -1):
        _post(m, 1.7, s * 3.95)

    # Middle-panel rails along Y: bottom, middle, straight
    # top, and the top rail of the leaning part.
    for x, z in ((-1.7, .15), (-1.7, 2.0), (-1.7, 4.0), (-1.2, 5.0)):
        m.lathe([(0, .02), (4.0, .02)], 'steel', (x, -2.0, z),
                (0, 1, 0), seg=6, caps=False)

    # Side-panel rails, along the diagonal from the middle
    # panel end to the front post, at bottom / middle / top.
    side_len = math.hypot(3.4, 1.95)
    for s in (1, -1):
        for z in (.15, 2.0, 4.95):
            m.lathe([(0, .02), (side_len, .02)], 'steel',
                    (-1.7, s * 2.0, z), (3.4, s * 1.95, 0),
                    seg=6, caps=False)

    # Mesh: lower middle panel, leaning top band, two sides.
    # Mesh runs to z .03, past the bottom rail, so nothing
    # can roll under it.
    _mesh(m, lambda u, v: (-1.7, -2.0 + u, .03 + v), 4.0, 3.97)
    _mesh(m, lambda u, v: (-1.7 + .5 * v, -2.0 + u, 4.0 + v),
          4.0, 1.0)
    for s in (1, -1):
        _mesh(m, lambda u, v, s=s: (-1.7 + 3.4 * u / side_len,
                                    s * (2.0 + 1.95 * u / side_len),
                                    .03 + v),
              side_len, 4.92)
