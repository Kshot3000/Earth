"""Crew-cab pickup with an open lined bed and a step bumper."""
import kit


def build(m):
    kit.new_mat('paint', (.39, .061, .043), .24, .38)
    front, rear, r, track, tread = 1.90, -1.75, .41, .90, .26
    wells = [(x, s*track, r+.01, r+.055, .61) for x in (front, rear) for s in (-1, 1)]

    def panel(x, w, base, h):
        floor = .814 if -2.7 <= x <= -1 else h+.012
        return x, [(0, base), (.88*w, base), (.979*w, base+.083),
                   (w, base+.208), (.991*w, h-.222), (w, h-.138),
                   (.959*w, h-.061), (.856*w, h-.018), (.80*w, h), (.78*w, floor), (0, floor)]

    skin = m.loft([
        panel(-2.874,0.858,0.406,1.282),
        panel(-2.809,0.983,0.329,1.299),
        panel(-2.695,1.017,0.284,1.303),
        panel(-1.75,1.027,0.254,1.303),
        panel(-1.04,1.012,0.252,1.302),
        panel(-0.949,1.008,0.249,1.29),
        panel(-0.836,1.007,0.248,1.259),
        panel(0.65,1.002,0.246,1.235),
        panel(1.9,1.016,0.269,1.227),
        panel(2.69,0.975,0.333,1.17),
        panel(2.893,0.871,0.403,1.102),
    ], 'paint', smooth=1, mats=lambda i, j: 'trim' if 1 <= i <= 4 and j >= 7 else None, cuts=wells + [(.208, 0, 1.13, 1.99, 1.49, .82)])

    def roof(x, w, sill, crown):
        return x, [(0, sill-.087), (w-.04, sill-.087), (w, sill),
                   (w-.115, crown-.074), (w-.17, crown-.022),
                   (w-.29, crown), (0, crown+.017)]

    canopy = m.loft([
        roof(-0.925,0.898,1.239,1.388),
        roof(-0.831,0.913,1.233,1.844),
        roof(-0.682,0.921,1.219,1.89),
        roof(0.46,0.928,1.201,1.913),
        roof(0.896,0.918,1.201,1.86),
        roof(1.668,0.87,1.191,1.29),
    ], 'paint', smooth=2, mats=lambda i, j: 'none' if j == 0 else None)
    m.area(canopy, 'trim', x=(-1, -.796), y=(-.748, .748), z=(1.305, 1.824))
    m.area(canopy, 'glass', x=(-1, -.803), y=(-.703, .703), z=(1.355, 1.785))
    m.area(canopy, 'glass', x=(.911, 1.68), y=(-.736, .736), z=(1.276, 1.813))
    for a, b in ((-.723, .031), (.158, 1.349)):
        m.area(canopy, 'glass', x=(a, b), y=(.799, 1), z=(1.298, 1.758))

    m.area(skin, 'trim', x=(2.809, 3), y=(-.549, .549), z=(.568, 1.051), depth=.019)
    m.area(skin, 'light_front', x=(2.661, 3), y=(.599, 1), z=(.799, 1.027))
    m.box(2.843, 0, .492, .15, 1.846, .187, 'trim', .041)
    m.box(1.34, 0, 1.127, .521, 1.609, .211, 'trim')
    for i in range(5):
        m.box(2.882, 0, .629+i*.09, .046, 1.059, .027, 'rim', .004)
    m.area(skin, 'trim', x=(2.718, 3), y=(.656, .996), z=(.867, .948))

    m.area(skin, 'trim', x=(-3, -2.707), y=(.722, 1.1), z=(.674, 1.236))
    m.area(skin, 'light_rear', x=(-3, -2.747), y=(.761, 1.01), z=(.721, 1.194))
    m.box(-2.842, 0, .503, .181, 1.911, .208, 'trim', .038)
    m.box(-2.873, 0, 1.119, .055, .376, .092, 'trim', .019)
    m.area(skin, 'trim', x=(-3, -2.732), y=(.695, .716), z=(.61, 1.269))
    m.area(skin, 'trim', x=(-3, -2.749), y=(-.716, .716), z=(.625, .653))
    m.area(skin, 'rim', x=(-3, -2.745), y=(.782, 1), z=(.882, .935))
    m.box(-2.934, 0, .519, .028, .393, .127, 'rim')
    m.box(-.848, 0, 1.842, .065, .394, .054, 'light_rear')
    for i in range(-4, 5):
        m.box(-1.858, i*.109, .819, 1.592, .051, .019, 'trim', .004)
    m.area(skin, 'trim', x=(-3, -2.341), z=(.223, .485))
    m.box(-2.911, 0, 1.117, .052, .21, .029, 'rim', .006)
    m.box(-2.775, 0, .336, .324, .159, .154, 'trim', .019)
    m.box(-2.933, 0, .337, .024, .101, .098, 'rim', .005)
    m.box(-2.946, 0, .337, .018, .076, .072, 'trim', .005)

    for x in (-.814, .088, 1.377):
        m.area(skin, 'trim', x=(x, x+.013), y=(.72, 1.2), z=(.394, 1.212), depth=.006)
    for s in (-1, 1):
        m.box(1.22, s*1.018, 1.364, .184, .202, .16, 'trim', .033)
        m.box(1.2, s*.923, 1.308, .092, .204, .068, 'trim')
        m.seat(.637, s*.452, .818)
        m.seat(-.407, s*.453, .816)
        for x in (front, rear):
            m.arch(x, s*1.019, r+.01, r+.055, .058, .129)
        m.box(rear, s*.688, .888, .714, .342, .168, 'trim', .051, top=(.64, .83))
        m.box(-1.885, s*.888, 1.305, 1.749, .142, .036, 'trim')
        m.box(.054, s*.982, .266, 2.414, .183, .086, 'trim')
        for x in (-.659, .253):
            m.box(x, s*1.002, 1.123, .168, .041, .04, 'trim')
        m.box(-2.89, s*.622, .608, .095, .536, .034, 'rim', .007)
        m.box(1.136, s*1.018, 1.364, .026, .169, .121, 'glass')
        m.box(-.933, s*.228, 1.571, .036, .027, .428, 'trim', 0, shift=.086)
        m.box(-2.748, s*.908, 1.303, .107, .123, .039, 'trim')

    if not kit.LOD:
        # Three-spoke wheel on an inclined column from the dashboard.
        x, y, z = hub = (.967, .452, 1.184)
        radius = .187
        m.rod((x+.18, y, z-.065), hub, .034, 'trim')
        m.ball(*hub, .085, .142, .118, 'trim', seg=10)
        m.lathe([(-.016, radius-.012), (-.016, radius+.012), (0, radius+.018),
                 (.016, radius+.012), (.016, radius-.012), (0, radius-.018),
                 (-.016, radius-.012)], 'trim', hub, (-.94, 0, .342), 24, caps=False)
        m.rod((x, y-radius, z), (x, y+radius, z), .015, 'rim', seg=8)
        m.rod(hub, (x-.342*radius, y, z-.94*radius), .018, 'trim', seg=8)

        outlet = (-2.685, -.62, .367)
        m.lathe([(0, .044), (.21, .044), (.21, .036), (.164, .036)],
                'rim', outlet, (-1, 0, 0), 16, caps=False)
        m.lathe([(.16, .038), (.17, .038)], 'trim', outlet, (-1, 0, 0), 16)

    for axle, x in (('F', front), ('R', rear)):
        for name, s in (('L', 1), ('R', -1)):
            m.wheel('wheel_' + axle + name, x, s*track, r, tread)
