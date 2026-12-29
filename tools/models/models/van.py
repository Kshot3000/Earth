"""High-roof panel van with a curbside sliding cargo door."""
import kit


def build(m):
    kit.new_mat('paint', (.76, .81, .84), .32, .14)
    axles = (1.92, -1.65)
    track, radius, tire = .87, .362, .225
    wells = [(x, s * track, radius, .412, .55) for x in axles for s in (-1, 1)]

    def section(x, w, belt, roof):
        return x, [(0, .23), (w - .09, .23), (w, .39), (w, belt),
                   (w - .06, roof - .15), (w - .14, roof - .045),
                   (w - .29, roof), (0, roof + .018)]

    skin = m.loft([section(-2.73, .92, 1.16, 2.39), section(-2.62, 1, 1.16, 2.47),
                   section(.72, 1, 1.16, 2.47), section(1.23, 1, 1.16, 2.39),
                   section(1.47, 1, 1.14, 2.18), section(2.04, .99, 1.08, 1.37),
                   section(2.58, .95, .85, 1.13), section(2.74, .83, .77, .99)],
                  'paint', smooth=0, cuts=wells)
    m.area(skin, 'glass', x=(1.51, 2.06), y=(-.813, .813), z=(1.38, 2.13))
    m.area(skin, 'glass', x=(.74, 1.88), y=(.872, 2), z=(1.23, 2.04))
    m.area(skin, 'trim', y=(.92, 2), z=(.49, .65))
    m.area(skin, 'trim', x=(2.3, 3), z=(.24, .53))
    m.area(skin, 'trim', x=(2.7, 3), y=(-.51, .51), z=(.53, .92))
    m.area(skin, 'light_front', x=(2.51, 3), y=(.55, 1), z=(.72, .92))
    m.area(skin, 'light_rear', x=(-3, -2.65), y=(.78, 1), z=(.77, 1.65))
    m.area(skin, 'trim', x=(-3, -2.7), y=(-.015, .015), z=(.45, 2.32))
    for s in (-1, 1):
        m.box(s * 2.731, 0, .372, .145, 1.9, .25, 'trim', .04)
        m.box(1.69, s * 1.042, 1.28, .12, .23, .067, 'trim')
        m.box(1.64, s * 1.135, 1.4, .13, .144, .31, 'trim', .019)
        m.box(1.58, s * 1.135, 1.4, .016, .099, .253, 'glass', .005)
        if not kit.LOD:
            m.box(1.06, s * .45, .464, .42, .41, .354, 'trim', .016)
        m.seat(1.06, s * .45, .77)
    m.box(1.87, 0, 1.15, .46, 1.79, .19, 'trim', .05)
    # Follow the flat cargo bay profile, just inside the outer sheet metal.
    partition = [(0, .234), (.907, .234), (.996, .391), (.996, 1.16),
                 (.936, 2.318), (.857, 2.421), (.709, 2.466), (0, 2.484)]
    m.loft([(.606, partition), (.654, partition)], 'trim', smooth=0)

    if not kit.LOD:
        m.box(1.042, 0, .274, .866, 1.76, .072, 'trim', 0)

    for x in (.65, 1.895):
        m.area(skin, 'trim', x=(x, x + .016), y=(.88, 2), z=(.34, 2.12))
    for x in (-1.14, .54):
        m.area(skin, 'trim', x=(x, x + .022), y=(-2, -.87), z=(.36, 2.24))
    for z in (.36, 2.22):
        m.area(skin, 'trim', x=(-1.14, .56), y=(-2, -.87), z=(z, z + .02))
    m.area(skin, 'trim', x=(-2.54, -1.14), y=(-2, -.87), z=(1.18, 1.236))
    m.box(.37, -1.015, 1.04, .22, .055, .067, 'trim')
    for axle, x in zip(('F', 'R'), axles):
        for side, s in (('L', 1), ('R', -1)):
            m.wheel('wheel_' + axle + side, x, s * track, radius, tire)


    if not kit.LOD:
        m.area(skin, "trim", x=(-3, -2.68), y=(.73, .75), z=(.48, 2.32))
        for s in (-1, 1):
            m.box(.874, s * 1.012, 1.045, .185, .047, .055, 'trim')
            for z in (.68, 1.86):
                m.box(-2.744, s * .77, z, .054, .14, .063, 'trim')
            m.box(-2.803, s * .56, .383, .036, .32, .042, 'light_rear')
        m.area(skin, 'trim', x=(-3, -2.68), y=(-.74, .74), z=(2.30, 2.322))
        m.box(-2.74, -.166, 1.01, .065, .21, .085, 'trim')
        m.box(-2.731, 0, 2.357, .038, .39, .049, 'light_rear')
        for z in (.58, .67, .76, .85):
            m.box(2.744, 0, z, .035, .977, .013, 'rim', 0)
        m.box(2.806, 0, .401, .024, .46, .122, 'rim', .007)
        for i in range(-3, 4):
            m.box(-.86, i * .192, 2.485, 3.13, .078, .032, 'paint', .009)
        for a, b in ((-2.49, -1.24), (-1.04, .45)):
            m.area(skin, 'paint', x=(a, b), y=(.87, 2), z=(1.32, 2.05), depth=.023)
        m.box(-.32, -.996, .267, 1.63, .18, .073, 'trim', .012)
        for y in (-.39, .39):
            # Windshield falls toward both the nose and the outer pillars.
            a, b = y - .23, y + .28
            m.rod((2.027, a, 1.424 - .025 * abs(a)),
                  (1.945, b, 1.541 - .025 * abs(b)), .015, 'trim')
