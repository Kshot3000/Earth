"""Octagonal STOP sign facing backward (-X), on a steel post.
Front (-X face) is 'red' with a 'white' rim and white letters; the back
and the edge are 'steel'. S is at the +Y end, read from -X looking to +X."""

import math


def octagon(x, half_flat, zc):
    """Eight (x, y, z) points, flat side on top, across flats = 2*half_flat."""
    hs = half_flat * math.tan(math.radians(22.5))  # half the flat side
    d = 2 * hs                                     # diagonal side length
    return [(x, y, zc + dz) for y, dz in (
        (-hs, half_flat), (hs, half_flat),
        (half_flat, half_flat - d), (half_flat, -hs),
        (hs, -half_flat), (-hs, -half_flat),
        (-half_flat, -hs), (-half_flat, half_flat - d))]


def build(m):
    # Post: flat bar .06 (X) x .04 (Y), z 0 to 2.9, at the origin. Its front
    # face (-.03) just overlaps the sign back (-.029).
    m.box(0, 0, 1.45, .06, .04, 2.9, 'steel', 0)

    # Sign, middle (-.035, 0, 2.55), .76 across the flats, .012 thick.
    # Steel backing (back + edge), white rim plate .004 proud of it, then
    # the red field inset .02 on every side, .003 proud of the rim.
    m.sheet(octagon(-.035, .38, 2.55), .012, 'steel')
    m.sheet(octagon(-.0435, .38, 2.55), .005, 'white')
    m.sheet(octagon(-.046, .355, 2.55), .003, 'red')

    # Two bolts through the sign into the post: shaft plus a hex head
    # proud of the red front (front face at -.0475, head to -.055).
    for y in (.26, -.26):
        m.rod((-.045, y, 2.55), (0, y, 2.55), .009, 'steel', seg=8)
        m.lathe([(0, .02), (.01, .02)], 'steel', (-.045, y, 2.55), (-1, 0, 0), seg=6)

    # STOP in white thin boxes, .25 high, on the front face. Screen
    # coordinates: h grows to the viewer's right (-Y world), v is +Z.
    # A stroke is (h, v, width along h, height along v).
    T = .026
    letters = {
        'S': [(0, .112, .10, T), (-.037, .0625, T, .125), (0, 0, .10, T),
              (.037, -.0625, T, .125), (0, -.112, .10, T)],
        'T': [(0, .112, .10, T), (0, 0, T, .25)],
        'O': [(0, .112, .10, T), (0, -.112, .10, T),
              (-.037, 0, T, .25), (.037, 0, T, .25)],
        'P': [(0, .112, .10, T), (-.037, 0, T, .25), (0, 0, .10, T),
              (.037, .0625, T, .125)],
    }
    for word_y, ch in zip((.18, .06, -.06, -.18), 'STOP'):
        for h, v, sy, sz in letters[ch]:
            # world y = letter centre - h (h points to -Y).
            m.box(-.0485, word_y - h, 2.55 + v, .006, sy, sz, 'white', 0)
