"""Low-floor transit bus with two curbside entrances."""
import math
import kit


def build(m):
    kit.new_mat('paint', (.065, .38, .52), .29, .15)
    axles, track, radius = (3.21, -2.9), 1.09, .49
    wells = [(x, s * track, radius, .55, .63) for x in axles for s in (-1, 1)]

    def section(x, w, top):
        return x, [(0, .29), (w - .08, .29), (w, .37), (w, 1.21),
                   (w, 2.64), (w - .04, top - .09), (w - .16, top), (0, top)]

    skin = m.loft([section(-6.03, 1.17, 2.88), section(-5.91, 1.29, 3),
                   section(5.84, 1.29, 3), section(6.02, 1.18, 2.9)],
                  'paint', smooth=0, cuts=wells)
    m.area(skin, 'trim', x=(-5.9, 5.83), y=(1.2, 2), z=(1.16, 2.69))
    for i in range(8):
        x = -5.8 + i * 1.45
        m.area(skin, 'glass', x=(x, x + 1.36), y=(1.2, 2), z=(1.25, 2.59))
    for x in (-.77, 5.03):
        m.area(skin, 'trim', x=(x - .73, x + .73), y=(-2, -1), z=(.3, 2.71))
        for s in (-1, 1):
            c = x + s * .345
            m.area(skin, 'glass', x=(c - .29, c + .29), y=(-2, -1), z=(.47, 2.5))
        m.box(x, -1.29, .31, 1.43, .08, .07, 'rim', 0)

    m.area(skin, 'glass', x=(5.94, 7), z=(.95, 2.49))
    m.area(skin, 'trim', x=(5.96, 7), z=(2.49, 2.84))
    m.area(skin, 'glass', x=(-7, -5.98), z=(1.56, 2.58))
    m.area(skin, 'trim', x=(-7, -6), y=(-.84, .84), z=(.63, 1.32))
    m.area(skin, 'light_front', x=(5.99, 7), y=(.73, 1.13), z=(.61, .78))
    m.area(skin, 'light_rear', x=(-7, -6), y=(.95, 1.12), z=(.64, 1.26))
    for s in (-1, 1):
        m.box(s * 6.03, 0, .41, .14, 2.44, .22, 'trim', .035)
    m.box(-1.4, 0, 3.08, 4.1, 1.83, .23, 'paint', .07)
    if not kit.LOD:
        for s in (-1, 1):
            m.rod((5.81, s * 1.24, 2.66), (6.08, s * 1.312, 2.47), .027, 'trim')
            m.box(6.07, s * 1.312, 2.32, .1, .09, .37, 'trim', .028)
            m.rod((6.013, s * .84, .92), (6.04, s * .24, 1.36), .017, 'trim')
            m.rod((6.039, s * .12, 1.41), (6.039, s * .92, 1.12), .021, 'trim')
            m.box(6.02, s * .99, 2.72, .04, .1, .04, 'light_front', 0)
        m.box(6.025, 0, 1.72, .04, .05, 1.58, 'trim', 0)
        for i in range(7):
            m.box(-6.04, 0, .7 + i * .092, .04, 1.6, .024, 'rim', 0)
        for i in range(6):
            m.box(-2.93 + i * .23, 0, 3.195, .13, 1.5, .02, 'trim', 0)
        m.box(5.82, 0, .705, .24, 1.39, .57, 'trim', 0)
        m.box(5.65, 0, .98, .68, 2.3, .17, 'trim')
        m.box(5.03, .73, .565, .31, .29, .29, 'trim')
        m.seat(5.03, .73, .82)
        # Tilt the wheel towards the driver, with the column seated in the dash.
        hub = (5.32, 0.73, 1.245)
        m.rod((5.45, 0.73, 1), hub, .042, 'trim')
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
        m.box(0, 0, .38, 11.94, 1.48, .12, 'trim', 0)
        for s in (-1, 1):
            for x in axles:
                m.box(x, s * .98, 1.075, 1.24, .52, .07, 'trim', 0)
                m.box(x, s * .75, .74, 1.24, .08, .69, 'trim', 0)
            for x in (-5.36, -4.58, -3.8, -2.91, -2.05, -.95, -.16, .68, 1.5, 2.3, 3.25):
                if s < 0 and -1.6 < x < 0:
                    continue
                level = 1.1 if x in (-2.91, 3.25) else .44
                m.box(x, s * .82, (level + 1.56) / 2, .11, .72, 1.58 - level, 'trim', 0)
                m.box(x + .19, s * .82, max(.83, level), .45, .72, .095, 'paint', 0)
        for x in (-1.56, .03, 4.23):
            m.rod((x, -.69, .39), (x, -.69, 3.02), .026, 'rim', seg=8)
    for axle, x in zip('FR', axles):
        for side, s in zip('LR', (1, -1)):
            m.wheel('wheel_' + axle + side, x, s * track, radius, .31)
