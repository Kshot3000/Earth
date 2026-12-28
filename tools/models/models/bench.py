"""Park bench. Sitters face +X: back rest at the smaller x, leaning back.
Five seat slats and four back slats in 'wood', running along Y.
Side frames in 'trim', all rod pieces. Size 0.65 (X) x 1.8 (Y) x 0.85."""


def build(m):
    # Seat slats: front edge x = 0.325, back edge x = -0.237, top falling
    # gently from 0.455 at the front to 0.43 at the back.
    for i, x in enumerate((0.28, 0.162, 0.044, -0.074, -0.192)):
        m.box(x, 0, 0.44 - 0.00625 * i, 0.09, 1.8, 0.03, 'wood', 0.003)

    # Back slats: a leaning band from (-0.23, 0.50) to (-0.30, 0.837).
    # Each slat is a sheet 1.8 along Y, 0.065 along the slope, 0.025 gaps.
    import math
    ux, uz = -0.07, 0.337
    ln = math.hypot(ux, uz)
    ux, uz = ux / ln, uz / ln
    for i in range(4):
        s0 = i * 0.09
        s1 = s0 + 0.065
        def pt(s, y):
            return (-0.23 + ux * s, y, 0.50 + uz * s)
        m.sheet([pt(s0, -0.9), pt(s0, 0.9), pt(s1, 0.9), pt(s1, -0.9)], 0.028, 'wood')

    # Side frames, mirrored. Rod pieces only, in the XZ plane at y = +/-0.82.
    def side(s):
        y = s * 0.82
        # Front leg: flat foot, then up to the seat rail.
        m.rod((0.22, y, 0.03), (0.30, y, 0.03), 0.028, 'trim', seg=8)
        m.rod((0.30, y, 0.03), (0.29, y, 0.20), 0.028, 'trim', seg=8)
        m.rod((0.29, y, 0.20), (0.27, y, 0.42), 0.028, 'trim', seg=8)
        # Back leg: flat foot, up, then the leaning back support.
        m.rod((-0.22, y, 0.03), (-0.30, y, 0.03), 0.028, 'trim', seg=8)
        m.rod((-0.30, y, 0.03), (-0.29, y, 0.20), 0.028, 'trim', seg=8)
        m.rod((-0.29, y, 0.20), (-0.27, y, 0.42), 0.026, 'trim', seg=8)
        m.rod((-0.27, y, 0.42), (-0.330, y, 0.82), 0.022, 'trim', seg=8)
        # Seat rail under the slats and a low stretcher between the legs.
        m.rod((0.28, y, 0.42), (-0.26, y, 0.42), 0.022, 'trim', seg=8)
        m.rod((0.295, y, 0.12), (-0.29, y, 0.12), 0.018, 'trim', seg=8)
        # Arm rest: out from the back support, forward, then down to the front leg.
        m.rod((-0.305, y, 0.66), (-0.10, y, 0.68), 0.022, 'trim', seg=8)
        m.rod((-0.10, y, 0.68), (0.16, y, 0.68), 0.022, 'trim', seg=8)
        m.rod((0.16, y, 0.68), (0.26, y, 0.60), 0.022, 'trim', seg=8)
        m.rod((0.26, y, 0.60), (0.28, y, 0.44), 0.022, 'trim', seg=8)
    m.both(side)
    # A slim middle support, so that the long slats do not sag.
    m.rod((0.27, 0, 0.412), (-0.262, 0, 0.392), 0.014, 'trim', seg=8)
    m.rod((-0.262, 0, 0.392), (-0.322, 0, 0.82), 0.014, 'trim', seg=8)
    m.rod((0.02, -0.82, 0.41), (0.02, 0.82, 0.41), 0.012, 'trim', seg=8)
