"""Wind Point lighthouse, Racine: white conical brick tower, low covered
way, and the keepers' house with a red roof and hipped dormers.
36 x 13 x 33.6 m. +X is east, to the lake; +Y is north. Tower centre at
x=14.5, y=-2; house x=-17.7..4.5, y=-6..6 (eaves to y=+-6.47).
Heights and diameters from the published sources named in the PR;
shapes and colours checked against the 2007 Commons photo: smooth white
house walls (no clapboard), red roof, red ventilator ball."""
import math

TX, TY = 14.5, -2.0          # tower centre
GALLERY = 28.5               # gallery deck top


def r_at(z):
    # Tower radius: 3.35 (6.7 across) at the ground, tapering evenly to
    # 1.95 (3.9 across) at the gallery.
    return 3.35 - 1.40 * max(0.0, min(z, GALLERY)) / GALLERY


def arched(m, x, y, z, nx, ny, w, h, frame='trim'):
    """Arched-top window proud of a wall facing (nx, ny): dark frame,
    glass set back inside it, stone sill below."""
    for ww, hh, out, mat in ((w + .18, h + .18, .05, frame), (w, h, .09, 'glass')):
        cx, cy = x + nx * out / 2, y + ny * out / 2
        m.box(cx, cy, z, out if nx else ww, ww if nx else out, hh, mat, 0)
        m.lathe([(0, ww / 2), (out, ww / 2)], mat,
                (x, y, z + hh / 2), (nx, ny, 0), 12)
    m.box(x + nx * .05, y + ny * .05, z - h / 2 - .10,
          .18 if nx else w + .3, w + .3 if nx else .18, .09, 'concrete', 0)


def build(m):
    # ================= tower =================
    # Stone plinth, radius 3.5 so the east edge reaches x=18.
    m.lathe([(0.0, 3.50), (0.55, 3.50), (0.65, 3.42), (1.05, 3.42)],
            'concrete', (TX, TY, 0), (0, 0, 1), 32)
    # White tapered shaft, sunk into the plinth.
    m.lathe([(0.4, r_at(0.4) + .02), (1.05, r_at(1.05)),
             (27.55, r_at(27.55)), (27.75, r_at(27.75))],
            'white', (TX, TY, 0), (0, 0, 1), 32)

    # Masonry brackets under the gallery, with a corbel ring behind them.
    m.lathe([(27.55, 2.02), (27.95, 2.30), (28.30, 2.42)],
            'white', (TX, TY, 0), (0, 0, 1), 32)
    for i in range(18):
        a = 2 * math.pi * i / 18
        nx, ny = math.cos(a), math.sin(a)
        # Stepped bracket: two boxes reaching further out as they rise.
        for z, reach in ((27.85, 2.28), (28.18, 2.52)):
            m.box(TX + nx * (reach - .18), TY + ny * (reach - .18), z,
                  .36, .22, .30, 'trim', 0)

    # Gallery deck, radius 2.65, top at 28.5, with a railing.
    m.lathe([(28.28, 0.0), (28.28, 2.65), (GALLERY, 2.65), (GALLERY, 0.0)],
            'trim', (TX, TY, 0), (0, 0, 1), 32)
    for i in range(20):
        a = 2 * math.pi * i / 20
        x, y = TX + math.cos(a) * 2.55, TY + math.sin(a) * 2.55
        m.rod((x, y, GALLERY), (x, y, GALLERY + .95), .025, 'trim')
    for z in (GALLERY + .48, GALLERY + .93):
        m.lathe([(z - .02, 2.53), (z - .02, 2.57), (z + .02, 2.57),
                 (z + .02, 2.53), (z - .02, 2.53)],
                'trim', (TX, TY, 0), (0, 0, 1), 32, caps=False)

    # Watch room: white cylinder inside the railing, cornice on top.
    m.lathe([(GALLERY - .05, 1.95), (30.25, 1.95)], 'white',
            (TX, TY, 0), (0, 0, 1), 36)
    m.lathe([(30.18, 1.95), (30.30, 2.08), (30.42, 2.08), (30.42, 1.30)],
            'trim', (TX, TY, 0), (0, 0, 1), 36)
    for nx, ny in ((1, 0), (0, 1), (0, -1)):
        arched(m, TX + nx * 1.93, TY + ny * 1.93, 29.45, nx, ny, .55, .85)

    # Lantern: ten-sided cast iron, 2.5 across, glass 30.42..32.05.
    m.lathe([(30.42, 1.25), (32.05, 1.25)], 'glass', (TX, TY, 0),
            (0, 0, 1), 10, caps=False)
    for i in range(10):
        a = 2 * math.pi * i / 10 + math.pi / 10
        x, y = TX + math.cos(a) * 1.25, TY + math.sin(a) * 1.25
        m.rod((x, y, 30.42), (x, y, 32.05), .055, 'trim')
    for z0, z1 in ((30.42, 30.62), (31.88, 32.05)):
        m.lathe([(z0, 1.20), (z0, 1.32), (z1, 1.32), (z1, 1.20), (z0, 1.20)],
                'trim', (TX, TY, 0), (0, 0, 1), 10, caps=False)
    m.ball(TX, TY, 31.25, .42, .42, .50, 'light_front')   # the lamp

    # Domed roof, rod and the red ventilator ball, top at 33.6.
    m.lathe([(31.98, 1.38), (32.45, 1.24), (32.85, .88), (33.12, .45),
             (33.22, .14), (33.24, 0.0)], 'trim', (TX, TY, 0), (0, 0, 1), 28)
    m.rod((TX, TY, 33.10), (TX, TY, 33.42), .035, 'trim')
    m.ball(TX, TY, 33.38, .22, .22, .22, 'red')

    # Arched stair windows up the shaft, turning as they climb, plus a
    # small one just under the brackets.
    for z, a in ((5.5, -math.pi / 2), (12.5, 0.0), (19.5, math.pi / 2),
                 (25.8, -math.pi / 2)):
        nx, ny = round(math.cos(a)), round(math.sin(a))
        r = r_at(z) - .04
        arched(m, TX + nx * r, TY + ny * r, z, nx, ny, .60, 1.05)

    # Tower door on the west face, opening into the covered way.
    r = r_at(1.2)
    m.box(TX - r + .01, TY, 1.25, .10, 1.10, 2.30, 'trim', 0)
    m.box(TX - r - .03, TY, 1.22, .06, .92, 2.14, 'glass', 0)

    # ================= covered way =================
    # From the house east wall (x=4.5) to the tower, 6.7 long, centred
    # on the tower's y. White walls, red gable roof.
    m.box(7.85, TY, .25, 6.9, 2.7, .5, 'concrete', 0)          # base
    for s in (1, -1):
        m.box(7.85, TY + s * 1.18, 1.55, 6.9, .16, 2.7, 'white', 0)
        m.sheet([(4.35, TY + s * 1.45, 2.85), (11.35, TY + s * 1.45, 2.85),
                 (11.35, TY, 3.85), (4.35, TY, 3.85)], .09, 'red')
        for x in (6.2, 9.3):
            arched(m, x, TY + s * 1.24, 1.75, 0, s, .55, .95)
    m.sheet([(4.42, TY - 1.26, 2.85), (4.42, TY + 1.26, 2.85),
             (4.42, TY, 3.80)], .08, 'white')

    # ================= keepers' house =================
    # x -17.7..4.5, y -6..6. Stone foundation, white walls to z=5.6,
    # red gable roof, ridge along X at z=9.3, eaves to y=+-6.47.
    m.box(-6.6, 0, .35, 22.35, 12.15, .7, 'concrete', 0)       # foundation
    m.box(-6.6, 0, 3.1, 22.2, 12.0, 5.0, 'white', 0)           # walls .6..5.6
    for x in (-17.7, 4.5):                                     # gable ends
        m.sheet([(x, -6.0, 5.55), (x, 6.0, 5.55), (x, 0, 9.25)],
                .10, 'white')
    for s in (1, -1):                                          # roof slopes
        m.sheet([(-17.95, s * 6.47, 5.45), (4.75, s * 6.47, 5.45),
                 (4.75, 0, 9.3), (-17.95, 0, 9.3)], .10, 'red')
    m.box(-6.6, 0, 9.32, 22.7, .16, .12, 'trim', 0)            # ridge cap

    # Brick chimneys on the ridge.
    for x in (-13.5, -2.5):
        m.box(x, 0, 9.75, .95, .95, 1.9, 'brick', 0)
        m.box(x, 0, 10.72, 1.15, 1.15, .14, 'concrete', 0)

    # Hipped dormers, three to a slope: white cheeks, red hip roof.
    for s in (1, -1):
        for x in (-14.5, -7.5, -.5):
            m.box(x, s * 4.55, 6.55, 2.3, 2.6, 2.3, 'white', 0)
            # Hip roof: two slopes and a front triangle.
            m.sheet([(x - 1.35, s * 5.95, 7.62), (x + 1.35, s * 5.95, 7.62),
                     (x + .75, s * 3.55, 8.55), (x - .75, s * 3.55, 8.55)],
                    .08, 'red')
            for e in (1, -1):
                m.sheet([(x + e * 1.35, s * 5.95, 7.62),
                         (x + e * 1.20, s * 3.35, 7.62),
                         (x + e * .75, s * 3.55, 8.55)], .08, 'red')
            arched(m, x - .48, s * 5.83, 6.75, 0, s, .62, 1.15)
            arched(m, x + .48, s * 5.83, 6.75, 0, s, .62, 1.15)

    # Ground-floor arched windows along both long sides, varied spacing.
    for s in (1, -1):
        for x in (-16.2, -13.4, -10.6, -7.6, -4.8, -1.8, 1.4):
            arched(m, x, s * 5.98, 2.9, 0, s, .85, 1.9)
        for x in (-14.8, -9.0, -3.2, 2.8):                     # small cellar lights
            m.box(x, s * 6.06, .38, .8, .08, .45, 'trim', 0)
    # Gable-end windows.
    for nx, x in ((1, 4.48), (-1, -17.68)):
        for y in (-3.4, 3.4):
            arched(m, x, y, 2.9, nx, 0, .85, 1.9)
        arched(m, x, 0, 6.9, nx, 0, .70, 1.25)

    # South door with a small gabled porch, and steps.
    m.box(-6.1, -6.02, 1.85, 1.15, .10, 2.45, 'trim', 0)
    m.box(-6.1, -6.08, 1.82, .95, .06, 2.28, 'glass', 0)
    for e in (1, -1):
        m.rod((-6.1 + e * .95, -6.47, .1), (-6.1 + e * .95, -6.47, 3.05),
              .06, 'white')
        m.sheet([(-6.1 + e * 1.25, -6.47, 3.0), (-6.1 + e * 1.25, -5.95, 3.0),
                 (-6.1, -5.95, 3.75), (-6.1, -6.47, 3.75)], .07, 'red')
    m.box(-6.1, -6.25, .18, 1.7, .5, .36, 'concrete', 0)
    # East door into the covered way.
    m.box(4.52, TY, 1.75, .10, 1.05, 2.3, 'trim', 0)
    m.box(4.58, TY, 1.72, .06, .88, 2.14, 'glass', 0)
