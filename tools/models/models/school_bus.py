"""Conventional yellow school bus with a folded, unlettered stop paddle."""
import math
import kit


def build(m):
    kit.new_mat('paint', (1, .47, .012), .32, .12)
    axles, track, radius = (4.34, -2.64), 1.005, .49

    def wells(x):
        return [(x, s * track, radius, .55, .65) for s in (-1, 1)]

    def cab(x, w):
        return x, [(0, .44), (w, .44), (w, 2.64), (w - .05, 2.87),
                   (w - .24, 3.02), (.56, 3.09), (0, 3.11)]

    body = m.loft([cab(-5.44, 1.12), cab(-5.35, 1.2),
                   cab(3.29, 1.2), cab(3.4, 1.11)], 'paint', smooth=0, cuts=wells(axles[1]))
    for z in (.65, 1.23, 1.55, 2.61):
        m.area(body, 'trim', x=(-5.38, 3.31), y=(1.13, 2), z=(z, z + .075))
    for i in range(10):
        x = -5.25 + .735 * i
        for a, b in ((1.72, 2.12), (2.16, 2.54)):
            m.area(body, 'glass', x=(x, x + .65), y=(1.1, 2), z=(a, b))
    m.area(body, 'glass', x=(2.14, 3.24), y=(1.1, 2), z=(1.55, 2.55), mirror=False)
    m.area(body, 'trim', x=(2.11, 3.27), y=(-2, -1), z=(.45, 2.66))
    for x in (2.19, 2.73):
        for a, b in ((.77, 1.5), (1.59, 2.54)):
            m.area(body, 'glass', x=(x, x + .46), y=(-2, -1), z=(a, b))
    m.area(body, 'glass', x=(3.35, 4), y=(.025, 1.08), z=(1.65, 2.62))
    m.area(body, 'glass', x=(-6, -5.4), y=(.49, 1.05), z=(1.72, 2.54))
    m.area(body, 'glass', x=(-6, -5.4), y=(-.39, .39), z=(1.58, 2.54))
    m.area(body, 'light_rear', x=(-6, -5.4), y=(.73, .95), z=(1.28, 1.45))

    def bonnet(x, w, z):
        return x, [(0, .5), (w, .5), (w, 1.1), (w - .12, 1.22),
                   (.72, 1.23), (.61, z - .05), (0, z)]

    hood = m.loft([bonnet(3.36, 1.19, 1.61), bonnet(4.9, 1.17, 1.47),
                   bonnet(5.37, 1.06, 1.4)], 'paint', smooth=0, cuts=wells(axles[0]))
    m.area(hood, 'trim', x=(5.32, 6), y=(-.56, .56), z=(.63, 1.32))
    m.area(hood, 'light_front', x=(5.33, 6), y=(.69, 1), z=(.83, 1.05))
    for s in (-1, 1):
        m.box(5.43 * s, 0, .5, .18, 2.36, .25, 'trim', .03)
    if not kit.LOD:
        for x in (-3.6, .64):
            m.box(x, 0, 3.11, .67, .8, .08, 'paint', .035)
        for s in (-1, 1):
            m.rod((3.34, s * 1.12, 2.58), (3.57, s * 1.24, 2.32), .026, 'trim')
            m.box(3.57, s * 1.24, 2.17, .09, .11, .36, 'trim', .025)
            m.rod((3.39, s * .9, 1.63), (3.417, s * .29, 1.91), .019, 'trim')
            m.rod((3.417, s * .1, 1.97), (3.417, s * .88, 1.77), .018, 'trim')
        m.box(2.69, -1.2, .47, 1.13, .16, .09, 'trim', .01)
        for x, sign in ((3.4, 1), (-5.44, -1)):
            for s in (-1, 1):
                m.box(x, s * .8, 2.8, .08, .52, .23, 'trim', .025)
                for y in (.69, .91):
                    m.lathe([(.03, .085), (.066, .08)], 'light_rear',
                            (x, s * y, 2.8), (sign, 0, 0), 12)
        m.box(-.93, 0, 1.075, 8.93, 2.31, .09, 'trim', 0)
        m.box(2.61, .68, 1.24, .32, .31, .28, 'trim')
        m.seat(2.61, .68, 1.51)
        # Tilt the wheel towards the driver, with the column seated in the dash.
        hub = (3.04, 0.68, 1.825)
        m.rod((3.17, 0.68, 1.58), hub, .042, 'trim')
        m.ball(*hub, .125, .125, .09, 'trim', seg=10)
        rim = []
        for i in range(16):
            a = i * math.pi / 8
            rim.append((hub[0] + .18 * math.sin(a), hub[1] + .205 * math.cos(a),
                        hub[2] + .098 * math.sin(a)))
        for i, point in enumerate(rim):
            m.rod(point, rim[i-1], .018, 'trim', seg=7)
        for i in (0, 8, 12):
            m.rod(hub, rim[i], .016, 'rim', seg=7)
        m.box(3.27, .64, 1.3, .2, .87, .39, 'trim', 0)
        m.box(3.22, .64, 1.57, .34, .99, .19, 'trim')
        for s in (-1, 1):
            for i in range(10):
                x = -5.13 + .735 * i
                m.box(x, s * .69, 1.6, .1, .82, 1, 'trim', 0)
                m.box(x + .2, s * .69, 1.44, .46, .81, .1, 'trim', 0)
            m.box(-5.45, s * .45, 1.57, .04, .034, 2.12, 'trim', 0)
        m.area(body, "glass", x=(-6, -5.4), y=(-.375, .375), z=(.69, 1.1))
        m.box(-5.48, 0, .66, .09, .96, .09, 'trim', 0)
        for i in range(6):
            m.box(5.38, 0, .69 + .11 * i, .04, 1.06, .027, 'rim', 0)
        m.box(1.7, 1.22, 1.4, .12, .08, .31, 'trim')
        for r, y, mat in ((.335, 1.258, 'rim'), (.3, 1.278, 'light_rear')):
            m.sheet([(1.49 + r * math.cos(i * math.pi / 4), y, 1.4 + r * math.sin(i * math.pi / 4))
                     for i in range(8)], .026, mat)
    for axle, x in zip('FR', axles):
        for side, s in zip('LR', (1, -1)):
            m.wheel('wheel_' + axle + side, x, s * track, radius, .31)
