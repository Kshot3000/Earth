"""Four-door pumper with a roof ladder and side pump panel."""
import kit


def build(m):
    kit.new_mat('paint', (.68, .026, .016), .24, .23)
    axles, track, radius, tire = (2.96, -2.504), 1.054, .508, .307

    def section(x, w, z):
        return x, [(0, .377), (w - .04, .377), (w, .49), (w, 1.63),
                   (w - .027, z - .105), (w - .13, z), (0, z)]

    def shell(rows, x):
        return m.loft([section(*r) for r in rows], 'paint', smooth=0,
                      cuts=[(x, s*track, radius, .575, .68) for s in (-1, 1)])

    cab = shell([(.878, 1.207, 3), (4.302, 1.207, 3), (4.56, 1.117, 2.91)], axles[0])
    rear = shell([(-4.602, 1.197, 2.747), (-4.546, 1.236, 2.797),
                  (.902, 1.236, 2.797)], axles[1])
    m.area(cab, 'glass', x=(4.39, 5), y=(.033, 1.23), z=(1.705, 2.716))
    for a, b in ((1.113, 2.381), (2.723, 4.182)):
        m.area(cab, 'glass', x=(a, b), y=(1.12, 2), z=(1.762, 2.686))
    m.area(cab, 'trim', x=(4.47, 5), y=(-.653, .653), z=(.626, 1.516))
    m.area(cab, 'light_front', x=(4.46, 5), y=(.732, 1.101), z=(.756, 1.025))
    m.area(rear, 'light_rear', x=(-5, -4.57), y=(.882, 1.12), z=(.616, 1.067))
    for skin in (cab, rear):
        m.area(skin, 'rim', z=(1.297, 1.452))
    m.box(4.613, 0, .472, .36, 2.48, .281, 'rim', .035)
    m.box(-4.637, 0, .404, .312, 2.482, .167, 'rim', .025)
    for s in (-1, 1):
        color = 'light_blue' if s > 0 else 'light_rear'
        m.box(4.024, s*.54, 3.078, .311, 1.049, .191, color, .035)
        m.box(-4.418, s*.986, 2.855, .234, .226, .163, color)
        m.box(4.578, s*.914, 1.189, .064, .346, .144, color)
        m.box(4.183, s*1.19, 2.414, .139, .238, .078, 'trim')
        m.box(4.168, s*1.248, 2.203, .135, .115, .526, 'rim', .016)
        m.box(-.013, s*1.24, 1.493, 1.59, .064, 2.046, 'trim')
        # Extend shutter backs into the taper without moving the hardware.
        for a, b, low in ((-4.461, -3.188, .577), (-3.11, -1.898, 1.214), (-1.82, -.903, .577)):
            m.box((a+b)/2, s*1.231, (low+2.522)/2, b-a, .059, 2.522-low, 'rim', 0)
        m.seat(3.428, s*.64, 1.484)
        m.seat(1.536, s*.64, 1.484)
    m.box(4.26, 0, 1.571, .536, 2.202, .211, 'trim')
    for y in (-.808, -.154):
        m.box(-1.984, y, 3.03, 5.271, .071, .133, 'rim')
    for x in (-4.23, -1.79, .424):
        m.box(x, -.48, 2.882, .133, .821, .19, 'trim')
    if not kit.LOD:
        for i in range(17):
            m.rod((-4.456 + i*.31, -.816, 3.03), (-4.456 + i*.31, -.145, 3.03), .029, 'rim')
    for axle, x in zip('FR', axles):
        for side, s in (('L', 1), ('R', -1)):
            m.wheel('wheel_' + axle + side, x, s * track, radius, tire)

    if not kit.LOD:
        for s in (-1, 1):
            for x in (-.493, -.014, .465):
                for z, r, mat in ((.983, .164, 'rim'), (1.561, .088, 'paint'), (2.163, .122, 'rim')):
                    m.lathe([(0, r), (.057, r), (.068, r*.85)], mat,
                            (x, s*1.242, z), (0, s, 0), 14)
                m.rod((x, s*1.299, .983), (x, s*1.318, .983), .12, 'trim', seg=14)
            for z in (.595, 1.843, 2.419):
                m.box(-.013, s*1.276, z, 1.419, .028, .037, 'rim', 0)
            for x, w, low in ((-3.824, 1.248, .577), (-2.504, 1.192, 1.214), (-1.361, .896, .577)):
                m.box(x, s*1.266, low+.147, .342, .045, .067, 'trim')
                for i in range(1, 12):
                    z = 2.522 - i*.16
                    if z > low+.24:
                        m.box(x, s*1.261, z, w, .012, .013, 'trim', 0)
        for i in range(9):
            m.box(4.565, 0, .702 + i*.092, .042, 1.259, .028, 'rim', 0)
        m.box(-4.605, 0, 1.606, .052, 1.474, 1.958, 'trim')
        for i in range(13):
            m.box(-4.636, 0, .729 + i*.146, .047, 1.402, .132, 'rim', 0)
        for x in (1.019, 2.518, 4.264):
            m.area(cab, 'trim', x=(x, x+.02), y=(1.14, 2), z=(.478, 2.767))
        for s in (-1, 1):
            for x in (1.223, 2.741):
                m.box(x, s*1.216, 1.592, .21, .048, .059, 'trim')
            m.box(1.702, s*1.205, .399, 1.345, .18, .084, 'rim')
            m.box(-4.604, s*.986, 2.344, .072, .227, .274, 'light_rear')
            m.box(4.103, s*1.248, 2.203, .023, .092, .481, 'glass')
        for y in (.299, .593, .887):
            m.rod((-4.156, y, 2.906), (.288, y, 2.906), .118, 'trim', seg=16)
            for x in (-4.115, .026):
                m.rod((x, y, 2.906), (x+.133, y, 2.906), .129, 'rim', seg=16)
