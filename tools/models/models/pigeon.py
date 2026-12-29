"""City pigeon. Built from goose.skin / goose.spread, as the other birds are.
Four materials only, so the purple neck sheen is rendered as dark gray below
the green upper neck (paint splits the neck skin)."""
import math
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from goose import skin, spread
import kit


def build(m):
    kit.new_mat('pigeon_gray', (.27, .29, .32), .85)
    kit.new_mat('pigeon_dark', (.05, .05, .055), .5)
    kit.new_mat('pigeon_green', (.006, .09, .045), .3)
    kit.new_mat('pigeon_red', (.33, .045, .04), .7)

    # Body: plump, full round breast, slim toward the tail. Tail feathers
    # run a little past it (kept short so the whole bird stays ~0.35 m long).
    skin(m, [(-.16, 0, .115, .012, .012), (-.14, 0, .115, .030, .028),
             (-.09, 0, .122, .048, .048), (0, 0, .13, .055, .058),
             (.045, 0, .15, .053, .056), (.075, 0, .165, .040, .042),
             (.095, 0, .175, .022, .024)], 'pigeon_gray', seg=10)

    # Tail: five gray feathers with a dark tip on each.
    for i in range(-2, 3):
        y, e = i * .007, i * .015
        m.sheet([(-.095, y - .009, .122), (-.095, y + .009, .122),
                 (-.155, y + .010, .121), (-.155, y - .010, .121)], .003, 'pigeon_gray')
        m.sheet([(-.155, y - .009, .122), (-.155, y + .009, .122),
                 (-.20, e + .010, .120), (-.20, e - .010, .120)], .003, 'pigeon_dark')

    # Neck and head in one skin: green above, dark below, dark head.
    def neck_coat(x, y, z):
        if x > .088 and z > .24:
            return 1                     # head, dark gray
        return 0
    m.part('neck', (.065, 0, .155))
    skin(m, [(.045, 0, .155, .036, .038), (.068, 0, .195, .028, .031),
             (.085, 0, .235, .020, .022), (.098, 0, .264, .0195, .021),
             (.115, 0, .270, .016, .016), (.128, 0, .267, .009, .009)],
         ['pigeon_green', 'pigeon_dark'], neck_coat, seg=8)
    # Short thin dark beak, ending at x = .15.
    skin(m, [(.12, 0, .266, .008, .007), (.135, 0, .265, .006, .005),
             (.15, 0, .263, .002, .002)], 'pigeon_dark', seg=6, smooth=0)
    m.both(lambda s: m.ball(.105, s * .019, .272, .006, .004, .006, 'pigeon_dark', seg=5))

    # Folded wings flat against the body, ending on the tail, with two
    # dark bars across near the back.
    m.part('folded')
    def fold(x, y, z):
        return 1 if x < -.145 or -.060 < x < -.046 or -.094 < x < -.080 else 0
    rows = [(.085, .032, .160, .006, .013), (.060, .046, .152, .010, .031), (.010, .052, .142, .011, .040), (-.046, .048, .136, .010, .036), (-.060, .046, .134, .010, .034),
            (-.080, .042, .131, .009, .029), (-.094, .039, .129, .008, .026), (-.145, .024, .124, .005, .014), (-.185, .010, .121, .002, .004)]
    m.both(lambda s: skin(m, [(x, s * y, z, w, h) for x, y, z, w, h in rows], ['pigeon_gray', 'pigeon_dark'], fold, seg=8, smooth=0))

    # Spread wings: 0.65 m tip to tip (shoulder at y .045, fingers to d .28).
    for s in (1, -1):
        spread(m, s, (.045, .045, .16),
               [(-.02, .025, .078), (.07, .040, .074), (.15, .036, .062), (.21, .012, .042), (.245, -.004, .024)],
               [(-.02, -.032, .085), (.07, -.022, .082), (.15, -.016, .078), (.21, -.020, .060), (.245, -.026, .034)],
               'pigeon_gray', 'pigeon_dark', 'pigeon_gray',
               [(.225, .002, .280, -.022), (.225, -.012, .277, -.042), (.215, -.028, .264, -.061), (.20, -.042, .246, -.077), (.185, -.054, .224, -.088)], .016, .013)

    # Short red legs, three toes forward and one back.
    for s, side in ((1, 'L'), (-1, 'R')):
        m.part('leg_' + side, (0, s * .03, .10))
        skin(m, [(.004, s * .028, .118, .013, .019), (.000, s * .029, .090, .010, .013), (-.006, s * .030, .062, .0045, .005)], 'pigeon_gray', seg=6, smooth=0)
        skin(m, [(-.005, s * .030, .070, .0035, .004), (-.008, s * .030, .035, .003, .0035), (-.006, s * .030, .006, .0035, .004)], 'pigeon_red', seg=5, smooth=0)
        for a in (-.45, 0, .45):
            m.rod((-.008, s * .03, .007),
                  (-.008 + .040 * math.cos(a), s * .03 + .040 * math.sin(a), .004),
                  .0035, 'pigeon_red', seg=4)
        m.rod((-.008, s * .03, .007), (-.036, s * .03, .004), .0035, 'pigeon_red', seg=4)
