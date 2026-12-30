"""One-storey workers' cottage, c.1910, 9 x 8 x 5. Front (+X), ridge along X,
so the front shows the gable. Full-width porch under the front gable."""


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
        kx = at[0] + nx * .08
        ky = at[1] + ny * .08
        if nx:
            ky = c - .32
        else:
            kx = c - .32
        box(kx, ky, z0 + .95, .07, .07, .07, 'trim')          # knob

    # Concrete foot and siding walls: x -4.0..2.5, y +-3.6, z .35..2.85.
    box(-0.75, 0, .175, 6.5, 7.2, .35, 'concrete')
    box(-0.75, 0, 1.60, 6.5, 7.2, 2.50, 'siding')
    for sx in (-4.0, 2.5):                                   # corner boards
        for sy in (-3.6, 3.6):
            box(sx, sy, 1.60, .24, .24, 2.50, 'white')

    # Clapboard shadow lines, kept clear of the window band.
    for z in (.55, .73, .91, 2.45, 2.63):
        box(-0.75, 3.615, z, 6.4, .03, .035, 'siding')
        box(-0.75, -3.615, z, 6.4, .03, .035, 'siding')
        box(2.515, 0, z, .03, 7.1, .035, 'siding')
        box(-4.015, 0, z, .03, 7.1, .035, 'siding')

    # Gable triangles in siding, ridge along X at z 4.85.
    for gx in (2.5, -4.0):
        m.sheet([(gx, -3.6, 2.85), (gx, 3.6, 2.85), (gx, 0, 4.85)], .12, 'siding')
        for z in (3.05, 3.25, 3.45, 3.65, 3.85, 4.05, 4.25, 4.45):
            hw = 3.6 * (4.85 - z) / 2.0 - .08
            if hw > .25:
                box(gx + (.066 if gx > 0 else -.066), 0, z, .022, 2 * hw, .022, 'siding')

    # Shingle roof, .35 overhang on the gable ends, y +-4.0 at z 2.63.
    for s in (-1, 1):
        m.sheet([(-4.3, s * 4.0, 2.63), (2.85, s * 4.0, 2.63),
                 (2.85, 0, 4.87), (-4.3, 0, 4.87)], .12, 'shingle')
        box(-0.725, s * 4.0, 2.59, 7.15, .07, .18, 'white')   # fascia
    box(-0.725, 0, 4.88, 7.15, .22, .06, 'shingle')           # ridge cap
    for gx in (2.87, -4.32):                                 # rake boards
        for s in (-1, 1):
            m.sheet([(gx, 0, 4.91), (gx, s * 4.02, 2.65), (gx, s * 4.02, 2.51), (gx, 0, 4.77)], .06, 'white')

    # Brick chimney, shaft clear of the roof slope at y 1.9 (roof z ~3.8 there).
    box(-2.9, 1.9, 4.10, .60, .60, 1.80, 'brick')
    box(-2.9, 1.9, 5.02, .72, .72, .08, 'concrete')

    # Front (+X) under the porch: door on -Y, one double window on +Y.
    door((2.5, 0, 0), (1, 0), -1.6, z0=.45, z1=2.35)
    window((2.5, 0, 0), (1, 0), 1.5, 1.9, 1.05, 2.35)
    window((2.56, 0, 0), (1, 0), 0, .7, 3.45, 4.15)           # small gable window

    # Sides: two windows each.
    for s in (-1, 1):
        for xx in (-2.8, 1.2):
            window((0, s * 3.6, 0), (0, s), xx, 1.2, 1.0, 2.2)

    # Back (-X): door in the middle with a step, one window each side.
    door((-4.0, 0, 0), (-1, 0), 0)
    box(-4.30, 0, .18, .30, 1.7, .36, 'concrete')              # back step
    for sy in (-2.4, 2.4):
        window((-4.0, 0, 0), (-1, 0), sy, 1.1, 1.0, 2.1)

    # Porch: concrete deck, four white posts, low roof, railings with a gap
    # at the three steps down to the door.
    box(3.425, 0, .225, 1.85, 7.2, .45, 'concrete')            # deck
    for sy in (-3.35, -2.45, -.75, 3.35):                      # four posts with small capitals
        box(4.28, sy, 1.68, .13, .13, 2.50, 'white')
        box(4.28, sy, 2.80, .20, .20, .08, 'white')
    m.sheet([(2.40, -4.03, 3.22), (2.40, 4.03, 3.22), (4.52, 4.03, 2.93), (4.52, -4.03, 2.93)], .09, 'shingle')   # sloping porch roof
    box(4.50, 0, 2.87, .06, 8.06, .16, 'white')                # front fascia
    box(4.28, 0, 2.90, .16, 6.9, .14, 'white')                 # beam on the posts
    for s in (-1, 1):
        m.sheet([(2.50, s * 3.98, 2.62), (2.50, s * 3.98, 3.18), (4.50, s * 3.98, 2.92), (4.50, s * 3.98, 2.80)], .05, 'siding')
    for y0, y1 in ((-3.35, -2.45), (-.75, 3.35)):              # front rails with balusters between them
        w, c = y1 - y0, (y0 + y1) / 2
        box(4.28, c, 1.27, .08, w, .05, 'white')
        box(4.28, c, .58, .05, w, .05, 'white')
        n = round(w / .19)
        for i in range(1, n):
            box(4.28, y0 + w * i / n, .925, .035, .035, .67, 'white')
    for s in (-1, 1):                                          # side rails
        box(3.40, s * 3.40, 1.27, 1.80, .08, .05, 'white')
        box(3.40, s * 3.40, .58, 1.80, .05, .05, 'white')
        for i in range(1, 9):
            box(2.52 + i * .195, s * 3.40, .925, .035, .035, .67, 'white')
    # Three steps down from the deck at the door (y -1.6).
    for i, top in enumerate((.45, .30, .15)):
        box(4.35 + .24 * (i + .5), -1.6, top / 2, .24, 1.5, top, 'concrete')
