"""Open runabout with a deep forefoot and single outboard."""
import kit


def build(m):
    kit.new_mat('paint', (.75, .81, .83), .23, .15)

    def section(x, w, keel, rail, floor):
        return x, [(0, keel), (.74*w, keel + .24), (.91*w, keel + .33),
                   (w, rail - .12), (w, rail - .05), (.98*w, rail),
                   (.85*w, rail), (.74*w, floor), (0, floor)]

    def stripe(i, j):
        return 'trim' if j == 3 else 'paint'

    m.loft([section(-2.36, 1.03, .02, 1.14, .53), section(-1.54, 1.15, 0, 1.2, .53),
            section(.51, 1.2, .03, 1.29, .54), section(1.28, 1.1, .17, 1.35, 1.17),
            section(2.25, .78, .46, 1.43, 1.34), section(2.95, .31, .87, 1.5, 1.43),
            section(3.19, .035, 1.08, 1.52, 1.48)], 'paint', mats=stripe, smooth=2)
    m.box(-2.23, 0, .837, .26, 1.8, .61, 'paint', .045)
    m.box(-1.77, 0, .68, .71, 1.71, .34, 'trim', .08)
    m.box(-2.06, 0, .956, .18, 1.69, .36, 'trim', .05)
    m.box(.802, 0, 1.1, .56, 1.86, .49, 'trim', .065)
    for s in (-1, 1):
        m.box(-.38, s * .48, .705, .29, .34, .4, 'paint')
        m.seat(-.36, s * .48, .96, .63)
        a, b = (1.04, s * .94, 1.32), (.678, s * .89, 2.06)
        c = (-.19, s * .974, 1.248)
        m.sheet([a, b, c], .027, 'glass')
        # Bridge the inset glazing to the gunwale, including on the light copy.
        m.sheet([a, (1.04, s*1.035, 1.32), (-.19, s*1.074, 1.248), c], .052, 'trim')
        m.rod(a, c, .028, 'trim')
        m.rod(a, b, .032, 'trim')
        m.rod(b, c, .028, 'trim')
    m.sheet([(1.04, -.94, 1.32), (1.04, .94, 1.32), (.678, .89, 2.06),
             (.678, -.89, 2.06)], .028, 'glass')
    m.rod((.678, -.9, 2.06), (.678, .9, 2.06), .035, 'trim')
    m.box(-2.52, 0, .878, .47, .4, .51, 'trim', .05)
    m.box(-2.8, 0, .59, .4, .22, .69, 'trim', .05, top=(1.4, 1.24))
    m.rod((-3.16, 0, .275), (-2.48, 0, .275), .091, 'trim', .045)
    m.limb([(-2.77, 0, .79, .21, .16), (-2.79, 0, 1, .34, .27),
            (-2.81, 0, 1.43, .39, .31), (-2.78, 0, 1.62, .35, .28),
            (-2.71, 0, 1.7, .24, .19)], 'trim', seg=14, smooth=0, power=3)
    if not kit.LOD:
        for s in (-1, 1):
            m.rod((-3.12, 0, .275), (-3.1, .15*s, .42 if s > 0 else .13),
                  .044, 'trim', .065)
            m.box(-2.81, s * .304, 1.395, .35, .02, .053, 'paint')
            m.rod((-2.335, s*.65, .63), (-2.59, s*.65, .94), .027, 'trim')
            m.box(-2.48, s * .649, .96, .34, .608, .092, 'paint')
        m.rod((.58, -.46, 1.23), (.29, -.46, 1.33), .048, 'paint')
        m.lathe([(-.018, .155), (-.018, .185), (.018, .185), (.018, .155)],
                'trim', (.29, -.46, 1.33), (-1, 0, .34), 24, caps=False)
        m.rod((.29, -.63, 1.33), (.29, -.29, 1.33), .017, 'paint')
        for s in (-1, 1):
            points = [(1.33, s*.98, 1.32), (2.18, s*.743, 1.39),
                      (2.89, s*.32, 1.46), (3.14, 0, 1.47)]
            rail = [(x, y, z + .22) for x, y, z in points]
            for a, b in zip(rail, rail[1:]):
                m.rod(a, b, .021, 'trim')
            for a, b in zip(points[:3], rail):
                m.rod(a, b, .017, 'trim')
        m.rod((3.14, 0, 1.45), (3.14, 0, 1.69), .017, 'trim')
        m.rod((1.04, 0, 1.318), (.678, 0, 2.06), .019, 'trim')
