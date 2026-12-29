"""One-storey row of eight homes under one long roof, front to +X.

20 x 58 x 5.4 m. Walls run x -9.2..8.2, y -28.6..28.6, siding to z 3.3,
with a brick foundation band. The gabled roof ridge runs the length of the
row at x -0.5; two brick chimneys cap out at the full 5.4. A covered porch
fills x 8.2..9.9 on posts at each party wall. The eight fronts are varied:
door side alternates in mirrored pairs, window widths differ, and some
units get shutters or a small kitchen window instead of a second big one.
Glass sits at depth 0.03 behind frames at 0.10, so it reads set back.
"""


def build(m):
    # ---- ground slab and main block.
    m.box(0, 0, 0.07, 20.0, 58.0, 0.14, 'concrete', bevel=0)        # slab
    m.box(-0.5, 0, 1.65, 17.4, 57.2, 3.3, 'siding', bevel=0)        # walls to z 3.3

    # Brick foundation band, proud of every wall.
    m.box(8.26, 0, 0.44, 0.12, 57.2, 0.60, 'brick', bevel=0)
    m.box(-9.26, 0, 0.44, 0.12, 57.2, 0.60, 'brick', bevel=0)
    for s in (1, -1):
        m.box(-0.5, s * 28.66, 0.44, 17.4, 0.12, 0.60, 'brick', bevel=0)
    # Frieze band under the eaves, front and back.
    m.box(8.25, 0, 3.16, 0.10, 57.2, 0.28, 'white', bevel=0)
    m.box(-9.25, 0, 3.16, 0.10, 57.2, 0.28, 'white', bevel=0)

    # ---- long gabled roof: ridge x -0.5, eaves past both walls.
    m.sheet([(8.9, -29.0, 3.32), (8.9, 29.0, 3.32),
             (-0.5, 29.0, 5.33), (-0.5, -29.0, 5.33)], 0.12, 'shingle')
    m.sheet([(-0.5, -29.0, 5.33), (-0.5, 29.0, 5.33),
             (-9.9, 29.0, 3.32), (-9.9, -29.0, 3.32)], 0.12, 'shingle')
    m.box(-0.5, 0, 5.36, 0.34, 58.0, 0.08, 'trim', bevel=0)         # ridge cap
    for s in (1, -1):                                               # gable ends
        m.sheet([(-9.2, s * 28.6, 3.28), (8.2, s * 28.6, 3.28),
                 (-0.5, s * 28.6, 5.30)], 0.10, 'siding')
        # Louvred gable vent.
        m.panes((0, s * 28.66, 0), (0, s),
                [(-0.95, -0.05, 4.35, 4.95, 0.03)], 'trim')
        m.panes((0, s * 28.66, 0), (0, s),
                [(-0.95, -0.05, 4.50, 4.56, 0.06), (-0.95, -0.05, 4.66, 4.72, 0.06),
                 (-0.95, -0.05, 4.82, 4.88, 0.06)], 'white')

    # Two brick chimneys on the ridge, caps at the full height.
    for y in (-14.3, 14.3):
        m.box(-0.5, y, 5.0, 0.9, 1.4, 0.8, 'brick', bevel=0)
        m.box(-0.5, y, 5.36, 1.1, 1.6, 0.08, 'concrete', bevel=0)
    # Roof vents on the back slope.
    for y in (-21.0, -7.0, 7.0, 21.0):
        m.box(-4.6, y, 4.52, 0.5, 0.5, 0.34, 'trim', bevel=0)

    # ---- covered porch along the front: flat roof, beam, posts.
    m.box(9.05, 0, 2.78, 1.9, 57.6, 0.14, 'shingle', bevel=0)       # porch roof
    m.box(9.86, 0, 2.60, 0.14, 57.6, 0.30, 'white', bevel=0)        # beam / fascia
    for i in range(9):                                              # party-wall posts
        y = -28.6 + i * 7.15
        m.box(9.80, y, 1.32, 0.16, 0.16, 2.36, 'white', bevel=0)
        m.box(9.80, y, 0.20, 0.30, 0.30, 0.12, 'concrete', bevel=0)

    # ---- window and door helpers (glass set back behind the frame).
    def win(at, face, u, w, z0, z1, shutters=False):
        a, b = u - w / 2, u + w / 2
        m.panes(at, face, [(a, b, z0, z1, 0.015)], 'trim')
        m.panes(at, face, [(a, b, z0, z1, 0.03)], 'glass')
        frame = [(a - 0.05, a + 0.05, z0, z1, 0.10), (b - 0.05, b + 0.05, z0, z1, 0.10),
                 (a, b, z1 - 0.10, z1, 0.10), (a, b, z0, z0 + 0.10, 0.10),
                 (u - 0.04, u + 0.04, z0, z1, 0.10),
                 (a, b, (z0 + z1) / 2 - 0.04, (z0 + z1) / 2 + 0.04, 0.10)]
        if shutters:
            frame += [(a - 0.48, a - 0.10, z0, z1, 0.05),
                      (b + 0.10, b + 0.48, z0, z1, 0.05)]
        m.panes(at, face, frame, 'white')

    def door(at, face, u, mat):
        m.panes(at, face, [(u - 0.48, u + 0.48, 0.14, 2.24, 0.04)], mat)
        m.panes(at, face, [(u - 0.32, u + 0.32, 1.45, 2.05, 0.06)], 'glass')
        m.panes(at, face,
                [(u - 0.56, u - 0.48, 0.14, 2.24, 0.10), (u + 0.48, u + 0.56, 0.14, 2.24, 0.10),
                 (u - 0.56, u + 0.56, 2.24, 2.34, 0.10)], 'white')

    FRONT, BACK = (8.2, 0, 0), (-9.2, 0, 0)
    # Per unit: (door side, big window width, shutters, small window?)
    units = [(1, 1.8, True, False), (-1, 1.5, False, True),
             (-1, 1.8, False, False), (1, 1.2, True, True),
             (1, 1.5, False, False), (-1, 1.8, True, True),
             (-1, 1.2, False, False), (1, 1.8, False, True)]

    for i, (side, w, shut, small) in enumerate(units):
        c = -28.6 + 7.15 * i + 3.575                               # unit centre
        dy = c + side * 2.15                                        # door
        wy = c - side * 1.55                                        # big window
        door(FRONT, (1, 0), dy, 'trim' if i % 2 else 'white')
        m.box(8.32, dy + side * 0.38, 1.05, 0.05, 0.05, 0.30, 'trim', bevel=0)  # handle
        m.box(8.55, dy, 0.10, 0.70, 1.40, 0.20, 'concrete', bevel=0)            # step
        m.box(8.30, dy - side * 0.85, 2.05, 0.12, 0.16, 0.26, 'trim', bevel=0)  # porch light
        win(FRONT, (1, 0), wy, w, 0.95, 2.35, shutters=shut)
        m.box(8.30, wy, 0.90, 0.20, w + 0.24, 0.10, 'concrete', bevel=0)        # sill
        if small:                                                   # kitchen window
            ky = c + side * 0.35
            win(FRONT, (1, 0), ky, 0.9, 1.35, 2.35)
            m.box(8.30, ky, 1.30, 0.20, 1.14, 0.10, 'concrete', bevel=0)

        # Back of the same home: plain door, two windows, small patio.
        door(BACK, (-1, 0), dy, 'white')
        m.box(-9.55, dy, 0.10, 0.70, 1.40, 0.20, 'concrete', bevel=0)
        for wy2, w2 in ((c - side * 1.9, 1.5), (c + side * 0.2, 1.2)):
            win(BACK, (-1, 0), wy2, w2, 1.05, 2.35)
            m.box(-9.30, wy2, 1.00, 0.20, w2 + 0.24, 0.10, 'concrete', bevel=0)

    # ---- side walls: two windows each.
    for s in (1, -1):
        for x in (-5.5, 3.5):
            win((0, s * 28.6, 0), (0, s), x, 1.5, 1.05, 2.35)
            m.box(x, s * 28.70, 1.00, 1.74, 0.20, 0.10, 'concrete', bevel=0)

    # Downspouts at the party walls, front corners of the porch roof.
    for y in (-28.2, -14.1, 0.2, 14.5, 28.2):
        m.box(9.86, y, 1.30, 0.10, 0.10, 2.60, 'trim', bevel=0)
