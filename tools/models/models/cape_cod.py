"""Cape Cod house, c.1945, 11 x 9 x 6.6, front to +X.
One storey, steep gable roof with the ridge along Y (line x = 0), eaves at z 2.7.
Two gabled dormers on the front slope, one wide shed dormer on the back slope."""


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # Window in panes: dark back, glass, white frame and mullions, concrete sill.
    def window(at, face, c, w, z0, z1, parts=2):
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .02)], 'trim')
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'glass')
        bars = [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                (u0 - .05, u1 + .05, z0 - .05, z0 + .05, .11),
                (u0 - .05, u0 + .05, z0, z1, .11),
                (u1 - .05, u1 + .05, z0, z1, .11)]
        if parts == 3:
            for u in (c - w / 6, c + w / 6):
                bars.append((u - .06, u + .06, z0, z1, .11))
        else:
            bars.append((c - .055, c + .055, z0, z1, .11))
        m.panes(at, face, bars, 'white')
        m.panes(at, face, [(u0 - .14, u1 + .14, z0 - .14, z0, .15)], 'concrete')

    # Door in panes: white leaf, glass in the upper part only, white frame.
    def door(at, face, c, w=1.0, z0=.30, z1=2.45):
        nx, ny = face
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'white')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .70, z1 - .08, .065)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11)], 'white')
        kx = at[0] + nx * .14
        ky = at[1] + ny * .14
        if nx:
            ky = c - .32
        else:
            kx = c - .32
        box(kx, ky, z0 + .95, .07, .07, .07, 'trim')          # knob

    # Concrete foot and siding walls: x -5..5, y +-4, z .3..2.7 (eaves).
    box(0, 0, .15, 10.2, 8.2, .30, 'concrete')
    box(0, 0, 1.50, 10.0, 8.0, 2.40, 'siding')
    for sx in (-5.0, 5.0):                                    # corner boards
        for sy in (-4.0, 4.0):
            box(sx, sy, 1.50, .24, .24, 2.40, 'white')
    for s in (-1, 1):                                         # frieze under eaves
        box(0, s * 4.03, 2.64, 10.0, .06, .12, 'white')
        box(s * 5.03, 0, 2.64, .06, 8.0, .12, 'white')

    # Clapboard shadow lines, all four faces (skipping the window band).
    for k in range(1, 13):
        z = .30 + k * .18
        if 1.0 <= z <= 2.42:
            continue
        for s in (-1, 1):
            box(0, s * 4.015, z, 9.9, .03, .032, 'siding')
            box(s * 5.015, 0, z, .03, 7.9, .032, 'siding')

    # Gable triangles in siding at both ends, ridge along Y at z 6.48.
    for s in (-1, 1):
        m.sheet([(-5.0, s * 3.96, 2.7), (5.0, s * 3.96, 2.7), (0, s * 3.96, 6.48)], .12, 'siding')
        for k in range(1, 18):
            z = 2.7 + k * .20
            hw = 5.0 * (6.48 - z) / 3.78 - .08
            if hw > .2:
                box(0, s * 4.035, z, 2 * hw, .03, .032, 'siding')

    # Steep shingle gable roof: eaves x +-5.5 at z 2.58, ridge (x = 0) at z 6.56.
    for sx in (-1, 1):
        m.sheet([(sx * 5.5, -4.5, 2.58), (sx * 5.5, 4.5, 2.58), (0, 4.5, 6.56), (0, -4.5, 6.56)], .12, 'shingle')
        box(sx * 5.50, 0, 2.54, .07, 9.0, .18, 'white')        # fascia
        box(sx * 5.55, 0, 2.57, .09, 9.0, .09, 'white')        # gutter
        box(sx * 5.27, 0, 2.47, .48, 8.9, .03, 'white')        # soffit
    for sy in (-4.5, 4.5):                                    # rake boards
        for sx in (-1, 1):
            m.sheet([(0, sy, 6.58), (sx * 5.5, sy, 2.60), (sx * 5.5, sy, 2.42), (0, sy, 6.44)], .06, 'white')
    box(0, 0, 6.57, .22, 9.0, .06, 'shingle')                  # ridge

    # Two gabled dormers on the front (+X) slope, at y = +-2.2. Front faces at
    # x = 4.3, well proud of the main roof (roof is at x = 4.0 at z 3.55).
    for y0 in (-2.2, 2.2):
        box(4.30, y0, 3.88, .12, 1.5, 1.36, 'siding')          # front wall, z 3.2..4.56
        m.sheet([(4.36, y0 - .75, 4.56), (4.36, y0 + .75, 4.56), (4.36, y0, 5.05)], .08, 'siding')
        for dy in (-.88, .88):                                # dormer roof slopes
            m.sheet([(4.38, y0, 5.05), (1.7, y0, 5.05), (1.7, y0 + dy, 4.48), (4.38, y0 + dy, 4.48)], .08, 'shingle')
        box(4.38, y0, 4.44, .06, 1.82, .12, 'white')           # front fascia
        for dy in (-.75, .75):                                # side cheeks
            m.sheet([(4.24, y0 + dy, 3.2), (4.24, y0 + dy, 4.56), (1.7, y0 + dy, 4.56), (1.7, y0 + dy, 3.2)], .06, 'siding')
        window((4.36, 0, 0), (1, 0), y0, .9, 3.55, 4.20)

    # One wide shed dormer on the back (-X) slope, centred on y = 0.
    box(-4.30, 0, 3.85, .12, 3.0, 1.3, 'siding')               # front wall, z 3.2..4.5
    m.sheet([(-4.36, -1.6, 4.50), (-4.36, 1.6, 4.50), (-1.8, 1.6, 5.05), (-1.8, -1.6, 5.05)], .10, 'shingle')
    box(-4.36, 0, 4.46, .06, 3.26, .12, 'white')               # front fascia
    for dy in (-1.55, 1.55):
        m.sheet([(-4.24, dy, 3.2), (-4.24, dy, 4.50), (-1.8, dy, 5.05), (-1.8, dy, 3.2)], .06, 'siding')
    window((-4.36, 0, 0), (-1, 0), 0, 1.8, 3.55, 4.20, parts=3)

    # Brick chimney just behind the ridge, so it rises over the middle of the roof.
    box(-.55, 0, 6.35, .65, .95, 1.30, 'brick')
    box(-.55, 0, 7.02, .78, 1.08, .08, 'concrete')

    # Front (+X): door in the middle with surround and two steps, shuttered windows.
    door((5.0, 0, 0), (1, 0), 0)
    for sy in (-.65, .65):
        box(5.04, sy, 1.37, .08, .12, 2.2, 'white')            # surround pilasters
    box(5.04, 0, 2.52, .08, 1.42, .12, 'white')                # surround lintel
    box(5.30, 0, .14, .60, 1.6, .28, 'concrete')
    box(5.52, 0, .07, .34, 1.3, .14, 'concrete')
    for c in (-2.6, 2.6):
        window((5.0, 0, 0), (1, 0), c, 1.2, 1.05, 2.30)
        m.panes((5.0, 0, 0), (1, 0),
                [(c - 1.04, c - .68, 1.05, 2.30, .06), (c + .68, c + 1.04, 1.05, 2.30, .06)], 'trim')
        m.panes((5.0, 0, 0), (1, 0),
                [(c - 1.04, c - .68, 1.62, 1.70, .08), (c + .68, c + 1.04, 1.62, 1.70, .08)], 'trim')

    # Back (-X): door in the middle, two windows.
    door((-5.0, 0, 0), (-1, 0), 0)
    box(-5.30, 0, .14, .60, 1.6, .28, 'concrete')
    box(-5.52, 0, .07, .34, 1.3, .14, 'concrete')
    for c in (-2.6, 2.6):
        window((-5.0, 0, 0), (-1, 0), c, 1.2, 1.05, 2.30)

    # Gable walls (+-Y): three windows on the ground floor, three in the gable.
    for s in (-1, 1):
        for xx in (-3.0, 0.0, 3.0):
            window((0, s * 4.0, 0), (0, s), xx, 1.2, 1.05, 2.30)
        window((0, s * 4.06, 0), (0, s), 0.0, 1.1, 3.45, 4.65)
        for xx in (-2.3, 2.3):
            window((0, s * 4.06, 0), (0, s), xx, .9, 3.35, 4.25)
