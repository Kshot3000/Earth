"""Two-tone patrol car based on the Earth sedan."""
import kit


def body(x, w, zb, belt, top):
    # Half of a cross-section: floor, sill, side, shoulder line, bonnet or deck. w = half width.
    return (x, [(0, zb), (w * .86, zb), (w * .97, zb + .10), (w, zb + (belt - zb) * .55), (w * .985, belt - .05), (w * .93, belt), (w * .60, top), (0, top + .015)])


def cabin(x, w0, z0, w1, z1):
    # Half of the glasshouse: w0,z0 at the bottom of the glass, w1,z1 at the edge of the roof.
    return (x, [(0, z0 - .06), (w0, z0 - .06), (w0, z0), (w1 + .03, z1 - .05), (w1 - .04, z1), (0, z1 + .025)])


def build(m):
    kit.new_mat("paint", (.84, .84, .82), .28, .18)
    F, B, R = 1.42, -1.40, .335          # front axle, back axle, wheel radius
    wells = [(x, y, R + .01, R + .055, .56) for x in (F, B) for y in (.82, -.82)]
    skin = m.loft([body(-2.42, .70, .38, .82, .86), body(-2.36, .82, .27, .92, .98), body(-2.0, .90, .20, .95, 1.02), body(-1.2, .915, .17, .95, 1.0), body(0, .915, .17, .93, .96),
            body(1.0, .915, .17, .91, .96), body(1.7, .90, .18, .83, .89), body(2.2, .83, .20, .72, .77), body(2.38, .70, .24, .64, .67), body(2.42, .60, .30, .58, .60)], 'trim', cuts=wells + [(-.02, 0, .85, 1.95, 1.42, .86)])
    # Strips between the stations: 0 back window, 1 back pillar, 2 back door glass, 3 middle pillar, 4 front door glass, 5 front pillar, 6 windscreen.
    st = [cabin(-1.95, .70, 1.00, .66, 1.03), cabin(-1.22, .80, .96, .60, 1.36), cabin(-1.02, .81, .95, .60, 1.40), cabin(-.20, .82, .94, .61, 1.425), cabin(-.10, .82, .94, .61, 1.425),
          cabin(.50, .81, .93, .60, 1.38), cabin(.60, .81, .93, .59, 1.35), cabin(1.28, .74, .92, .66, .95)]

    def strips(i, j):
        if j == 0:
            return 'none'                     # open below, so that you look into the car
        if j == 2:
            if i == 3:
                return 'trim'
            return 'glass' if i in (2, 4) else 'paint'
        if j in (3, 4):
            return 'glass' if i in (0, 6) else 'paint'
    m.loft(st, 'paint', smooth=2, mats=strips)
    m.area(skin, "paint", x=(-1.02, .97), y=(.68, 1), z=(.27, .93))
    # Lamps, grille and gaps are areas of the skin, so they follow its curve.
    m.area(skin, 'light_front', x=(2.02, 2.6), y=(.42, .95), z=(.60, .70), depth=.006)
    m.area(skin, 'light_rear', x=(-2.6, -2.16), y=(.38, .95), z=(.74, .86), depth=.006)
    m.area(skin, 'trim', x=(2.2, 2.6), y=(-.40, .40), z=(.50, .63), depth=.025)          # grille
    m.area(skin, 'trim', x=(2.1, 2.6), y=(-.62, .62), z=(.29, .40), depth=.03)           # lower intake
    m.area(skin, 'trim', x=(-2.6, -2.2), y=(-.62, .62), z=(.27, .38), depth=.01)         # back bumper
    for x in (.96, -.13, -1.02):                                                         # door gaps
        m.area(skin, 'trim', x=(x, x + .012), y=(.6, 1), z=(.27, .925), depth=.012)
    m.area(skin, 'trim', x=(-1.0, .97), y=(.6, 1), z=(.262, .274), depth=.012)
    for z in (.535, .565, .595):
        m.box(2.375, 0, z, .03, .78, .010, 'rim', .002)
    m.box(-2.42, 0, .62, .03, .32, .15, 'rim', .005)                                     # number plate

    def side(s):
        m.box(.66, s * .97, 1.00, .15, .20, .12, 'trim', .04, top=(.8, .9))             # mirror
        m.box(.585, s * .975, 1.00, .015, .15, .085, 'glass', .003)
        m.box(.67, s * .87, .95, .07, .12, .035, 'trim', .01)
        for x in (-.02, -.94):                                                           # door handles
            m.box(x, s * .910, .80, .17, .031, .025, 'rim', .008)
        m.box(-2.40, s * .50, .29, .10, .12, .05, 'rim', .01)                            # exhaust
        m.seat(.15, s * .36, .62)
    m.both(side)
    m.seat(-.72, 0, .62, 1.2)
    m.box(.78, 0, .80, .30, 1.40, .18, 'trim', .04)                                      # dashboard
    m.lathe([(-.012, .17), (-.012, .19), (.012, .19), (.012, .17)], 'trim', (.52, .36, .88), (-.9, 0, .45), 18)
    m.wheel('wheel_FL', F, .80, R, .215)
    m.wheel('wheel_FR', F, -.80, R, .215)
    m.wheel('wheel_RL', B, .80, R, .215)
    m.wheel('wheel_RR', B, -.80, R, .215)


    # Bridge mounts place the lens modules above the crown.
    for s in (-1, 1):
        m.box(.04, s * .47, 1.46, .19, .1, .1, 'trim', .012)
        m.box(.04, s * .34, 1.563, .235, .59, .092,
              'light_blue' if s > 0 else 'light_rear', .026)
        m.box(2.47, s * .34, .541, .13, .064, .55, 'trim', .018)
        m.box(2.38, s * .34, .44, .25, .065, .105, 'trim', .01)
    m.box(.04, 0, 1.506, .26, 1.30, .04, 'trim', .015)
    m.box(.04, 0, 1.564, .21, .1, .08, 'rim', .01)
    for z in (.36, .73):
        m.rod((2.48, -.34, z), (2.48, .34, z), .029, 'trim')
    if not kit.LOD:
        for s in (-1, 1):
            for y in (.22, .44):
                m.box(.04, s * y, 1.563, .242, .017, .098, 'trim', .005)
            m.box(.04, s * .63, 1.563, .223, .027, .09, 'trim', .007)
        m.rod((.72, .78, .98), (.71, .89, 1.14), .024, 'trim')
        m.lathe([(-.08, .024), (-.03, .081), (.035, .083)], 'trim',
                (.71, .89, 1.14), (1, 0, 0), 16)
        m.rod((.74, .89, 1.14), (.753, .89, 1.14), .07, 'rim', seg=16)
        for s in (-1, 1):
            color = 'light_blue' if s > 0 else 'light_rear'
            m.box(2.404, s * .17, .565, .081, .155, .046, color, .007)
            m.box(-2.08, s * .47, 1.025, .13, .21, .087, 'trim', .015)
            m.box(-2.146, s * .47, 1.035, .02, .17, .047, color, .006)
        m.box(-1.26, 0, 1.37, .13, .09, .11, 'trim', .015)
        m.rod((-1.26, 0, 1.413), (-1.34, 0, 1.607), .012, 'trim', .007)
