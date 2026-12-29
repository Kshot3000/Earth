"""Tennis net: two dark posts, a white top band that sags 15 cm
in the middle in six pieces, and a net of thin dark cords below it.

The band top follows z = 1.07 - 0.15 * (1 - (y / 6.36) ** 2), so the
ends are 1.07 high and the middle is 0.92. The net bottom cord is
straight at z = 0.07, as on a real net. The net cords are 8.4 mm
`rod`s (8 triangles each) rather than flat sheets, so the mesh can
be ~35 cm squares and still fit in 488 triangles, two materials:
'trim' and 'white'.
"""

HALF = 6.36          # post centres at y = +/-HALF; outer edge +/-6.40
TOP = 1.07
SAG = 0.15


def top_z(y):
    return TOP - SAG * (1 - (y / HALF) ** 2)


def build(m):
    # Posts, r .04, ground to 1.07, with a square foot plate each.
    for y in (-HALF, HALF):
        m.box(0, y, .015, .10, .10, .03, 'trim', 0)
        m.lathe([(0, .04), (TOP, .04)], 'trim', (0, y, 0), seg=8, caps=False)

    # Top band: six pieces, .06 high, .02 thick in X, following the sag.
    for i in range(6):
        y0 = -HALF + i * 2.12
        y1 = y0 + 2.12
        m.sheet([(0, y0, top_z(y0) - .06), (0, y1, top_z(y1) - .06),
                 (0, y1, top_z(y1)), (0, y0, top_z(y0))], .02, 'white')

    # Net uprights every 12.72 / 36 m, from the bottom cord up into
    # the underside of the band. The two at the post centres would
    # hide behind the posts. A seg-3 rod costs 8 triangles, not 6.
    for k in range(1, 36):
        y = -HALF + k * (2 * HALF / 36)
        m.rod((0, y, .07), (0, y, top_z(y) - .05), .0042, 'trim', seg=3)

    # Net horizontals at fixed heights, and the straight bottom cord.
    for z in (.12, .24, .36, .48, .60, .72, .84):
        m.rod((0, -HALF, z), (0, HALF, z), .0042, 'trim', seg=3)
    m.rod((0, -HALF, .07), (0, HALF, .07), .005, 'trim', seg=3)

    # White centre strap, .07 wide, from the bottom through the band.
    m.sheet([(0, -.035, .07), (0, .035, .07), (0, .035, .93), (0, -.035, .93)],
            .008, 'white')
