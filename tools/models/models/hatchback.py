"""Compact five-door with a contrasting roof and high corner lights."""
import kit


def build(m):
    kit.new_mat('paint', (.77, .28, .04), .24, .38)
    front, rear, r, track, tread = 1.30, -1.27, .31, .79, .21
    wells = [(x, s*track, r+.01, r+.055, .61) for x in (front, rear) for s in (-1, 1)]

    def panel(x, w, base, h):
        return x, [(0, base), (.88*w, base), (.979*w, base+.083),
                   (w, base+.208), (.991*w, h-.222), (w, h-.138),
                   (.959*w, h-.061), (.856*w, h-.018), (.55*w, h), (0, h+.012)]

    skin = m.loft([
        panel(-2.082,0.644,0.312,0.982),
        panel(-2.024,0.784,0.221,1.018),
        panel(-1.854,0.861,0.187,1.026),
        panel(-1.29,0.893,0.177,1.008),
        panel(-0.186,0.874,0.145,0.92),
        panel(0.538,0.878,0.149,0.866),
        panel(1.3,0.894,0.172,0.842),
        panel(1.896,0.829,0.238,0.738),
        panel(2.091,0.615,0.278,0.654),
    ], 'paint', smooth=2, cuts=wells + [(-.086, 0, .821, 1.803, 1.294, .739)])

    def roof(x, w, sill, crown):
        return x, [(0, sill-.087), (w-.04, sill-.087), (w, sill),
                   (w-.115, crown-.074), (w-.17, crown-.022),
                   (w-.29, crown), (0, crown+.017)]

    canopy = m.loft([
        roof(-2.023,0.769,0.981,1.06),
        roof(-1.811,0.797,0.972,1.372),
        roof(-1.588,0.812,0.969,1.433),
        roof(-0.499,0.814,0.914,1.463),
        roof(0.175,0.798,0.854,1.406),
        roof(0.551,0.785,0.846,1.239),
        roof(1.144,0.742,0.804,0.933),
    ], 'paint', smooth=2, mats=lambda i, j: 'none' if j == 0 else None)
    m.area(canopy, 'trim', z=(1.344, 1.6))
    m.area(canopy, 'trim', x=(-2.1, -1.568), z=(1.016, 1.39))
    m.area(canopy, 'glass', x=(-2.1, -1.79), y=(-.576, .576), z=(1.064, 1.343))
    m.area(canopy, 'glass', x=(.387, 1.15), y=(-.631, .631), z=(.912, 1.314))
    m.area(canopy, 'trim', x=(-1.55, .726), y=(.681, 1), z=(.993, 1.335))
    for a, b in ((-1.459, -.246), (-.139, .69)):
        m.area(canopy, 'glass', x=(a, b), y=(.69, 1), z=(1.028, 1.303))

    m.area(skin, 'trim', x=(1.931, 2.2), y=(-.546, .546), z=(.261, .527), depth=.013)
    m.area(skin, 'light_front', x=(1.768, 2.2), y=(.507, .893), z=(.537, .676))
    m.box(.849, 0, .757, .381, 1.378, .151, 'trim', .034)
    for z in (.331, .423):
        m.box(2.078, 0, z, .031, .931, .019, 'rim', 0)
    m.area(skin, 'trim', x=(1.86, 2.143), y=(.698, .869), z=(.311, .496))
    m.area(skin, 'trim', x=(2.051, 2.16), y=(-.504, .504), z=(.59, .627))

    m.area(skin, 'trim', x=(-2.14, -1.791), y=(.536, .947), z=(.816, 1.074))
    m.area(skin, 'light_rear', x=(-2.1, -1.865), y=(.567, .789), z=(.874, 1.019))
    m.area(canopy, 'light_rear', x=(-2.1, -1.767), y=(.618, .719), z=(1.004, 1.313))
    m.box(-1.852, 0, 1.406, .394, 1.366, .077, 'trim', .024, top=(.88, .968))
    m.box(-2.044, 0, 1.409, .029, .52, .034, 'light_rear')
    m.area(skin, 'trim', x=(-2.13, -1.776), z=(.153, .421))
    m.area(skin, 'trim', x=(-2.2, -2.01), y=(-.224, .224), z=(.478, .668), depth=.025)
    m.box(-2.069, 0, .577, .029, .367, .127, 'rim')
    m.box(-2.078, 0, .818, .054, .32, .044, 'trim')
    m.rod((-2.023, .04, 1.083), (-1.969, -.482, 1.151), .016, 'trim')
    m.box(-2.03, 0, .364, .153, 1.367, .124, 'trim', .029)
    m.area(skin, 'rim', x=(-2.125, -1.926), y=(.59, .764), z=(.917, .956))
    m.area(skin, 'trim', x=(-2.18, -2.004), y=(.513, .528), z=(.435, .836))
    m.area(skin, 'trim', x=(-2.18, -2.004), y=(-.527, .527), z=(.43, .445))

    for x in (-.967, -.194, .81):
        m.area(skin, 'trim', x=(x, x+.013), y=(.72, 1.2), z=(.249, .921), depth=.006)
    for s in (-1, 1):
        m.box(.59, s*.929, 1.009, .157, .169, .093, 'trim', .028)
        m.box(.589, s*.814, .961, .09, .176, .062, 'paint')
        m.seat(.142, s*.369, .589)
        m.seat(-.688, s*.367, .637)
        m.box(-2.106, s*.5, .389, .019, .218, .038, 'light_rear')
        m.box(.512, s*.929, 1.008, .023, .139, .066, 'glass')
        for x, y in ((-.812, .883), (-.026, .854)):
            m.box(x, s*y, .828, .147, .035, .033, 'trim', .008)
        for x in (front, rear):
            m.arch(x, s*.886, r+.01, r+.055, .029, .079)
        m.box(-.008, s*.874, .209, 1.744, .043, .074, 'trim', .013)

    if not kit.LOD:
        # Three-spoke wheel on an inclined column from the dashboard.
        x, y, z = hub = (.547, .369, .813)
        radius = .168
        m.rod((x+.18, y, z-.065), hub, .034, 'trim')
        m.ball(*hub, .085, .142, .118, 'trim', seg=10)
        m.lathe([(-.016, radius-.012), (-.016, radius+.012), (0, radius+.018),
                 (.016, radius+.012), (.016, radius-.012), (0, radius-.018),
                 (-.016, radius-.012)], 'trim', hub, (-.94, 0, .342), 24, caps=False)
        m.rod((x, y-radius, z), (x, y+radius, z), .015, 'rim', seg=8)
        m.rod(hub, (x-.342*radius, y, z-.94*radius), .018, 'trim', seg=8)

        outlet = (-1.91, -.421, .273)
        m.lathe([(0, .044), (.21, .044), (.21, .036), (.164, .036)],
                'rim', outlet, (-1, 0, 0), 16, caps=False)
        m.lathe([(.16, .038), (.17, .038)], 'trim', outlet, (-1, 0, 0), 16)

    for axle, x in (('F', front), ('R', rear)):
        for name, s in (('L', 1), ('R', -1)):
            m.wheel('wheel_' + axle + name, x, s*track, r, tread)
