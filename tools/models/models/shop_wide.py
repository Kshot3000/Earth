"""Small one-storey shop with a wide glass front, front to +X.

14.5 x 23.5 x 4.4 m. The main block runs x -7.0..6.8, y -11.4..11.4,
cream brick to z 4.0, with a flat roof behind a low brick parapet wall
round all four sides, coping at the full 4.4. The front is mostly glass:
four wide windows and a double door between brick piers, a transom strip
above them, and one long blank sign panel over that. Glass sits at depth
0.04 with frames at 0.12, so it reads set 8 cm back from the frame face.
"""


def build(m):
    # ---- ground slab and main block.
    m.box(0, 0, 0.07, 14.5, 23.5, 0.14, 'concrete', bevel=0)        # slab
    m.box(-0.1, 0, 2.0, 13.8, 22.8, 4.0, 'cream_brick', bevel=0)    # walls to z 4.0
    m.box(-0.1, 0, 4.03, 13.4, 22.4, 0.10, 'concrete', bevel=0)     # flat roof

    # Low parapet wall round the roof, concrete coping on top at z 4.4.
    m.box(6.65, 0, 4.16, 0.30, 22.8, 0.32, 'brick', bevel=0)
    m.box(-6.85, 0, 4.16, 0.30, 22.8, 0.32, 'brick', bevel=0)
    m.box(6.65, 0, 4.36, 0.44, 23.5, 0.08, 'concrete', bevel=0)
    m.box(-6.85, 0, 4.36, 0.44, 23.5, 0.08, 'concrete', bevel=0)
    for s in (1, -1):
        m.box(-0.1, s * 11.25, 4.16, 13.8, 0.30, 0.32, 'brick', bevel=0)
        m.box(-0.1, s * 11.25, 4.36, 13.9, 0.44, 0.08, 'concrete', bevel=0)

    # Brick base band on the sides and back.
    for s in (1, -1):
        m.box(-0.1, s * 11.46, 0.44, 13.8, 0.12, 0.60, 'brick', bevel=0)
    m.box(-7.06, 0, 0.44, 0.12, 22.8, 0.60, 'brick', bevel=0)

    # ---- glass front on the front wall (x = 6.8).
    windows = (-8.6, -3.9, 3.9, 8.6)                                # four 3.6 m windows
    for y in (-11.05, -6.25, -1.45, 1.45, 6.25, 11.05):             # brick piers
        m.box(6.88, y, 1.71, 0.16, 0.80, 3.14, 'brick', bevel=0)
        m.box(6.90, y, 3.32, 0.24, 0.96, 0.08, 'concrete', bevel=0)  # pier cap
    for c in windows:
        # Brick bulkhead under the glass, concrete sill on top of it.
        m.box(6.86, c, 0.38, 0.12, 3.60, 0.48, 'brick', bevel=0)
        m.box(6.90, c, 0.66, 0.28, 3.72, 0.08, 'concrete', bevel=0)
        u0, u1 = c - 1.8, c + 1.8
        m.panes((6.8, 0, 0), (1, 0), [(u0, u1, 0.70, 2.75, 0.02)], 'trim')
        m.panes((6.8, 0, 0), (1, 0), [(u0, u1, 0.70, 2.75, 0.04)], 'glass')
        frame = [(u0 - 0.05, u0 + 0.05, 0.70, 2.75, 0.12),
                 (c - 1.24, c - 1.16, 0.70, 2.75, 0.12),
                 (c - 0.04, c + 0.04, 0.70, 2.75, 0.12),
                 (c + 1.16, c + 1.24, 0.70, 2.75, 0.12),
                 (u1 - 0.05, u1 + 0.05, 0.70, 2.75, 0.12),
                 (u0, u1, 0.70, 0.80, 0.12), (u0, u1, 2.12, 2.20, 0.12),
                 (u0, u1, 2.65, 2.75, 0.12)]
        m.panes((6.8, 0, 0), (1, 0), frame, 'white')

    # Transom strip over the windows and door, behind the piers.
    m.panes((6.8, 0, 0), (1, 0), [(-10.4, 10.4, 2.85, 3.20, 0.02)], 'trim')
    m.panes((6.8, 0, 0), (1, 0), [(-10.4, 10.4, 2.85, 3.20, 0.04)], 'glass')
    m.panes((6.8, 0, 0), (1, 0),
            [(-10.45, -10.35, 2.85, 3.20, 0.12), (-6.29, -6.21, 2.85, 3.20, 0.12),
             (-0.04, 0.04, 2.85, 3.20, 0.12), (6.21, 6.29, 2.85, 3.20, 0.12),
             (10.35, 10.45, 2.85, 3.20, 0.12),
             (-10.4, 10.4, 2.75, 2.85, 0.12), (-10.4, 10.4, 3.20, 3.28, 0.12)],
            'white')

    # Double glass door in the middle, set back behind its frame.
    m.panes((6.8, 0, 0), (1, 0), [(-0.90, 0.90, 0.14, 2.75, 0.02)], 'trim')
    m.panes((6.8, 0, 0), (1, 0), [(-0.82, -0.06, 0.85, 2.65, 0.04),
                                  (0.06, 0.82, 0.85, 2.65, 0.04)], 'glass')
    m.panes((6.8, 0, 0), (1, 0),
            [(-0.90, -0.82, 0.14, 2.75, 0.12), (-0.06, 0.06, 0.14, 2.75, 0.12),
             (0.82, 0.90, 0.14, 2.75, 0.12), (-0.90, 0.90, 0.14, 0.24, 0.12),
             (-0.90, 0.90, 0.77, 0.85, 0.12), (-0.90, 0.90, 2.65, 2.75, 0.12)],
            'white')
    for s in (1, -1):
        m.box(7.00, s * 0.16, 1.05, 0.05, 0.05, 0.55, 'steel', bevel=0)  # pull handle
    m.box(7.02, 0, 0.17, 0.44, 2.00, 0.06, 'concrete', bevel=0)          # threshold

    # One long blank sign panel over the front, on a dark backing band.
    m.box(6.86, 0, 3.64, 0.12, 21.6, 0.64, 'trim', bevel=0)
    m.box(6.95, 0, 3.64, 0.06, 20.8, 0.52, 'white', bevel=0)
    for y in (-7.0, 0, 7.0):                                        # sign lights
        m.box(7.02, y, 3.28, 0.16, 0.30, 0.08, 'trim', bevel=0)

    # ---- side walls: two windows each, sills below.
    for s in (1, -1):
        for x in (-4.5, 2.5):
            m.panes((0, s * 11.4, 0), (0, s), [(x - 0.80, x + 0.80, 1.50, 2.70, 0.02)], 'trim')
            m.panes((0, s * 11.4, 0), (0, s), [(x - 0.80, x + 0.80, 1.50, 2.70, 0.04)], 'glass')
            m.panes((0, s * 11.4, 0), (0, s),
                    [(x - 0.85, x - 0.75, 1.50, 2.70, 0.12), (x - 0.04, x + 0.04, 1.50, 2.70, 0.12),
                     (x + 0.75, x + 0.85, 1.50, 2.70, 0.12), (x - 0.80, x + 0.80, 1.50, 1.60, 0.12),
                     (x - 0.80, x + 0.80, 2.60, 2.70, 0.12)], 'white')
            m.box(x, s * 11.50, 1.46, 1.80, 0.20, 0.08, 'concrete', bevel=0)

    # ---- back wall: service door, high windows, meter box, downspouts.
    m.panes((-7.0, 0, 0), (-1, 0), [(-6.80, -5.20, 0.14, 2.45, 0.05)], 'steel')
    m.panes((-7.0, 0, 0), (-1, 0),
            [(-6.86, -6.78, 0.14, 2.45, 0.10), (-5.22, -5.14, 0.14, 2.45, 0.10),
             (-6.80, -5.20, 2.37, 2.45, 0.10), (-6.04, -5.96, 0.14, 2.45, 0.08)],
            'white')
    m.box(-7.12, -5.45, 1.05, 0.05, 0.05, 0.45, 'steel', bevel=0)   # handle
    m.box(-7.08, -6.0, 2.62, 0.12, 0.50, 0.12, 'trim', bevel=0)     # wall light
    m.box(-7.12, -6.0, 0.17, 0.24, 1.90, 0.06, 'concrete', bevel=0)
    for c in (-1.0, 4.0, 9.0):
        m.panes((-7.0, 0, 0), (-1, 0), [(c - 0.90, c + 0.90, 2.60, 3.50, 0.02)], 'trim')
        m.panes((-7.0, 0, 0), (-1, 0), [(c - 0.90, c + 0.90, 2.60, 3.50, 0.04)], 'glass')
        m.panes((-7.0, 0, 0), (-1, 0),
                [(c - 0.95, c - 0.85, 2.60, 3.50, 0.12), (c - 0.04, c + 0.04, 2.60, 3.50, 0.12),
                 (c + 0.85, c + 0.95, 2.60, 3.50, 0.12), (c - 0.90, c + 0.90, 2.60, 2.70, 0.12),
                 (c - 0.90, c + 0.90, 3.40, 3.50, 0.12)], 'white')
    m.box(-7.10, -9.5, 1.45, 0.16, 0.80, 1.10, 'steel', bevel=0)    # meter box
    for y in (-10.8, 10.8):
        m.box(-7.08, y, 2.0, 0.12, 0.12, 4.0, 'steel', bevel=0)     # downspout

    # Roof units and a vent, kept below the coping top.
    for y in (-5.5, 5.5):
        m.box(-3.0, y, 4.20, 2.20, 1.60, 0.24, 'steel', bevel=0)
        m.box(-3.0, y, 4.34, 1.50, 1.00, 0.04, 'trim', bevel=0)
    m.box(3.5, -8.0, 4.22, 0.50, 0.50, 0.28, 'steel', bevel=0)      # vent
    m.box(3.5, -8.0, 4.38, 0.66, 0.66, 0.04, 'trim', bevel=0)
