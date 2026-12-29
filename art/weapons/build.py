"""Draw Spell Flood's armory. Run with Python 3 and Pillow to regenerate src/weaponArt.js.

All 32 x 32 sprites use one-pixel outlines, shared material colors and a
light source on the upper left. PNGs are inlined so the single-file game,
the site and the desktop client all show the same weapons.
"""
from base64 import b64encode
from io import BytesIO
from math import cos, radians, sin
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

OUTPUT = Path(__file__).resolve().parents[2] / 'src' / 'weaponArt.js'
SIZE = 32
INK = '#09091e'
PAPER = '#fffdf2'


def ramp(colors):
    return tuple('#' + color for color in colors.split())


# Ordered from deepest shadow to reflected light.
BRASS = ramp('491b35 8f3832 ce5728 f79035 ffc449 ffee82 fffad1')
STEEL = ramp('201947 40377b 5862ab 8399d7 afcafa d8eeff f4ffff')
VIOLET = ramp('2a115c 471d8a 7330cc a354ff c98cff edc7ff fff3ff')
SKY = ramp('141947 24358c 295cdb 289bf6 45dbff 92fbff eaffff')
LEAF = ramp('092534 075351 04825e 12bd7c 4df292 9dffbd e8ffc6')
ROSE = ramp('430e39 851950 ca2465 fb418c ff80b6 ffafcb ffe7e3')
FLAME = ramp('401437 761231 ae2139 ed3834 ff6043 ff9956 ffde92')


def dot(c, x, y):
    brush.point((x, y), fill=c)


def box(c, x, y, w, h):
    brush.rectangle((x, y, x+w-1, y+h-1), fill=c)


def line(c, *points, w=1):
    brush.line(points, fill=c, width=w)


def poly(c, *points):
    brush.polygon(points, fill=c)


def oval(c, x, y, rx, ry=None):
    if ry is None:
        ry = rx
    brush.ellipse((x-rx, y-ry, x+rx, y+ry), fill=c)


def gem(colors, x, y, rx, ry):
    left, right = (x-rx, y), (x+rx, y)
    top, bottom = (x, y-ry), (x, y+ry)
    poly(colors[1], top, left, bottom, right)
    poly(colors[3], top, left, bottom, (x, y))
    poly(colors[5], top, left, (x, y))
    poly(colors[4], top, (x, y), right)
    line(colors[6], top, left)
    dot(PAPER, x, y-1)


def sparkle(colors, x, y, n=2):
    line(colors[3], (x, y-n), (x, y+n))
    line(colors[4], (x-n+1, y), (x+n-1, y))
    line(colors[6], (x, y-1), (x, y+1))
    dot(PAPER, x, y)


def shaft(start, stop, metal, trim, y=31):
    """A diagonal shaft at x+y = y, with grip and collars."""
    for dx, shade in [(-1, 5), (0, 3), (1, 1)]:
        line(metal[shade], (start+dx, y-start), (stop+dx, y-stop))
    for x in (start+1, start+3, stop-3):
        line(trim[2], (x-1, y-x-1), (x+1, y-x+1), w=2)
        line(trim[5], (x-1, y-x-1), (x, y-x))


def astrolabe():
    # Moonwell Rod. A brass crescent cradles a star in its hollow.
    shaft(3, 17, VIOLET, BRASS)
    gem(BRASS, 4, 27, 2, 2)
    poly(BRASS[1], (10, 13), (18, 15), (18, 21), (14, 20), (13, 23), (8, 18), (11, 17))
    poly(BRASS[4], (10, 14), (16, 16), (17, 20), (12, 19), (9, 18), (12, 17))
    line(BRASS[6], (9, 18), (12, 19))
    gem(VIOLET, 14, 17, 2, 2)
    poly(BRASS[1], (18, 2), (14, 10), (18, 15), (23, 17), (29, 12),
         (28, 16), (23, 20), (16, 20), (11, 15), (11, 8))
    poly(BRASS[4], (18, 2), (15, 9), (16, 13), (20, 16), (25, 15), (29, 12),
         (27, 16), (22, 18), (17, 18), (12, 13), (12, 7))
    line(BRASS[6], (18, 2), (12, 7), (12, 12), (15, 15), w=2)
    line(BRASS[5], (23, 17), (27, 15), (29, 12))
    oval(VIOLET[0], 22, 9, 5)
    oval(VIOLET[2], 22, 9, 4)
    oval(VIOLET[4], 21, 8, 3)
    line(VIOLET[5], (22, 5), (19, 7), (19, 9), w=2)
    line(VIOLET[5], (23, 12), (25, 10))
    sparkle(VIOLET, 21, 8, 3)
    sparkle(VIOLET, 7, 9)
    sparkle(BRASS, 25, 24)
    dot(SKY[4], 20, 23)
    dot(VIOLET[4], 27, 4)


def sundial():
    # Noon Dial. Four long rays and short intermediate teeth around the face.
    def turn(angle, r, skew=0):
        a = radians(angle)
        return (round(15.5 + r*cos(a)-skew*sin(a)), round(15.5+r*sin(a)+skew*cos(a)))
    for angle in range(0, 360, 45):
        reach = 14 if angle % 90 == 0 else 15
        tip = turn(angle, reach)
        for sign, shade in ((1, 2), (-1, 4)):
            poly(BRASS[shade], tip, turn(angle, 8, sign*4), turn(angle, 6))
        line(BRASS[6], tip, turn(angle, 10, -2))
    for r, c in [(10, BRASS[1]), (9, BRASS[4]), (8, BRASS[6]), (7, BRASS[1]), (6, VIOLET[1])]:
        brush.ellipse((15-r, 15-r, 16+r, 16+r), fill=c)
    for angle in range(0, 360, 45):
        line(BRASS[3], turn(angle, 7), turn(angle, 9), w=2)
        dot(BRASS[6], *turn(angle, 8))
    poly(BRASS[2], (21, 10), (18, 18), (10, 21), (13, 13))
    poly(BRASS[6], (21, 10), (14, 17), (10, 21), (13, 13))
    gem(ROSE, 15, 16, 3, 3)
    sparkle(BRASS, 7, 10)
    dot(PAPER, 18, 17)


def rift():
    # Rift Quill. Two serrated vanes curl around a luminous central slit.
    poly(VIOLET[1], (8, 24), (8, 14), (14, 8), (14, 12), (17, 6),
         (29, 2), (26, 14), (21, 16), (24, 16), (18, 22))
    poly(ROSE[3], (8, 23), (9, 14), (13, 10), (13, 14), (17, 7),
         (29, 2), (21, 12), (25, 10), (19, 17))
    poly(VIOLET[3], (11, 21), (26, 8), (24, 13), (18, 17),
         (22, 17), (17, 21), (12, 22))
    line(ROSE[5], (9, 18), (9, 14), (14, 9))
    line(ROSE[5], (15, 12), (18, 7), (27, 3), w=2)
    line(ROSE[6], (19, 6), (24, 4))
    line(VIOLET[5], (20, 14), (24, 12))
    line(VIOLET[5], (15, 19), (21, 17))
    poly(BRASS[3], (2, 29), (5, 23), (9, 21), (11, 23), (8, 27))
    line(BRASS[6], (2, 29), (6, 24), (10, 22))
    line(ROSE[0], (9, 23), (25, 7), w=2)
    line(ROSE[6], (8, 23), (25, 6))
    gem(BRASS, 10, 22, 3, 3)
    dot(ROSE[3], 10, 22)
    sparkle(VIOLET, 8, 7)
    sparkle(ROSE, 23, 23)
    dot(ROSE[4], 27, 19)
    dot(VIOLET[5], 17, 27)


def longbow():
    # The two interleaved vine limbs cradle a gilt thorn arrow.
    line(STEEL[4], (3, 6), (6, 25), (25, 28))
    for reverse in (False, True):
        def limb(*points):
            return [(31-y, 31-x) if reverse else (x, y) for x, y in points]
        poly(LEAF[1], *limb((2, 5), (6, 6), (11, 5), (17, 7), (20, 12),
                            (18, 14), (12, 10), (5, 9)))
        poly(LEAF[4], *limb((2, 5), (5, 6), (11, 5), (16, 7), (19, 11),
                            (13, 8), (10, 7), (4, 8)))
        poly(LEAF[3], *limb((8, 8), (14, 7), (18, 12), (13, 11)))
        line(LEAF[6], *limb((6, 6), (11, 5), (15, 7)))
        line(BRASS[4], *limb((4, 6), (5, 9)), w=2)
        line(BRASS[6], *limb((4, 6), (4, 8)))
        line(BRASS[4], *limb((15, 11), (17, 8)), w=2)
        line(BRASS[6], *limb((15, 11), (17, 9)))
    line(LEAF[0], (5, 26), (25, 6), w=3)
    line(BRASS[5], (6, 25), (25, 6))
    poly(BRASS[2], (21, 5), (29, 2), (26, 10), (24, 7))
    poly(BRASS[6], (21, 5), (29, 2), (24, 7))
    line(BRASS[4], (29, 2), (26, 8))
    poly(LEAF[4], (3, 28), (4, 23), (9, 19), (8, 23), (12, 22), (8, 26))
    line(LEAF[6], (3, 28), (9, 22))
    sparkle(LEAF, 10, 15)
    sparkle(BRASS, 23, 20)


def briartrap():
    # Four curved jaws close on a bright berry.
    for i in range(4):
        def jaw(x, y):
            for _ in range(i):
                x, y = 31-y, x
            return (x, y)
        def facet(c, *points):
            poly(c, *(jaw(x, y) for x, y in points))
        facet(LEAF[1], (3, 13), (8, 5), (17, 3), (23, 7), (13, 7), (8, 11),
              (6, 18), (3, 22))
        facet(LEAF[3], (4, 14), (9, 6), (16, 4), (20, 5), (13, 6), (7, 12), (5, 19))
        facet(LEAF[4], (5, 11), (4, 4), (10, 6), (13, 12), (8, 9))
        line(LEAF[6], jaw(4, 4), jaw(10, 7), jaw(12, 11))
        line(LEAF[5], jaw(12, 5), jaw(16, 4), jaw(19, 5))
        facet(LEAF[3], (12, 7), (15, 4), (15, 11))
        line(LEAF[5], jaw(14, 6), jaw(15, 10))
        facet(BRASS[2], (20, 3), (23, 5), (20, 8), (18, 6))
        line(BRASS[5], jaw(18, 5), jaw(20, 3), jaw(22, 5))
    oval(ROSE[1], 16, 16, 4)
    oval(ROSE[3], 15, 15, 3)
    box(ROSE[5], 13, 14, 4, 2)
    line(ROSE[4], (16, 19), (18, 17))
    sparkle(ROSE, 15, 14)


def hawk():
    # Hawk Talon. An emerald pommel, flared quillons and curled feather blade.
    shaft(4, 14, LEAF, BRASS)
    gem(LEAF, 4, 27, 2, 2)
    poly(BRASS[1], (10, 19), (15, 9), (24, 3), (29, 2),
         (26, 6), (25, 14), (18, 21), (13, 22))
    poly(BRASS[4], (10, 19), (15, 10), (24, 3), (29, 2),
         (23, 7), (18, 16), (12, 19))
    poly(BRASS[3], (14, 20), (21, 14), (25, 8), (23, 13), (17, 20))
    line(BRASS[6], (11, 18), (16, 10), (24, 4), (28, 3), w=2)
    line(BRASS[5], (14, 19), (20, 13), (23, 8))
    for i in range(3):
        line(BRASS[1], (17+i*2, 15-i*2), (17+i*2, 12-i*2))
        line(BRASS[5], (17+i*2, 18-i*2), (20+i*2, 16-i*2))
    poly(LEAF[2], (6, 13), (11, 17), (16, 17), (16, 21), (20, 24), (13, 24), (7, 18))
    poly(LEAF[4], (6, 13), (10, 17), (13, 18), (11, 20), (7, 18))
    line(LEAF[6], (6, 13), (10, 17), (14, 18))
    line(LEAF[4], (14, 22), (19, 23))
    gem(BRASS, 12, 20, 3, 3)
    gem(LEAF, 12, 20, 1, 2)
    sparkle(BRASS, 12, 6)
    sparkle(LEAF, 25, 20)


def maul():
    shaft(3, 20, FLAME, BRASS)
    gem(BRASS, 4, 27, 2, 2)
    # A sun medallion between beveled striking faces.
    poly(BRASS[1], (6, 10), (14, 2), (29, 17), (21, 25))
    poly(BRASS[4], (6, 10), (14, 2), (29, 17), (24, 22), (9, 12))
    line(BRASS[6], (11, 6), (14, 3), (28, 17), w=2)
    line(BRASS[3], (8, 11), (21, 24), (24, 21))
    for offset in (0, 11):
        def face(*points):
            return [(x+offset, y+offset) for x, y in points]
        poly(BRASS[1], *face((5, 11), (5, 8), (12, 1), (15, 1),
                            (19, 5), (9, 15)))
        poly(BRASS[4], *face((5, 10), (5, 8), (12, 1), (15, 1), (17, 3), (8, 13)))
        line(BRASS[6], *face((5, 9), (12, 2), (15, 2)), w=2)
        line(BRASS[3], *face((8, 13), (17, 4)))
        line(BRASS[6], *face((11, 10), (16, 5)))
    oval(BRASS[1], 17, 12, 5)
    oval(BRASS[5], 17, 11, 4)
    gem(FLAME, 17, 11, 3, 3)
    sparkle(BRASS, 11, 4)
    sparkle(FLAME, 25, 6)


def bulwark():
    # Citadel. Stepped battlements on the crown and a bright solar cross.
    poly(BRASS[1], (4, 5), (9, 5), (15, 2), (22, 5), (27, 5), (27, 14),
         (24, 22), (16, 29), (7, 22), (4, 14))
    poly(BRASS[4], (4, 5), (9, 5), (15, 2), (22, 5), (27, 5), (26, 14),
         (23, 21), (15, 27), (8, 21), (5, 14))
    line(BRASS[6], (5, 15), (5, 6), (9, 6), (15, 3), (22, 6), (26, 6), w=2)
    poly(FLAME[1], (7, 8), (15, 5), (24, 8), (24, 14), (21, 20), (15, 25),
         (10, 20), (7, 14))
    poly(FLAME[3], (8, 9), (15, 6), (23, 9), (23, 13), (20, 17), (15, 22),
         (10, 19), (8, 13))
    poly(FLAME[4], (8, 10), (15, 6), (15, 24), (10, 18), (8, 13))
    line(FLAME[5], (9, 13), (9, 10), (13, 8))
    poly(BRASS[2], (16, 5), (19, 11), (25, 13), (18, 16),
         (16, 25), (13, 16), (6, 13), (13, 11))
    poly(BRASS[5], (15, 5), (18, 11), (24, 13), (17, 15),
         (15, 24), (13, 15), (7, 13), (13, 11))
    gem(BRASS, 15, 13, 3, 4)
    line(PAPER, (15, 8), (15, 15))
    line(BRASS[6], (11, 13), (18, 13))
    for x in (6, 24):
        box(BRASS[3], x-1, 3, 4, 5)
        box(BRASS[5], x-1, 3, 3, 4)
        line(BRASS[6], (x-1, 3), (x+1, 3))
    sparkle(BRASS, 6, 6)


def glaive():
    # Long haft and crescent blade with a split flame at its tip.
    shaft(3, 19, STEEL, BRASS)
    poly(BRASS[1], (9, 14), (15, 13), (16, 9), (24, 8), (29, 2), (28, 13),
         (25, 19), (20, 23), (13, 25), (11, 24), (19, 19), (15, 17))
    poly(BRASS[4], (12, 14), (19, 12), (17, 10), (24, 9), (29, 2), (27, 13),
         (24, 18), (20, 21), (14, 24), (21, 17), (16, 16))
    poly(FLAME[3], (19, 13), (25, 10), (22, 15), (16, 16))
    line(BRASS[5], (28, 5), (26, 12), (23, 17), (19, 20), w=2)
    line(BRASS[6], (29, 3), (27, 13), (24, 18), (19, 22), (13, 24))
    line(BRASS[6], (11, 14), (19, 12), (17, 10), (24, 8), (28, 4))
    gem(BRASS, 15, 16, 4, 4)
    gem(FLAME, 15, 16, 2, 2)
    sparkle(FLAME, 12, 8)
    sparkle(BRASS, 26, 16)
    dot(BRASS[4], 20, 4)


def fan():
    # Alternating silk folds, a plum blossom and a gilded hinge.
    origin = (15, 24)
    def fold(i, radius):
        a = radians(-134 + i*14)
        return (round(15+radius*cos(a)), round(24+radius*sin(a)))
    for i in range(8):
        poly(ROSE[3+i%2], fold(i, 20), fold(i+1, 20), fold(i+1, 9), fold(i, 9))
        poly(ROSE[4+i%2], fold(i, 18), fold(i+1, 18), fold(i+1, 15), fold(i, 15))
        line(ROSE[6], fold(i, 20), fold(i+1, 20))
        line(ROSE[5], fold(i, 10), fold(i+1, 10))
    for i in range(9):
        line(ROSE[2], fold(i, 20), fold(i, 9))
        line(BRASS[3], fold(i, 12), origin)
        line(BRASS[5], fold(i, 10), fold(i, 6))
    for i in (0, 8):
        line(BRASS[2], fold(i, 20), fold(i, -4), w=2)
        line(BRASS[6], fold(i, 20), fold(i, -4))
    for dx, dy in [(0, -2), (-2, 0), (2, 0), (-1, 2), (1, 2)]:
        oval(ROSE[6], 17+dx, 11+dy, 1)
    oval(ROSE[2], 17, 11, 1)
    dot(BRASS[5], 17, 11)
    gem(BRASS, *origin, 3, 3)
    gem(ROSE, *origin, 1, 1)
    sparkle(ROSE, 6, 19)
    dot(ROSE[4], 26, 19)


def lantern():
    # Night Lantern. A hexagonal cage holds a blue ghost flame.
    oval(BRASS[3], 16, 6, 4)
    oval(INK, 16, 6, 2)
    line(BRASS[6], (13, 4), (15, 2), (17, 2))
    poly(SKY[1], (5, 10), (27, 10), (24, 22), (16, 25), (8, 22))
    poly(SKY[3], (7, 10), (25, 10), (23, 20), (16, 23), (9, 20))
    poly(SKY[4], (7, 10), (11, 10), (12, 21), (9, 19))
    poly(SKY[2], (20, 10), (24, 10), (22, 20), (20, 21))
    poly(SKY[5], (12, 17), (14, 18), (14, 15), (17, 12), (16, 16), (19, 14),
         (18, 19), (16, 21), (14, 20))
    poly(PAPER, (14, 19), (16, 16), (16, 18), (18, 17), (16, 21))
    line(STEEL[1], (10, 11), (12, 22))
    line(STEEL[1], (21, 11), (19, 22))
    poly(BRASS[1], (4, 10), (15, 5), (19, 5), (28, 10), (25, 12), (8, 12))
    poly(BRASS[4], (4, 10), (15, 5), (19, 5), (28, 10))
    line(BRASS[6], (5, 10), (14, 6), (18, 6))
    line(BRASS[3], (9, 21), (16, 24), (23, 21), w=2)
    line(BRASS[5], (9, 21), (16, 23), (22, 21))
    gem(SKY, 16, 9, 3, 3)
    gem(SKY, 16, 26, 2, 3)
    sparkle(SKY, 5, 19)
    sparkle(SKY, 26, 6)


def bell():
    # Dream Chime. A broad flared rim and petal-shaped silk bow.
    oval(BRASS[2], 16, 24, 4)
    oval(BRASS[4], 15, 24, 3)
    box(BRASS[6], 14, 24, 2, 2)
    poly(ROSE[1], (4, 22), (8, 17), (8, 12), (11, 8), (15, 6), (21, 8),
         (24, 12), (24, 17), (28, 22), (27, 24), (5, 24))
    poly(ROSE[3], (5, 21), (9, 17), (9, 12), (13, 8), (19, 8),
         (23, 13), (23, 17), (27, 21))
    poly(ROSE[4], (7, 20), (9, 16), (9, 12), (13, 8), (17, 9), (18, 18), (20, 20))
    poly(ROSE[5], (10, 18), (11, 12), (14, 10), (12, 17))
    line(ROSE[6], (10, 15), (11, 12), (14, 10), w=2)
    box(BRASS[3], 4, 21, 24, 2)
    box(BRASS[6], 5, 21, 16, 1)
    box(BRASS[5], 7, 20, 18, 1)
    for side in (-1, 1):
        poly(VIOLET[2], (16, 7), (16+side*6, 2), (16+side*8, 7), (16+side*5, 9))
        line(ROSE[4], (16, 7), (16+side*6, 3), (16+side*7, 7), w=2)
        dot(ROSE[6], 16+side*6, 4)
    gem(BRASS, 16, 7, 3, 3)
    gem(BRASS, 17, 15, 3, 4)
    sparkle(ROSE, 5, 12)
    sparkle(BRASS, 24, 20)


def tonfa():
    # The short handle is offset from the point of balance.
    line(STEEL[1], (10, 20), (3, 13), w=5)
    line(STEEL[4], (10, 19), (3, 12), w=2)
    for x in (4, 6, 8):
        line(BRASS[4], (x+1, x+7), (x-2, x+10))
    poly(SKY[1], (2, 24), (24, 2), (29, 7), (7, 29))
    poly(SKY[3], (2, 24), (24, 2), (27, 5), (5, 27))
    line(SKY[5], (3, 24), (24, 3), w=2)
    line(SKY[4], (9, 25), (26, 8))
    line(SKY[2], (15, 17), (24, 8), w=2)
    for x in (3, 12, 22):
        y = 26-x
        line(BRASS[1], (x, y), (x+5, y+5), w=3)
        line(BRASS[4], (x, y), (x+4, y+4), w=2)
        line(BRASS[6], (x, y), (x+2, y+2))
    gem(SKY, 11, 20, 4, 4)
    for x, y in [(10, 3), (21, 18)]:
        poly(SKY[3], (x+2, y), (x+5, y), (x+2, y+4), (x+5, y+4), (x, y+10),
             (x+2, y+6), (x-1, y+6))
        line(SKY[6], (x+3, y+1), (x, y+5), (x+3, y+5), (x+1, y+8))
    sparkle(SKY, 20, 9)


def drum():
    # A steel rim and brass hoops hold the indigo drum body in tension.
    oval(STEEL[0], 19, 13, 10, 11)
    poly(SKY[2], (6, 8), (14, 3), (24, 3), (29, 8), (29, 18), (20, 26), (5, 19))
    poly(SKY[3], (6, 8), (14, 3), (23, 3), (28, 7), (20, 18))
    line(BRASS[4], (19, 2), (24, 3), (28, 7), (29, 13), (28, 17), (23, 22), w=2)
    line(BRASS[6], (23, 3), (28, 7))
    line(BRASS[5], (15, 8), (22, 3), (21, 12), (28, 8), (24, 18), (29, 14), (23, 22))
    oval(STEEL[1], 13, 17, 11, 12)
    oval(BRASS[3], 13, 16, 11)
    oval(BRASS[5], 13, 15, 10)
    oval(STEEL[1], 13, 16, 9)
    oval(SKY[2], 13, 16, 8)
    oval(SKY[3], 12, 15, 7)
    for i in range(8):
        a = radians(i*45)
        x, y = round(13+10*cos(a)), round(16+10*sin(a))
        box(BRASS[1], x, y, 2, 2)
        dot(BRASS[6], x, y)
    poly(SKY[1], (13, 11), (18, 11), (14, 16), (19, 16), (10, 24), (12, 18), (7, 18))
    poly(SKY[5], (13, 10), (17, 10), (13, 15), (18, 15), (10, 23), (12, 17), (7, 17))
    line(PAPER, (14, 10), (9, 16), (16, 16), (12, 20))
    sparkle(SKY, 6, 9)


def needle():
    # Sky Needle. A silver socket and trailing cyan sash.
    shaft(3, 17, STEEL, SKY)
    poly(SKY[2], (12, 17), (18, 18), (21, 22), (26, 20), (23, 26), (18, 26), (15, 22))
    poly(SKY[4], (12, 17), (17, 18), (20, 22), (24, 22), (20, 24), (17, 23))
    line(SKY[6], (14, 17), (18, 20), (20, 23), (24, 22))
    poly(STEEL[1], (11, 18), (16, 9), (29, 2), (22, 15), (13, 20))
    poly(STEEL[4], (11, 18), (16, 9), (29, 2), (15, 17))
    poly(STEEL[3], (14, 18), (29, 2), (21, 14))
    line(STEEL[6], (13, 15), (16, 10), (28, 3), w=2)
    line(SKY[5], (15, 17), (26, 5))
    line(STEEL[5], (20, 15), (22, 14), (28, 4))
    poly(STEEL[3], (8, 10), (15, 15), (21, 17), (15, 20), (11, 20))
    line(STEEL[6], (8, 10), (13, 15), (21, 17), (18, 18))
    gem(BRASS, 13, 18, 3, 3)
    gem(SKY, 13, 18, 2, 2)
    sparkle(SKY, 13, 6)
    sparkle(SKY, 25, 13)


def encode(draw):
    global brush
    sprite = Image.new('RGBA', (SIZE, SIZE))
    brush = ImageDraw.Draw(sprite)
    draw()
    alpha = sprite.getchannel('A').filter(ImageFilter.MaxFilter(3))
    outlined = Image.new('RGBA', sprite.size, INK)
    outlined.putalpha(alpha)
    outlined.alpha_composite(sprite)
    stream = BytesIO()
    outlined.save(stream, format='PNG', optimize=True)
    return b64encode(stream.getvalue()).decode()


if __name__ == '__main__':
    icons = [
        astrolabe, sundial, rift,
        longbow, briartrap, hawk,
        maul, bulwark, glaive,
        fan, lantern, bell,
        tonfa, drum, needle,
    ]
    rows = [f"  {icon.__name__}: '{encode(icon)}'," for icon in icons]
    OUTPUT.write_text("""// Original pixel art. Edit art/weapons/build.py and run it to regenerate this file.
const sprites = {
""" + '\n'.join(rows) + """
}

export function weaponIcon(id) {
  const png = Object.hasOwn(sprites, id) ? sprites[id] : sprites.astrolabe
  return `<img class="weapon-icon" width="48" height="48" alt="" draggable="false" style="image-rendering:pixelated" src="data:image/png;base64,${png}">`
}
""", encoding='utf-8')
