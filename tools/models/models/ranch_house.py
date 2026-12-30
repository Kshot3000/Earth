"""One-storey ranch house, c.1960, 9 x 12 x 4.6, front to +X.
Ridge along Y, so the long side of the roof faces the street; brick front up to the sills, picture window."""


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

    # Door in panes: white leaf, glass above, dark lower panel, white frame.
    def door(at, face, c, w=1.0, z0=.30, z1=2.45):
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
        box(kx, ky, z0 + .95, .07, .07, .07, 'trim')          # knob

    # Concrete foot and siding walls: x -4.05..4.05, y +-5.6, z .3..2.7.
    box(0, 0, .15, 8.5, 11.6, .30, 'concrete')
    box(0, 0, 1.50, 8.1, 11.2, 2.40, 'siding')
    for sx in (-4.05, 4.05):                                 # corner boards
        for sy in (-5.6, 5.6):
            box(sx, sy, 1.50, .24, .24, 2.40, 'white')
    for s in (-1, 1):                                        # frieze under eaves
        box(0, s * 5.63, 2.64, 8.1, .06, .12, 'white')
        box(s * 4.08, 0, 2.64, .06, 11.2, .12, 'white')

    # Clapboard shadow lines, all four faces.
    for k in range(1, 13):
        z = .30 + k * .18
        if 1.0 <= z <= 2.42:                         # keep the window glass clean
            continue
        for s in (-1, 1):
            box(0, s * 5.61, z, 8.0, .02, .022, 'siding')
            box(s * 4.06, 0, z, .02, 11.1, .022, 'siding')

    # Brick front strip up to the window sills (z .3..1.02), door and picture window.
    box(4.075, -4.62, .66, .07, 2.12, .72, 'brick')
    box(4.075, -.87, .66, .07, 3.14, .72, 'brick')

    # Gable triangles in siding at both ends, ridge along Y at z 4.35.
    for s in (-1, 1):
        m.sheet([(-4.05, s * 5.55, 2.7), (4.05, s * 5.55, 2.7), (0, s * 5.55, 4.32)], .12, 'siding')
        for k in range(1, 8):
            z = 2.7 + k * .2
            hw = 4.05 * (4.32 - z) / 1.62 - .08
            if hw > .2:
                box(0, s * 5.616, z, 2 * hw, .02, .022, 'siding')
        m.panes((0, s * 5.61, 0), (0, s), [(-.30, .30, 3.35, 3.80, .03)], 'white')       # attic vent
        m.panes((0, s * 5.61, 0), (0, s), [(-.23, .23, z, z + .05, .05) for z in (3.42, 3.52, 3.62, 3.72)], 'trim')

    # Low shingle gable roof with its long side to the street: x +-4.5, y +-6.0.
    for s in (-1, 1):
        m.sheet([(s * 4.5, -6.0, 2.58), (s * 4.5, 6.0, 2.58), (0, 6.0, 4.42), (0, -6.0, 4.42)], .12, 'shingle')
        box(s * 4.50, 0, 2.54, .07, 12.0, .18, 'white')       # fascia
        box(s * 4.55, 0, 2.57, .09, 12.0, .09, 'white')       # gutter
        box(s * 4.27, 0, 2.47, .48, 11.9, .03, 'white')       # soffit
        for y in (5.98, -5.98):                              # rake boards
            m.sheet([(0, y, 4.44), (s * 4.5, y, 2.60), (s * 4.5, y, 2.42), (0, y, 4.26)], .06, 'white')
    box(0, 0, 4.45, .22, 12.0, .06, 'shingle')                 # ridge

    # Square brick chimney off the ridge, so the shaft shows above the slope.
    box(-.9, 2.2, 3.82, .65, .9, 1.70, 'brick')
    box(-.9, 2.2, 4.70, .77, 1.02, .08, 'concrete')

    # Front (+X): door, three-part picture window, two smaller windows.
    door((4.05, 0, 0), (1, 0), -3.0)
    window((4.05, 0, 0), (1, 0), -.85, 3.0, 1.02, 2.37, parts=3)
    window((4.05, 0, 0), (1, 0), 2.15, 1.15, 1.02, 2.37)
    window((4.05, 0, 0), (1, 0), 4.15, 1.15, 1.02, 2.37)
    # Flat little roof over the front door on two posts, reaching out from under the eaves.
    box(4.62, -3.0, 2.44, 1.10, 1.80, .10, 'white')
    box(4.62, -3.0, 2.50, 1.16, 1.86, .04, 'shingle')
    for sy in (-.78, .78):
        box(5.05, -3.0 + sy, 1.26, .09, .09, 2.30, 'white')
    box(4.62, -3.0, .14, 1.12, 1.90, .28, 'concrete')          # landing and step
    box(5.30, -3.0, .07, .32, 1.40, .14, 'concrete')

    # Long sides (+/-Y): three windows each.
    for s in (-1, 1):
        for xx in (-2.7, 0, 2.7):
            window((0, s * 5.6, 0), (0, s), xx, 1.3, 1.02, 2.37)

    # Back (-X): door in the middle, two windows.
    door((-4.05, 0, 0), (-1, 0), 0)
    box(-4.35, 0, .15, .50, 1.60, .30, 'concrete')
    for sy in (-3.0, 3.0):
        window((-4.05, 0, 0), (-1, 0), sy, 1.3, 1.02, 2.37)
