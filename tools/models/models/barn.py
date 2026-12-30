"""Wisconsin dairy barn, 18.6 x 11.6 x 10.4, front to +X.
Walls x -9..9, y -5.5..5.5, z .8..4.6. Gambrel roof ridge along X:
eaves y +-5.8, z 4.5, steep to y +-3.6, z 8.2, flat to ridge y 0, z 10.4.
Materials: red, concrete, shingle, white, steel."""


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # Foundation and walls.
    box(0, 0, 0.4, 18.0, 11.0, 0.8, 'concrete')        # z 0..0.8
    box(0, 0, 2.7, 18.0, 11.0, 3.8, 'red')             # z 0.8..4.6

    # Upright boards, every 0.6 m, 2 cm proud of the walls.
    for s in (1, -1):
        for i in range(30):
            box(-8.7 + 0.6 * i, s * 5.52, 2.7, 0.18, 0.04, 3.8, 'red')
        for i in range(18):
            box(s * 9.02, -5.1 + 0.6 * i, 2.7, 0.04, 0.18, 3.8, 'red')

    # White corner boards on both faces of all four corners.
    for cx, cy in ((9.0, 5.5), (9.0, -5.5), (-9.0, 5.5), (-9.0, -5.5)):
        m.panes((cx, 0, 0), (1, 0) if cx > 0 else (-1, 0),
                [(cy - .12, cy + .12, .8, 4.6, .055)], 'white')
        m.panes((0, cy, 0), (0, 1) if cy > 0 else (0, -1),
                [(cx - .12, cx + .12, .8, 4.6, .055)], 'white')

    # Gable ends: follow the roof line exactly, with a short vertical
    # side from the wall top (4.6) up to the roof line at y +-5.5.
    for s in (1, -1):
        m.sheet([(s * 9.0, -5.5, 4.6), (s * 9.0, -5.5, 5.0),
                 (s * 9.0, -3.6, 8.2), (s * 9.0, 0, 10.4),
                 (s * 9.0, 3.6, 8.2), (s * 9.0, 5.5, 5.0),
                 (s * 9.0, 5.5, 4.6)], .12, 'red')

    # Gambrel roof: four closed slabs, 12 cm thick, sharing the break
    # line (y +-3.6, z 8.2) and the ridge (y 0, z 10.4).
    for s in (1, -1):
        m.sheet([(-9.3, s * 5.8, 4.5), (9.3, s * 5.8, 4.5),
                 (9.3, s * 3.6, 8.2), (-9.3, s * 3.6, 8.2)], .12, 'shingle')
        m.sheet([(-9.3, s * 3.6, 8.2), (9.3, s * 3.6, 8.2),
                 (9.3, 0, 10.4), (-9.3, 0, 10.4)], .12, 'shingle')

    # Two round steel ridge vents, top exactly at z 10.4.
    for x in (-4.0, 4.0):
        m.lathe([(0, 0), (0, .55), (.28, .55), (.35, .45), (.40, 0)],
                'steel', (x, 0, 10.0), seg=20)

    # Small window: dark back, glass, white frame, concrete sill.
    # Depths keep glass and frame proud of the upright boards.
    def window(at, face, c, w=.8, z0=1.8, z1=2.6):
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .07)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .13),
                           (u0 - .05, u1 + .05, z0 - .05, z0 + .05, .13),
                           (u0 - .05, u0 + .05, z0, z1, .13),
                           (u1 - .05, u1 + .05, z0, z1, .13),
                           (c - .05, c + .05, z0, z1, .13)], 'white')
        m.panes(at, face, [(u0 - .14, u1 + .14, z0 - .14, z0, .15)], 'concrete')

    for cy in (5.5, -5.5):
        for xx in (-7.8, -4.7, -1.6, 1.6, 4.7, 7.8):
            window((0, cy, 0), (0, 1) if cy > 0 else (0, -1), xx)

    # Front (+X) double sliding door, 3.6 wide x 3.6 high, with a
    # white X on each leaf (diagonal sheets on the leaf face).
    def diagonal(y0, z0, y1, z1, w=.12):
        dy, dz = y1 - y0, z1 - z0
        L = (dy * dy + dz * dz) ** .5
        px, pz = -dz / L * w / 2, dy / L * w / 2
        m.sheet([(9.07, y0 + px, z0 + pz), (9.07, y0 - px, z0 - pz),
                 (9.07, y1 - px, z1 - pz), (9.07, y1 + px, z1 + pz)],
                .02, 'white')

    m.panes((9.0, 0, 0), (1, 0),
            [(-1.76, -.06, .12, 3.60, .06), (.06, 1.76, .12, 3.60, .06)], 'red')
    diagonal(-1.68, .20, -.14, 3.52)
    diagonal(-.14, .20, -1.68, 3.52)
    diagonal(.14, .20, 1.68, 3.52)
    diagonal(1.68, .20, .14, 3.52)
    m.panes((9.0, 0, 0), (1, 0),
            [(-1.85, 1.85, 3.60, 3.71, .12),
             (-1.85, 1.85, .01, .12, .12),
             (-1.85, -1.76, .06, 3.66, .12),
             (1.76, 1.85, .06, 3.66, .12),
             (-.06, .06, .06, 3.66, .12)], 'white')

    # Hay door in the front gable, 1.6 x 1.8, sill at z 5.4.
    m.panes((9.06, 0, 0), (1, 0), [(-.76, .76, 5.46, 7.14, .06)], 'red')
    m.panes((9.06, 0, 0), (1, 0), [(-.60, .60, 6.40, 7.00, .08)], 'glass')
    m.panes((9.06, 0, 0), (1, 0),
            [(-.81, .81, 7.14, 7.25, .12),
             (-.81, .81, 5.35, 5.46, .12),
             (-.81, -.76, 5.4, 7.2, .12),
             (.76, .81, 5.4, 7.2, .12)], 'white')

    # Back door, 2.4 x 2.6.
    m.panes((-9.0, 0, 0), (-1, 0), [(-1.16, 1.16, .12, 2.60, .06)], 'red')
    m.panes((-9.0, 0, 0), (-1, 0),
            [(-1.25, 1.25, 2.60, 2.71, .12),
             (-1.25, 1.25, .01, .12, .12),
             (-1.25, -1.16, .06, 2.66, .12),
             (1.16, 1.25, .06, 2.66, .12)], 'white')
