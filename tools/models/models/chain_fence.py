"""One section of tall chain-link fence: two steel posts, top and
bottom rails, and 14 diagonal wires each way, clipped to the frame.

A 12-triangle `sheet` strip (front, back and four thin sides) for all
28 diagonals alone costs 336 triangles, over the 250 limit, so each
diagonal is an 8 mm wire as a 3-segment open `lathe` (6 triangles).
From any viewing distance it reads as the same thin diagonal line.
"""

import math


def _clip(dy, dz, c, y0, y1, z0, z1):
    """End points (y, z) of the line dy*t, dz*t offset by c in the
    direction perpendicular to (dy, dz), clipped to the rectangle."""
    # Line: points (y, z) with -dz*y + dy*z = c * ???  Use the form
    # z = s*y + b handled by callers instead; here dy, dz are the
    # direction and b is passed as c through a closure-free trick:
    # the line is {p0 + t*(dy, dz)} with p0 = (-dz*c, dy*c) /
    # (dy*dy + dz*dz) * (dy*dy + dz*dz) -- simpler: p0 is the foot
    # from the origin: p0 = c * (-dz, dy) / (dy*dy + dz*dz) * 1
    # where c is the value of -dz*y + dy*z along the line.
    pts = []
    if dy:
        for y in (y0, y1):
            # -dz*y + dy*z = c  ->  z = (c + dz*y) / dy
            z = (c + dz * y) / dy
            if z0 - 1e-9 <= z <= z1 + 1e-9:
                pts.append((y, min(max(z, z0), z1)))
    if dz:
        for z in (z0, z1):
            # -dz*y + dy*z = c  ->  y = (dy*z - c) / dz
            y = (dy * z - c) / dz
            if y0 - 1e-9 <= y <= y1 + 1e-9:
                pts.append((min(max(y, y0), y1), z))
    if len(pts) < 2:
        return None
    pts.sort(key=lambda p: dy * p[0] + dz * p[1])
    return pts[0], pts[-1]


def build(m):
    # Posts: r .03, z 0 to 3.0, at y = +/-1.47. Open-ended lathe,
    # 8 segments: 16 triangles each. A low square foot plate
    # (seg 4, 8 triangles) grounds each post at z 0 to .025.
    for y in (-1.47, 1.47):
        m.lathe([(0, .05), (.025, .05), (.025, 0)], 'steel', (0, y, 0),
                seg=4, caps=False)
        m.lathe([(0, .03), (3.0, .03)], 'steel', (0, y, 0), seg=8, caps=False)

    # Rails: r .02 along Y between the post centres, top and bottom.
    for z in (.12, 2.95):
        m.lathe([(0, .02), (2.94, .02)], 'steel', (0, -1.47, z), (0, 1, 0),
                seg=6, caps=False)

    # Mesh: 14 diagonal wires each way, clipped to the frame
    # inside the posts (y +/-1.44) and between the rail centres
    # (z .12 to 2.95). Wires are 8 mm across, in the plane x = 0.
    y0, y1, z0, z1 = -1.44, 1.44, .12, 2.95
    for dy, dz in ((1, 1), (1, -1)):
        # c = -dz*y + dy*z ranges over the rectangle corners.
        cs = [-dz * y + dy * z for y in (y0, y1) for z in (z0, z1)]
        c_lo, c_hi = min(cs), max(cs)
        step = (c_hi - c_lo) / 14
        for i in range(14):
            seg = _clip(dy, dz, c_lo + (i + .5) * step, y0, y1, z0, z1)
            if not seg or seg[0] == seg[1]:
                continue
            (ay, az), (by, bz) = seg
            length = math.hypot(by - ay, bz - az)
            m.lathe([(0, .004), (length, .004)], 'steel', (0, ay, az),
                    (0, dy, dz), seg=3, caps=False)
