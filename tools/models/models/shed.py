"""Garden shed, 4 x 3 x 2.9 including the overhang. Gable to the front (+X),
ridge along X. Double door with cross boards in front, one small window on
the +Y side, short wooden ramp. Materials: siding, white, shingle, wood, glass."""


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # Walls x +-1.6, y +-1.35, z 0..2.08, on a white plinth.
    box(0, 0, .06, 3.3, 2.8, .12, 'white')
    box(0, 0, 1.04, 3.2, 2.7, 2.08, 'siding')
    for sx in (-1.6, 1.6):                                   # corner boards
        for sy in (-1.35, 1.35):
            box(sx, sy, 1.04, .18, .18, 2.08, 'white')

    # Clapboard shadow lines (panes, depth <= .04 so no edge quads). Front
    # rows split round the double door (y +-0.78), +Y rows split round the
    # window (x -1.0..-0.4, z 1.30..1.90).
    for z in (.30, .55, .80, 1.05, 1.30, 1.55, 1.80, 2.02):
        m.panes((1.6, 0, 0), (1, 0),
                [(-1.35, -.82, z, z + .03, .035), (.82, 1.35, z, z + .03, .035)], 'siding')
        m.panes((-1.6, 0, 0), (-1, 0), [(-1.35, 1.35, z, z + .03, .035)], 'siding')
        if z < 1.30 or z > 1.90:
            m.panes((0, 1.35, 0), (0, 1), [(-1.6, 1.6, z, z + .03, .035)], 'siding')
            m.panes((0, -1.35, 0), (0, -1), [(-1.6, 1.6, z, z + .03, .035)], 'siding')
        else:
            m.panes((0, 1.35, 0), (0, 1),
                    [(-1.6, -1.04, z, z + .03, .035), (-.36, 1.6, z, z + .03, .035)], 'siding')
            m.panes((0, -1.35, 0), (0, -1), [(-1.6, 1.6, z, z + .03, .035)], 'siding')

    # Gable triangles in siding, ridge along X, apex z 2.68.
    for gx in (1.6, -1.6):
        m.sheet([(gx, -1.35, 2.08), (gx, 1.35, 2.08), (gx, 0, 2.68)], .10, 'siding')
        face = (1, 0) if gx > 0 else (-1, 0)
        for z in (2.25, 2.45):
            hw = 1.35 * (2.68 - z) / .60 - .07
            if hw > .2:
                m.panes((gx + (.055 if gx > 0 else -.055), 0, 0), face,
                        [(-hw, hw, z, z + .03, .035)], 'siding')

    # Shingle roof, eaves y +-1.5 at z 2.02, ridge z 2.82, x +-1.85.
    for s in (-1, 1):
        m.sheet([(-1.85, s * 1.5, 2.02), (1.85, s * 1.5, 2.02),
                 (1.85, 0, 2.82), (-1.85, 0, 2.82)], .10, 'shingle')
        box(0, s * 1.52, 2.0, 3.76, .06, .14, 'white')        # fascia
    box(0, 0, 2.84, 3.74, .16, .04, 'shingle')                 # ridge cap, top z 2.90
    for gx in (1.87, -1.87):                                  # rake boards
        for s in (-1, 1):
            m.sheet([(gx, 0, 2.86), (gx, s * 1.52, 2.06),
                     (gx, s * 1.52, 1.94), (gx, 0, 2.76)], .04, 'white')

    # Front (+X): double door, two wood leaves, each framed with white boards and one brace.
    m.panes((1.6, 0, 0), (1, 0), [(-.78, .78, .12, 2.02, .03)], 'shingle')               # dark gap in the middle
    for s in (-1, 1):
        u0, u1 = sorted((s * .015, s * .73))
        m.panes((1.6, 0, 0), (1, 0), [(u0, u1, .14, 1.96, .05)], 'wood')
        m.panes((1.6, 0, 0), (1, 0), [(u0, u1, .14, .24, .08), (u0, u1, 1.00, 1.10, .08), (u0, u1, 1.86, 1.96, .08),
                                      (u0, u0 + .09, .14, 1.96, .08), (u1 - .09, u1, .14, 1.96, .08)], 'white')
        for z0, z1 in ((.24, 1.00), (1.10, 1.86)):
            m.sheet([(1.660, s * .64, z0), (1.660, s * .53, z0), (1.660, s * .10, z1), (1.660, s * .21, z1)], .03, 'white')
        box(1.70, s * .06, 1.05, .05, .03, .16, 'shingle')     # handle
    m.panes((1.6, 0, 0), (1, 0), [
        (-.84, -.72, .12, 2.02, .11), (.72, .84, .12, 2.02, .11),   # jambs
        (-.84, .84, 1.96, 2.08, .11),                                # head
    ], 'white')
    m.panes((1.6, 0, 0), (1, 0), [(-.84, .84, 0, .12, .15)], 'white')  # sill

    # One small window on the left side (+Y), centre x -0.7, z 1.30..1.90.
    m.panes((0, 1.35, 0), (0, 1), [(-1.0, -.4, 1.30, 1.90, .02)], 'shingle')
    m.panes((0, 1.35, 0), (0, 1), [(-1.0, -.4, 1.30, 1.90, .05)], 'glass')
    m.panes((0, 1.35, 0), (0, 1), [
        (-1.06, -.34, 1.84, 1.96, .11), (-1.06, -.34, 1.24, 1.36, .11),
        (-1.06, -.94, 1.30, 1.90, .11), (-.46, -.34, 1.30, 1.90, .11),
        (-.75, -.65, 1.30, 1.90, .11), (-1.0, -.4, 1.55, 1.65, .11),
    ], 'white')
    m.panes((0, 1.35, 0), (0, 1), [(-1.14, -.26, 1.12, 1.24, .15)], 'white')  # sill

    # Short wooden ramp in front of the door, x 1.6 (z .12) down to 2.15 (z 0).
    m.sheet([(1.60, -.85, .12), (1.60, .85, .12), (2.15, .85, 0), (2.15, -.85, 0)], .04, 'wood')
    for s in (-1, 1):                                          # ramp side boards
        m.sheet([(1.60, s * .85, .22), (2.15, s * .85, .08),
                 (2.15, s * .85, -.02), (1.60, s * .85, .10)], .03, 'wood')
