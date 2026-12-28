"""One-storey brick shop, front to +X: glass front, awning, flat parapet roof."""


def build(m):
    # ---- main brick block: X -9..9, Y -5..5, walls to z 4.55; parapet to 5.0.
    m.box(0, 0, 0.07, 18.15, 10.15, 0.14, 'concrete', bevel=0)      # plinth
    m.box(0, 0, 2.275, 18.0, 10.0, 4.55, 'brick', bevel=0)
    m.box(0, 0, 4.60, 17.6, 9.6, 0.10, 'trim', bevel=0)           # flat roof slab, hidden
    # Parapet (brick) with a stone coping.
    m.box(8.875, 0, 4.725, 0.25, 10.0, 0.35, 'brick', bevel=0)
    m.box(-8.875, 0, 4.725, 0.25, 10.0, 0.35, 'brick', bevel=0)
    m.box(0, 4.875, 4.725, 18.0, 0.25, 0.35, 'brick', bevel=0)
    m.box(0, -4.875, 4.725, 18.0, 0.25, 0.35, 'brick', bevel=0)
    m.box(8.875, 0, 4.95, 0.35, 10.15, 0.10, 'concrete', bevel=0)
    m.box(-8.875, 0, 4.95, 0.35, 10.15, 0.10, 'concrete', bevel=0)
    m.box(0, 4.875, 4.95, 18.15, 0.35, 0.10, 'concrete', bevel=0)
    m.box(0, -4.875, 4.95, 18.15, 0.35, 0.10, 'concrete', bevel=0)

    # ---- front (+X): shop windows in four parts on a low brick wall.
    # Dark trim backing = shallow dark room behind the glass; glass proud of it.
    for u0, u1 in ((-4.65, -1.15), (1.15, 4.65)):
        m.panes((9.0, 0, 0), (1, 0), [(u0, u1, 1.05, 3.10, 0.02)], 'trim')
        m.panes((9.0, 0, 0), (1, 0), [(u0, u1, 1.05, 3.10, 0.045)], 'glass')
        frame = [(u0 - 0.05, u0 + 0.05, 1.05, 3.10, 0.08),
                 ((u0 + u1) / 2 - 0.05, (u0 + u1) / 2 + 0.05, 1.05, 3.10, 0.08),
                 (u1 - 0.05, u1 + 0.05, 1.05, 3.10, 0.08),
                 (u0, u1, 1.05, 1.15, 0.08), (u0, u1, 2.02, 2.12, 0.08),
                 (u0, u1, 3.00, 3.10, 0.08)]
        m.panes((9.0, 0, 0), (1, 0), frame, 'white')
    # Glass door set back in the middle: glass behind the window glass, frame proud.
    m.panes((9.0, 0, 0), (1, 0), [(-0.90, 0.90, 0.0, 3.10, 0.02)], 'trim')
    m.panes((9.0, 0, 0), (1, 0), [(-0.90, 0.90, 1.15, 3.02, 0.035)], 'glass')
    m.panes((9.0, 0, 0), (1, 0), [(-0.90, -0.82, 0.0, 3.10, 0.09),
                                  (-0.04, 0.04, 0.0, 3.10, 0.09),
                                  (0.82, 0.90, 0.0, 3.10, 0.09),
                                  (-0.90, 0.90, 0.0, 0.10, 0.09),
                                  (-0.90, 0.90, 1.07, 1.17, 0.09),
                                  (-0.90, 0.90, 3.02, 3.10, 0.09)], 'white')
    m.box(9.15, -0.28, 1.02, 0.06, 0.08, 0.52, 'steel', bevel=0.01)   # door handle
    m.box(9.06, 0, 0.05, 0.14, 2.0, 0.10, 'concrete', bevel=0)       # threshold
    for cy in (-2.9, 2.9):
        m.box(9.07, cy, 1.03, 0.14, 3.65, 0.08, 'concrete', bevel=0)   # window sills

    # Blank sign band above the windows, with thin dark borders.
    m.box(9.06, 0, 4.12, 0.12, 9.6, 0.68, 'white', bevel=0)
    m.box(9.13, 0, 3.80, 0.06, 9.7, 0.08, 'trim', bevel=0)
    m.box(9.13, 0, 4.44, 0.06, 9.7, 0.08, 'trim', bevel=0)

    # Slanting red canvas awning, 0.9 m deep, with closed ends and a valance.
    m.sheet([(9.02, -4.75, 3.72), (9.02, 4.75, 3.72), (9.90, 4.75, 3.12), (9.90, -4.75, 3.12)], 0.04, 'red')
    m.sheet([(9.90, -4.75, 3.13), (9.90, 4.75, 3.13), (9.90, 4.75, 2.90), (9.90, -4.75, 2.90)], 0.03, 'red')
    for y in (-4.74, 4.74):
        m.sheet([(9.02, y, 3.72), (9.90, y, 3.12), (9.90, y, 2.90), (9.02, y, 2.90)], 0.03, 'red')
    for s in (1, -1):  # front corner piers framing the glass
        m.box(9.06, s * 4.82, 1.775, 0.12, 0.36, 3.55, 'brick', bevel=0)

    # ---- sides: one small window each.
    for s in (1, -1):
        m.panes((0, s * 5.0, 0), (0, s), [(-0.7, 0.7, 1.5, 2.7, 0.02)], 'trim')
        m.panes((0, s * 5.0, 0), (0, s), [(-0.7, 0.7, 1.5, 2.7, 0.045)], 'glass')
        m.panes((0, s * 5.0, 0), (0, s), [(-0.75, -0.65, 1.5, 2.7, 0.08),
                                          (0.65, 0.75, 1.5, 2.7, 0.08),
                                          (-0.7, 0.7, 1.5, 1.6, 0.08),
                                          (-0.7, 0.7, 2.6, 2.7, 0.08),
                                          (-0.04, 0.04, 1.5, 2.7, 0.08)], 'white')

    # ---- back (-X): door with a step, two small high windows.
    m.panes((-9.0, 0, 0), (-1, 0), [(-0.55, 0.55, 0.0, 2.35, 0.02)], 'trim')
    m.panes((-9.0, 0, 0), (-1, 0), [(-0.55, 0.55, 1.15, 2.25, 0.045)], 'glass')
    m.panes((-9.0, 0, 0), (-1, 0), [(-0.60, -0.50, 0.0, 2.35, 0.08),
                                    (0.50, 0.60, 0.0, 2.35, 0.08),
                                    (-0.55, 0.55, 0.0, 0.10, 0.08),
                                    (-0.55, 0.55, 1.07, 1.17, 0.08),
                                    (-0.55, 0.55, 2.25, 2.35, 0.08)], 'white')
    m.box(-9.08, -0.20, 1.02, 0.05, 0.05, 0.42, 'steel', bevel=0.01)
    m.box(-9.20, 0, 0.07, 0.45, 1.6, 0.14, 'concrete', bevel=0)       # back step
    m.box(-9.06, 0, 2.47, 0.12, 1.5, 0.14, 'concrete', bevel=0)       # lintel
    for u0, u1 in ((-3.8, -2.6), (2.6, 3.8)):
        m.panes((-9.0, 0, 0), (-1, 0), [(u0, u1, 3.30, 4.25, 0.02)], 'trim')
        m.panes((-9.0, 0, 0), (-1, 0), [(u0, u1, 3.30, 4.25, 0.045)], 'glass')
        m.panes((-9.0, 0, 0), (-1, 0), [(u0 - 0.05, u0 + 0.05, 3.30, 4.25, 0.08),
                                        (u1 - 0.05, u1 + 0.05, 3.30, 4.25, 0.08),
                                        (u0, u1, 3.30, 3.40, 0.08),
                                        (u0, u1, 4.15, 4.25, 0.08),
                                        ((u0 + u1) / 2 - 0.04, (u0 + u1) / 2 + 0.04, 3.30, 4.25, 0.08)], 'white')

    # Air-conditioner box on the roof.
    m.box(-5.5, 2.2, 4.90, 1.8, 1.3, 0.50, 'steel', bevel=0.03)
    m.box(-5.5, 2.2, 5.185, 1.1, 0.9, 0.07, 'trim', bevel=0.01)
