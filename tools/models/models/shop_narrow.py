"""Shallow one-storey building with two shop fronts, front to +X.

8.5 x 19 x 4.2 m. The main block runs x -3.85..3.85, y -9.15..9.15,
brick to z 3.8, with a flat roof behind a low parapet wall round all
four sides, coping at the full 4.2. The two fronts are kept distinct:
the south shop has its double door in the middle between two windows,
the north shop has its door near the shared centre pier and one wide
window; each has its own transom strip and blank sign panel, the
north sign a little shorter and higher. The south end wall has a
plain side door under a small canopy, the north end windows only.
Glass sits at depth 0.04 with frames at 0.12, set 8 cm back from the
frame face.
"""


def build(m):
    # ---- ground slab and main block.
    m.box(0, 0, 0.07, 8.5, 19.0, 0.14, 'concrete', bevel=0)        # slab
    m.box(0, 0, 1.9, 7.7, 18.3, 3.8, 'brick', bevel=0)             # walls to z 3.8
    m.box(0, 0, 3.83, 7.3, 17.9, 0.10, 'concrete', bevel=0)        # flat roof

    # Low parapet wall round the roof, concrete coping on top at z 4.2.
    for s in (1, -1):
        m.box(s * 3.70, 0, 3.96, 0.30, 18.3, 0.32, 'brick', bevel=0)
        m.box(s * 3.81, 0, 4.16, 0.44, 19.0, 0.08, 'concrete', bevel=0)
        m.box(0, s * 9.00, 3.96, 7.7, 0.30, 0.32, 'brick', bevel=0)
        m.box(0, s * 9.28, 4.16, 8.06, 0.44, 0.08, 'concrete', bevel=0)

    # Cream-brick base band on the ends and back.
    for s in (1, -1):
        m.box(0, s * 9.21, 0.44, 7.7, 0.12, 0.60, 'cream_brick', bevel=0)
    m.box(-3.91, 0, 0.44, 0.12, 18.3, 0.60, 'cream_brick', bevel=0)

    # ---- the two glass fronts on the front wall (x = 3.85).
    # Cream piers: the ends, between each window and door, and a wider
    # shared pier in the middle where the two shops meet.
    for y, w in ((-8.90, 0.50), (-5.75, 0.50), (-3.45, 0.50), (0, 1.00),
                 (2.72, 0.75), (8.90, 0.50)):
        m.box(3.93, y, 1.64, 0.16, w, 3.00, 'cream_brick', bevel=0)
        m.box(3.95, y, 3.18, 0.24, w + 0.16, 0.08, 'concrete', bevel=0)  # pier cap

    def front_window(c, w):
        u0, u1 = c - w / 2, c + w / 2
        m.box(3.91, c, 0.38, 0.12, w, 0.48, 'cream_brick', bevel=0)  # bulkhead
        m.box(3.95, c, 0.66, 0.28, w + 0.12, 0.08, 'concrete', bevel=0)  # sill
        m.panes((3.85, 0, 0), (1, 0), [(u0, u1, 0.70, 2.65, 0.02)], 'trim')
        m.panes((3.85, 0, 0), (1, 0), [(u0, u1, 0.70, 2.65, 0.04)], 'glass')
        frame = [(u0 - 0.05, u0 + 0.05, 0.70, 2.65, 0.12),
                 (u1 - 0.05, u1 + 0.05, 0.70, 2.65, 0.12),
                 (u0, u1, 0.70, 0.80, 0.12), (u0, u1, 2.05, 2.13, 0.12),
                 (u0, u1, 2.55, 2.65, 0.12)]
        n = max(1, round(w / 1.35))
        for i in range(1, n):
            u = u0 + w * i / n
            frame.append((u - 0.04, u + 0.04, 0.70, 2.65, 0.12))
        m.panes((3.85, 0, 0), (1, 0), frame, 'white')

    def front_door(c, w):
        u0, u1 = c - w / 2, c + w / 2
        m.panes((3.85, 0, 0), (1, 0), [(u0, u1, 0.14, 2.65, 0.02)], 'trim')
        m.panes((3.85, 0, 0), (1, 0),
                [(u0 + 0.08, c - 0.06, 0.85, 2.55, 0.04),
                 (c + 0.06, u1 - 0.08, 0.85, 2.55, 0.04)], 'glass')
        m.panes((3.85, 0, 0), (1, 0),
                [(u0, u0 + 0.08, 0.14, 2.65, 0.12),
                 (c - 0.06, c + 0.06, 0.14, 2.65, 0.12),
                 (u1 - 0.08, u1, 0.14, 2.65, 0.12),
                 (u0, u1, 0.14, 0.24, 0.12), (u0, u1, 0.77, 0.85, 0.12),
                 (u0, u1, 2.55, 2.65, 0.12)], 'white')
        for s in (1, -1):
            m.box(4.00, c + s * 0.16, 1.05, 0.05, 0.05, 0.55, 'steel', bevel=0)
        m.box(4.03, c, 0.17, 0.44, w + 0.20, 0.06, 'concrete', bevel=0)  # threshold

    # South shop: door in the middle, a window each side.
    front_window(-7.35, 2.70)
    front_door(-4.60, 1.80)
    front_window(-1.85, 2.70)
    # North shop: door by the centre pier, one wide window.
    front_door(1.55, 1.60)
    front_window(5.90, 5.60)

    # A transom strip over each front, behind the piers.
    for u0, u1 in ((-8.70, -0.50), (0.75, 8.70)):
        m.panes((3.85, 0, 0), (1, 0), [(u0, u1, 2.75, 3.08, 0.02)], 'trim')
        m.panes((3.85, 0, 0), (1, 0), [(u0, u1, 2.75, 3.08, 0.04)], 'glass')
        frame = [(u0, u1, 2.65, 2.75, 0.12), (u0, u1, 3.08, 3.16, 0.12)]
        n = max(1, round((u1 - u0) / 2.05))
        for i in range(n + 1):
            u = u0 + (u1 - u0) * i / n
            frame.append((u - 0.04, u + 0.04, 2.75, 3.08, 0.12))
        m.panes((3.85, 0, 0), (1, 0), frame, 'white')

    # One blank sign panel per shop, on a dark backing band; the north
    # sign is shorter and sits a little higher than the south one.
    m.box(3.91, -4.60, 3.48, 0.12, 8.20, 0.56, 'trim', bevel=0)
    m.box(4.00, -4.60, 3.48, 0.06, 7.40, 0.44, 'white', bevel=0)
    m.box(3.91, 4.75, 3.52, 0.12, 7.60, 0.48, 'trim', bevel=0)
    m.box(4.00, 4.75, 3.52, 0.06, 6.80, 0.36, 'white', bevel=0)
    for y in (-7.60, -4.60, -1.60):
        m.box(4.02, y, 3.16, 0.16, 0.30, 0.08, 'trim', bevel=0)   # sign lights
    for y in (2.20, 4.75, 7.30):
        m.box(4.02, y, 3.24, 0.16, 0.30, 0.08, 'trim', bevel=0)

    # ---- end walls: a window each, a side door on the south end.
    def end_window(s, x, w, z0, z1):
        hw = w / 2
        m.panes((0, s * 9.15, 0), (0, s), [(x - hw, x + hw, z0, z1, 0.02)], 'trim')
        m.panes((0, s * 9.15, 0), (0, s), [(x - hw, x + hw, z0, z1, 0.04)], 'glass')
        m.panes((0, s * 9.15, 0), (0, s),
                [(x - hw - 0.05, x - hw + 0.05, z0, z1, 0.12),
                 (x - 0.04, x + 0.04, z0, z1, 0.12),
                 (x + hw - 0.05, x + hw + 0.05, z0, z1, 0.12),
                 (x - hw, x + hw, z0, z0 + 0.10, 0.12),
                 (x - hw, x + hw, z1 - 0.10, z1, 0.12)], 'white')
        m.box(x, s * 9.25, z0 - 0.04, w + 0.20, 0.20, 0.08, 'concrete', bevel=0)

    end_window(1, 0.60, 2.40, 1.40, 2.80)
    end_window(1, -2.20, 1.40, 1.60, 2.80)
    end_window(-1, 0.60, 2.40, 1.40, 2.80)
    # Plain steel side door on the south end, under a small canopy.
    m.panes((0, -9.15, 0), (0, -1), [(-2.75, -1.65, 0.14, 2.35, 0.05)], 'steel')
    m.panes((0, -9.15, 0), (0, -1), [(-2.55, -1.85, 1.50, 2.10, 0.08)], 'glass')
    m.panes((0, -9.15, 0), (0, -1),
            [(-2.81, -2.73, 0.14, 2.35, 0.10), (-1.67, -1.59, 0.14, 2.35, 0.10),
             (-2.75, -1.65, 2.27, 2.35, 0.10),
             (-2.59, -2.51, 1.50, 2.10, 0.12), (-1.89, -1.81, 1.50, 2.10, 0.12),
             (-2.55, -1.85, 1.46, 1.54, 0.12), (-2.55, -1.85, 2.06, 2.14, 0.12)],
            'white')
    m.box(-1.80, -9.27, 1.05, 0.05, 0.05, 0.45, 'steel', bevel=0)   # handle
    m.box(-2.20, -9.32, 2.48, 1.50, 0.34, 0.08, 'trim', bevel=0)    # canopy
    m.box(-2.20, -9.27, 2.62, 0.50, 0.12, 0.12, 'trim', bevel=0)    # wall light
    m.box(-2.20, -9.32, 0.17, 1.50, 0.36, 0.06, 'concrete', bevel=0)  # step

    # ---- back wall: a service door per shop, high windows, meters.
    for c in (-4.60, 4.75):
        m.panes((-3.85, 0, 0), (-1, 0), [(c - 0.70, c + 0.70, 0.14, 2.50, 0.05)], 'steel')
        m.panes((-3.85, 0, 0), (-1, 0), [(c - 0.45, c + 0.45, 1.60, 2.20, 0.08)], 'glass')
        m.panes((-3.85, 0, 0), (-1, 0),
                [(c - 0.76, c - 0.68, 0.14, 2.50, 0.10),
                 (c + 0.68, c + 0.76, 0.14, 2.50, 0.10),
                 (c - 0.70, c + 0.70, 2.42, 2.50, 0.10),
                 (c - 0.49, c - 0.41, 1.60, 2.20, 0.12),
                 (c + 0.41, c + 0.49, 1.60, 2.20, 0.12),
                 (c - 0.45, c + 0.45, 1.56, 1.64, 0.12),
                 (c - 0.45, c + 0.45, 2.16, 2.24, 0.12)], 'white')
        m.box(-3.98, c + 0.55, 1.05, 0.05, 0.05, 0.45, 'steel', bevel=0)
        m.box(-4.00, c, 2.62, 0.30, 1.80, 0.08, 'trim', bevel=0)    # canopy
        m.box(-3.93, c, 2.76, 0.12, 0.50, 0.12, 'trim', bevel=0)    # wall light
        m.box(-4.03, c, 0.17, 0.44, 1.80, 0.06, 'concrete', bevel=0)  # step
    for c in (-7.50, -1.70, 1.80, 7.60):
        m.panes((-3.85, 0, 0), (-1, 0), [(c - 0.80, c + 0.80, 2.30, 3.20, 0.02)], 'trim')
        m.panes((-3.85, 0, 0), (-1, 0), [(c - 0.80, c + 0.80, 2.30, 3.20, 0.04)], 'glass')
        m.panes((-3.85, 0, 0), (-1, 0),
                [(c - 0.85, c - 0.75, 2.30, 3.20, 0.12),
                 (c - 0.04, c + 0.04, 2.30, 3.20, 0.12),
                 (c + 0.75, c + 0.85, 2.30, 3.20, 0.12),
                 (c - 0.80, c + 0.80, 2.30, 2.40, 0.12),
                 (c - 0.80, c + 0.80, 3.10, 3.20, 0.12)], 'white')
    for y in (-0.20, 8.55):
        m.box(-3.93, y, 1.45, 0.16, 0.80, 1.10, 'steel', bevel=0)   # meter box
    for y in (-8.70, 8.70):
        m.box(-3.91, y, 1.90, 0.12, 0.12, 3.80, 'steel', bevel=0)   # downspout

    # One roof unit per shop and a vent, kept below the coping top.
    for x, y in ((-0.50, -4.60), (0.40, 4.75)):
        m.box(x, y, 4.00, 2.20, 1.80, 0.24, 'steel', bevel=0)
        m.box(x, y, 4.14, 1.50, 1.10, 0.04, 'trim', bevel=0)
    m.box(2.20, 0.20, 4.02, 0.50, 0.50, 0.28, 'steel', bevel=0)      # vent
    m.box(2.20, 0.20, 4.17, 0.66, 0.66, 0.04, 'trim', bevel=0)
