"""One-storey shop on a narrow deep lot, front to +X, with a side door.

23 x 14.5 x 4.4 m. The main block runs x -11.2..11.0, y -6.9..6.9,
brick to z 4.0, with a flat roof behind a low parapet wall round all
four sides, coping at the full 4.4. The narrow front is mostly glass:
two wide windows and a double door between cream-brick piers, a
transom strip above them, and one blank sign panel over that. The
long side walls carry windows down their length; the south side also
has a plain side door partway back, under a small canopy. Glass sits
at depth 0.04 with frames at 0.12, set 8 cm back from the frame face.
"""


def build(m):
    # ---- ground slab and main block.
    m.box(0, 0, 0.07, 23.0, 14.5, 0.14, 'concrete', bevel=0)        # slab
    m.box(-0.1, 0, 2.0, 22.2, 13.8, 4.0, 'brick', bevel=0)          # walls to z 4.0
    m.box(-0.1, 0, 4.03, 21.8, 13.4, 0.10, 'concrete', bevel=0)     # flat roof

    # Low parapet wall round the roof, concrete coping on top at z 4.4.
    m.box(10.85, 0, 4.16, 0.30, 13.8, 0.32, 'brick', bevel=0)
    m.box(-11.05, 0, 4.16, 0.30, 13.8, 0.32, 'brick', bevel=0)
    m.box(11.28, 0, 4.36, 0.44, 14.5, 0.08, 'concrete', bevel=0)
    m.box(-11.28, 0, 4.36, 0.44, 14.5, 0.08, 'concrete', bevel=0)
    for s in (1, -1):
        m.box(-0.1, s * 6.75, 4.16, 22.2, 0.30, 0.32, 'brick', bevel=0)
        m.box(0, s * 7.03, 4.36, 22.6, 0.44, 0.08, 'concrete', bevel=0)

    # Cream-brick base band on the sides and back.
    for s in (1, -1):
        m.box(-0.1, s * 6.96, 0.44, 22.2, 0.12, 0.60, 'cream_brick', bevel=0)
    m.box(-11.26, 0, 0.44, 0.12, 13.8, 0.60, 'cream_brick', bevel=0)

    # ---- glass front on the front wall (x = 11.0).
    for y in (-6.50, -1.30, 1.30, 6.50):                           # cream piers
        m.box(11.08, y, 1.71, 0.16, 0.80, 3.14, 'cream_brick', bevel=0)
        m.box(11.10, y, 3.32, 0.24, 0.96, 0.08, 'concrete', bevel=0)  # pier cap
    for c in (-3.90, 3.90):                                        # two 4.4 m windows
        m.box(11.06, c, 0.38, 0.12, 4.40, 0.48, 'cream_brick', bevel=0)  # bulkhead
        m.box(11.10, c, 0.66, 0.28, 4.52, 0.08, 'concrete', bevel=0)    # sill
        u0, u1 = c - 2.2, c + 2.2
        m.panes((11.0, 0, 0), (1, 0), [(u0, u1, 0.70, 2.75, 0.02)], 'trim')
        m.panes((11.0, 0, 0), (1, 0), [(u0, u1, 0.70, 2.75, 0.04)], 'glass')
        frame = [(u0 - 0.05, u0 + 0.05, 0.70, 2.75, 0.12),
                 (c - 1.14, c - 1.06, 0.70, 2.75, 0.12),
                 (c - 0.04, c + 0.04, 0.70, 2.75, 0.12),
                 (c + 1.06, c + 1.14, 0.70, 2.75, 0.12),
                 (u1 - 0.05, u1 + 0.05, 0.70, 2.75, 0.12),
                 (u0, u1, 0.70, 0.80, 0.12), (u0, u1, 2.12, 2.20, 0.12),
                 (u0, u1, 2.65, 2.75, 0.12)]
        m.panes((11.0, 0, 0), (1, 0), frame, 'white')

    # Transom strip over the windows and door, behind the piers.
    m.panes((11.0, 0, 0), (1, 0), [(-6.1, 6.1, 2.85, 3.20, 0.02)], 'trim')
    m.panes((11.0, 0, 0), (1, 0), [(-6.1, 6.1, 2.85, 3.20, 0.04)], 'glass')
    m.panes((11.0, 0, 0), (1, 0),
            [(-6.15, -6.05, 2.85, 3.20, 0.12), (-2.04, -1.96, 2.85, 3.20, 0.12),
             (-0.04, 0.04, 2.85, 3.20, 0.12), (1.96, 2.04, 2.85, 3.20, 0.12),
             (6.05, 6.15, 2.85, 3.20, 0.12),
             (-6.1, 6.1, 2.75, 2.85, 0.12), (-6.1, 6.1, 3.20, 3.28, 0.12)],
            'white')

    # Double glass door in the middle, set back behind its frame.
    m.panes((11.0, 0, 0), (1, 0), [(-0.90, 0.90, 0.14, 2.75, 0.02)], 'trim')
    m.panes((11.0, 0, 0), (1, 0), [(-0.82, -0.06, 0.85, 2.65, 0.04),
                                   (0.06, 0.82, 0.85, 2.65, 0.04)], 'glass')
    m.panes((11.0, 0, 0), (1, 0),
            [(-0.90, -0.82, 0.14, 2.75, 0.12), (-0.06, 0.06, 0.14, 2.75, 0.12),
             (0.82, 0.90, 0.14, 2.75, 0.12), (-0.90, 0.90, 0.14, 0.24, 0.12),
             (-0.90, 0.90, 0.77, 0.85, 0.12), (-0.90, 0.90, 2.65, 2.75, 0.12)],
            'white')
    for s in (1, -1):
        m.box(11.20, s * 0.16, 1.05, 0.05, 0.05, 0.55, 'steel', bevel=0)  # pull handle
    m.box(11.22, 0, 0.17, 0.44, 2.00, 0.06, 'concrete', bevel=0)          # threshold

    # One blank sign panel over the front, on a dark backing band.
    m.box(11.06, 0, 3.64, 0.12, 12.6, 0.64, 'trim', bevel=0)
    m.box(11.15, 0, 3.64, 0.06, 11.8, 0.52, 'white', bevel=0)
    for y in (-4.0, 0, 4.0):                                       # sign lights
        m.box(11.22, y, 3.28, 0.16, 0.30, 0.08, 'trim', bevel=0)

    # ---- long side walls: windows down the length, varied a little.
    # North side (+Y) gets four; south side (-Y) gets three plus the side door.
    side_windows = {1: [(7.5, 1.80), (2.5, 2.20), (-2.5, 1.80), (-7.5, 2.20)],
                    -1: [(7.5, 2.20), (2.5, 1.80), (-1.5, 2.20)]}
    for s in (1, -1):
        for x, w in side_windows[s]:
            hw = w / 2
            m.panes((0, s * 6.9, 0), (0, s), [(x - hw, x + hw, 1.40, 2.80, 0.02)], 'trim')
            m.panes((0, s * 6.9, 0), (0, s), [(x - hw, x + hw, 1.40, 2.80, 0.04)], 'glass')
            m.panes((0, s * 6.9, 0), (0, s),
                    [(x - hw - 0.05, x - hw + 0.05, 1.40, 2.80, 0.12),
                     (x - 0.04, x + 0.04, 1.40, 2.80, 0.12),
                     (x + hw - 0.05, x + hw + 0.05, 1.40, 2.80, 0.12),
                     (x - hw, x + hw, 1.40, 1.50, 0.12),
                     (x - hw, x + hw, 2.70, 2.80, 0.12)], 'white')
            m.box(x, s * 7.00, 1.36, w + 0.20, 0.20, 0.08, 'concrete', bevel=0)

    # Side door on the south wall, partway back, under a small canopy.
    m.panes((0, -6.9, 0), (0, -1), [(-7.10, -5.90, 0.14, 2.45, 0.05)], 'steel')
    m.panes((0, -6.9, 0), (0, -1), [(-6.85, -6.15, 1.55, 2.20, 0.08)], 'glass')
    m.panes((0, -6.9, 0), (0, -1),
            [(-7.16, -7.08, 0.14, 2.45, 0.10), (-5.92, -5.84, 0.14, 2.45, 0.10),
             (-7.10, -5.90, 2.37, 2.45, 0.10),
             (-6.89, -6.81, 1.55, 2.20, 0.12), (-6.19, -6.11, 1.55, 2.20, 0.12),
             (-6.85, -6.15, 1.51, 1.59, 0.12), (-6.85, -6.15, 2.16, 2.24, 0.12)],
            'white')
    m.box(-6.05, -7.02, 1.05, 0.05, 0.05, 0.45, 'steel', bevel=0)   # handle
    m.box(-6.50, -7.05, 2.58, 1.70, 0.34, 0.08, 'trim', bevel=0)    # canopy
    m.box(-6.50, -7.00, 2.72, 0.50, 0.12, 0.12, 'trim', bevel=0)    # wall light
    m.box(-6.50, -7.02, 0.17, 1.90, 0.36, 0.06, 'concrete', bevel=0)  # step
    # Small high window behind the side door.
    m.panes((0, -6.9, 0), (0, -1), [(-10.0, -8.6, 2.20, 3.10, 0.02)], 'trim')
    m.panes((0, -6.9, 0), (0, -1), [(-10.0, -8.6, 2.20, 3.10, 0.04)], 'glass')
    m.panes((0, -6.9, 0), (0, -1),
            [(-10.05, -9.95, 2.20, 3.10, 0.12), (-9.34, -9.26, 2.20, 3.10, 0.12),
             (-8.65, -8.55, 2.20, 3.10, 0.12),
             (-10.0, -8.6, 2.20, 2.30, 0.12), (-10.0, -8.6, 3.00, 3.10, 0.12)],
            'white')

    # ---- back wall: wide steel service door, high windows, meter, downspouts.
    m.panes((-11.2, 0, 0), (-1, 0), [(-1.60, 1.60, 0.14, 2.90, 0.05)], 'steel')
    m.panes((-11.2, 0, 0), (-1, 0),
            [(-1.60, 1.60, 0.80, 0.88, 0.08), (-1.60, 1.60, 1.50, 1.58, 0.08),
             (-1.60, 1.60, 2.20, 2.28, 0.08),
             (-1.66, -1.58, 0.14, 2.90, 0.10), (1.58, 1.66, 0.14, 2.90, 0.10),
             (-1.60, 1.60, 2.82, 2.90, 0.10)],
            'white')
    m.box(-11.32, 0, 0.17, 0.24, 3.60, 0.06, 'concrete', bevel=0)
    m.box(-11.28, 0, 3.06, 0.12, 0.50, 0.12, 'trim', bevel=0)       # wall light
    for c in (-4.5, 4.5):
        m.panes((-11.2, 0, 0), (-1, 0), [(c - 0.90, c + 0.90, 2.20, 3.20, 0.02)], 'trim')
        m.panes((-11.2, 0, 0), (-1, 0), [(c - 0.90, c + 0.90, 2.20, 3.20, 0.04)], 'glass')
        m.panes((-11.2, 0, 0), (-1, 0),
                [(c - 0.95, c - 0.85, 2.20, 3.20, 0.12), (c - 0.04, c + 0.04, 2.20, 3.20, 0.12),
                 (c + 0.85, c + 0.95, 2.20, 3.20, 0.12), (c - 0.90, c + 0.90, 2.20, 2.30, 0.12),
                 (c - 0.90, c + 0.90, 3.10, 3.20, 0.12)], 'white')
    m.box(-11.30, -5.8, 1.45, 0.16, 0.80, 1.10, 'steel', bevel=0)   # meter box
    for y in (-6.5, 6.5):
        m.box(-11.28, y, 2.0, 0.12, 0.12, 4.0, 'steel', bevel=0)    # downspout

    # Roof units and a vent down the length, kept below the coping top.
    for x in (-6.0, 3.0):
        m.box(x, 0, 4.20, 2.40, 1.80, 0.24, 'steel', bevel=0)
        m.box(x, 0, 4.34, 1.70, 1.10, 0.04, 'trim', bevel=0)
    m.box(8.0, -3.5, 4.22, 0.50, 0.50, 0.28, 'steel', bevel=0)      # vent
    m.box(8.0, -3.5, 4.38, 0.66, 0.66, 0.04, 'trim', bevel=0)
