"""Red pier lighthouse: tapered round tower on a concrete base, gallery,
ten-sided lamp room, cone roof. 4 x 4 x 15 m."""


def r_at(z):
    # Tower radius: 1.60 at z=1 narrowing evenly to 1.05 at z=12.
    return 1.60 - 0.55 * (z - 1.0) / 11.0


def build(m):
    # Concrete base, 4 x 4 x 1.
    m.box(0, 0, 0.5, 4.0, 4.0, 1.0, 'concrete', 0.02)

    # Tapered round tower, bright red, sunk 10 cm into the base.
    m.lathe([(0.90, 1.61), (1.0, 1.60), (11.9, 1.06), (12.0, 1.05)],
            'red', (0, 0, 0), (0, 0, 1), 28)

    # Thin horizontal seams every 2 m: closed rectangular bands, proud of the skin.
    for z in (2.0, 4.0, 6.0, 8.0, 10.0):
        r = r_at(z)
        m.lathe([(z - .02, r - .02), (z - .02, r + .02), (z + .02, r + .02),
                 (z + .02, r - .02), (z - .02, r - .02)],
                'trim', (0, 0, 0), (0, 0, 1), 28, caps=False)

    # Gallery platform at z=12, radius 1.65.
    m.lathe([(11.95, 0.0), (11.95, 1.65), (12.12, 1.65), (12.12, 0.0)],
            'red', (0, 0, 0), (0, 0, 1), 28)
    # Thin red rim above the deck edge.
    m.lathe([(12.12, 1.60), (12.12, 1.68), (12.16, 1.68), (12.16, 1.60),
             (12.12, 1.60)], 'trim', (0, 0, 0), (0, 0, 1), 28, caps=False)

    # Railing: posts and two thin lathe rings at radius 1.58.
    import math
    for i in range(12):
        a = 2 * math.pi * i / 12
        x, y = math.cos(a) * 1.58, math.sin(a) * 1.58
        m.rod((x, y, 12.16), (x, y, 12.78), .022, 'trim')
    for z in (12.44, 12.76):
        m.lathe([(z - .015, 1.565), (z - .015, 1.595), (z + .015, 1.595),
                 (z + .015, 1.565), (z - .015, 1.565)],
                'trim', (0, 0, 0), (0, 0, 1), 28, caps=False)

    # Lamp room: ten-sided glass shell, red posts at the corners, red rims.
    m.lathe([(12.16, 0.95), (13.75, 0.95)], 'glass', (0, 0, 0), (0, 0, 1), 10, caps=False)
    for i in range(10):
        a = 2 * math.pi * i / 10
        x, y = math.cos(a) * 0.95, math.sin(a) * 0.95
        m.rod((x, y, 12.16), (x, y, 13.75), .055, 'red')
    for z0, z1 in ((12.16, 12.32), (13.59, 13.75)):
        m.lathe([(z0, .92), (z0, 1.00), (z1, 1.00), (z1, .92), (z0, .92)],
                'red', (0, 0, 0), (0, 0, 1), 10, caps=False)
    m.ball(0, 0, 12.95, .44, .44, .44, 'light_front')   # lamp inside, seen through glass

    # Cone roof, ball and spike to z=15: steep cone, dark ball/spike for contrast.
    m.lathe([(13.62, 1.04), (14.72, .10), (14.76, 0.0)], 'red', (0, 0, 0), (0, 0, 1), 24)
    m.ball(0, 0, 14.74, .09, .09, .09, 'trim')
    m.rod((0, 0, 14.68), (0, 0, 15.0), .03, 'trim')

    # Door with frame on the front (+X), and three dark windows above it.
    m.box(1.56, 0, 1.75, .08, .86, 1.66, 'rim', .01)          # frame
    m.box(1.60, 0, 1.75, .04, .70, 1.50, 'trim', .01)         # door
    m.box(1.60, 0, 1.02, .25, .90, .05, 'concrete', .01)      # step
    for z in (5.0, 7.0, 9.0):
        r = r_at(z)
        m.box(r - .02, 0, z, .05, .50, .56, 'rim', .008)      # frame
        m.box(r + .015, 0, z, .04, .38, .44, 'trim', .005)   # dark window
