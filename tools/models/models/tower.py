"""Steel lattice power-line tower, 4 x 15 x 33 m.
Four tapered corner legs to a point at z 33, X-braced on all four
sides in 7 levels, three triangle-truss crossarms along Y with
hanging white insulator strings. Materials: steel, concrete, white.
"""


def half(z):
    """Half width of the leg square at height z."""
    if z <= 26:
        return 2.0 - 1.5 * (z / 26.0)
    return 0.5 * (1.0 - (z - 26.0) / 7.0)


def corner(sx, sy, z):
    h = half(z)
    return (sx * h, sy * h, z)


def build(m):
    # Four concrete feet and tapered steel legs, in two pieces
    # so the square is exactly +-2 at the ground and +-0.5 at z 26.
    for sx in (1, -1):
        for sy in (1, -1):
            m.box(sx * 1.9, sy * 1.9, 0.27, 0.4, 0.4, 0.5, 'concrete', .02)
            m.rod((sx * 2.0, sy * 2.0, 0.0), (sx * .5, sy * .5, 26.0),
                  .12, 'steel', r2=.05, seg=4)
            m.rod((sx * .5, sy * .5, 26.0), (0.0, 0.0, 33.0),
                  .05, 'steel', r2=.025, seg=4)

    # X-bracing on all four sides in 7 levels, plus a ring rod
    # at every level boundary.
    corners = [(1, 1), (-1, 1), (-1, -1), (1, -1)]
    bounds = [0.4, 4.06, 7.71, 11.37, 15.03, 18.69, 22.34, 26.0]
    for z in bounds[1:-1]:
        for i in range(4):
            a, b = corners[i], corners[(i + 1) % 4]
            m.rod(corner(*a, z), corner(*b, z), .04, 'steel', seg=4)
    for z0, z1 in zip(bounds, bounds[1:]):
        for i in range(4):
            a, b = corners[i], corners[(i + 1) % 4]
            m.rod(corner(*a, z0), corner(*b, z1), .045, 'steel', seg=4)
            m.rod(corner(*a, z1), corner(*b, z0), .045, 'steel', seg=4)

    def insulator(x, y, z_top):
        # Hanging string, 1.4 m long: five white discs on a neck,
        # built along -Z from the attachment point.
        prof = [(0.0, .035), (.08, .035), (.08, .07), (.23, .10),
                (.23, .14), (.08, .17)]
        for k in range(1, 5):
            base = .28 * k
            prof += [(base, .08), (base + .03, .08), (base + .06, .23),
                     (base + .10, .23), (base + .13, .08)]
        prof.append((1.4, .03))
        m.lathe(prof, 'white', (x, y, z_top), (0, 0, -1), seg=8)

    def crossarm(z, w):
        h = w / 2.0
        zt, zb = z + .45, z - .45
        # Top and bottom chords, end verticals, centre vertical.
        m.rod((0, -h, zt), (0, h, zt), .08, 'steel', seg=4)
        m.rod((0, -h, zb), (0, h, zb), .07, 'steel', seg=4)
        for y in (-h, 0.0, h):
            m.rod((0, y, zb), (0, y, zt), .06, 'steel', seg=4)
        # End frames across X, so the arms read as beams, not lines.
        for y in (-h, h):
            for zc in (zt, zb):
                m.rod((-.45, y, zc), (.45, y, zc), .05, 'steel', seg=4)
            m.rod((.45, y, zb), (.45, y, zt), .05, 'steel', seg=4)
            m.rod((-.45, y, zb), (-.45, y, zt), .05, 'steel', seg=4)
        # Alternating diagonals between the chords, four bays.
        ys = [-h, -h / 2.0, 0.0, h / 2.0, h]
        for i in range(4):
            if i % 2 == 0:
                m.rod((0, ys[i], zb), (0, ys[i + 1], zt), .045, 'steel', seg=4)
            else:
                m.rod((0, ys[i], zt), (0, ys[i + 1], zb), .045, 'steel', seg=4)
        # Support struts from the underside down to the tower body,
        # making a triangle in the YZ plane.
        for sy in (1, -1):
            m.rod((0, sy * h * .5, zb), (0, 0, z - 1.5), .05, 'steel', seg=4)
        # Insulator strings hanging from both ends.
        for sy in (1, -1):
            insulator(0, sy * h, zb)

    crossarm(21.0, 12.0)
    crossarm(25.0, 15.0)
    crossarm(29.0, 10.0)
