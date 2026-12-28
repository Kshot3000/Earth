"""One-storey strip mall, front to +X: six shop fronts under a covered walk.

20 x 48 x 5.4 m. The main block runs x -9.8..7.6; the covered walk fills
x 7.6..10 under a canopy on steel columns, with a blank sign panel per shop
on the canopy fascia. Glass sits at depth 0.04 with frames at 0.12, so the
glass is set 8 cm back from the frame face.
"""


def build(m):
    bays = (-20, -12, -4, 4, 12, 20)          # six 8 m shop fronts

    # ---- ground slab and main block.
    m.box(0, 0, 0.07, 20.0, 48.0, 0.14, 'concrete', bevel=0)        # slab / walk
    m.box(-1.1, 0, 2.5, 17.4, 47.6, 5.0, 'cream_brick', bevel=0)    # walls to z 5.0
    m.box(-1.1, 0, 5.05, 17.0, 47.2, 0.10, 'concrete', bevel=0)     # flat roof

    # Parapet to z 5.4 with a concrete coping.
    m.box(7.45, 0, 5.2, 0.30, 47.6, 0.40, 'brick', bevel=0)
    m.box(-9.65, 0, 5.2, 0.30, 47.6, 0.40, 'brick', bevel=0)
    for s in (1, -1):
        m.box(-1.1, s * 23.65, 5.2, 17.4, 0.30, 0.40, 'brick', bevel=0)
        m.box(-1.1, s * 23.78, 5.35, 17.7, 0.44, 0.10, 'concrete', bevel=0)
    m.box(7.45, 0, 5.35, 0.44, 48.0, 0.10, 'concrete', bevel=0)
    m.box(-9.65, 0, 5.35, 0.44, 48.0, 0.10, 'concrete', bevel=0)

    # Brick base band on the sides and back; cornice band on the front wall.
    for s in (1, -1):
        m.box(-1.1, s * 23.86, 0.35, 17.4, 0.12, 0.70, 'brick', bevel=0)
    m.box(-9.86, 0, 0.35, 0.12, 47.6, 0.70, 'brick', bevel=0)
    m.box(7.66, 0, 4.82, 0.12, 47.6, 0.26, 'brick', bevel=0)

    # ---- covered walk: canopy slab, fascia, columns and beams.
    m.box(8.77, 0, 3.70, 2.34, 48.0, 0.30, 'concrete', bevel=0)     # canopy roof
    m.box(9.87, 0, 3.98, 0.14, 48.0, 0.86, 'trim', bevel=0)         # fascia backing
    m.box(9.55, 0, 3.46, 0.18, 48.0, 0.18, 'steel', bevel=0)        # front beam
    for y in (-23.5, -16, -8, 0, 8, 16, 23.5):
        m.box(9.55, y, 1.85, 0.18, 0.18, 3.70, 'steel', bevel=0)    # column
        m.box(9.55, y, 0.17, 0.36, 0.36, 0.06, 'steel', bevel=0)    # base plate
        m.box(8.60, y, 3.46, 2.00, 0.14, 0.18, 'steel', bevel=0)    # cross beam
    for c in bays:                                                  # blank sign panels
        m.box(9.97, c, 3.98, 0.06, 7.20, 0.72, 'white', bevel=0)

    # ---- shop fronts on the front wall (x = 7.6).
    for y in (-23.4, -16, -8, 0, 8, 16, 23.4):                      # brick piers
        m.box(7.68, y, 1.78, 0.16, 0.80, 3.56, 'brick', bevel=0)
    for c in bays:
        # Brick bulkhead under the windows, concrete sill on top of it.
        m.box(7.66, c, 0.28, 0.12, 6.90, 0.56, 'brick', bevel=0)
        m.box(7.74, c, 0.60, 0.28, 7.00, 0.08, 'concrete', bevel=0)
        # Windows either side of the door, plus a transom strip above.
        for u0, u1 in ((c - 3.35, c - 1.05), (c + 1.05, c + 3.35)):
            m.panes((7.6, 0, 0), (1, 0), [(u0, u1, 0.64, 3.02, 0.02)], 'trim')
            m.panes((7.6, 0, 0), (1, 0), [(u0, u1, 0.64, 3.02, 0.04)], 'glass')
            frame = [(u0 - 0.05, u0 + 0.05, 0.64, 3.02, 0.12),
                     ((u0 + u1) / 2 - 0.04, (u0 + u1) / 2 + 0.04, 0.64, 3.02, 0.12),
                     (u1 - 0.05, u1 + 0.05, 0.64, 3.02, 0.12),
                     (u0, u1, 0.64, 0.74, 0.12), (u0, u1, 2.20, 2.28, 0.12),
                     (u0, u1, 2.92, 3.02, 0.12)]
            m.panes((7.6, 0, 0), (1, 0), frame, 'white')
        m.panes((7.6, 0, 0), (1, 0), [(c - 3.35, c + 3.35, 3.12, 3.48, 0.02)], 'trim')
        m.panes((7.6, 0, 0), (1, 0), [(c - 3.35, c + 3.35, 3.12, 3.48, 0.04)], 'glass')
        m.panes((7.6, 0, 0), (1, 0),
                [(c - 3.40, c - 3.30, 3.12, 3.48, 0.12), (c - 0.04, c + 0.04, 3.12, 3.48, 0.12),
                 (c + 3.30, c + 3.40, 3.12, 3.48, 0.12), (c - 3.35, c + 3.35, 3.02, 3.12, 0.12),
                 (c - 3.35, c + 3.35, 3.48, 3.55, 0.12)], 'white')
        # Double glass door in the middle, set back behind its frame.
        m.panes((7.6, 0, 0), (1, 0), [(c - 0.90, c + 0.90, 0.14, 3.02, 0.02)], 'trim')
        m.panes((7.6, 0, 0), (1, 0), [(c - 0.82, c - 0.06, 0.85, 2.92, 0.04),
                                      (c + 0.06, c + 0.82, 0.85, 2.92, 0.04)], 'glass')
        m.panes((7.6, 0, 0), (1, 0),
                [(c - 0.90, c - 0.82, 0.14, 3.02, 0.12), (c - 0.06, c + 0.06, 0.14, 3.02, 0.12),
                 (c + 0.82, c + 0.90, 0.14, 3.02, 0.12), (c - 0.90, c + 0.90, 0.14, 0.24, 0.12),
                 (c - 0.90, c + 0.90, 0.77, 0.85, 0.12), (c - 0.90, c + 0.90, 2.92, 3.02, 0.12)],
                'white')
        for s in (1, -1):
            m.box(7.80, c + s * 0.16, 1.05, 0.05, 0.05, 0.55, 'steel', bevel=0)
        m.box(7.85, c, 0.17, 0.50, 2.00, 0.06, 'concrete', bevel=0)  # threshold

    # ---- side walls: three small windows each.
    for s in (1, -1):
        for x in (-7.0, -2.0, 3.0):
            m.panes((0, s * 23.8, 0), (0, s), [(x - 0.70, x + 0.70, 1.60, 2.80, 0.02)], 'trim')
            m.panes((0, s * 23.8, 0), (0, s), [(x - 0.70, x + 0.70, 1.60, 2.80, 0.04)], 'glass')
            m.panes((0, s * 23.8, 0), (0, s),
                    [(x - 0.75, x - 0.65, 1.60, 2.80, 0.12), (x - 0.04, x + 0.04, 1.60, 2.80, 0.12),
                     (x + 0.65, x + 0.75, 1.60, 2.80, 0.12), (x - 0.70, x + 0.70, 1.60, 1.70, 0.12),
                     (x - 0.70, x + 0.70, 2.70, 2.80, 0.12)], 'white')
            m.box(x, s * 23.90, 1.56, 1.60, 0.20, 0.08, 'concrete', bevel=0)   # sill

    # ---- back wall: service doors, high windows, downspouts.
    for c in (-16, 0, 16):
        m.panes((-9.8, 0, 0), (-1, 0), [(c - 0.80, c + 0.80, 0.14, 2.45, 0.05)], 'steel')
        m.panes((-9.8, 0, 0), (-1, 0),
                [(c - 0.86, c - 0.78, 0.14, 2.45, 0.10), (c + 0.78, c + 0.86, 0.14, 2.45, 0.10),
                 (c - 0.80, c + 0.80, 2.37, 2.45, 0.10), (c - 0.04, c + 0.04, 0.14, 2.45, 0.08)],
                'white')
        m.box(-9.92, c - 0.18, 1.05, 0.05, 0.05, 0.45, 'steel', bevel=0)
        m.box(-9.90, c, 2.62, 0.12, 0.50, 0.12, 'trim', bevel=0)    # wall light
        m.box(-9.90, c, 0.17, 0.20, 1.90, 0.06, 'concrete', bevel=0)
    for c in (-20, -8, 8, 20):
        m.panes((-9.8, 0, 0), (-1, 0), [(c - 0.90, c + 0.90, 3.40, 4.30, 0.02)], 'trim')
        m.panes((-9.8, 0, 0), (-1, 0), [(c - 0.90, c + 0.90, 3.40, 4.30, 0.04)], 'glass')
        m.panes((-9.8, 0, 0), (-1, 0),
                [(c - 0.95, c - 0.85, 3.40, 4.30, 0.12), (c - 0.04, c + 0.04, 3.40, 4.30, 0.12),
                 (c + 0.85, c + 0.95, 3.40, 4.30, 0.12), (c - 0.90, c + 0.90, 3.40, 3.50, 0.12),
                 (c - 0.90, c + 0.90, 4.20, 4.30, 0.12)], 'white')
    for y in (-22, -8, 8, 22):
        m.box(-9.88, y, 2.50, 0.12, 0.12, 5.00, 'steel', bevel=0)   # downspout

    # Roof units, kept below the parapet top.
    for y in (-16, 0, 16):
        m.box(-4.0, y, 5.22, 2.40, 1.80, 0.24, 'steel', bevel=0)
        m.box(-4.0, y, 5.36, 1.60, 1.10, 0.04, 'trim', bevel=0)
