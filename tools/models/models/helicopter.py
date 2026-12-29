"""Light utility helicopter with two independently animated hubs."""
import kit


def build(m):
    kit.new_mat('paint', (.82, .18, .035), .27, .21)

    def ring(x, w, z, h):
        return x, [(0, z - h), (.62*w, z - .9*h), (.93*w, z - .57*h),
                   (w, z), (.88*w, z + .6*h), (.55*w, z + .92*h), (0, z + h)]

    skin = m.loft([ring(-7.99, .09, 2.02, .09), ring(-6.88, .14, 1.96, .14),
                   ring(-2.1, .32, 1.65, .34), ring(-1.34, .53, 1.52, .59),
                   ring(-.36, .9, 1.45, .95), ring(.66, 1.02, 1.46, 1.06),
                   ring(1.84, .96, 1.42, 1), ring(2.66, .76, 1.32, .83),
                   ring(3.15, .38, 1.25, .46), ring(3.24, .08, 1.25, .12)], 'paint')
    for a, b in ((-.32, .8), (.9, 1.99)):
        m.area(skin, 'glass', x=(a, b), y=(.47, 2), z=(1.17, 2.23))
    m.area(skin, 'glass', x=(2.09, 4), y=(.045, 2), z=(.99, 2.34))
    m.area(skin, 'trim', x=(-1.5, 2.6), y=(.3, 2), z=(.94, .99))
    housing = m.loft([ring(-1.75, .22, 2.13, .18), ring(-.72, .59, 2.33, .36),
            ring(.32, .57, 2.46, .33), ring(1.14, .31, 2.36, .15)], 'paint')
    for s in (-1, 1):
        y = s * .99
        m.rod((-1.38, y, .061), (2.36, y, .061), .061, 'trim')
        m.rod((2.33, y, .061), (2.76, y, .24), .06, 'trim', .048)
        for x in (-.59, 1.84):
            m.rod((x, y, .07), (x + .1, s * .47, .84), .064, 'rim')
        m.seat(1.42, s * .4, .85)
        m.seat(.16, s * .4, .85)

    # Centre the cambered section's lateral bounds at each station.
    def fin(rows):
        offset = .62 * (1 - .55) / 2
        m.wing([(x, -offset * t, z, chord, t) for x, z, chord, t in rows],
               'paint', up=(0, 1, 0))

    fin([(-7.28, 1.18, .75, .075), (-7.05, 2, .99, .12),
         (-7.94, 3.08, .58, .07)])
    m.wing([(-5.75, -1.31, 1.96, .42, .07), (-5.53, 0, 1.88, .71, .12),
            (-5.75, 1.31, 1.96, .42, .07)], 'paint')

    m.rod((.32, 0, 2.55), (.32, 0, 3.13), .084, 'rim')
    m.part('rotor', (.32, 0, 3.09))
    m.lathe([(-.09, .18), (.055, .2), (.11, .1)], 'trim', (.32, 0, 3.09))
    for s in (-1, 1):
        m.rod((.32, s * .15, 2.85), (.32, s * .11, 3.06), .022, 'rim')
        m.wing([(.4, s * .1, 3.09, .16, .08), (.49, s * .67, 3.09, .34, .062),
                (.46, s * 4.84, 3.1, .31, .045), (.38, s * 5.1, 3.1, .22, .03)], 'trim')
    m.part('body')
    m.rod((-7.81, 0, 2.1), (-7.81, -.32, 2.1), .078, 'rim')
    m.part('tail_rotor', (-7.81, -.3, 2.1))
    m.rod((-7.81, -.25, 2.1), (-7.81, -.37, 2.1), .105, 'trim')
    for s in (-1, 1):
        m.wing([(-7.75, -.3, 2.1 + s * .05, .12, .04),
                (-7.73, -.3, 2.1 + s * .79, .16, .023)], 'trim', up=(0, 1, 0))
    m.part('body')

    for x in (-.4, .845, 2.04):
        m.area(skin, 'trim', x=(x, x + .022), y=(.58, 2), z=(.76, 2.24))
    for x in (-.22, 1.02):
        m.area(skin, 'rim', x=(x, x + .2), y=(.7, 2), z=(1.065, 1.104))
    for i in range(6):
        x = -.6 + i * .104
        m.area(housing, 'trim', x=(x, x + .06), y=(.4, 1), z=(2.42, 2.61))
    for s in (-1, 1):
        outlet = (-1.06, s * .32, 2.33)
        axis = (-1, s * .26, .12)
        m.lathe([(0, .16), (.62, .15), (.64, .13), (.49, .12)], 'rim', outlet, axis)
        m.lathe([(.55, .127), (.57, .126)], 'trim', outlet, axis)
    m.area(skin, 'light_front', x=(2.95, 4), y=(-.16, .16), z=(.84, .95))

    m.lathe([(0, .26), (.16, .19), (.21, .12)], 'trim', (.32, 0, 2.71))
    for s in (-1, 1):
        m.rod((-.55, s * .79, .35), (1.88, s * .79, .35), .034, 'rim')
    for x in (-6.55, -6.3):
        m.area(skin, 'trim', x=(x, x + .11))
