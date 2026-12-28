"""Long-bonnet sleeper tractor with tandem drives and an exposed fifth wheel."""
import kit


def build(m):
    kit.new_mat('paint', (.045, .15, .34), .25, .43)
    axles = (2.59, -1.74, -2.95)
    track, radius, tire = 1.018, .51, .324

    def cab(x, w, z):
        return x, [(0, .95), (w - .05, .95), (w, 1.24), (w, 1.92),
                   (w - .06, z - .14), (w - .17, z), (0, z + .025)]

    body = m.loft([cab(-1.06, 1.06, 3.56), cab(-.95, 1.12, 3.73),
                   cab(-.36, 1.12, 3.77), cab(.12, 1.1, 3.48),
                   cab(.38, 1.04, 3.04), cab(1.28, 1.04, 2.97),
                   cab(1.53, 1.01, 2.09)], 'paint', smooth=0)
    m.area(body, 'glass', x=(1.32, 1.52), y=(.028, .86), z=(2.14, 2.78))
    m.area(body, 'glass', x=(.46, 1.29), y=(.94, 2), z=(2, 2.76))
    m.area(body, 'glass', x=(-.81, -.26), y=(1, 2), z=(2.41, 2.79))

    def nose(x, w, z):
        return x, [(0, .54), (w, .54), (w, 1.06), (w - .13, 1.22),
                   (.71, 1.23), (.65, z - .07), (.56, z), (0, z + .03)]

    cuts = [(axles[0], s * track, radius, .565, .78) for s in (-1, 1)]
    hood = m.loft([nose(1.49, 1.18, 1.95), nose(2.59, 1.22, 1.9),
                   nose(3.38, 1.18, 1.81), nose(3.53, 1.08, 1.77)],
                  'paint', cuts=cuts, smooth=0)
    m.area(hood, 'trim', x=(3.48, 4), y=(-.57, .57), z=(.64, 1.73))
    m.area(hood, 'light_front', x=(3.48, 4), y=(.74, 1.035), z=(.82, 1.025))
    m.box(3.51, 0, .485, .19, 2.45, .325, 'rim', .036)
    m.box(-.08, 0, .81, 6.96, 1.03, .34, 'trim', .02)
    m.box(-3.503, 0, .765, .18, 1.36, .31, 'trim', .015)
    for s in (-1, 1):
        m.box(-3.591, s * .49, .78, .05, .25, .119, 'light_rear', .01)
        m.rod((-.99, s * .82, .665), (.39, s * .82, .665), .327, 'rim', seg=20)
        m.box(.958, s * .82, .69, 1.08, .605, .59, 'trim', .04)
        m.rod((.195, s * 1.138, .85), (.195, s * 1.138, 3.78), .09, 'rim', seg=14)
        m.box(1.19, s * 1.09, 2.32, .08, .31, .052, 'trim')
        m.box(1.17, s * 1.218, 2.34, .107, .144, .418, 'rim', .025)
    for x in axles:
        m.rod((x, -1, radius), (x, 1, radius), .13, 'trim')
    m.box(-2.34, 0, 1.032, 1.42, .92, .14, 'rim', .02)
    for axle, x in zip(('F', 'R', 'R2'), axles):
        for side, s in (('L', 1), ('R', -1)):
            name = 'wheel_' + axle[0] + side + axle[1:]
            m.wheel(name, x, s * track, radius, tire)
            if axle != 'F' and not kit.LOD:
                m.part(name)
                m.lathe([(-.15, .44), (-.11, .51), (.11, .51), (.15, .44)],
                        'tire', (x, s * .69, radius), (0, 1, 0), 24)
                m.part('body')


    # Plate flares open toward the rear to guide the trailer kingpin.
    outline = [(-.62, .5), (-.62, .31), (.01, .073), (.08, 0),
               (.01, -.073), (-.62, -.31), (-.62, -.5), (.22, -.5),
               (.46, -.34), (.53, 0), (.46, .34), (.22, .5)]
    m.sheet([(x - 2.34, y, 1.165) for x, y in outline], .16, 'trim')
    if not kit.LOD:
        for i in range(-7, 8):
            m.box(3.54, i * .071, 1.185, .045, .019, 1.055, 'rim', 0)
        for s in (-1, 1):
            m.box(3.535, s * .578, 1.185, .068, .056, 1.143, 'rim')
            m.box(3.535, 0, 1.185 + s * .551, .07, 1.16, .046, 'rim')
            for x in (-.78, .014):
                m.rod((x, s * .82, .665), (x + .063, s * .82, .665), .34, 'trim', seg=20)
            for z in (.415, .684, .955):
                m.box(.95, s * 1.115, z, .965, .19, .05, 'rim')
            m.rod((.195, s * 1.138, 3.77), (.195, s * 1.138, 3.785), .075, 'trim')
            m.box(1.118, s * 1.218, 2.34, .016, .119, .387, 'glass')
            m.seat(.78, s * .54, 1.55)
            m.box(-3.52, s * .852, .52, .057, .69, .82, 'trim', .008)
            m.box(-3.511, s * .852, .921, .105, .75, .076, 'rim')
            m.box(.564, s * 1.045, 1.867, .18, .048, .054, 'rim')
            m.box(.2, s * 1.104, 2.75, .19, .179, .06, 'rim')
        for x in (.385, 1.367):
            m.area(body, 'trim', x=(x, x + .017), y=(.93, 2), z=(1.21, 2.82))
        m.area(body, 'trim', x=(.385, 1.38), y=(.93, 2), z=(1.21, 1.229))
        m.box(1.366, 0, 2.868, .239, 1.88, .117, 'paint', .031)
        for y in (-.79, -.24, 0, .24, .79):
            m.box(1.48, y, 2.87, .035, .099, .049, 'light_front', .012)
