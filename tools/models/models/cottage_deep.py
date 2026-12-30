"""Small one-storey cottage, 13 x 9.5 x 5.2. Front (+X), ridge along X,
open front porch with its own lower gable roof. From bungalow_deep."""


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # Window in panes: glass, white frame and mullions, concrete sill.
    # (No separate dark backing, so the model stays at 7 materials.)
    def window(at, face, c, w, z0, z1, parts=2):
        u0, u1 = c - w / 2, c + w / 2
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
        box(kx, ky, z0 + .95, .07, .07, .07, 'shingle')          # knob

    # Concrete foot .4 high and siding walls: x -6.15..4.4, y +-4.4, z .4..3.0.
    box(-.875, 0, .20, 10.59, 8.84, .40, 'concrete')
    box(-.875, 0, 1.70, 10.55, 8.80, 2.60, 'siding')
    for sx in (-6.15, 4.4):
        for sy in (-4.4, 4.4):
            box(sx, sy, 1.70, .24, .24, 2.60, 'white')        # corner boards

    # Clapboard shadow lines, low only, clear of window sills at z >= 1.0.
    for z in (.62, .80, .98):
        box(-.875, 4.415, z, 10.45, .03, .035, 'concrete')
        box(-.875, -4.415, z, 10.45, .03, .035, 'concrete')
        box(4.415, 0, z, .03, 8.7, .035, 'concrete')
        box(-6.165, 0, z, .03, 8.7, .035, 'concrete')

    # Gable triangles in siding, ridge along X at z 5.1.
    for gx in (4.4, -6.15):
        m.sheet([(gx, -4.4, 3.0), (gx, 4.4, 3.0), (gx, 0, 5.1)], .12, 'siding')
        for z in (3.22, 3.44, 3.66, 3.88, 4.10, 4.32, 4.54, 4.76):
            hw = 4.4 * (5.1 - z) / 2.1 - .08
            if hw > .25:
                box(gx + (.066 if gx > 0 else -.066), 0, z, .022, 2 * hw, .022, 'concrete')

    # Shingle roof, .35 overhang: x -6.45..4.70, y +-4.75, eaves z 2.97, ridge 5.12.
    for s in (-1, 1):
        m.sheet([(-6.45, s * 4.75, 2.97), (4.70, s * 4.75, 2.97),
                 (4.70, 0, 5.12), (-6.45, 0, 5.12)], .12, 'shingle')
        box(-.875, s * 4.75, 2.93, 11.15, .07, .18, 'white')   # fascia
    box(-.875, 0, 5.14, 11.15, .22, .06, 'shingle')            # ridge cap
    for gx in (4.72, -6.47):                                   # rake boards
        for s in (-1, 1):
            m.sheet([(gx, 0, 5.16), (gx, s * 4.77, 2.99), (gx, s * 4.77, 2.85), (gx, 0, 5.02)], .06, 'white')

    # Front (+X) under the porch: door on -Y, wide three-part window on +Y.
    door((4.4, 0, 0), (1, 0), -1.6, z0=.44, z1=2.35)
    window((4.4, 0, 0), (1, 0), 1.4, 2.8, 1.0, 2.4, parts=3)
    window((4.46, 0, 0), (1, 0), 0, .8, 3.6, 4.3)              # small gable window

    # +Y side: five windows, not evenly spaced, one small and high.
    for xx, w, z0, z1 in ((-5.3, 1.3, 1.0, 2.25), (-3.6, 1.3, 1.0, 2.25),
                          (-1.4, 1.3, 1.0, 2.25), (1.0, 1.3, 1.0, 2.25),
                          (3.4, .8, 2.2, 2.85)):
        window((0, 4.4, 0), (0, 1), xx, w, z0, z1)

    # -Y side: five windows, not evenly spaced, one small and high.
    for xx, w, z0, z1 in ((-5.0, 1.3, 1.0, 2.25), (-2.8, 1.3, 1.0, 2.25),
                          (-.6, 1.3, 1.0, 2.25), (1.4, 1.3, 1.0, 2.25),
                          (3.6, .8, 2.2, 2.85)):
        window((0, -4.4, 0), (0, -1), xx, w, z0, z1)

    # Back (-X): plain door with three steps, two windows.
    door((-6.15, 0, 0), (-1, 0), 0)
    for i, top in enumerate((.30, .20, .10)):
        box(-6.15 - .09 - .18 * i, 0, top / 2, .18, 1.6, top, 'concrete')
    for sy in (-2.6, 2.6):
        window((-6.15, 0, 0), (-1, 0), sy, 1.3, 1.0, 2.2)

    # Porch: concrete deck, brick-footed white pillars, wooden railing
    # with a gap at the steps in front of the door, own lower gable roof.
    box(5.275, 0, .22, 1.75, 8.80, .44, 'concrete')             # deck
    for sy in (-3.55, 3.55):
        box(5.95, sy, .92, .36, .36, .96, 'brick')              # brick foot to z 1.4
        box(5.95, sy, 2.20, .36, .36, 1.60, 'white')            # white above
        box(5.95, sy, 3.04, .44, .44, .08, 'white')             # capital
    box(5.95, 0, 2.93, .16, 7.5, .16, 'white')                  # beam on the pillars

    # Wooden railing on the front edge, gap y -2.3..-0.9 for the steps.
    for y0, y1 in ((-4.20, -2.30), (-.90, 4.20)):
        box(5.93, (y0 + y1) / 2, 1.08, .06, y1 - y0, .05, 'wood')   # top rail
        box(5.93, (y0 + y1) / 2, .52, .06, y1 - y0, .04, 'wood')   # bottom rail
        n = max(2, round((y1 - y0) / .21))
        for i in range(n + 1):
            box(5.93, y0 + (y1 - y0) * i / n, .80, .04, .04, .52, 'wood')
    # Wooden side railings along the deck sides.
    for sy in (-4.20, 4.20):
        box(5.25, sy, 1.08, 1.30, .06, .05, 'wood')
        box(5.25, sy, .52, 1.30, .06, .04, 'wood')
        for xx in (4.62, 4.97, 5.32, 5.67, 5.92):
            box(xx, sy, .80, .04, .04, .52, 'wood')
    # Three concrete steps in front of the door (y -1.6).
    for i, top in enumerate((.34, .23, .12)):
        box(6.28 + .26 * i, -1.6, top / 2, .26, 1.6, top, 'concrete')

    # Lower gable roof: ridge along X at z 3.55, eaves y +-4.6 at z 2.95.
    for s in (-1, 1):
        m.sheet([(4.25, s * 4.6, 2.95), (6.30, s * 4.6, 2.95),
                 (6.30, 0, 3.55), (4.25, 0, 3.55)], .09, 'shingle')
        box(5.275, s * 4.6, 2.91, 2.05, .07, .16, 'white')      # fascia
    m.sheet([(6.30, -4.6, 2.95), (6.30, 4.6, 2.95), (6.30, 0, 3.55)], .10, 'siding')
    for z in (3.15, 3.30):
        hw = 4.6 * (3.55 - z) / .60 - .05
        box(6.36, 0, z, .022, 2 * hw, .022, 'concrete')
    box(5.275, 0, 3.57, 2.05, .18, .05, 'shingle')               # ridge cap
    for s in (-1, 1):                                            # rake boards
        m.sheet([(6.35, s * 4.62, 2.99), (6.35, s * 4.62, 2.83), (6.35, 0, 3.45), (6.35, 0, 3.61)], .05, 'white')
