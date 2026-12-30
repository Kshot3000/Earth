"""Wide garden shed, 4 x 6 x 3 including the overhang. Ridge along Y, so the
front (+X) shows the long roof slope and the gable triangles are in the
side walls at +Y and -Y. Double door 2.4 x 2.0 in the front, a window beside
it and one in the +Y gable. Materials: concrete, siding, white, shingle,
glass. Under 1,000 triangles, one node (body)."""


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # Low concrete base, walls x +-1.7, y +-2.7, z .15..2.15.
    box(0, 0, .075, 3.55, 5.55, .15, 'concrete')
    box(0, 0, 1.15, 3.4, 5.4, 2.0, 'siding')
    for sx in (-1.7, 1.7):                                  # corner boards
        for sy in (-2.7, 2.7):
            box(sx, sy, 1.15, .18, .18, 2.0, 'white')
    box(1.85, -.6, .07, .3, 2.4, .14, 'concrete')           # step in front of the door

    # Window: dark backing, glass, white frame with a cross, sill.
    def win(at, face, u0, u1, z0, z1):
        m.panes(at, face, [(u0, u1, z0, z1, .02)], 'shingle')
        m.panes(at, face, [(u0, u1, z0, z1, .05)], 'glass')
        m.panes(at, face, [
            (u0 - .06, u1 + .06, z1 - .06, z1 + .06, .11),
            (u0 - .06, u1 + .06, z0 - .06, z0, .11),
            (u0 - .06, u0, z0, z1, .11),
            (u1, u1 + .06, z0, z1, .11),
            ((u0 + u1) / 2 - .03, (u0 + u1) / 2 + .03, z0, z1, .11),
            (u0, u1, (z0 + z1) / 2 - .03, (z0 + z1) / 2 + .03, .11),
        ], 'white')
        m.panes(at, face, [(u0 - .12, u1 + .12, z0 - .12, z0 - .06, .15)], 'white')

    # Front window beside the door, back window, one window on each long side.
    win((1.7, 0, 0), (1, 0), 1.1, 1.9, 1.1, 1.8)
    win((-1.7, 0, 0), (-1, 0), -.4, .4, 1.1, 1.8)
    win((0, 2.7, 0), (0, 1), -1.0, -.2, 1.1, 1.8)
    win((0, -2.7, 0), (0, -1), -1.0, -.2, 1.1, 1.8)

    # Clapboard shadow lines in concrete, split round every opening.
    # Front: door y -1.8..0.6 (full height), window y 1.1..1.9, z 1.1..1.8.
    for z in (.45, .70, .95, 1.20, 1.45, 1.70, 1.95):
        if 1.1 <= z < 1.8:
            m.panes((1.7, 0, 0), (1, 0),
                    [(-2.7, -1.84, z, z + .03, .035),
                     (.66, 1.04, z, z + .03, .035),
                     (1.96, 2.7, z, z + .03, .035)], 'concrete')
        else:
            m.panes((1.7, 0, 0), (1, 0),
                    [(-2.7, -1.84, z, z + .03, .035),
                     (.66, 2.7, z, z + .03, .035)], 'concrete')
        # Back: window y -.4..0.4, z 1.1..1.8.
        if 1.1 <= z < 1.8:
            m.panes((-1.7, 0, 0), (-1, 0),
                    [(-2.7, -.46, z, z + .03, .035),
                     (.46, 2.7, z, z + .03, .035)], 'concrete')
        else:
            m.panes((-1.7, 0, 0), (-1, 0),
                    [(-2.7, 2.7, z, z + .03, .035)], 'concrete')
        # Long sides: window x -1.0..-.2, z 1.1..1.8.
        for sy, face in ((2.7, (0, 1)), (-2.7, (0, -1))):
            if 1.1 <= z < 1.8:
                m.panes((0, sy, 0), face,
                        [(-1.7, -1.06, z, z + .03, .035),
                         (-.14, 1.7, z, z + .03, .035)], 'concrete')
            else:
                m.panes((0, sy, 0), face,
                        [(-1.7, 1.7, z, z + .03, .035)], 'concrete')

    # Gable triangles at y +-2.7, following the roof line to the apex.
    for sy in (-2.7, 2.7):
        m.sheet([(-1.7, sy, 2.15), (1.7, sy, 2.15), (0, sy, 2.90)], .10, 'siding')

    # Shingle roof, eaves x +-1.97 at z 2.15, ridge along Y at z 2.93, y +-3.05.
    for s in (-1, 1):
        m.sheet([(s * 1.97, -3.05, 2.15), (s * 1.97, 3.05, 2.15),
                 (0, 3.05, 2.93), (0, -3.05, 2.93)], .10, 'shingle')
        box(s * 1.99, 0, 2.13, .06, 6.14, .14, 'white')       # fascia
    box(0, 0, 2.97, .16, 6.14, .06, 'shingle')                # ridge cap, top z 3.00
    for sy in (-3.05, 3.05):                                 # rake boards, at the gable ends
        for sx in (-1.99, 1.99):
            m.sheet([(sx, sy, 2.19), (0, sy, 2.96),
                     (0, sy, 2.86), (sx, sy, 2.07)], .04, 'white')

    # Gable window in the +Y gable, kept below the roof line. Seated on the
    # gable sheet's outer face (y 2.75), not its centre, so the glass stands
    # proud of the siding instead of lying coplanar with it.
    win((0, 2.75, 0), (0, 1), -.27, .27, 2.21, 2.68)

    # Front (+X): double door y -1.8..0.6, z .15..2.15, siding leaves with
    # white stiles and rails, dark centre gap and handles.
    m.panes((1.7, 0, 0), (1, 0), [(-1.8, -.62, .17, 2.13, .05),
                                  (-.58, .6, .17, 2.13, .05)], 'siding')
    m.panes((1.7, 0, 0), (1, 0), [(-.66, -.54, .17, 2.13, .03)], 'shingle')
    for u0, u1 in ((-1.8, -.62), (-.58, .6)):
        m.panes((1.7, 0, 0), (1, 0), [
            (u0, u0 + .09, .17, 2.13, .08),
            (u1 - .09, u1, .17, 2.13, .08),
            (u0, u1, .25, .35, .08),
            (u0, u1, 1.05, 1.15, .08),
            (u0, u1, 1.95, 2.13, .08),
        ], 'white')
    m.panes((1.7, 0, 0), (1, 0), [
        (-1.86, -1.74, .15, 2.15, .11),
        (.54, .66, .15, 2.15, .11),
        (-1.86, .66, 2.09, 2.21, .11),
    ], 'white')
    box(1.78, -.68, 1.0, .05, .03, .16, 'shingle')            # handles
    box(1.78, -.52, 1.0, .05, .03, .16, 'shingle')
