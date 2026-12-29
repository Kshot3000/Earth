"""Abstract sculpture: three flat ribbons rising and twisting round each other
on a concrete base. Each ribbon is a strip of short sheet quads following a
helical centreline whose radius bulges out and back in, and whose width turns
round the ribbon axis as it climbs. No known form, letter or logo.
"""
import math


def centre(t, phase, turns):
    # Helical centreline: radius bulges out to ~1.04 mid-height, back to .55 at top.
    th = phase + turns * 2 * math.pi * t
    r = 0.34 + 0.70 * math.sin(math.pi * (0.12 + 0.76 * t))
    z = 0.32 + 2.84 * t
    return (r * math.cos(th), r * math.sin(th), z)


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def norm(a):
    l = math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2])
    return (a[0] / l, a[1] / l, a[2] / l)


def ribbon(m, mat, phase, turns, segs=56):
    pts = []
    for i in range(segs + 1):
        t = i / segs
        p = centre(t, phase, turns)
        # Tangent by central difference.
        h = 0.01
        tan = norm(sub(centre(t + h, phase, turns), centre(t - h, phase, turns)))
        # Width direction: turn round the tangent, starting near the radial line.
        u = norm(cross((0.0, 0.0, 1.0), tan))
        v = norm(cross(tan, u))
        phi = 1.25 * 2 * math.pi * t + phase * 0.5
        w = (math.cos(phi) * u[0] + math.sin(phi) * v[0],
             math.cos(phi) * u[1] + math.sin(phi) * v[1],
             math.cos(phi) * u[2] + math.sin(phi) * v[2])
        hw = 0.16 * (0.65 + 0.35 * math.sin(math.pi * t))
        pts.append((p, w, hw))
    for a, b in zip(pts, pts[1:]):
        pa, wa, ha = a
        pb, wb, hb = b
        m.sheet([(pa[0] + wa[0] * ha, pa[1] + wa[1] * ha, pa[2] + wa[2] * ha),
                 (pb[0] + wb[0] * hb, pb[1] + wb[1] * hb, pb[2] + wb[2] * hb),
                 (pb[0] - wb[0] * hb, pb[1] - wb[1] * hb, pb[2] - wb[2] * hb),
                 (pa[0] - wa[0] * ha, pa[1] - wa[1] * ha, pa[2] - wa[2] * ha)],
                0.035, mat)


def build(m):
    m.box(0, 0, 0.175, 1.6, 1.6, 0.35, 'concrete', .02)
    ribbon(m, 'steel', 0.0, 1.25)
    ribbon(m, 'steel', 2 * math.pi / 3, 1.25)
    ribbon(m, 'red', 4 * math.pi / 3, 1.25)
