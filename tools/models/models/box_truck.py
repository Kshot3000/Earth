"""Cab-over city delivery truck with an enclosed roll-up body."""
import kit


def build(m):
    kit.new_mat('paint', (.72, .77, .81), .37, .14)
    axles, track, radius, tire = (2.87, -2.35), .947, .445, .277

    def cab(x, w, z):
        return x, [(0, .348), (w, .348), (w, 1.537), (w-.055, z-.111),
                   (w-.149, z), (0, z+.022)]

    skin = m.loft([cab(1.642, 1.115, 2.694), cab(3.371, 1.115, 2.694),
                   cab(3.595, 1.092, 2.642), cab(3.894, 1.014, 1.708)],
                  'paint', smooth=0, cuts=[(axles[0], s*track, radius, .504, .64) for s in (-1, 1)])
    m.area(skin, 'glass', x=(3.592, 4), y=(-.922, .922), z=(1.632, 2.53))
    m.area(skin, 'glass', x=(1.914, 3.477), y=(1.018, 2), z=(1.606, 2.485))
    m.area(skin, 'trim', x=(3.85, 4), y=(-.635, .635), z=(.66, 1.37))
    m.area(skin, 'light_front', x=(3.857, 4), y=(.683, .996), z=(.784, 1.089))
    m.box(3.886, 0, .523, .205, 2.187, .299, 'trim', .029)
    m.box(3.52, 0, 1.482, .594, 1.947, .235, 'trim')
    m.box(-.681, 0, .737, 6.421, 1.026, .402, 'trim')
    m.box(-1.18, 0, 2.238, 5.454, 2.439, 2.472, 'paint', .041)
    m.box(-1.18, 0, 1.007, 5.48, 2.484, .129, 'rim')
    m.box(-1.18, 0, 3.441, 5.48, 2.484, .111, 'rim')
    m.box(-3.91, 0, 2.215, .048, 2.212, 2.266, 'trim')
    m.box(-3.939, 0, 2.223, .038, 2.108, 2.161, 'rim')
    m.box(-3.848, 0, .392, .26, 2.253, .13, 'rim')
    for s in (-1, 1):
        m.box(-3.795, s*.453, .68, .165, .118, .563, 'trim')
        m.box(-3.709, s*.91, .848, .236, .469, .231, 'trim')
        m.box(-3.826, s*.91, .853, .041, .335, .138, 'light_rear')
        m.box(3.449, s*1.118, 1.99, .113, .257, .069, 'trim')
        m.box(3.429, s*1.212, 2.031, .123, .127, .461, 'trim', .027)
        m.seat(2.449, s*.557, 1.259)
    for x in axles:
        m.rod((x, -track, radius), (x, track, radius), .114, 'trim')
    for axle, x in zip('FR', axles):
        for side, s in (('L', 1), ('R', -1)):
            m.wheel('wheel_' + axle + side, x, s * track, radius, tire)

    if not kit.LOD:
        for i in range(1, 15):
            m.box(-3.958, 0, 1.143 + i*.144, .014, 2.099, .012, 'trim', 0)
        m.box(-3.979, 0, 1.19, .071, 2.114, .08, 'trim')
        m.box(-3.98, 0, 1.347, .075, .214, .224, 'trim')
        m.box(-4.012, -.128, 1.377, .039, .372, .043, 'rim')
        m.box(-3.915, 0, .692, .219, 1.269, .084, 'rim')
        for s in (-1, 1):
            m.box(-3.91, s*1.165, 2.212, .119, .14, 2.369, 'rim')
            m.box(-3.919, s*.99, 3.438, .04, .141, .063, 'light_rear')
            for x in (-3.836, 1.472):
                m.box(x, s*1.222, 2.23, .099, .035, 2.346, 'rim')
            m.box(-2.901, s*.937, .598, .061, .529, .718, 'trim')
            m.box(.441, s*.816, .659, 1.689, .64, .588, 'trim', .04)
            m.box(.441, s*1.131, .665, 1.563, .039, .481, 'rim')
            m.box(.441, s*1.151, .783, .252, .038, .078, 'trim')
        for i in range(7):
            m.box(3.892, 0, .736 + i*.09, .041, 1.22, .023, 'rim', 0)

    # Sloping roof fairing ahead of the cargo box.
    def deflector(x, w, h):
        return x, [(0, 2.661), (w, 2.661), (w-.11, h-.047), (0, h)]

    m.loft([deflector(1.701, .978, 3.403), deflector(2.271, .975, 3.331),
            deflector(2.889, .96, 3.05), deflector(3.389, .901, 2.766)], 'paint', smooth=1)
    for x in (1.822, 3.518):
        m.area(skin, 'trim', x=(x, x+.018), y=(1.026, 2), z=(.531, 2.568))
    for s in (-1, 1):
        m.box(2.045, s*1.119, 1.405, .189, .048, .057, 'trim')
        m.box(2.045, s*1.113, .403, .542, .191, .078, 'rim')
        m.box(3.374, s*1.212, 2.031, .03, .098, .393, 'glass')
        # Follow the sloping glass. The arm meets the blade at its midpoint.
        m.rod((3.884, s*.842, 1.78), (3.813, s*.126, 2.02), .019, 'trim')
        m.rod((3.881, s*.784, 1.586), (3.933, s*.784, 1.586), .033, 'trim')
        m.rod((3.926, s*.784, 1.586), (3.927, s*.691, 1.723), .017, 'trim')
        m.rod((3.927, s*.691, 1.723), (3.864, s*.484, 1.9), .017, 'trim')
