"""Glass bus shelter, open to the street (+X). 1.7 (X) x 3.8 (Y) x 2.6 (Z).
Back wall at x = -0.82: three glass panes from z = 0.15. Each short side has
one pane 1.0 deep (back part): glass on the right, a blank white panel on
the left (+Y). Curved steel roof, light strip under it,
wooden bench with a steel frame, round litter bin at the front-right.
Materials: trim, glass, light_front, wood, white."""


def build(m):
    # Four dark square posts.
    for x, h in ((-0.78, 2.40), (0.68, 2.44)):
        for s in (1, -1):
            m.box(x, s * 1.82, h / 2, 0.06, 0.06, h, 'trim', .005)

    # Back wall: steel frame, three glass panes, z 0.15 to 2.35.
    m.box(-0.82, 0, 0.175, 0.05, 3.64, 0.05, 'trim', .003)      # bottom rail
    m.box(-0.82, 0, 2.325, 0.05, 3.64, 0.05, 'trim', .003)     # top rail
    for y in (-1.82, -0.61, 0.61, 1.82):                        # jambs + mullions
        m.box(-0.82, y, 1.25, 0.05, 0.05, 2.20, 'trim', .003)
    for y in (-1.215, 0.0, 1.215):                              # panes
        m.box(-0.82, y, 1.225, 0.012, 1.16, 2.14, 'glass', .002)

    # Short sides: one glass pane each, 1.0 deep (x -0.76 to 0.20).
    for s in (1, -1):
        y = s * 1.82
        m.box(-0.28, y, 0.175, 1.06, 0.05, 0.05, 'trim', .003)
        m.box(-0.28, y, 2.325, 1.06, 0.05, 0.05, 'trim', .003)
        for x in (-0.78, 0.20):
            m.box(x, y, 1.25, 0.05, 0.05, 2.20, 'trim', .003)
        if s < 0:
            m.box(-0.28, y, 1.225, 0.96, 0.012, 2.14, 'glass', .002)
        else:                                                   # blank panel in a deeper case
            m.box(-0.28, y, 1.25, 0.94, 0.10, 2.12, 'trim', .008)
            m.box(-0.28, y, 1.25, 0.84, 0.112, 1.96, 'white', .002)

    # Curved roof: a shallow arc, with an edge beam front and back.
    def top(x):
        return 2.36 + .24 * (1 - ((x + .02) / .88) ** 2)
    xs = [-.90 + 1.76 * k / 10 for k in range(11)]
    m.loft([(x, [(0, top(x) - .035), (1.90, top(x) - .035), (1.90, top(x)), (0, top(x))]) for x in xs], 'trim', smooth=0)
    for x, z in ((-.78, 2.40), (.68, 2.44)):
        m.box(x, 0, z - .02, .06, 3.70, .08, 'trim', .004)
    for y in (-1.82, 0, 1.82):                                  # ribs that carry the roof
        for a, b in zip(xs[1:-1], xs[2:-1]):
            m.rod((a, y, top(a) - .05), (b, y, top(b) - .05), .022, 'trim', seg=6)
    m.box(.58, 0, 2.415, .09, 3.30, .035, 'light_front', .004)  # light strip behind the front beam

    # Bench inside against the back wall, facing +X: wood slats, steel frame.
    for x in (-0.56, -0.42, -0.28):                             # seat slats
        m.box(x, 0, 0.435, 0.09, 2.50, 0.03, 'wood', .003)
    for i, (x0, z0, x1, z1) in enumerate(((-0.66, 0.58, -0.72, 0.72),
                                          (-0.70, 0.76, -0.76, 0.90))):
        m.sheet([(x0, -1.25, z0), (x0, 1.25, z0),
                 (x1, 1.25, z1), (x1, -1.25, z1)], 0.025, 'wood')   # back slats

    def frame(s):
        y = s * 1.22
        m.rod((-0.28, y, 0.02), (-0.28, y, 0.42), 0.022, 'trim', seg=8)
        m.rod((-0.62, y, 0.02), (-0.62, y, 0.42), 0.022, 'trim', seg=8)
        m.rod((-0.28, y, 0.40), (-0.62, y, 0.40), 0.018, 'trim', seg=8)
        m.rod((-0.28, y, 0.12), (-0.62, y, 0.12), 0.016, 'trim', seg=8)
        m.rod((-0.62, y, 0.42), (-0.74, y, 0.90), 0.018, 'trim', seg=8)
    m.both(frame)
    m.rod((-0.28, 0, 0.40), (-0.62, 0, 0.40), 0.016, 'trim', seg=8)
    m.rod((-0.62, 0, 0.42), (-0.74, 0, 0.90), 0.014, 'trim', seg=8)

    # Round litter bin at the front-right, outside the bench.
    m.lathe([(0.0, 0.20), (0.02, 0.20), (0.52, 0.20), (0.58, 0.22),
             (0.58, 0.19), (0.50, 0.17)], 'trim', (0.46, -1.66, 0.0), (0, 0, 1),
            seg=20)
