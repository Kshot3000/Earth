"""Wooden park picnic table, benches on both sides. Front is +X (a bench side)."""


def build(m):
    # Table top: five boards along Y, .14 wide in X, 1 cm gaps, top at z .76.
    for x in (-0.30, -0.15, 0.0, 0.15, 0.30):
        m.box(x, 0, 0.74, 0.14, 1.80, 0.04, 'wood', 0)

    # Benches: two boards each along Y, top at z .45, centred at x +- .62,
    # with a 2.5 cm gap so the two boards read apart.
    for s in (1, -1):
        for dx in (-0.0825, 0.0825):
            m.box(s * 0.62 + dx, 0, 0.43, 0.14, 1.70, 0.04, 'wood', 0)

    def end_frame(y):
        # A-shaped frame in the X-Z plane: two slanted leg planks.
        m.sheet([(-0.62, y, 0.0), (-0.50, y, 0.0), (-0.22, y, 0.74), (-0.34, y, 0.74)], .06, 'wood')
        m.sheet([(0.50, y, 0.0), (0.62, y, 0.0), (0.34, y, 0.74), (0.22, y, 0.74)], .06, 'wood')
        # Cross board under the benches, a board under the table top, and a
        # low stretcher between the legs.
        m.box(0, y, 0.41, 1.44, 0.10, 0.04, 'wood', 0)
        m.box(0, y, 0.71, 0.80, 0.10, 0.04, 'wood', 0)
        m.box(0, y, 0.18, 1.05, 0.05, 0.04, 'wood', 0)
        # Slanted brace between the legs, low on the -X leg, high on the +X leg.
        m.sheet([(-0.55, y, 0.08), (-0.41, y, 0.08), (0.31, y, 0.68), (0.17, y, 0.68)], .06, 'wood')

    end_frame(0.6)
    end_frame(-0.6)

    # Slanted brace along the middle (Y-Z plane at x = 0), from the
    # cross board at y = -.6 up to the top board at y = +.6.
    m.sheet([(0, -0.66, 0.38), (0, -0.54, 0.38), (0, 0.66, 0.68), (0, 0.54, 0.68)], .06, 'wood')
