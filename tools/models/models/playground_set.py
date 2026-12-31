"""Playground set: tower with pyramid roof, slide and ladder, plus a swing frame.
Tower platform centre (-2.3, -2.0), 1.3 x 1.3 at z 1.3; slide runs +X.
Swing bar along X at y 1.9, z 2.3. All parts joined or standing on the ground."""


def build(m):
    cx, cy = -2.3, -2.0          # tower platform centre
    top = 1.30                   # platform top

    # ---- tower: four steel posts with foot plates, platform on top
    for sx in (1, -1):
        for sy in (1, -1):
            x, y = cx + sx * .58, cy + sy * .58
            m.lathe([(0, .12), (.04, .12)], 'steel', at=(x, y, 0), seg=12)
            m.rod((x, y, .02), (x, y, top - .03), .06, 'steel', seg=10)
    # diagonal cross braces on the outside of the tower legs (-X, -Y and +Y faces)
    for (x0, y0, x1, y1) in ((-2.88, -2.58, -1.72, -2.58), (-2.88, -1.42, -1.72, -1.42)):
        m.rod((x0, y0, .10), (x1, y1, 1.20), .022, 'steel', seg=6)
        m.rod((x0, y0, 1.20), (x1, y1, .10), .022, 'steel', seg=6)
    m.rod((-2.88, -2.58, .10), (-2.88, -1.42, 1.20), .022, 'steel', seg=6)
    m.rod((-2.88, -2.58, 1.20), (-2.88, -1.42, .10), .022, 'steel', seg=6)
    m.box(cx, cy, top - .035, 1.30, 1.30, .07, 'steel', .01)

    # ---- railing on the -X, -Y and +Y sides (the +X side is open for the slide)
    # Runs explicitly, so the ladder opening on the -Y side is left clear.
    def run(p0, p1):
        import math
        dx, dy = p1[0] - p0[0], p1[1] - p0[1]
        ln = math.hypot(dx, dy)
        n = max(2, round(ln / .24))
        m.rod((p0[0], p0[1], top), (p1[0], p1[1], top), .018, 'steel', seg=6)
        m.rod((p0[0], p0[1], top + .22), (p1[0], p1[1], top + .22), .018, 'steel', seg=6)
        m.rod((p0[0], p0[1], top + .45), (p1[0], p1[1], top + .45), .022, 'steel', seg=6)
        for i in range(n + 1):
            t = i / n
            m.rod((p0[0] + dx * t, p0[1] + dy * t, top), (p0[0] + dx * t, p0[1] + dy * t, top + .45), .014, 'steel', seg=4)
    # -X side
    run((cx - .65, cy - .65), (cx - .65, cy + .65))
    # +Y side
    run((cx - .65, cy + .65), (cx + .65, cy + .65))
    # -Y side, two short runs either side of the ladder (ladder at x -2.52..-2.08)
    run((cx - .65, cy - .65), (-2.60, cy - .65))
    run((-2.00, cy - .65), (cx + .65, cy - .65))
    # short guards beside the slide on the +X edge
    run((cx + .65, cy - .65), (cx + .65, cy - .38))
    run((cx + .65, cy + .38), (cx + .65, cy + .65))

    # ---- ladder on the -Y face: two rails, five rungs
    for x in (-2.52, -2.08):
        m.rod((x, cy - .68, .02), (x, cy - .68, top + .05), .022, 'steel', seg=6)
    for z in (.24, .47, .70, .93, 1.16):
        m.rod((-2.52, cy - .68, z), (-2.08, cy - .68, z), .016, 'steel', seg=4)

    # ---- pyramid roof in red, base z 1.95, apex z 3.4, diagonal struts to the platform
    e = .95
    corners = [(cx - e, cy - e), (cx + e, cy - e), (cx + e, cy + e), (cx - e, cy + e)]
    for i, (x, y) in enumerate(corners):
        m.rod((cx + (x - cx) * .61, cy + (y - cy) * .61, top), (x, y, 1.95), .025, 'steel', seg=6)
        j = (i + 1) % 4
        m.sheet([(x, y, 1.95), (corners[j][0], corners[j][1], 1.95), (cx, cy, 3.4)], .03, 'red')

    # ---- yellow slide: flat lip on the platform, slope down +X, flat end at z .3
    sy = cy
    m.sheet([(-1.90, sy - .25, top), (-1.70, sy - .25, top), (-1.70, sy + .25, top), (-1.90, sy + .25, top)], .035, 'yellow')
    m.sheet([(-1.70, sy - .25, top), (1.50, sy - .25, .32), (1.50, sy + .25, .32), (-1.70, sy + .25, top)], .035, 'yellow')
    m.sheet([(1.50, sy - .25, .32), (2.30, sy - .25, .32), (2.30, sy + .25, .32), (1.50, sy + .25, .32)], .035, 'yellow')
    # solid raised side walls along the slope and the flat end, .12 above the surface
    for s in (1, -1):
        ys = sy + s * .25
        m.sheet([(-1.70, ys, top), (1.50, ys, .32), (1.50, ys, .44), (-1.70, ys, top + .12)], .02, 'yellow')
        m.sheet([(1.50, ys, .32), (2.30, ys, .32), (2.30, ys, .44), (1.50, ys, .44)], .02, 'yellow')
    # two support legs under the slope
    for s in (1, -1):
        m.rod((.30, sy + s * .18, .02), (.30, sy + s * .18, .66), .035, 'steel', seg=6)   # top just under the chute (surface z .6875 here)

    # ---- swing frame: bar along X at y 1.9, z 2.3, on two A-shaped legs
    by, bz = 1.9, 2.30
    m.rod((.30, by, bz), (3.50, by, bz), .055, 'steel', seg=10)
    for x in (.30, 3.50):
        for s in (1, -1):
            m.lathe([(0, .12), (.04, .12)], 'steel', at=(x, by + s * .88, 0), seg=12)
            m.rod((x, by + s * .88, .02), (x, by, bz), .05, 'steel', seg=8)
            # low cross brace between the two legs of this A-frame
        m.rod((x, by - .65, .60), (x, by + .65, .60), .025, 'steel', seg=6)

    # ---- two swings: thin chains (trim), black seats at z .5
    for x in (1.30, 2.40):
        for s in (1, -1):   # chains separate along the bar, so their tops land on it
            m.rod((x + s * .22, by, bz - .02), (x + s * .22, by, .52), .013, 'trim', seg=4)
            m.rod((x + s * .22, by, .52), (x + s * .22, by - .11, .42), .013, 'trim', seg=4)   # footrest hanger
        m.box(x, by, .50, .50, .28, .04, 'trim', .01)
        m.rod((x - .22, by - .11, .42), (x + .22, by - .11, .42), .013, 'trim', seg=4)   # footrest bar
