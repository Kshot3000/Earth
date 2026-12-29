"""Mallard drake. Built from goose.skin / goose.spread, as the other birds are.
No legs: it swims, so the belly is flat at z = 0."""
import math
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from goose import skin, spread
import kit


def build(m):
    kit.new_mat('mallard_green', (.006, .075, .04), .28)
    kit.new_mat('mallard_gray', (.33, .315, .29), .85)
    kit.new_mat('mallard_brown', (.13, .05, .025), .8)
    kit.new_mat('mallard_white', (.75, .74, .70), .85)
    kit.new_mat('mallard_yellow', (.80, .42, .02), .45)
    kit.new_mat('mallard_black', (.012, .012, .013), .6)

    # Body: a boat shape, flat belly at z = 0, slim toward the tail.
    # Chestnut breast and back, pale gray sides, black last 8 cm.
    def coat(x, y, z):
        if x < -.19:
            return 2
        if x > .07:
            return 0
        return 1
    skin(m, [(-.27, 0, .115, .018, .018), (-.24, 0, .110, .045, .050), (-.17, 0, .095, .075, .065),
             (-.03, 0, .075, .095, .075), (.06, 0, .078, .090, .070), (.12, 0, .082, .065, .055),
             (.145, 0, .090, .032, .030)],
         ['mallard_brown', 'mallard_gray', 'mallard_black'], coat, seg=12)

    # Tail: five white feathers over the rump, two small black curls on top.
    for i in range(-2, 3):
        y, e = i * .009, i * .020
        m.sheet([(-.20, y - .011, .128), (-.20, y + .011, .128),
                 (-.31 + abs(i) * .006, e + .012, .132), (-.31 + abs(i) * .006, e - .012, .132)],
                .003, 'mallard_white')
    for s in (1, -1):
        m.sheet([(-.26, s * .008, .130), (-.26, s * .020, .130),
                 (-.295, s * .028, .140), (-.295, s * .016, .140)], .003, 'mallard_black')

    # Neck and head in one skin: short, up to a round green head.
    m.part('neck', (.12, 0, .13))
    skin(m, [(.10, 0, .12, .052, .055), (.123, 0, .16, .040, .044), (.138, 0, .205, .033, .037),
             (.15, 0, .24, .034, .037), (.165, 0, .258, .036, .036), (.185, 0, .260, .032, .030),
             (.20, 0, .255, .020, .018)], 'mallard_green', seg=8)
    # Thin white ring round the foot of the neck, 2 mm thicker than the neck.
    skin(m, [(.121, 0, .154, .0435, .0475), (.127, 0, .170, .0405, .0445)], 'mallard_white', seg=8, smooth=0)
    # Broad flat yellow spoon beak, ending at x = .29.
    skin(m, [(.20, 0, .255, .013, .009), (.23, 0, .255, .014, .008), (.26, 0, .254, .013, .008),
             (.285, 0, .253, .008, .005), (.29, 0, .252, .002, .002)], 'mallard_yellow', seg=8, smooth=0)
    m.both(lambda s: m.ball(.175, s * .030, .266, .008, .006, .008, 'mallard_black', seg=6))

    # Folded wings flat against the body, ending on the tail.
    # Gray-brown, with a dark iridescent patch (green, the only dark
    # blue-green in the six materials allowed) on the upper surface.
    m.part('folded')
    def fold(x, y, z):
        return 1 if -.09 < x < -.05 and z > .145 else 0
    m.both(lambda s: skin(m, [(.10, s * .055, .122, .008, .016), (.07, s * .075, .132, .012, .040),
                              (0, s * .085, .127, .014, .046), (-.08, s * .080, .122, .013, .042),
                              (-.16, s * .060, .122, .010, .030), (-.24, s * .032, .120, .005, .013),
                              (-.30, s * .012, .119, .002, .005)],
                          ['mallard_gray', 'mallard_green'], fold, seg=8, smooth=0))

    # Spread wings: both layers share one front/back chord (.045 to -.12).
    for s in (1, -1):
        spread(m, s, (.05, .07, .135),
               [(-.02, .040, .105), (.10, .050, .100), (.20, .042, .080), (.285, .015, .055), (.325, -.005, .030)],
               [(-.02, -.045, .110), (.10, -.035, .110), (.20, -.025, .105), (.285, -.025, .080), (.325, -.030, .045)],
               'mallard_gray', 'mallard_gray', 'mallard_gray',
               [(.30, .005, .380, -.020), (.30, -.012, .376, -.044), (.29, -.030, .362, -.068), (.275, -.045, .340, -.090), (.26, -.060, .314, -.108)], .020, .015)
