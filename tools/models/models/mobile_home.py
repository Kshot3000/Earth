"""Manufactured home, 18.5 x 6.5 x 3.8, narrow end to the street (+X).
Skirting in trim to z .7, siding above, very low gable roof, ridge along X.
Walls x -8.9..8.9, y -2.7..2.7, z .7..2.9; roof eaves y +-3.25 at z 2.9,
ridge z 3.75. One node (body)."""


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # Window: dark back, glass, white frame and mullions, concrete sill.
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

    # Door: white leaf, glass above, white frame, knob.
    def door(at, face, c, w=1.0, z0=.70, z1=2.70):
        nx, ny = face
        u0, u1 = c - w / 2, c + w / 2
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'white')
        m.panes(at, face, [(u0 + .12, u1 - .12, z1 - .75, z1 - .08, .08)], 'glass')
        m.panes(at, face, [(u0 - .05, u1 + .05, z1 - .05, z1 + .05, .11),
                           (u0 - .05, u0 + .05, z0, z1, .11),
                           (u1 - .05, u1 + .05, z0, z1, .11)], 'white')
        kx, ky = (at[0] + nx * .14, c - .32) if nx else (c - .32, at[1] + ny * .14)
        box(kx, ky, z0 + .95, .07, .07, .07, 'trim')

    def split(lo, hi, openings):
        segs, cur = [], lo
        for a, b in sorted(openings):
            if a > cur + .05:
                segs.append((cur, a - .07))
            cur = max(cur, b + .07)
        if hi - cur > .05:
            segs.append((cur, hi))
        return segs

    # Trim skirting z 0..0.7 (proud of the walls) and siding walls above it.
    box(0, 0, .35, 17.9, 5.56, .70, 'trim')
    box(0, 0, 1.80, 17.8, 5.40, 2.20, 'siding')

    for sx in (-8.9, 8.9):                                  # corner boards
        for sy in (-2.7, 2.7):
            box(sx, sy, 1.80, .24, .24, 2.20, 'white')

    # Frieze under the eaves.
    for s in (-1, 1):
        m.panes((0, s * 2.70, 0), (0, s), [(-8.9, 8.9, 2.78, 2.90, .03)], 'white')
        m.panes((s * 8.90, 0, 0), (s, 0), [(-2.7, 2.7, 2.78, 2.90, .03)], 'white')

    # Horizontal siding shadow lines every .18 m, split round every
    # window and the door so glass and leaves stay clean.
    win = [(xx - .65, xx + .65) for xx in (-7.0, -4.4, -1.8, 0.6)]
    for z in (.88, 1.06, 1.24, 1.42, 1.60, 1.78, 1.96, 2.14, 2.32, 2.50, 2.68):
        for s in (-1, 1):
            op = win + ([(3.1, 4.1)] if s == 1 else [])
            m.panes((0, s * 2.71, 0), (0, s),
                    [(a, b, z, z + .04, .035) for a, b in split(-8.9, 8.9, op)], 'concrete')
        m.panes((8.91, 0, 0), (1, 0),
                [(a, b, z, z + .04, .035) for a, b in split(-2.7, 2.7, [(-1.2, 1.2)])], 'concrete')
        m.panes((-8.91, 0, 0), (-1, 0),
                [(a, b, z, z + .04, .035) for a, b in split(-2.7, 2.7, [(-2.05, -.75), (.75, 2.05)])], 'concrete')

    # Gable triangles at both ends, ridge along X, apex just below the roof top.
    for s in (-1, 1):
        m.sheet([(s * 8.88, -2.70, 2.90), (s * 8.88, 2.70, 2.90), (s * 8.88, 0, 3.68)], .12, 'siding')
        for z in (3.15, 3.40):
            hw = 2.70 * (3.68 - z) / .78 - .08
            if hw > .2:
                m.panes((s * 8.94, 0, 0), (s, 0), [(-hw, hw, z, z + .04, .035)], 'concrete')

    # Very low gable roof: eaves y +-3.25 at z 2.9, ridge along X at z 3.75.
    for s in (-1, 1):
        m.sheet([(-9.25, s * 3.25, 2.90), (9.25, s * 3.25, 2.90),
                 (9.25, 0, 3.75), (-9.25, 0, 3.75)], .12, 'shingle')
        box(0, s * 3.22, 2.81, 18.5, .06, .18, 'white')      # fascia
    box(0, 0, 3.78, 18.5, .22, .06, 'white')              # ridge cap
    for sx in (-1, 1):                                      # rake boards at the ends
        for sy in (-1, 1):
            m.sheet([(sx * 9.27, sy * 3.25, 2.92), (sx * 9.27, 0, 3.77),
                     (sx * 9.27, 0, 3.61), (sx * 9.27, sy * 3.25, 2.76)], .05, 'white')

    # Two small roof vents standing proud of the slopes.
    for vx, vy in ((-4.0, 1.40), (1.20, -1.40)):
        box(vx, vy, 3.40, .70, .50, .35, 'white')
        box(vx, vy, 3.62, .60, .40, .08, 'trim')

    # +Y long side: door at x 3.6 with landing and three wooden steps, four windows.
    door((0, 2.70, 0), (0, 1), 3.6)
    box(2.72, 2.78, 2.30, .14, .14, .34, 'trim')              # lamp beside the door
    box(3.6, 2.89, .57, 1.80, .38, .26, 'wood')               # landing, top z .70, front y 3.08
    box(3.6, 2.95, .235, 1.55, .50, .47, 'wood')              # middle step, top z .47, front y 3.20
    box(3.6, 2.975, .115, 1.35, .55, .23, 'wood')             # bottom step, top z .23, front y 3.25
    for dy, wz, ww in ((3.08, .70, 1.80), (3.20, .47, 1.55), (3.25, .23, 1.35)):  # dark nosings
        box(3.6, dy - .02, wz - .02, ww, .06, .06, 'trim')  # 1 cm proud, not flush
    for dx in (-.68, .68):                                   # side-only railing: front stays open to the steps
        box(3.6 + dx, 3.06, 1.125, .055, .055, .85, 'wood')
        box(3.6 + dx, 2.88, 1.55, .055, .38, .055, 'wood')
        box(3.6 + dx, 2.88, 1.12, .055, .38, .045, 'wood')
    for xx in (-7.0, -4.4, -1.8, 0.6):
        window((0, 2.70, 0), (0, 1), xx, 1.3, 1.20, 2.45)

    # -Y long side: four windows.
    for xx in (-7.0, -4.4, -1.8, 0.6):
        window((0, -2.70, 0), (0, -1), xx, 1.3, 1.20, 2.45)

    # Front end (+X): one wide three-part window. Back end: two windows.
    window((8.90, 0, 0), (1, 0), 0, 2.4, 1.15, 2.45, parts=3)
    for yy in (-1.4, 1.4):
        window((-8.90, 0, 0), (-1, 0), yy, 1.3, 1.20, 2.45)
