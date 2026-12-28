"""Small garden shed, 2.5 x 3.5 x 2.4 including the overhang. Ridge along Y,
so the front (+X) shows the long roof slope and the gable triangles are in
the side walls at +Y and -Y. One door .8 x 1.8 in the front, one small
window on the +Y side. Upright wooden boards with dark seams between them.
Materials: white, wood, trim, shingle, glass. Under 800 triangles, one
node (body)."""


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # White base, walls x +-1.05, y +-1.55, z .15..1.95.
    box(0, 0, .075, 2.3, 3.3, .15, 'white')
    box(0, 0, 1.05, 2.1, 3.1, 1.8, 'wood')
    for sx in (-1.05, 1.05):                                  # corner boards
        for sy in (-1.55, 1.55):
            box(sx, sy, 1.05, .16, .16, 1.8, 'white')
    box(1.15, -.3, .07, .2, 1.0, .14, 'white')                 # step by door

    # Upright board seams: thin dark strips standing 3.5 cm proud, split
    # round the door (front, y -.7..0.1) and the window (+Y side,
    # x -.15..0.45, z 1.05..1.65).
    def seam(at, face, u):
        m.panes(at, face, [(u - .015, u + .015, .15, 1.95, .035)], 'trim')

    for u in (-1.16, -.77, -.38, .01, .40, .79, 1.18):        # front +X
        if not (-.7 < u < .1):
            seam((1.05, 0, 0), (1, 0), u)
        m.panes((-1.05, 0, 0), (-1, 0),
                [(u - .015, u + .015, .15, 1.95, .035)], 'trim')  # back
    for u in (-.7, -.35, 0, .35, .7):                          # sides
        m.panes((0, -1.55, 0), (0, -1),
                [(u - .015, u + .015, .15, 1.95, .035)], 'trim')
        if -.15 < u < .45:
            m.panes((0, 1.55, 0), (0, 1),
                    [(u - .015, u + .015, .15, 1.05, .035),
                     (u - .015, u + .015, 1.65, 1.95, .035)], 'trim')
        else:
            seam((0, 1.55, 0), (0, 1), u)

    # Gable triangles in wood, following the roof line to the apex at z 2.30,
    # with vertical board seams stopping just below the roof line.
    for sy in (-1.55, 1.55):
        m.sheet([(-1.05, sy, 1.95), (1.05, sy, 1.95), (0, sy, 2.30)],
                .10, 'wood')
        for u in (-.52, 0, .52):
            top = 1.95 + (1.05 - abs(u)) * .35 / 1.05 - .04
            m.panes((0, sy + (.05 if sy > 0 else -.05), 0),
                    (0, 1) if sy > 0 else (0, -1),
                    [(u - .015, u + .015, 1.95, top, .035)], 'trim')

    # Shingle roof, eaves x +-1.25 at z 1.95, ridge along Y at z 2.30,
    # y +-1.75.
    for s in (-1, 1):
        m.sheet([(s * 1.25, -1.75, 1.95), (s * 1.25, 1.75, 1.95),
                 (0, 1.75, 2.30), (0, -1.75, 2.30)], .10, 'shingle')
        box(s * 1.27, 0, 1.93, .06, 3.54, .14, 'white')        # fascia
    box(0, 0, 2.33, .16, 3.55, .06, 'shingle')                 # ridge cap
    for sy in (-1.75, 1.75):                                  # rake boards
        for sx in (-1.27, 1.27):
            m.sheet([(sx, sy, 2.02), (0, sy, 2.36),
                     (0, sy, 2.26), (sx, sy, 1.90)], .04, 'white')

    # Front (+X): single door y -.7..0.1, z .15..1.95, wood leaf with
    # white stiles and rails, one diagonal brace and a dark handle.
    m.panes((1.05, 0, 0), (1, 0), [(-.7, .1, .15, 1.95, .05)], 'wood')
    m.panes((1.05, 0, 0), (1, 0), [
        (-.7, -.61, .15, 1.95, .08), (.01, .1, .15, 1.95, .08),
        (-.7, .1, .23, .33, .08), (-.7, .1, 1.85, 1.95, .08),
    ], 'white')
    m.sheet([(1.13, -.62, .35), (1.13, -.51, .35), (1.13, -.08, 1.83),
             (1.13, .03, 1.83)], .03, 'white')                 # diagonal
    box(1.13, -.12, 1.05, .05, .03, .16, 'shingle')            # handle
    m.panes((1.05, 0, 0), (1, 0), [
        (-.76, -.7, .15, 1.95, .11), (.1, .16, .15, 1.95, .11),
        (-.76, .16, 1.89, 2.01, .11),
    ], 'white')                                               # frame
    m.panes((1.05, 0, 0), (1, 0), [(-.76, .16, .03, .15, .15)], 'white')

    # One small window on the left side (+Y), x -.15..0.45, z 1.05..1.65.
    m.panes((0, 1.55, 0), (0, 1), [(-.15, .45, 1.05, 1.65, .02)], 'shingle')
    m.panes((0, 1.55, 0), (0, 1), [(-.15, .45, 1.05, 1.65, .05)], 'glass')
    m.panes((0, 1.55, 0), (0, 1), [
        (-.21, .51, 1.59, 1.71, .11), (-.21, .51, .99, 1.05, .11),
        (-.21, -.15, 1.05, 1.65, .11), (.45, .51, 1.05, 1.65, .11),
        (.13, .19, 1.05, 1.65, .11), (-.15, .45, 1.32, 1.38, .11),
    ], 'white')
    m.panes((0, 1.55, 0), (0, 1), [(-.27, .57, .87, .99, .15)], 'white')  # sill
