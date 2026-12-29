"""Unmarked narrow-body twinjet with swept wings and deployed landing gear."""
import math
import kit


def build(m):
    kit.new_mat('paint', (.84, .86, .88), .31, .12)

    def station(x, z, w, h):
        return x, [(w * math.sin(i * math.pi / 10), z - h * math.cos(i * math.pi / 10))
                   for i in range(11)]

    skin = m.loft([station(-19.6, 5.43, .14, .16), station(-18.4, 5.36, .59, .62),
                   station(-15.3, 4.94, 1.29, 1.32), station(-11.2, 4.45, 1.91, 1.94),
                   station(-8, 4.4, 1.98, 2.02), station(10, 4.4, 1.98, 2.02),
                   station(14, 4.37, 1.94, 1.98), station(16, 4.26, 1.72, 1.83),
                   station(17.47, 4.02, 1.29, 1.24), station(18.95, 3.87, .82, .74),
                   station(19.65, 3.86, .32, .29), station(19.77, 3.86, .04, .04)], 'paint')
    for i in range(42):
        x = -12.62 + i * .64
        if i not in (17, 18, 21, 22):
            m.area(skin, 'glass', x=(x, x + .325), y=(1.45, 3), z=(4.66, 5.12))
    for a, b in ((15.94, 16.62), (16.72, 17.35), (17.44, 18.25)):
        m.area(skin, 'glass', x=(a, b), y=(.075, 2), z=(4.76, 5.39))


    # Centre the cambered section's lateral bounds at each station.
    def fin(rows):
        offset = .62 * (1 - .55) / 2
        m.wing([(x, -offset * t, z, chord, t) for x, z, chord, t in rows],
               'paint', up=(0, 1, 0))

    fin([(-11.62, 5.62, 6.82, .64), (-14.3, 7.26, 4.11, .53),
         (-17.41, 12.29, 2.13, .19), (-17.73, 12.5, 1.76, .13)])

    def gear(x, y, r, top):
        m.rod((x, y - .25, r), (x, y + .25, r), .16, "rim")
        m.rod((x, y, r), (x, y, top), .13, 'rim')
        m.rod((x, y, r + .27), (x + 1.02, y, top), .075, 'rim')
        for s in (-1, 1):
            c = (x, y + s * .21, r)
            m.lathe([(-.18, .62*r), (-.17, .87*r), (-.11, r), (.11, r),
                     (.17, .87*r), (.18, .62*r)], 'tire', c, (0, 1, 0), 20)
            m.rod(c, (x, y + s * .405, r), .54*r, 'rim', seg=16)

    gear(15.35, 0, .39, 2.93)
    for s in (-1, 1):
        m.wing([(4.61, s * 1.1, 3.29, 8.93, 1.1), (1.88, s * 6.3, 3.64, 5.86, .68),
                (-3.69, s * 17.15, 4.92, 1.81, .19), (-4.26, s * 17.63, 5.31, 1.34, .13),
                (-5.3, s * 17.9, 6.94, .64, .08)], 'paint')
        m.wing([(-13.26, s * .4, 5.1, 5.32, .47), (-17.03, s * 6.64, 6.14, 1.63, .16),
                (-17.31, s * 6.91, 6.2, 1.31, .11)], 'paint')
        gear(-2.24, s * 3.88, .59, 3.53)
        # Streamlined flap-track fairings below the trailing edge.
        for span, trailing, height in ((4.7, -4.08, 3.55), (8.2, -4.25, 3.86),
                                      (11.6, -4.72, 4.27), (14.3, -5.09, 4.58)):
            m.lathe([(-.81, .018), (-.36, .12), (.45, .15), (1.4, .03)],
                    'paint', (trailing, s * span, height - .09), (1, 0, 0), 12)

        # Pylon and bypass duct, with a recessed fan face.
        y = s * 5.63
        m.wing([(4.82, y, 2.36, 4.2, .56), (3.1, y, 3.39, 3.68, .43),
                (1.42, y, 3.78, 2.16, .31)], 'paint', up=(0, 1, 0))
        center = (3.23, y, 1.88)
        axis = (1, 0, 0)
        m.lathe([(-2, .91), (-1.14, 1.23), (.48, 1.36), (1.54, 1.32),
                 (1.81, 1.22), (1.82, 1.1), (1.2, 1.07)], 'paint', center, axis, 32, caps=False)
        m.lathe([(-2.46, .59), (-1.89, .91), (1.24, 1.09)], 'trim', center, axis, 32)
        m.lathe([(1.22, .26), (1.56, .14), (1.63, 0)], 'rim', center, axis, 16)
        for i in range(18):
            a = i * math.pi / 9

            def blade(r, offset):
                return 4.49, y + r * math.cos(a + offset), 1.88 + r * math.sin(a + offset)

            m.sheet([blade(.2, 0), blade(1.055, .22), blade(1.055, .34),
                     blade(.2, .25)], .035, 'rim')
        m.lathe([(1.68, 1.28), (1.82, 1.23), (1.84, 1.1),
                 (1.68, 1.08)], 'rim', center, axis, 32, caps=False)

    # End doors and paired overwing emergency exits.
    for x, width, bottom in ((-13.45, .89, 3.62), (-1.03, .73, 4.1),
                             (1.53, .73, 4.1), (14.64, .89, 3.62)):
        for s in (-1, 1):
            edge = x + s * width / 2
            m.area(skin, 'trim', x=(edge - .018, edge + .018), y=(1.05, 3), z=(bottom, 5.62))
        for z in (bottom, 5.62):
            m.area(skin, 'trim', x=(x - width / 2, x + width / 2), y=(1.05, 3), z=(z - .018, z + .018))
        m.area(skin, 'glass', x=(x - .12, x + .12), y=(1.05, 3), z=(4.75, 5.05))

    m.lathe([(0, .145), (.16, .12)], 'trim', (-19.55, 0, 5.43), (-1, 0, 0))
    fin([(3.18, 6.32, .53, .064), (2.91, 6.86, .16, .038)])
