"""Narrow deep one-storey bungalow, c.1925, 18.5 x 9.5 x 5.4. Front (+X),
ridge along X, deep front porch with its own lower gable roof."""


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

    # Door in panes: white leaf, glass above, white frame.
    def door(at, face, c, w=1.0, z0=.35, z1=2.25):
        nx, ny = face
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'white')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .70, z1 - .08, .065)], 'trim')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .70, z1 - .08, .08)], 'glass')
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

    # Concrete foot and siding walls: x -8.7..5.2, y +-4.2, z .5..3.0.
    box(-1.75, 0, .25, 13.94, 8.44, .50, 'concrete')
    box(-1.75, 0, 1.75, 13.90, 8.40, 2.50, 'siding')
    for sx in (-8.7, 5.2):
        for sy in (-4.2, 4.2):
            box(sx, sy, 1.75, .24, .24, 2.50, 'white')        # corner boards

    # Clapboard shadow lines, low only, clear of window sills at z >= 1.0.
    for z in (.62, .80, .98):
        box(-1.75, 4.215, z, 13.8, .03, .035, 'siding')
        box(-1.75, -4.215, z, 13.8, .03, .035, 'siding')
        box(5.215, 0, z, .03, 8.3, .035, 'siding')
        box(-8.715, 0, z, .03, 8.3, .035, 'siding')

    # Gable triangles in siding, ridge along X at z 5.1.
    for gx in (5.2, -8.7):
        m.sheet([(gx, -4.2, 3.0), (gx, 4.2, 3.0), (gx, 0, 5.1)], .12, 'siding')
        for z in (3.22, 3.44, 3.66, 3.88, 4.10, 4.32, 4.54, 4.76):
            hw = 4.2 * (5.1 - z) / 2.1 - .08
            if hw > .25:
                box(gx + (.066 if gx > 0 else -.066), 0, z, .022, 2 * hw, .022, 'siding')

    # Shingle roof, .5 overhang: x -9.2..5.7, y +-4.7, eaves z 2.97, ridge 5.12.
    for s in (-1, 1):
        m.sheet([(-9.2, s * 4.7, 2.97), (5.7, s * 4.7, 2.97),
                 (5.7, 0, 5.12), (-9.2, 0, 5.12)], .12, 'shingle')
        box(-1.75, s * 4.7, 2.93, 14.9, .07, .18, 'white')    # fascia
    box(-1.75, 0, 5.14, 14.9, .22, .06, 'shingle')           # ridge cap
    for gx in (5.72, -9.22):                                 # rake boards
        for s in (-1, 1):
            m.sheet([(gx, 0, 5.16), (gx, s * 4.72, 2.99), (gx, s * 4.72, 2.85), (gx, 0, 5.02)], .06, 'white')

    # Brick chimney on the +Y slope (roof is at z ~4.25 at y 1.9).
    box(-6.0, 1.9, 3.97, .60, .60, 2.74, 'brick')
    box(-6.0, 1.9, 5.37, .72, .72, .06, 'concrete')

    # Front (+X) under the porch: door on -Y, wide three-part window on +Y.
    door((5.2, 0, 0), (1, 0), -1.6, z0=.44, z1=2.35)
    window((5.2, 0, 0), (1, 0), 1.55, 3.0, 1.0, 2.4, parts=3)
    window((5.26, 0, 0), (1, 0), 0, .8, 3.6, 4.3)             # small gable window

    # +Y side: five windows, not evenly spaced, one small and high.
    for xx, w, z0, z1 in ((-7.8, 1.2, 1.0, 2.2), (-4.9, 1.4, 1.0, 2.3),
                          (-1.6, 1.2, 1.0, 2.2), (1.6, 1.3, 1.0, 2.25),
                          (4.0, .8, 2.2, 2.85)):
        window((0, 4.2, 0), (0, 1), xx, w, z0, z1)

    # -Y side: flat bay with three windows, one normal window, one small high.
    box(-3.5, -4.39, 1.55, 2.6, .58, 2.1, 'siding')           # bay walls, front y -4.68
    m.sheet([(-4.85, -4.2, 2.62), (-2.15, -4.2, 2.62),
             (-2.15, -4.72, 2.45), (-4.85, -4.72, 2.45)], .10, 'shingle')
    box(-3.5, -4.72, 2.41, 2.76, .07, .16, 'white')           # bay fascia
    for xx in (-4.35, -3.5, -2.65):
        window((0, -4.68, 0), (0, -1), xx, .7, 1.0, 2.2)
    window((0, -4.2, 0), (0, -1), -7.5, 1.3, 1.0, 2.2)
    window((0, -4.2, 0), (0, -1), 3.2, .8, 2.2, 2.85)

    # Back (-X): plain door with three steps, two windows.
    door((-8.7, 0, 0), (-1, 0), 0)
    for i, top in enumerate((.30, .20, .10)):
        box(-8.8 - .2 * (i + .5), 0, top / 2, .2, 1.6, top, 'concrete')
    for sy in (-2.6, 2.6):
        window((-8.7, 0, 0), (-1, 0), sy, 1.3, 1.0, 2.2)

    # Porch: concrete deck, brick/white pillars, brick wall with an opening
    # on the left (+Y) half, four steps there, own lower gable roof.
    box(6.4, 0, .22, 2.4, 8.4, .44, 'concrete')               # deck
    for sy in (-3.55, 3.55):
        box(7.45, sy, .92, .36, .36, .96, 'brick')            # brick below z 1.4
        box(7.45, sy, 2.20, .36, .36, 1.60, 'white')          # white above
        box(7.45, sy, 3.04, .44, .44, .08, 'white')           # capital
    for y0, y1 in ((-3.55, -2.5), (-.6, 3.55)):              # brick wall .9 high, open before the door
        box(7.35, (y0 + y1) / 2, .89, .18, y1 - y0, .90, 'brick')
    for i, top in enumerate((.36, .27, .18, .09)):          # four steps
        box(7.6 + .35 * (i + .5), -1.55, top / 2, .35, 1.9, top, 'concrete')
    # Lower gable roof: ridge along X at z 3.62, eaves y +-4.35 at z 2.95.
    for s in (-1, 1):
        m.sheet([(5.05, s * 4.35, 2.95), (7.9, s * 4.35, 2.95),
                 (7.9, 0, 3.62), (5.05, 0, 3.62)], .09, 'shingle')
    m.sheet([(7.9, -4.35, 2.95), (7.9, 4.35, 2.95), (7.9, 0, 3.62)], .10, 'siding')  # front gable
    for z in (3.15, 3.30):                                   # clapboard lines on porch gable
        hw = 4.35 * (3.62 - z) / .67 - .05
        box(7.96, 0, z, .022, 2 * hw, .022, 'siding')
    box(6.48, 0, 3.64, 2.85, .18, .05, 'shingle')             # ridge cap
    for s in (-1, 1):                                        # rake boards: low at the eave, high at the ridge
        m.sheet([(7.95, s * 4.4, 2.99), (7.95, s * 4.4, 2.83), (7.95, 0, 3.52), (7.95, 0, 3.68)], .05, 'white')
    box(7.80, 0, 2.93, .16, 8.5, .16, 'white')               # beam on the pillars
