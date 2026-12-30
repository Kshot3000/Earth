"""One-storey nearly square house, 16.5 x 15.5 x 5.2, front to +X.
Hipped roof on all four sides, short ridge along X. From ranch_house."""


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

    # Door in panes: white leaf, glass above only, white frame, trim knob.
    def door(at, face, c, w=1.0, z0=.4, z1=2.55):
        nx, ny = face
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'white')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .75, z1 - .08, .065)], 'trim')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .75, z1 - .08, .08)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11)], 'white')
        kx = at[0] + nx * .08
        ky = at[1] + ny * .08
        if nx:
            ky = c - .32
        else:
            kx = c - .32
        box(kx, ky, z0 + .95, .07, .07, .07, 'trim')

    # Concrete foot .4 high and siding walls: x -7.9..7.9, y -7.4..7.4, z .4..3.0.
    box(0, 0, .20, 16.0, 15.0, .40, 'concrete')
    box(0, 0, 1.70, 15.8, 14.8, 2.60, 'siding')
    for sx in (-7.9, 7.9):                                  # corner boards
        for sy in (-7.4, 7.4):
            box(sx, sy, 1.70, .24, .24, 2.60, 'white')
    for s in (-1, 1):                                       # frieze under eaves
        box(0, s * 7.43, 2.94, 15.8, .06, .12, 'white')
        box(s * 7.93, 0, 2.94, .06, 14.8, .12, 'white')

    # Clapboard shadow lines, all four faces; skipped over the window band
    # and behind the front brick (the brick stands further out).
    for k in range(1, 15):
        z = .40 + k * .18
        if 1.28 <= z <= 2.55:
            continue
        for s in (-1, 1):
            box(0, s * 7.42, z, 15.7, .035, .035, 'concrete')
            box(s * 7.92, 0, z, .035, 14.7, .035, 'concrete')

    # Brick .9 high along the front (z .4..1.32), split round the door.
    box(7.925, -4.05, .86, .07, 6.7, .92, 'brick')
    box(7.925, 4.05, .86, .07, 6.7, .92, 'brick')

    # Hipped shingle roof: eaves z 3.0 at x +-8.25, y +-7.75; ridge x -.6.. .6, z 5.1.
    m.sheet([(8.25, -7.75, 2.98), (8.25, 7.75, 2.98), (.6, 0, 5.10), (-.6, 0, 5.10)], .12, 'shingle')
    m.sheet([(-8.25, 7.75, 2.98), (-8.25, -7.75, 2.98), (-.6, 0, 5.10), (.6, 0, 5.10)], .12, 'shingle')
    m.sheet([(8.25, 7.75, 2.98), (-8.25, 7.75, 2.98), (-.6, 0, 5.10), (.6, 0, 5.10)], .12, 'shingle')
    m.sheet([(-8.25, -7.75, 2.98), (8.25, -7.75, 2.98), (.6, 0, 5.10), (-.6, 0, 5.10)], .12, 'shingle')
    box(0, 0, 5.12, 1.4, .18, .08, 'shingle')                # ridge roll
    for s in (-1, 1):                                       # eaves boards + gutters
        box(s * 8.27, 0, 2.94, .08, 15.5, .12, 'white')
        box(s * 8.33, 0, 2.88, .06, 15.5, .08, 'white')
        box(0, s * 7.77, 2.94, 16.5, .08, .12, 'white')
        box(0, s * 7.83, 2.88, 16.5, .06, .08, 'white')

    # Front (+X): door in the middle, wide 3-part window on each side.
    door((7.9, 0, 0), (1, 0), 0)
    window((7.9, 0, 0), (1, 0), -4.2, 3.0, 1.42, 2.50, parts=3)
    window((7.9, 0, 0), (1, 0), 4.2, 3.0, 1.42, 2.50, parts=3)
    # Small gabled hood over the door, ridge along X, front face at x 8.6.
    m.sheet([(7.95, 0, 3.02), (8.60, 0, 3.02), (8.60, -.90, 2.70), (7.95, -.90, 2.70)], .06, 'shingle')
    m.sheet([(7.95, 0, 3.02), (8.60, 0, 3.02), (8.60, .90, 2.70), (7.95, .90, 2.70)], .06, 'shingle')
    m.sheet([(8.60, -.90, 2.70), (8.60, .90, 2.70), (8.60, 0, 3.02)], .06, 'white')
    box(8.12, 0, .14, .44, 1.50, .28, 'concrete')            # two steps
    box(8.45, 0, .07, .22, 1.10, .14, 'concrete')

    # Sides (+/-Y): three windows each.
    for s in (-1, 1):
        for xx in (-5.2, 0, 5.2):
            window((0, s * 7.4, 0), (0, s), xx, 1.5, 1.42, 2.50)

    # Back (-X): door in the middle, two windows.
    door((-7.9, 0, 0), (-1, 0), 0)
    box(-8.12, 0, .14, .44, 1.50, .28, 'concrete')
    box(-8.45, 0, .07, .22, 1.10, .14, 'concrete')
    for sy in (-4.5, 4.5):
        window((-7.9, 0, 0), (-1, 0), sy, 1.5, 1.42, 2.50)
