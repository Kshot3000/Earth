"""Brick school from about 1925: three storeys, entrance bay, flat roof."""
import math


def build(m):
    def box(x, y, z, dx, dy, dz, mat):
        m.box(x, y, z, dx, dy, dz, mat, bevel=0)

    # A group of tall windows in one opening: dark back, glass, white frame and bars, stone sill.
    def windows(at, face, c, base, count=3, w=1.42, h=2.35):
        W = count * w / 2
        m.panes(at, face, [(c - W, c + W, base, base + h, .015)], 'trim')
        m.panes(at, face, [(c - W, c + W, base, base + h, .03)], 'glass')
        t = [(c - W - .04, c + W + .04, base + h - .10, base + h + .04, .09), (c - W, c + W, base + h * .62, base + h * .62 + .07, .06)]
        for k in range(count + 1):
            u = c - W + k * w
            t.append((u - .08, u + .08, base, base + h, .10))
        for k in range(count):
            u = c - W + (k + .5) * w
            t.append((u - .025, u + .025, base, base + h, .05))
        m.panes(at, face, t, 'white')
        m.panes(at, face, [(c - W - .15, c + W + .15, base - .16, base, .16)], 'concrete')

    bases = (1.60, 4.90, 8.18)  # ground, second, top storey

    # ---- main block: brick z 1..12 on a stone ground course, flat roof.
    box(-0.5, 0, 0.5, 22.2, 46.2, 1.0, 'concrete')
    box(-0.5, 0, 6.5, 22.0, 46.0, 11.0, 'brick')
    box(-0.5, 0, 12.0, 22.0, 46.0, .10, 'trim')          # flat roof slab

    # Stone lines under and over the top windows, all four faces.
    for z in (8.0, 10.8):
        box(10.56, 0, z, .12, 46.0, .30, 'concrete')
        box(-11.56, 0, z, .12, 46.0, .30, 'concrete')
        box(-0.5, 23.06, z, 22.0, .12, .30, 'concrete')
        box(-0.5, -23.06, z, 22.0, .12, .30, 'concrete')

    # Parapet and stone coping; entrance parapet is raised separately.
    for z, h, t, mat in ((12.22, .44, .24, 'brick'), (12.52, .16, .34, 'concrete')):
        box(10.38, 0, z, t, 46.0, h, mat)
        box(-11.38, 0, z, t, 46.0, h, mat)
        box(-0.5, 22.88, z, 22.0, t, h, mat)
        box(-0.5, -22.88, z, 22.0, t, h, mat)

    # ---- entrance: 9 wide, 1.0 forward of the front face, to z 12.
    box(11.05, 0, 0.5, 1.2, 9.2, 1.0, 'concrete')          # its ground course
    box(11.0, 0, 6.5, 1.0, 9.0, 11.0, 'brick')
    box(11.0, 0, 12.0, 1.0, 9.0, .10, 'trim')              # entrance roof
    box(11.0, 0, 12.37, 1.2, 9.2, .74, 'brick')            # raised parapet
    box(11.0, 0, 12.80, 1.36, 9.36, .16, 'concrete')       # its coping
    box(11.56, 0, 12.37, .12, 6.0, .6, 'concrete')       # blank stone panel on its face

    # Stone corners, door frame, two double doors with glass over them, two lamps.
    for s in (-1, 1):
        box(11.52, s * 4.2, 6.4, .10, .55, 10.8, 'concrete')
        box(11.60, s * 1.62, 2.45, .24, .44, 3.1, 'concrete')
        box(11.53, s * .69, 2.05, .08, 1.30, 2.3, 'wood')
        box(11.58, s * .69, 2.45, .03, .92, 1.15, 'trim')
        box(11.60, s * .69, 2.45, .02, .84, 1.07, 'glass')
        box(11.61, s * .14, 1.95, .05, .05, .40, 'steel')
        m.ball(11.72, s * 2.25, 2.9, .24, .24, .34, 'white', seg=10)
    box(11.53, 0, 3.55, .06, 2.80, .60, 'trim')
    box(11.57, 0, 3.55, .03, 2.70, .50, 'glass')
    box(11.55, 0, 3.22, .10, 2.80, .10, 'white')
    box(11.62, 0, 4.05, .34, 3.9, .42, 'concrete')
    windows((11.5, 0, 0), (1, 0), 0, bases[1], 4, 1.42)
    windows((11.5, 0, 0), (1, 0), 0, bases[2], 4, 1.42)

    # Six wide steps up to the door sill (z .9), then handrails.
    for i in range(6):
        top = .9 - i * .15
        box(11.64 + i * .28, 0, top / 2, .28, 6.2, top, 'concrete')
    for s in (-1, 1):
        m.rod((13.25, s * 2.9, .25), (11.7, s * 2.9, 1.05), .035, 'steel')
        for x in (12.9, 12.1):
            m.rod((x, s * 2.9, .1), (x, s * 2.9, .85), .035, 'steel')

    # ---- windows: six groups a floor in front, seven at the back, five pairs on each short side.
    for base in bases:
        for y in (7.8, 13.75, 19.7):
            for s in (-1, 1):
                windows((10.5, 0, 0), (1, 0), s * y, base)
        for k in range(-3, 4):
            if k or base > 2:
                windows((-11.5, 0, 0), (-1, 0), k * 6.4, base)
        for s in (-1, 1):
            for k in range(-2, 3):
                windows((-.5, s * 23.0, 0), (0, s), k * 4.2, base, 2, 1.30)
    # Back door with a small roof and one step.
    box(-11.53, 0, 2.05, .08, 1.9, 2.3, 'steel')
    box(-11.57, 0, 2.05, .04, .04, 2.2, 'trim')
    box(-12.0, 0, 3.45, 1.2, 2.8, .12, 'concrete')
    box(-12.05, 0, .45, 1.1, 2.6, .90, 'concrete')

    # ---- on the roof: boiler chimney at the back, stair hut, two vent boxes, and a flagpole over the entrance.
    box(-9.8, 17.0, 13.4, 1.5, 1.5, 3.2, 'brick')
    box(-9.8, 17.0, 14.75, 1.7, 1.7, .22, 'concrete')
    box(-9.8, 17.0, 15.06, 1.5, 1.5, .10, 'concrete')
    box(-6.5, 5.0, 13.1, 3.0, 4.2, 2.2, 'brick')
    box(-6.5, 5.0, 14.25, 3.3, 4.5, .14, 'concrete')
    box(-4.98, 5.0, 12.95, .06, 1.0, 1.9, 'steel')
    for x, y in ((-4.0, -12.0), (4.0, 13.0)):
        box(x, y, 12.45, 1.8, 1.8, .9, 'steel')
        box(x, y, 12.96, 2.0, 2.0, .12, 'trim')
    m.rod((10.7, 0, 12.0), (10.7, 0, 15.9), .06, 'steel', r2=.035)
    m.ball(10.7, 0, 15.92, .16, .16, .16, 'steel', seg=10)
