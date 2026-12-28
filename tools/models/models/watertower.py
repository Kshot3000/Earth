"""City water tower, 17 x 17 x 38 m. Six steel legs on a circle r 6 to z 28,
a riser pipe, and a white flattened-ball tank (r 8.5, middle z 32, half height 5.6).
Walkway ring at z 30 with railing, ladder up one leg, vent and red lamp to z 38.
Materials: concrete, steel, white, trim, light_rear."""
import math


def build(m):
    legs = [(6 * math.cos(math.radians(a)), 6 * math.sin(math.radians(a)))
            for a in range(0, 360, 60)]

    # Concrete foot blocks and tapered steel legs.
    for x, y in legs:
        m.box(x, y, 0.25, 0.9, 0.9, 0.5, 'concrete', 0.02)
        m.lathe([(0.0, 0.35), (28.0, 0.30)], 'steel', (x, y, 0), (0, 0, 1), 12)

    def ring(z, r, t=0.06, seg=36):
        m.lathe([(z - t / 2, r - t / 2), (z - t / 2, r + t / 2),
                 (z + t / 2, r + t / 2), (z + t / 2, r - t / 2),
                 (z - t / 2, r - t / 2)], 'steel', (0, 0, 0), (0, 0, 1), seg,
                caps=False)

    ring(14.0, 6.0)          # ring of rods at z 14
    ring(28.0, 6.0)          # top ring at the leg tops

    # X-bracing between neighbouring legs, two levels (gap at the z 14 ring).
    for z0, z1 in ((6.0, 13.0), (15.0, 22.0)):
        for i in range(6):
            a, b = legs[i], legs[(i + 1) % 6]
            m.rod((a[0], a[1], z0), (b[0], b[1], z1), 0.045, 'steel', seg=6)
            m.rod((a[0], a[1], z1), (b[0], b[1], z0), 0.045, 'steel', seg=6)

    # Riser pipe r 1.0, z 0 to 28, with collar rings.
    m.lathe([(0.0, 1.0), (28.0, 1.0)], 'steel', (0, 0, 0), (0, 0, 1), 20)
    for z in (7.0, 14.0, 21.0):
        m.lathe([(z - 0.09, 1.06), (z - 0.09, 1.12), (z + 0.09, 1.12),
                 (z + 0.09, 1.06), (z - 0.09, 1.06)], 'steel', (0, 0, 0),
                (0, 0, 1), 20, caps=False)

    # Struts from the leg tops out to the walkway.
    for x, y in legs:
        m.rod((x, y, 28.0), (x * 1.30, y * 1.30, 29.94), 0.08, 'steel', seg=8)

    # Tank: flattened ball, r 8.5, middle z 32, half height 5.6.
    prof = []
    for k in range(13):
        t = -5.6 + 11.2 * k / 12
        prof.append((32.0 + t, 8.5 * math.sqrt(max(0.0, 1 - (t / 5.6) ** 2))))
    m.lathe(prof, 'white', (0, 0, 0), (0, 0, 1), 28)

    # Walkway ring at z 30: 1.15 wide, outer r 8.45 (inside the 17 m).
    m.lathe([(29.94, 7.30), (29.94, 8.45), (30.06, 8.45), (30.06, 7.30),
             (29.94, 7.30)], 'steel', (0, 0, 0), (0, 0, 1), 36, caps=False)
    # Railing: 24 posts and two rails, 1.1 high.
    for i in range(24):
        a = 2 * math.pi * i / 24
        x, y = math.cos(a) * 8.38, math.sin(a) * 8.38
        m.rod((x, y, 30.06), (x, y, 31.16), 0.03, 'trim', seg=6)
    for z in (30.62, 31.16):
        m.lathe([(z - 0.03, 8.34), (z - 0.03, 8.42), (z + 0.03, 8.42),
                 (z + 0.03, 8.34), (z - 0.03, 8.34)], 'trim', (0, 0, 0),
                (0, 0, 1), 36, caps=False)

    # Ladder up the +X leg, standing clear of the leg.
    m.rod((6.48, -0.30, 0.0), (6.48, -0.30, 28.0), 0.04, 'steel', seg=6)
    m.rod((6.48, 0.30, 0.0), (6.48, 0.30, 28.0), 0.04, 'steel', seg=6)
    for z in [0.4 + 0.5 * k for k in range(55)]:
        if z <= 27.6:
            m.rod((6.48, -0.30, z), (6.48, 0.30, z), 0.035, 'steel', seg=6)

    # Vent on the tank top, capped at z 38.
    m.lathe([(36.95, 0.45), (37.70, 0.45), (37.70, 0.55), (37.92, 0.52),
             (38.0, 0.0)], 'steel', (3.0, 0, 0), (0, 0, 1), 20)
    # Red lamp on the tank top, opposite the vent.
    m.rod((-3.0, 0, 37.10), (-3.0, 0, 37.45), 0.05, 'steel', seg=8)
    m.ball(-3.0, 0, 37.60, 0.50, 0.50, 0.50, 'light_rear')
