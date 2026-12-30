"""Air conditioner behind a house: concrete slab, steel box, dark slats,
round grille on top. Materials: concrete, steel, trim. Bevel 0 everywhere."""

import math


def build(m):
    m.box(0, 0, .04, .85, .85, .08, 'concrete', 0)          # slab, z 0 to .08
    m.box(0, 0, .49, .74, .74, .82, 'steel', 0)             # box, z .08 to .90

    # Seven dark horizontal slats on each side, as one cheap panes() face
    # per side (2 tris each instead of a box). Slat .66 long, .045 high.
    slats = [(-.33, .33, .195 + i * .095, .240 + i * .095) for i in range(7)]
    m.panes((.37, 0, 0), (1, 0), [(a, b, c, d, .006) for a, b, c, d in slats], 'trim')
    m.panes((-.37, 0, 0), (-1, 0), [(a, b, c, d, .006) for a, b, c, d in slats], 'trim')
    m.panes((0, .37, 0), (0, 1), [(a, b, c, d, .006) for a, b, c, d in slats], 'trim')
    m.panes((0, -.37, 0), (0, -1), [(a, b, c, d, .006) for a, b, c, d in slats], 'trim')

    # Round dark grille rim on top: a flat ring, r .24 to .28, z .89 to .91,
    # a centimetre proud of the steel top (z .90) so it does not z-fight it.
    m.lathe([(0, .24), (.02, .24), (.02, .28), (0, .28)], 'trim',
            (0, 0, .89), seg=12)

    # Dark fan disc filling the ring, top at z .91, under the bars.
    m.lathe([(0, 0), (.015, 0), (.015, .24), (0, .24)], 'trim',
            (0, 0, .895), seg=12)

    # Four thin dark cross bars (X, Y and the two diagonals) across the
    # ring, raised just above the box top so they read from a low angle.
    for a in (0, math.pi / 4, math.pi / 2, 3 * math.pi / 4):
        dx, dy = math.cos(a), math.sin(a)
        px, py = -dy, dx
        L, W, z = .26, .015, .902
        m.sheet([(-dx * L - px * W, -dy * L - py * W, z),
                 (dx * L - px * W, dy * L - py * W, z),
                 (dx * L + px * W, dy * L + py * W, z),
                 (-dx * L + px * W, -dy * L + py * W, z)], .02, 'trim')

    # Small dark hub in the middle of the grille, top at z .91.
    m.lathe([(0, 0), (.05, 0), (.05, .075), (0, .075)], 'trim',
            (0, 0, .86), seg=8)
