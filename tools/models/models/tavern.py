"""Corner tavern from about 1900: cream brick, cut-off corner with a round turret over the door."""
import math


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # Axis-aligned window / door built out of thin bars from the wall face.
    # a = out from the wall, b = along the wall, c = up from the base.
    def window(x, y, z, w=1.1, h=1.5, normal=(1, 0), door=False, lintel=False):
        nx, ny = normal

        def bar(a, b, c, d, along, height, mat):
            dx, dy = (d, along) if nx else (along, d)
            box(x + nx * a - ny * b, y + ny * a + nx * b, z + c + height / 2,
                dx, dy, height, mat)

        if door:
            bar(.02, 0, 0, .06, w, h, 'wood')                       # leaf
            bar(.05, 0, h * .55, .03, w - .24, h * .32, 'glass')   # upper glass
            bar(.05, 0, .12, .03, w - .36, .35, 'trim')             # lower inset
            bar(.075, -w / 2 + .22, h * .48, .06, .06, .06, 'trim')  # knob
        else:
            bar(.01, 0, 0, .04, w, h, 'trim')                       # dark backing
            bar(.045, 0, .06, .03, w - .16, h - .12, 'glass')
            bar(.055, 0, h / 2 - .03, .07, w - .12, .06, 'white')   # meeting rail
            if w > 1.4:
                bar(.06, 0, 0, .12, .14, h, 'white')                # centre post
            for s in (-1, 1):
                bar(.06, s * (w / 2 - .06), 0, .12, .12, h, 'white')
            if lintel:                                              # stone head and sill
                bar(.06, 0, h - .06, .18, w + .12, .13, 'concrete')
                bar(.07, 0, -.07, .18, w + .18, .13, 'concrete')
            else:
                bar(.06, 0, h - .06, .12, w, .12, 'white')
                bar(.08, 0, -.06, .16, w + .16, .12, 'white')

    def shop(x, y, normal):
        # Wide ground-floor window: low wood panel, main glass, transom above.
        window(x, y, .55, 2.6, 2.0, normal)
        nx, ny = normal

        def bar(a, b, c, d, along, height, mat):
            dx, dy = (d, along) if nx else (along, d)
            box(x + nx * a - ny * b, y + ny * a + nx * b, c + height / 2,
                dx, dy, height, mat)

        bar(.055, 0, .50, .08, 2.6, .10, 'white')                   # rail over panel
        bar(.02, 0, .12, .05, 2.4, .38, 'wood')                     # low panel
        bar(.05, 0, .18, .02, 2.1, .26, 'trim')                     # panel inset
        bar(.055, 0, 2.55, .08, 2.6, .10, 'white')                  # rail under transom
        bar(.01, 0, 2.65, .04, 2.6, .5, 'trim')
        bar(.045, 0, 2.71, .03, 2.44, .38, 'glass')
        for s in (-1, 1):
            bar(.06, s * (2.6 / 2 - .06), 2.65, .12, .12, .5, 'white')
            bar(.06, s * .65, 2.65, .08, .05, .5, 'white')
        bar(.06, 0, 3.09, .12, 2.6, .12, 'white')
        bar(.08, 0, 2.59, .16, 2.76, .12, 'white')

    # The plan is a rectangle with the front left corner cut off at 45 degrees:
    # two boxes, a diagonal wall from (8, 1.6) to (5.6, 4), and a triangle of roof.
    def plan(z, h, mat, g=0):
        box(0, -1.2, z, 16.0 + g, 5.6 + g, h, mat)
        box(-1.2, 2.8, z, 13.6 + g, 2.4 + g, h, mat)

    plan(4.05, 8.1, 'cream_brick')
    plan(3.9, .16, 'white', .1)                                     # string course
    plan(8.13, .06, 'shingle')                                      # flat roof
    m.sheet([(8, 1.6, 8.13), (5.6, 4, 8.13), (5.6, 1.6, 8.13)], .06, 'shingle')

    # Low parapet round the edge, with a stone coping.
    for z, h, w, mat in ((8.33, .46, .16, 'cream_brick'), (8.58, .06, .24, 'concrete')):
        box(0, -4.0, z, 16.16, w, h, mat)
        box(-1.2, 4.0, z, 13.76, w, h, mat)
        box(-8.0, 0, z, w, 8.16, h, mat)
        box(8.0, -1.2, z, w, 5.76, h, mat)

    # Pressed-metal cornice in white: along the front, 3 m round the left side.
    for z, h, d in ((7.62, .10, .10), (7.82, .24, .16), (7.98, .10, .26)):
        box(8.0 + d / 2, -1.2, z, d, 5.6, h, 'white')
        box(4.1, 4.0 + d / 2, z, 3.0, d, h, 'white')
    for k in range(14):                                             # brackets under it
        box(8.08, -3.8 + k * .4, 7.70, .14, .10, .16, 'white')
    for k in range(8):
        box(2.7 + k * .4, 4.08, 7.70, .10, .14, .16, 'white')

    # Diagonal corner wall. M is the midpoint of the cut,
    # n points out through it, t runs along it.
    n = (.70710678, .70710678)
    t = (.70710678, -.70710678)
    M = (6.8, 2.8)

    def dp(along, out, z):
        return (M[0] + t[0] * along + n[0] * out,
                M[1] + t[1] * along + n[1] * out, z)

    def dquad(p1, p2, p3, p4, thick, mat):
        m.sheet([p1, p2, p3, p4], thick, mat)

    dquad(dp(-1.7, -.08, 0), dp(1.7, -.08, 0), dp(1.7, -.08, 8.6), dp(-1.7, -.08, 8.6),
          .3, 'cream_brick')

    def dframe(along_c, out, z, w, h):
        # White frame sheets round a diagonal opening.
        for zz, hh in ((z, .12), (z + h - .12, .12)):
            dquad(dp(along_c - w / 2 - .06, out, zz), dp(along_c + w / 2 + .06, out, zz),
                  dp(along_c + w / 2 + .06, out, zz + hh), dp(along_c - w / 2 - .06, out, zz + hh),
                  .06, 'white')
        for aa in (along_c - w / 2 + .06, along_c + w / 2 - .06):
            dquad(dp(aa - .06, out, z), dp(aa + .06, out, z),
                  dp(aa + .06, out, z + h), dp(aa - .06, out, z + h), .06, 'white')

    # Main door in the cut, with a transom window over it and one stone step.
    dframe(0, .10, .12, 1.2, 2.9)
    dframe(0, .10, 2.42, 1.2, .6)
    dquad(dp(-.55, .08, .12), dp(.55, .08, .12), dp(.55, .08, 2.42), dp(-.55, .08, 2.42), .05, 'wood')
    dquad(dp(-.38, .10, 1.10), dp(.38, .10, 1.10), dp(.38, .10, 2.22), dp(-.38, .10, 2.22), .03, 'trim')
    dquad(dp(-.34, .115, 1.14), dp(.34, .115, 1.14), dp(.34, .115, 2.18), dp(-.34, .115, 2.18), .02, 'glass')
    dquad(dp(-.38, .11, .32), dp(.38, .11, .32), dp(.38, .11, .90), dp(-.38, .11, .90), .02, 'trim')
    dquad(dp(-.55, .08, 2.45), dp(.55, .08, 2.45), dp(.55, .08, 2.95), dp(-.55, .08, 2.95), .04, 'trim')
    dquad(dp(-.50, .105, 2.5), dp(.50, .105, 2.5), dp(.50, .105, 2.92), dp(-.50, .105, 2.92), .02, 'glass')
    m.ball(*dp(-.46, .14, 1.05), .04, .04, .04, 'steel', seg=8)
    dquad(dp(-.9, .0, .06), dp(.9, .0, .06), dp(.9, .8, .06), dp(-.9, .8, .06), .12, 'concrete')

    # Round steel column under the turret.
    m.lathe([(0, 0), (0, .19), (.10, .19), (.14, .11), (3.45, .10), (3.52, .19), (3.62, .19), (3.62, 0)],
            'steel', (7.62, 3.62, 0), seg=16)

    # Round turret on the cut corner, from a stepped foot up to a low pointed roof.
    cx = cy = 2.80
    cx += 4.0
    r = 1.28
    m.lathe([(3.55, 0), (3.55, .98), (3.75, 1.04), (3.95, r), (7.75, r), (7.75, 0)], 'cream_brick', (cx, cy, 0), seg=32)
    m.lathe([(3.80, 0), (3.80, r + .06), (3.98, r + .06), (3.98, 0)], 'white', (cx, cy, 0), seg=32)
    m.lathe([(7.55, 0), (7.55, r + .06), (7.85, r + .08), (7.95, r + .16), (8.06, r + .16), (8.06, 0)], 'white', (cx, cy, 0), seg=32)
    m.lathe([(8.04, r + .18), (8.10, r + .18), (9.02, .05), (9.02, 0)], 'shingle', (cx, cy, 0), seg=32)
    m.ball(cx, cy, 9.05, .08, .08, .08, 'white', seg=8)
    for deg in (-16, 45, 106):
        a = math.radians(deg)

        def pane(b0, b1, z0, z1, out, thick, mat):
            m.sheet([(cx + math.cos(a) * (r + out) - math.sin(a) * b, cy + math.sin(a) * (r + out) + math.cos(a) * b, z)
                     for b, z in ((b0, z0), (b1, z0), (b1, z1), (b0, z1))], thick, mat)
        pane(-.40, .40, 4.62, 6.88, .00, .04, 'trim')
        pane(-.34, .34, 4.68, 6.82, .02, .03, 'glass')
        for b in (-.40, .40):
            pane(b - .06, b + .06, 4.55, 6.95, .0, .12, 'white')
        pane(-.40, .40, 5.72, 5.78, .02, .06, 'white')
        pane(-.52, .52, 6.86, 7.00, .0, .16, 'concrete')
        pane(-.52, .52, 4.48, 4.62, .0, .18, 'concrete')

    # Ground-floor shop windows: front, then round the corner on the left.
    shop(8.0, -1.8, (1, 0))
    shop(3.7, 4.0, (0, 1))
    for x in (-.6, -3.6):
        window(x, 4.0, 1.5, 1.1, 1.5, (0, 1), lintel=True)

    # Upstairs front: two tall windows with stone lintels and sills.
    for y in (-2.7, -0.5):
        window(8.0, y, 4.55, 1.15, 2.25, (1, 0), lintel=True)
    # Upstairs left: five windows.
    for x in (-6.6, -4.1, -1.6, 0.9, 3.4):
        window(x, 4.0, 4.65, 1.1, 2.1, (0, 1), lintel=True)
    # Right side, both floors.
    for x in (-3.5, -0.5, 2.5):
        window(x, -4.0, 1.0, 1.1, 1.5, (0, -1), lintel=True)
    for x in (-6.2, -3.6, -0.8, 2.0):
        window(x, -4.0, 4.65, 1.1, 2.1, (0, -1), lintel=True)
    # Back: windows and the upper door reached by the back stair.
    for y in (0.9, 2.8):
        window(-8.0, y, 1.0, 1.1, 1.5, (-1, 0))
    for y in (-2.4, -0.6):
        window(-8.0, y, 4.6, 1.1, 2.1, (-1, 0))
    window(-8.0, 1.8, 3.95, 1.0, 2.25, (-1, 0), door=True)

    # Side door near the back of the left side, with two shallow steps.
    window(-7.1, 4.0, .12, 1.0, 2.3, (0, 1), door=True)
    box(-7.1, 4.10, .06, 1.3, .30, .12, 'concrete')

    # Brick chimney at the back, rising clear of the parapet.
    box(-7.2, -1.5, 8.45, .80, .80, .80, 'cream_brick')
    box(-7.2, -1.5, 8.88, .94, .94, .08, 'concrete')

    # Blank sign hanging from an iron bracket, side on to the street.
    m.rod((7.98, .75, 5.40), (8.92, .75, 5.40), .022, 'steel', seg=8)
    m.rod((7.98, .75, 5.85), (8.70, .75, 5.40), .014, 'steel', seg=6)
    for x in (8.25, 8.80):
        m.rod((x, .75, 5.40), (x, .75, 5.22), .010, 'steel', seg=6)
    box(8.52, .75, 4.82, .80, .06, .82, 'trim')
    box(8.52, .75, 4.82, .72, .08, .74, 'white')

    # Wooden back stair: one flight up to a landing at the upper door.
    n_steps, rise, run, y0 = 20, .1975, .25, -3.9
    for i in range(n_steps - 1):
        box(-8.30, y0 + (i + .5) * run, (i + 1) * rise - .025, .60, .28, .05, 'wood')
    y1, top = y0 + (n_steps - 1) * run, n_steps * rise
    for x in (-8.05, -8.57):                                        # stringers
        m.sheet([(x, y0, 0), (x, y0 + .35, 0), (x, y1, top - .30), (x, y1, top - .02), (x, y0, .16)], .05, 'wood')
    box(-8.30, (y1 + 2.5) / 2, top - .04, .62, 2.5 - y1, .08, 'wood')   # landing
    for y in (y1 + .05, 2.44):                                      # landing posts down to the ground
        box(-8.55, y, (top + 1) / 2, .10, .10, top + 1, 'wood')
    for i in (0, 6, 12):
        y = y0 + (i + .5) * run
        box(-8.57, y, (i + 1) * rise + .48, .06, .06, .98, 'wood')
    m.rod((-8.57, y0 + .1, rise + .95), (-8.57, y1 + .05, top + .95), .03, 'wood', seg=8)
    box(-8.55, (y1 + 2.5) / 2, top + .96, .06, 2.5 - y1, .06, 'wood')
    box(-8.55, (y1 + 2.5) / 2, top + .50, .05, 2.5 - y1, .05, 'wood')
    box(-8.27, 2.44, top + .96, .56, .06, .06, 'wood')

    # Rain pipe with a box head on the right side.
    m.rod((-7.55, -4.14, .15), (-7.55, -4.14, 7.9), .05, 'steel', seg=8)
    box(-7.55, -4.13, 7.95, .30, .22, .26, 'steel')
