"""Unmarked modular ambulance with rear double doors."""
import kit


def build(m):
    kit.new_mat('paint', (.88, .88, .84), .31, .14)
    axles, track, radius, tire = (2.47, -1.83), .936, .393, .247

    def cuts(x):
        return [(x, s * track, radius, .45, .68) for s in (-1, 1)]

    def section(x, w, belt, h):
        return x, [(0, .277), (w - .05, .277), (w, .39), (w, belt),
                   (w - .065, h - .12), (w - .17, h), (0, h + .021)]

    cab = m.loft([section(.49, 1.04, 1.22, 2.29), section(1.61, 1.04, 1.22, 2.28),
                  section(1.96, 1.04, 1.22, 2.1), section(2.55, 1.04, 1.13, 1.42),
                  section(3.11, 1.02, .95, 1.26), section(3.23, .91, .91, 1.19)],
                 'paint', smooth=0, cuts=cuts(axles[0]))
    m.area(cab, 'glass', x=(1.95, 2.51), y=(-.854, .854), z=(1.44, 2.09))
    m.area(cab, 'glass', x=(.78, 2.31), y=(.92, 2), z=(1.31, 2.04))
    m.area(cab, 'trim', x=(3.19, 4), y=(-.523, .523), z=(.55, 1.11))
    m.area(cab, 'light_front', x=(3.16, 4), y=(.59, .965), z=(.77, 1.027))
    m.area(cab, 'trim', x=(.51, 2.88), y=(.963, 2), z=(.98, 1.145))

    def module(x, w):
        return x, [(0, .31), (w, .31), (w, 2.6), (w - .08, 2.68), (0, 2.68)]

    box = m.loft([module(-3.19, 1.13), module(-3.13, 1.18), module(.52, 1.18)],
                 'paint', smooth=0, cuts=cuts(axles[1]))
    m.area(box, 'trim', z=(.98, 1.145))
    m.area(box, 'glass', x=(-4, -3.16), y=(.104, .623), z=(1.37, 2.12))
    m.area(box, 'light_rear', x=(-4, -3.16), y=(.88, 1.063), z=(.62, .944))
    m.box(-3.207, 0, .338, .204, 2.31, .144, 'trim')
    m.box(3.223, 0, .392, .156, 2.08, .233, 'trim')
    for s in (-1, 1):
        color = 'light_blue' if s == 1 else 'light_rear'
        for x in (-3, .33):
            m.box(x, s * .551, 2.73, .247, 1.073, .134, color, .025)
            m.box(x, s * 1.183, 2.394, .236, .052, .137, color)
        m.box(1.99, s * 1.066, 1.41, .088, .235, .067, 'trim')
        m.box(1.96, s * 1.167, 1.542, .13, .134, .336, 'trim', .03)
        m.seat(1.167, s * .49, .88)
    m.box(2.27, 0, 1.214, .53, 1.81, .229, 'trim')
    for axle, x in zip('FR', axles):
        for side, s in (('L', 1), ('R', -1)):
            m.wheel('wheel_' + axle + side, x, s * track, radius, tire)

    if not kit.LOD:
        for y in (-.744, 0, .744):
            m.area(box, 'trim', x=(-4, -3.16), y=(y - .012, y + .012),
                   z=(.46, 2.323), mirror=False)
        for z in (.46, 2.31):
            m.area(box, 'trim', x=(-4, -3.16), y=(-.75, .75), z=(z, z + .021))
        for x in (.702, 2.023):
            m.area(cab, 'trim', x=(x, x + .018), y=(.93, 2), z=(.396, 2.105))
        for a, b, low, high in ((-2.99, -2.43, .475, 2.19), (-2.34, -1.24, 1.27, 2.19),
                                (-1.15, -.49, .475, 2.19), (-.406, .393, .475, 2.19)):
            for x in (a, b):
                m.area(box, 'trim', x=(x, x + .017), y=(1.14, 2), z=(low, high))
            for z in (low, high):
                m.area(box, 'trim', x=(a, b + .017), y=(1.14, 2), z=(z, z + .017))
            m.both(lambda s: m.box(b - .123, s * 1.19, low + .193, .143, .047, .066, 'trim'))
        for s in (-1, 1):
            m.box(-3.201, s * .115, .845, .052, .126, .058, 'trim')
            m.box(.937, s * 1.043, 1.22, .167, .04, .046, 'trim')
            for z in (.67, 2.009):
                m.box(-3.196, s * .746, z, .05, .135, .067, 'rim')
        for i in range(6):
            m.box(3.234, 0, .601 + .088*i, .032, 1.022, .017, 'rim', 0)
        for s in (-1, 1):
            color = 'light_blue' if s > 0 else 'light_rear'
            m.box(3.25, s * .319, .835, .043, .196, .088, color)
            m.box(-3.2, s * .866, 2.464, .066, .38, .128, color)
            m.box(-3.201, s * .297, 2.463, .049, .239, .082, 'light_front')
            m.box(.541, s * .775, 2.475, .061, .37, .134, color)
            m.box(1.899, s * 1.167, 1.54, .02, .106, .289, 'glass')
        m.box(-1.28, 0, 2.729, 1.15, .873, .13, 'paint', .053)
        for i in range(7):
            m.box(-1.64 + .12*i, 0, 2.794, .055, .69, .012, 'trim', 0)
