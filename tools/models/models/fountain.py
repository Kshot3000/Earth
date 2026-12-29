"""Round stone park fountain without water. All lathe, 32 segments."""
import math


def build(m):
    # Basin: outer r 2.5, inside r 2.2, .5 high, rim out to 2.54, floor inside at z .1
    m.lathe([
        (0.00, 0.00),
        (0.00, 2.38),
        (0.07, 2.48),
        (0.12, 2.50),
        (0.42, 2.50),
        (0.48, 2.55),
        (0.50, 2.48),
        (0.48, 2.36),
        (0.42, 2.28),
        (0.38, 2.20),
        (0.10, 2.20),
        (0.10, 0.00),
    ], 'concrete', at=(0, 0, 0), seg=32)

    # Pedestal: r .4 at the foot, r .2 at the waist, top at z 1.1 (starts .02 into basin floor)
    m.lathe([
        (0.00, 0.00),
        (0.00, 0.40),
        (0.04, 0.43),
        (0.12, 0.34),
        (0.35, 0.24),
        (0.70, 0.20),
        (0.92, 0.20),
        (1.02, 0.24),
        (1.02, 0.00),
    ], 'concrete', at=(0, 0, 0.08), seg=32)

    # Lower bowl: r 1.0, .2 deep (rim z 1.30, floor z 1.10), bottom overlapping pedestal
    m.lathe([
        (0.00, 0.00),
        (0.00, 0.45),
        (0.06, 0.74),
        (0.16, 0.92),
        (0.25, 1.00),
        (0.25, 0.90),
        (0.18, 0.84),
        (0.05, 0.72),
        (0.05, 0.00),
    ], 'concrete', at=(0, 0, 1.05), seg=32)

    # Stem: turned, from inside the lower bowl up to under the upper bowl (top z 1.77)
    m.lathe([
        (0.00, 0.00),
        (0.00, 0.18),
        (0.08, 0.18),
        (0.20, 0.11),
        (0.50, 0.11),
        (0.63, 0.16),
        (0.72, 0.16),
        (0.72, 0.00),
    ], 'concrete', at=(0, 0, 1.05), seg=32)

    # Upper bowl: r .5, .14 deep (rim z 1.89, floor z 1.75), dished inside
    m.lathe([
        (0.00, 0.00),
        (0.00, 0.26),
        (0.04, 0.40),
        (0.11, 0.48),
        (0.14, 0.52),
        (0.14, 0.45),
        (0.09, 0.36),
        (0.01, 0.28),
        (0.01, 0.00),
    ], 'concrete', at=(0, 0, 1.75), seg=32)

    # Small finial to z 2.2
    m.lathe([
        (0.00, 0.00),
        (0.00, 0.15),
        (0.06, 0.15),
        (0.14, 0.07),
        (0.30, 0.06),
        (0.36, 0.12),
        (0.43, 0.07),
        (0.47, 0.00),
    ], 'concrete', at=(0, 0, 1.73), seg=32)

    # Ring of 16 thin trim joints on the outside of the basin wall
    for i in range(16):
        a = 2 * math.pi * i / 16
        rdir = (math.cos(a), math.sin(a))
        tdir = (-math.sin(a), math.cos(a))
        pts = []
        for rr, tt, zz in ((2.49, -0.02, 0.15), (2.49, 0.02, 0.15),
                           (2.49, 0.02, 0.39), (2.49, -0.02, 0.39)):
            pts.append((rdir[0] * rr + tdir[0] * tt,
                        rdir[1] * rr + tdir[1] * tt, zz))
        m.sheet(pts, 0.03, 'trim')
