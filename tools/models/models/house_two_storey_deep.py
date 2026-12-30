"""Two-storey narrow deep house, 17 x 10.5 x 8.6. Front (+X), ridge along X,
lean-to front porch. Walls x -8.15..6.0, y +-4.9, z .4..5.9."""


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
    def door(at, face, c, w=1.0, z0=.4, z1=2.25):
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

    # Concrete foot .4 and siding walls z .4..5.9.
    box(-1.075, 0, .2, 14.19, 9.84, .4, 'concrete')
    box(-1.075, 0, 3.15, 14.15, 9.8, 5.5, 'siding')
    for sx in (-8.15, 6.0):
        for sy in (-4.9, 4.9):
            box(sx, sy, 3.15, .24, .24, 5.5, 'white')        # corner boards

    # Clapboard shadow lines in concrete, in bands clear of sills
    # (ground windows z 1.0..2.3, upper 3.6..4.9).
    for z in (.62, .80, .98, 2.50, 2.68, 2.86, 3.04, 3.22, 3.40,
              5.10, 5.28, 5.46, 5.64):
        box(-1.075, 4.915, z, 14.05, .03, .035, 'concrete')
        box(-1.075, -4.915, z, 14.05, .03, .035, 'concrete')
        box(6.015, 0, z, .03, 9.7, .035, 'concrete')
        box(-8.165, 0, z, .03, 9.7, .035, 'concrete')

    # Gable triangles in siding, ridge along X at z 8.5.
    for gx in (6.0, -8.15):
        m.sheet([(gx, -4.9, 5.9), (gx, 4.9, 5.9), (gx, 0, 8.5)], .12, 'siding')
        for z in (6.15, 6.37, 6.59, 6.81, 7.03, 7.25, 7.47, 7.69, 7.91, 8.13):
            hw = 4.9 * (8.5 - z) / 2.6 - .08
            if hw > .3:
                box(gx + (.066 if gx > 0 else -.066), 0, z, .022, 2 * hw, .022, 'concrete')

    # Shingle roof, .35 overhang: x -8.5..6.35, y +-5.25, eaves 5.9, ridge 8.52.
    for s in (-1, 1):
        m.sheet([(-8.5, s * 5.25, 5.9), (6.35, s * 5.25, 5.9),
                 (6.35, 0, 8.52), (-8.5, 0, 8.52)], .12, 'shingle')
        box(-1.075, s * 5.25, 5.86, 14.85, .07, .18, 'white')    # fascia
    box(-1.075, 0, 8.54, 14.9, .22, .06, 'shingle')           # ridge cap
    for gx in (6.37, -8.5):                                  # rake boards
        for s in (-1, 1):
            m.sheet([(gx, 0, 8.54), (gx, s * 5.27, 5.92),
                     (gx, s * 5.27, 5.78), (gx, 0, 8.40)], .06, 'white')

    # Front (+X): door at y -2 under the porch, wide window on +Y.
    door((6.0, 0, 0), (1, 0), -2.0, z0=.44, z1=2.35)
    window((6.0, 0, 0), (1, 0), 1.9, 2.2, 1.0, 2.4, parts=3)
    for sy in (-2.4, 2.4):                                   # two upstairs
        window((6.0, 0, 0), (1, 0), sy, 1.3, 3.6, 4.9)
    window((6.06, 0, 0), (1, 0), 0, .8, 6.7, 7.4)             # attic window

    # Sides: five windows per floor per side, same xs both sides.
    for face, at in (((0, 1), (0, 4.9, 0)), ((0, -1), (0, -4.9, 0))):
        for xx, w in ((-7.4, 1.2), (-5.0, 1.4), (-2.4, 1.2), (.4, 1.3), (3.6, 1.2)):
            window(at, face, xx, w, 1.0, 2.3)
            window(at, face, xx, w, 3.6, 4.9)

    # Back (-X): door in the middle, windows each side, three upstairs.
    door((-8.15, 0, 0), (-1, 0), 0, z0=.4, z1=2.25)
    for i, top in enumerate((.36, .24, .12)):
        box(-8.15 - .20 * (i + .5), 0, top / 2, .20, 1.6, top, 'concrete')
    for sy in (-3.2, 3.2):
        window((-8.15, 0, 0), (-1, 0), sy, 1.3, 1.0, 2.3)
    for sy in (-3.2, 0, 3.2):
        window((-8.15, 0, 0), (-1, 0), sy, 1.3, 3.6, 4.9)

    # Porch: deck x 6.0..7.9, lean-to roof 3.4 at wall to 2.9 at front,
    # three white posts, wood railing with a gap at the steps (y -2).
    box(6.95, 0, .22, 1.9, 9.8, .44, 'concrete')               # deck
    for sy in (-3.8, 0, 3.8):
        box(7.8, sy, 1.15, .36, .36, 1.42, 'white')            # post to z 1.86
        box(7.8, sy, 2.38, .36, .36, 1.04, 'white')            # post to z 2.90
        box(7.8, sy, 2.94, .44, .44, .08, 'white')             # capital
    # Railing front (x 7.8): two runs clear of the step gap y -3.1..-0.9.
    def rail_front(y0, y1):
        box(7.8, (y0 + y1) / 2, 1.32, .07, y1 - y0, .06, 'wood')
        box(7.8, (y0 + y1) / 2, .58, .07, y1 - y0, .06, 'wood')
        n = max(1, int((y1 - y0) / .18))
        for i in range(n + 1):
            box(7.8, y0 + (y1 - y0) * i / n, .95, .05, .05, .74, 'wood')
    rail_front(-4.7, -3.1)
    rail_front(-.9, 4.7)
    for sy in (-4.7, 4.7):                                    # side railings
        box(7.15, sy, 1.32, 1.5, .07, .06, 'wood')
        box(7.15, sy, .58, 1.5, .07, .06, 'wood')
        for xx in (6.45, 6.85, 7.25, 7.65):
            box(xx, sy, .95, .05, .05, .74, 'wood')
    for i, top in enumerate((.42, .28, .14)):                 # three steps, y -2
        box(7.9 + .22 * (i + .5), -2.0, top / 2, .22, 1.9, top, 'concrete')
    # Lean-to roof: one sheet, front fascia and sloped side edges.
    m.sheet([(5.95, -5.25, 3.42), (8.15, -5.25, 2.92),
             (8.15, 5.25, 2.92), (5.95, 5.25, 3.42)], .09, 'shingle')
    box(8.15, 0, 2.90, .07, 10.5, .18, 'white')               # front fascia
    for s in (-1, 1):
        m.sheet([(5.95, s * 5.27, 3.42), (8.15, s * 5.27, 2.92),
                 (8.15, s * 5.27, 2.78), (5.95, s * 5.27, 3.28)], .05, 'white')
    box(7.8, 0, 2.92, .16, 9.4, .08, 'white')                 # beam on posts
