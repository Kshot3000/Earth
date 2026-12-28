"""Old Southport lighthouse, 1866: cream-brick tower on a low platform,
black gallery and lamp room, brick annex with a gable roof. 12 x 8 x 17 m.
Tower centre at x=-3; annex at x=1..5. X forward, Y left, Z up."""
import math


def r_at(z):
    # Tower radius: 2.20 at the foot narrowing evenly to 1.50 at z=13.
    return 2.20 - 0.70 * max(0.0, min(z, 13.0)) / 13.0


def build(m):
    # Low platform / hill base: x -6..6, y -4..4, top at z=0.5.
    m.box(0, 0, 0.25, 12.0, 8.0, 0.5, 'concrete', 0.03)

    cx = -3.0  # tower centre

    # Tapered cream-brick tower, sunk into the platform.
    m.lathe([(0.40, 2.22), (0.5, 2.20), (12.9, 1.51), (13.0, 1.50)],
            'cream_brick', (cx, 0, 0), (0, 0, 1), 36)

    # White corbel ring stepping out under the gallery.
    m.lathe([(12.55, 1.52), (12.72, 1.62), (12.82, 1.62), (12.98, 1.74),
             (13.06, 1.74)], 'white', (cx, 0, 0), (0, 0, 1), 36)

    # Black gallery deck, radius 1.95.
    m.lathe([(12.95, 0.0), (12.95, 1.95), (13.15, 1.95), (13.15, 0.0)],
            'trim', (cx, 0, 0), (0, 0, 1), 36)
    # Deck edge lip.
    m.lathe([(13.13, 1.93), (13.13, 2.00), (13.19, 2.00), (13.19, 1.93),
             (13.13, 1.93)], 'trim', (cx, 0, 0), (0, 0, 1), 36, caps=False)

    # Railing: posts and two rings at radius 1.88.
    for i in range(16):
        a = 2 * math.pi * i / 16
        x, y = cx + math.cos(a) * 1.88, math.sin(a) * 1.88
        m.rod((x, y, 13.15), (x, y, 13.85), 0.03, 'trim')
    for z in (13.42, 13.83):
        m.lathe([(z - .02, 1.86), (z - .02, 1.90), (z + .02, 1.90),
                 (z + .02, 1.86), (z - .02, 1.86)],
                'trim', (cx, 0, 0), (0, 0, 1), 36, caps=False)

    # Lamp room: ten-sided glass shell, black posts and rims, 13.15 to 14.90.
    m.lathe([(13.15, 1.05), (14.90, 1.05)], 'glass', (cx, 0, 0), (0, 0, 1), 10,
            caps=False)
    for i in range(10):
        a = 2 * math.pi * i / 10
        x, y = cx + math.cos(a) * 1.05, math.sin(a) * 1.05
        m.rod((x, y, 13.15), (x, y, 14.90), 0.06, 'trim')
    for z0, z1 in ((13.15, 13.32), (14.73, 14.90)):
        m.lathe([(z0, 1.01), (z0, 1.10), (z1, 1.10), (z1, 1.01), (z0, 1.01)],
                'trim', (cx, 0, 0), (0, 0, 1), 10, caps=False)
    m.ball(cx, 0, 14.0, 0.44, 0.44, 0.44, 'light_front')  # lamp inside

    # Black dome, ball and spike to z=17.
    m.lathe([(14.82, 1.14), (15.30, 1.02), (15.80, 0.74), (16.25, 0.40),
             (16.55, 0.16), (16.60, 0.0)], 'trim', (cx, 0, 0), (0, 0, 1), 28)
    m.ball(cx, 0, 16.62, 0.10, 0.10, 0.10, 'trim')
    m.rod((cx, 0, 16.60), (cx, 0, 17.0), 0.025, 'trim')

    # Round-arched windows up the tower, on all four faces.
    for z in (3.6, 6.6, 9.6):
        r = r_at(z) - .03
        for nx, ny in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            for w, h, out, mat in ((.74, .80, .06, 'white'), (.50, .62, .09, 'trim')):
                x, y = cx + nx * (r + out / 2), ny * (r + out / 2)
                m.box(x, y, z, out if nx else w, w if nx else out, h, mat, 0)
                m.lathe([(0, w / 2), (out, w / 2)], mat, (cx + nx * r, ny * r, z + h / 2), (nx, ny, 0), 20)
            m.box(cx + nx * (r + .06), ny * (r + .06), z - .44, .16 if nx else .9, .9 if nx else .16, .10, 'white', .01)

    # Tower door on the +X face, facing the passage.
    r = r_at(1.1)
    m.box(cx + r - .02, 0, 1.25, .08, 1.05, 1.65, 'white', .01)
    m.box(cx + r + .02, 0, 1.25, .05, .85, 1.50, 'trim', .01)
    m.box(cx + r + .06, 0, 0.55, .30, 1.05, .05, 'trim', .01)  # step

    # Covered passage from the tower to the annex: side walls + roof slab.
    m.box(-0.05, 0.85, 1.7, 2.2, 0.12, 2.4, 'cream_brick', 0.02)
    m.box(-0.05, -0.85, 1.7, 2.2, 0.12, 2.4, 'cream_brick', 0.02)
    m.both(lambda s: m.sheet([(-1.35, s * 1.05, 2.80), (1.1, s * 1.05, 2.80), (1.1, 0, 3.45), (-1.35, 0, 3.45)], .08, 'shingle'))
    m.box(-.05, .92, 1.75, .70, .06, 1.0, 'white', .008)                 # passage window
    m.box(-.05, .95, 1.75, .54, .04, .84, 'trim', .005)
    m.box(-1.05, 0, 0.55, 0.35, 1.9, 0.1, 'trim', 0.01)  # step

    # Brick annex, x 1..5, y -2.5..2.5, walls to z=3.2.
    m.box(3.0, 0, 1.8, 4.0, 5.0, 2.8, 'cream_brick', 0.03)
    # Gable triangles at the ends.
    m.sheet([(1.0, -2.5, 3.2), (1.0, 2.5, 3.2), (1.0, 0, 4.4)], .06, 'cream_brick')
    m.sheet([(5.0, -2.5, 3.2), (5.0, 2.5, 3.2), (5.0, 0, 4.4)], .06, 'cream_brick')
    # Gable roof slopes in 'shingle', ridge along X.
    m.sheet([(0.9, -2.75, 3.2), (5.1, -2.75, 3.2), (5.1, 0, 4.4),
             (0.9, 0, 4.4)], .08, 'shingle')
    m.sheet([(0.9, 2.75, 3.2), (5.1, 2.75, 3.2), (5.1, 0, 4.4),
             (0.9, 0, 4.4)], .08, 'shingle')
    m.box(3.0, 0, 4.42, 4.3, 0.09, 0.09, 'trim', 0.01)  # ridge cap

    # Annex door on the -X face (from the passage) and windows.
    m.box(0.98, 0, 1.7, 0.08, 0.95, 1.55, 'trim', 0.01)
    m.box(0.95, 0, 1.7, 0.05, 0.78, 1.42, 'trim', 0.01)
    for x in (2.0, 4.0):
        for s in (1, -1):
            m.box(x, s * 2.49, 2.1, 0.95, 0.06, 1.05, 'white', 0.008)
            m.box(x, s * 2.53, 2.1, 0.80, 0.04, 0.90, 'trim', 0.005)
    # Front door of the annex with a stone step, and a window on each side.
    m.box(5.02, 0, 1.55, .08, 1.16, 2.16, 'white', .01)
    m.box(5.06, 0, 1.50, .05, .94, 2.0, 'trim', .01)
    m.box(5.35, 0, .54, .60, 1.4, .12, 'concrete', .02)
    for y in (-1.6, 1.6):
        m.box(5.02, y, 2.05, .06, .85, 1.1, 'white', .008)
        m.box(5.05, y, 2.05, .05, .68, .92, 'trim', .005)
