"""Build the right-facing 32 × 32 projectile cells with Python 3 and Pillow.

Run python3 -B art/bolts/build.py. Add --proof /path/to/preview.png to
see the animation keys at 3× scale in the same order as the atlas.
"""
from argparse import ArgumentParser
from math import cos, pi, sin
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter


def ramp(s):
    return ['#' + hex_code for hex_code in s.split()]


GOLD = ramp('7c3339 c7612a f59027 ffb638 ffd45e fff593 fffdd8 ffffff')
TIDE = ramp('144074 0b768c 0fa4a9 0ed8cd 42ffdf 8affef d8ffff ffffff')
FIRE = ramp('8f1a45 d72938 f64624 ff792c ffad32 ffe563 fff7b2 ffffff')
ICE = ramp('25268c 3449c0 277bea 48a9ff 62dfff 9df4ff ccfaff ffffff')
ARC = ramp('3b1878 5f24aa 893ddb b466ff d99aff f7beff ffe4ff ffffff')
LIME = ramp('145259 188060 24b462 67e449 a7f755 d6ff7a f3ffd6 ffffff')
ROSE = ramp('531d6a 862596 b937c0 e951cb ff82d6 ffabe4 ffdbec ffffff')
STAR = ramp('5e4194 8864cd d1767e ff9a3a ffca61 ffea92 fffdea ffffff')
RED = ramp('500d38 941039 d20d37 ff2442 ff5d58 ff9d76 ffe2aa fffff4')
HOT = ramp('520d3e 9a083a d6094b ff1659 ff5477 ff95a0 ffd6bb fffff3')
INK = '#090a21'


class Cell:
    def __init__(self, palette):
        self.im = Image.new('RGBA', (32,32))
        self.d = ImageDraw.Draw(self.im)
        self.p = palette

    def poly(self, shade, *pts):
        self.d.polygon(pts, self.p[shade])

    def line(self, shade, *pts, width=1):
        self.d.line(pts, self.p[shade], width=width)

    def dot(self, shade, x, y, r=0):
        if r:
            self.d.ellipse((x-r,y-r,x+r,y+r), self.p[shade])
        else:
            self.d.point((x,y), self.p[shade])

    def star(self, x, y, r=2, shade=5):
        self.line(shade, (x,y-r), (x,y+r))
        self.line(shade, (x-r+1,y), (x+r-1,y))
        self.dot(7, x, y)

    def stamp(self, x, y, art):
        for dy,row in enumerate(art.strip('\n').splitlines()):
            for dx,pixel in enumerate(row):
                if pixel != '.':
                    self.d.point((x+dx,y+dy), self.p[int(pixel)])

    def finish(self, edge=INK):
        alpha = self.im.getchannel('A')
        rim = ImageChops.subtract(alpha.filter(ImageFilter.MaxFilter(3)), alpha)
        self.im.paste(edge, (0,0,32,32), mask=rim)
        return self.im


def fork(t):
    # Two golden tines part around a central sunstone.
    b = Cell(GOLD)
    spread = (0,1,2,1)[t]
    for sign in [-1,1]:
        def p(x,y):
            return x, 16 + sign * (y + spread)
        b.poly(1,p(4,1),p(8,1),p(13,6),p(17,6),p(16,3),p(26,9),
               p(13,10),p(15,8),p(10,8))
        b.poly(3,p(4,1),p(8,1),p(13,6),p(17,6),p(16,3),p(26,9),
               p(14,9),p(15,8),p(11,7))
        b.line(5,p(6,1),p(12,7),p(24,9))
        b.line(6,p(17,4),p(23,8))
        b.line(6,p(16,6),p(21,7))
    b.stamp(3,12,"""
.............32
..............55432
.233333333333355555432
.456666666666666666655432
466777777777777777777776654
.234555555555555544444321
..............443321
.............3321
............21
""")
    b.star(8+t*4,16,3)
    return b.finish()


def recall(t):
    # An open moon with the tips swept back and a smaller returning echo.
    b = Cell(TIDE)
    b.stamp(6,3,"""
.432
..654321
....6654321
......76554321
........76654321
.........76655431
..........76654432
...........76654432
...........676654431
............676654431
............676654431
............567665432
............5677654321
............4677654321
............456765432
...........3456765432
...........3456765431
..........3456765431
.........3456765432
........3456765432
.......3456765431
.....23456765421
....2345665431
..2345654321
.34554321
.4321
""")
    x = (0,1,2,1)[t]
    b.stamp(4+x,9,"""
..31
...43
....54
.....54
......54
......651
......765
......765
......651
.....542
....542
...542
..431
.31
""")
    b.star(6,16,(3,2,2,3)[t])
    b.star(22, (10,14,18,21)[t], 2, 6)
    b.star(15,16,(2,3,3,2)[t],6)
    b.dot(4,14-x,12)
    b.dot(3,14-x,19)
    return b.finish()


def flame(b,t):
    # Flare the tongues separately along the upper and lower trailing edges.
    for s in [-1,1]:
        u = (t if s == 1 else t + 2) % 4
        h = (5,7,9,7)[u]
        l = (5,7,4,3)[u]
        def p(x,y):
            return x, 16 + s*y
        b.poly(1,p(19,0),p(20,8),p(14,8),p(l,h),p(10,4),p(4,4),p(8,1))
        b.poly(2,p(19,0),p(19,7),p(14,7),p(l,h),p(12,3),p(6,3),p(9,1))
        b.poly(3,p(17,2),p(15,6),p(l+3,h-1),p(13,3),p(8,2))
        b.dot(3,*p(8-u,10))
    b.poly(2,(14,9),(12,14),(6,13),(2,15+t%2),(12,20),(22,20))
    b.poly(4,(3,15+t%2),(8,15),(11,13),(15,14),(18,19),(11,18))


def blast(t):
    b = Cell(FIRE)
    flame(b,t)
    b.dot(2,19,16,9)
    b.dot(3,18,16,8)
    b.dot(4,19,16,7)
    b.poly(4,(20,9),(12,11),(13,13),(7-t,13),(13,16),(9,17),(15,21),(21,22))
    b.poly(5,(19,11),(12,12),(14,15),(7+t,16),(13,17),(10,19),(18,21),(23,20))
    b.dot(5,19,16,6)
    b.dot(6,19,16,5)
    b.dot(7,20,16,(3,4,3,3)[t])
    b.poly(7,(20,13),(15,14),(16,16),(12,17),(21,19))
    b.line(5,(21,8),(24,10),(26,13))
    b.dot(4,14-t,5+t%2)
    b.dot(2,10-t,22+t%2)
    return b.finish()


def frost(t):
    b = Cell(ICE)
    # A rhombic ice shard with a deep blue side and frosty facets.
    b.poly(1,(3,16),(12,8),(18,5),(29,16),(18,27),(12,24))
    b.poly(2,(3,16),(12,8),(18,5),(28,16),(18,26),(12,23))
    b.poly(3,(3,16),(18,5),(28,16))
    b.poly(6,(3,16),(13,8),(18,5),(14,12))
    b.poly(4,(14,12),(18,5),(21,12))
    b.poly(3,(3,16),(14,12),(12,20))
    b.poly(4,(4,16),(12,20),(18,26))
    b.poly(2,(12,20),(18,26),(21,20))
    b.poly(4,(18,26),(21,20),(28,16))
    b.poly(6,(28,16),(18,5),(21,12))
    b.poly(5,(9,16),(14,12),(21,12),(25,16),(20,20),(12,20))
    b.poly(4,(9,16),(25,16),(20,20),(12,20))
    b.line(7,(4,16),(28,16))
    b.line(6,(12,12),(21,20))
    b.line(6,(12,20),(21,12))
    b.star(16,16,(4,5,5,4)[t],7)
    b.star((10,16,21,24)[t],(12,9,11,14)[t],2,6)
    b.star(7-t,9+t%2,2)
    b.star(9-t,23+t%2,2)
    b.dot(5,24-t,6)
    return b.finish()


def chain(t):
    b = Cell(ARC)
    def zig(z, points):
        b.line(z, *points)
        b.dot(6, *points[-1])
    paths = [
        [(13,14),(9,9),(8,11),(4,7)],
        [(14,12),(12,7),(9,8),(9,5),(5,5)],
        [(14,13),(8,11),(9,9),(4,8)],
        [(13,14),(12,9),(7,10),(5,7)],
    ]
    zig(4,paths[t])
    zig(4,[(31-x,31-y) for x,y in paths[(t+1)%4]])
    b.dot(1,16,16,6)
    b.dot(2,16,16,4)
    b.poly(2,(2,21),(17,4),(16,13),(29,10),(13,28),(14,18))
    b.poly(4,(2,21),(17,4),(15,14),(29,10),(13,28),(15,17))
    b.poly(6,(4,20),(16,6),(14,15),(27,11),(14,25),(16,16))
    b.line(7,(6,19),(14,11),(13,16),(23,13),(15,22),width=2)
    b.star(14,16,(2,3,2,2)[t],7)
    return b.finish()


def pierce(t):
    b = Cell(LIME)
    for s in [-1,1]:
        def p(x,y):
            return x,16+s*y
        b.poly(1,p(10,0),p(5,8),p(28,1),p(29,0))
        b.poly(3,p(10,0),p(6,7),p(29,0))
        b.poly(4,p(10,0),p(7,6),p(20,1))
        b.poly(2,p(12,0),p(7,6),p(17,2))
        b.line(6,p(6,7),p(21,3))
        b.line(3,p(3,4),p(7,0))
        b.dot(5,*p(4,4))
    b.poly(5,(4,16),(14,13),(29,16),(14,19))
    b.poly(4,(4,16),(29,16),(14,19))
    b.line(7,(3,16),(29,16))
    b.star(9+t*4,16,4,7)
    return b.finish()


def vortex(t):
    b = Cell(ROSE)
    b.dot(0,16,16,9)
    # Twin spiral arms curl around a hollow singularity.
    ends = []
    for side in [0,pi]:
        for j in range(31):
            a = j * .083 + t*pi/4 + side
            r = 11.5 - j*.18
            x = round(15.5 + r * cos(a))
            y = round(15.5 + r * sin(a))
            if j==0:
                ends.append((x,y))
            b.dot(2,x,y,1+j//14)
            b.dot(3 if j<8 else 4,x,y,1+j//21)
            b.dot(6,x,y)
    b.dot(4,16,16,8)
    b.dot(6,16,16,7)
    b.dot(1,16,16,6)
    b.d.ellipse((11,11,21,21),INK)
    for x,y in ends:
        b.star(x,y,2,5)
    b.star(16,16,(2,3,2,1)[t],4)
    b.star(20,10,2,7)
    return b.finish()


def orbit(t):
    b = Cell(STAR)
    for x,y in [(9,9),(22,9),(9,22),(22,22)]:
        b.line(3,(16,16),(x,y),width=2)
        b.line(6,(16,16),(x,y))
    slant=(-2,-1,2,1)[t]
    for near in [False,True]:
        for k in range(46):
            a = k*pi/45 + (0 if near else pi)
            dx = 12*cos(a)
            x,y = round(15.5+dx), round(15.5+6*sin(a) + dx*slant/6)
            b.dot(1,x,y,1)
            b.dot(5 if near else 3,x,y)
        if near:
            break
        b.poly(2,(16,2),(20,12),(29,16),(20,20),(16,29),(12,20),(3,16),(12,12))
        b.poly(4,(16,3),(20,12),(28,16),(20,19),(16,28),(12,19),(4,16),(12,12))
        b.poly(5,(16,3),(16,16),(4,16),(12,12))
        b.poly(5,(16,16),(28,16),(20,19),(16,28))
        b.poly(7,(16,7),(18,14),(25,16),(18,18),(16,25),(14,18),(7,16),(14,14))
        b.dot(7,16,16,(2,3,3,2)[t])
    b.star(*[(5,16),(12,21),(21,22),(27,19)][t],2)
    return b.finish()


def archer(t):
    b = Cell(RED)
    for s in [-1,1]:
        def p(x,y):
            return x,16+s*y
        b.poly(2,p(2,6),p(8,6),p(13,0),p(7,0))
        b.poly(4,p(2,6),p(8,6),p(12,1),p(8,2))
        b.line(6,p(3,6),p(8,1))
    b.poly(1,(3,13),(17,13),(17,19),(3,19))
    b.line(3,(4,15),(18,15),width=3)
    b.line(6,(4,15),(17,15))
    b.poly(1,(12,6),(29,16),(12,26),(15,16))
    b.poly(3,(12,6),(29,16),(12,25),(16,16))
    b.poly(5,(13,7),(27,16),(17,16))
    b.poly(6,(15,11),(26,16),(15,21),(17,16))
    b.line(7,(8,16),(28,16))
    b.star(9+4*t,16,4,7)
    return b.finish('#260620')


def knight(t):
    b = Cell(RED)
    # Barbed sword with a black central fuller.
    for s in [-1,1]:
        def p(x,y):
            return x,16+s*y
        b.poly(1,p(8,0),p(12,7),p(22,5),p(29,0))
        b.poly(3,p(8,0),p(12,6),p(22,5),p(29,0))
        b.poly(5,p(11,3),p(15,5),p(23,4),p(29,0))
        b.poly(7,p(11,4),p(22,5),p(29,0),p(21,3))
        b.poly(2,p(12,0),p(7,7),p(12,12),p(4,9),p(6,2))
        b.poly(4,p(10,0),p(7,7),p(12,12),p(5,8),p(6,2))
        b.line(6,p(10,0),p(7,7),p(12,12))
    b.line(0,(10,16),(24,16),width=2)
    b.line(5,(10,16),(24,16))
    b.dot(0,8,16,4)
    b.dot(3,8,16,3)
    b.dot(6,8,16,2)
    b.dot(7,8,16)
    b.star(11+4*t,12+t,3,7)
    return b.finish('#260620')


def king(t):
    b = Cell(RED)
    flame(b,t)
    b.dot(1,18,16,10)
    b.dot(3,18,16,9)
    b.stamp(10,9,"""
.....56666665
...567777777665
..56776666666765
.5676666666666655
.5766666666666655
.5666666666666655
.5660066666660055
.5660000655600005
.4550033000033004
..450440056044005
..455000500500044
...4455500005554
.....456655665
.....453535354
.....44.4.4.44
""")
    if t in (1,2):
        b.dot(7,16,17)
        b.dot(7,22,17)
    b.dot(3,10-t,8)
    return b.finish('#260620')


def moth(t):
    b = Cell(HOT)
    spread=(0,2,1,-2)[t]
    for s in [-1,1]:
        def p(x,y):
            return x,16+s*y
        b.poly(1,p(14,0),p(6,3),p(3,10+spread),p(10,10+spread),p(18,6),
               p(24,10+spread),p(22,4),p(26,1))
        b.poly(3,p(14,0),p(6,3),p(3,10+spread),p(10,9+spread),p(18,5),
               p(24,10+spread),p(21,2))
        b.poly(5,p(8,6),p(3,10+spread),p(10,9+spread),p(18,5))
        b.line(6,p(4,10+spread),p(10,9+spread),p(17,6))
        b.line(6,p(19,5),p(24,10+spread))
        b.dot(6,*p(9,5+spread),1)
    b.poly(2,(8,16),(17,8),(28,16),(17,24))
    b.poly(5,(9,16),(17,10),(27,16),(17,22))
    b.poly(7,(11,16),(17,11),(26,16),(17,21))
    b.dot(1,18,16,5)
    b.dot(3,18,16,4)
    b.poly(0,(18,11),(20,16),(18,21),(16,16))
    b.star(20,14,2,6)
    b.im = ImageChops.offset(b.im,1,0)
    return b.finish('#260620')


def dragon(t):
    # A captured thunderbolt between two hot, hooked barbs.
    b = Cell(RED)
    gold = '#ffbc22'
    for s in [-1,1]:
        def p(x,y):
            return x,16+s*y
        b.poly(1,p(2,3),p(10,5),p(6,11),p(19,7),p(17,11),
               p(29,0),p(8,0))
        b.poly(3,p(2,3),p(12,5),p(6,11),p(19,6),p(17,11),
               p(29,0),p(10,0))
        b.poly(4,p(12,5),p(6,11),p(20,5),p(18,10),p(28,0))
        b.d.line([p(7,10),p(17,4),p(13,7),p(23,3)],gold,2)
        b.line(6,p(7,10),p(17,4),p(13,7),p(22,3))
        b.line(3,p(19,6),p(25,2),width=2)
    b.poly(0,(3,19),(13,12),(15,14),(21,11),(20,13),(26,16),
           (13,21),(14,18),(7,20))
    b.d.polygon([(2,18),(16,11),(14,15),(21,13),(24,16),
                 (12,21),(14,17),(8,19)],'#10deec')
    b.d.line([(6,17),(14,13),(12,17),(22,15),(14,19)],'#c8ffff')
    b.star(12+2*t,16,2+(t%2),7)
    paths = [
        [(9,16),(3,13),(5,12),(3,9)],
        [(12,16),(5,16),(7,14),(2,13)],
        [(9,16),(4,20),(6,21),(3,22)],
        [(11,16),(4,16),(6,14),(2,15)],
    ]
    b.d.line(paths[t],gold)
    b.dot(6,*paths[t][-1])
    return b.finish('#260620')


def ricochet(t):
    """Eight hooked teeth turn one eighth of a revolution per loop."""
    b=Cell(ramp('16225e 084070 067b96 13beb6 45f1c6 8cffe7 d5fff5 ffffff'))
    # Work in polar coordinates around the true midpoint between pixels.
    def radial(r,a):
        return (round(15.5+r*cos(a)),round(15.5+r*sin(a)))
    b.d.ellipse((6,6,25,25), b.p[1])
    for j in range(8):
        a=(j + t/4)*pi/4
        def p(r,offset):
            return radial(r,a+offset)
        b.poly(2,p(7,-.46),p(12,-.23),p(14,.15),p(8,.05),p(10,.43),p(7,.42))
        b.poly(4,p(8,-.46),p(12,-.23),p(14,.15),p(9,-.02))
        b.line(6,p(9,-.43),p(12,-.23),p(14,.15))
        b.line(0,p(7,.10),p(10,.08))
    # Mint energy coils around a separately lit dark hub.
    for r,z in ((8,3),(7,5),(6,1),(4,2),(3,4)):
        b.d.ellipse((16-r,16-r,15+r,15+r),b.p[z])
    for j in range(4):
        a=(j+t/4)*pi/2
        b.line(7,radial(1,a),radial(4,a))
        b.dot(6,*radial(5,a+.60))
    b.d.rectangle((14,14,17,17),b.p[7])
    b.star(*radial(8,t*pi/2-.60),2,7)
    return b.finish()


def ember(t):
    """White-hot meteor with a crimson corona and staggered trailing tongues."""
    b=Cell(ramp('530d40 9e0f3a d81733 f83627 ff6445 ffb842 fff39b fffff7'))
    for sign in (-1,1):
        def p(x,y):
            return (x,16+sign*y)
        j=(t+(2 if sign<0 else 0))%4
        h=(0,2,0,-1)[j]
        sweep=(4,7,5,2)[j]
        b.poly(1,p(21,0),p(27,4),p(23,8),p(17,9),p(9,10+h),p(14,6),
               p(9,6),p(sweep,8+h),p(8,3),p(3,4),p(8,1))
        b.poly(2,p(21,0),p(27,4),p(23,7),p(17,8),p(9,10+h),p(15,5),
               p(9,5),p(sweep,8+h),p(10,3),p(6,2))
        b.poly(4,p(25,2),p(23,6),p(16,7),p(13,8+h),p(16,4),
               p(8,4),p(sweep+1,6+h),p(11,2))
        b.line(5,p(24,4),p(19,6),p(15,6+h))
        b.dot(3,*p(10-j,11+h))
        b.dot(4,*p(5-j,4+h))
    # Crimson meteorite with a white-hot, star-shaped fissure.
    b.stamp(12,8,"""
......244433
....3454533232
...454333210121
..35411142520123
.2441011136502143
.3412011046501245
.32101430575541343
432012455676536645
532345567777777753
432011445676553323
.32310030565412022
.3321101146500113
..33211103542112
...3332111521032
....32332111122
......2233322
""")
    b.line(5,(2,16),(16,16))
    b.line(6,(7,16),(17,16))
    b.star(22,16,(2,3,2,1)[t],7)
    b.line(4,(17-t,7),(21-t,7))
    b.dot(4,16-(t*2),25)
    return b.finish()


def toxin(t):
    """A leaf-green venom gland trails bursting droplets behind a thorn."""
    b=Cell(ramp('103432 0b5c36 229736 63d332 a3f452 dfff5b fbffb2 ffffff'))
    for sign in (-1,1):
        def p(x,y):
            return (x,16+sign*y)
        u=(t+(2 if sign<0 else 0))%4
        bend=(1,0,-1,0)[u]
        # Recurved thorns.
        b.poly(1,p(11,0),p(6,4),p(4,9+bend),p(10,6),p(16,7),
               p(15,11+bend),p(23,5),p(29,0))
        b.poly(3,p(12,1),p(7,4),p(4,9+bend),p(11,5),p(18,6),
               p(15,11+bend),p(23,4),p(28,0))
        b.poly(4,p(17,6),p(15,11+bend),p(26,2),p(21,3))
        b.line(6,p(16,10+bend),p(22,5),p(27,2))
        b.line(5,p(5,8+bend),p(11,5),p(16,5))
        b.line(0,p(10,2),p(18,4),p(26,1))
        # Satellite poison bubbles elongate as they fall away.
        xx,yy=p(13-u*2,9+u)
        b.dot(2,xx,yy,2 if u==1 else 1)
        b.dot(5,xx,yy,1 if u==1 else 0)
    b.poly(2,(2,16),(10,12),(15,11),(21,12),(29,16),(21,20),(15,21),(10,20))
    b.poly(4,(2,16),(14,12),(21,13),(29,16),(19,19),(13,20))
    b.poly(6,(5,16),(14,13),(18,14),(28,16),(17,18),(12,18))
    b.line(7,(11,16),(27,16))
    b.dot(1,12,16,5)
    b.dot(3,12,16,4)
    b.dot(5,12,16,3)
    b.dot(6,13,15,2)
    b.star(13,15,(2,1,2,3)[t],7)
    b.dot(4,6-t,16,1)
    b.dot(6,6-t,16)
    return b.finish()


def prism(t):
    """Pearl lance with a pair of orbiting jewels refracting its light."""
    b=Cell(ramp('412372 6944be a05ce5 f462ca ff9cef ffdef9 fff9f7 ffffff'))
    rainbow=ramp('ff388e ff964a fff566 1cfacb 19beff 7974ff b267ff ff76eb')
    # The spear is a long, faceted crystal with a chamfered heel.
    b.poly(1,(2,16),(10,8),(18,10),(29,16),(18,22),(10,24))
    b.poly(3,(3,16),(10,8),(18,10),(29,16),(18,21),(10,23))
    b.poly(2,(3,16),(10,8),(14,16),(10,23))
    b.poly(5,(3,16),(10,8),(8,15),(10,22))
    b.poly(4,(10,8),(17,10),(28,16),(14,15))
    b.poly(5,(10,23),(14,16),(28,16),(17,20))
    # Alternating facets run through the full spectrum over the four frames.
    for j,pts in enumerate((
        [(9,15),(10,9),(14,14)],
        [(11,9),(17,10),(14,14)],
        [(17,10),(28,16),(14,14)],
        [(28,16),(17,21),(14,18)],
        [(17,21),(10,23),(14,18)],
        [(10,23),(9,17),(14,18)],
    )):
        b.d.polygon(pts,rainbow[(j+2*t)%len(rainbow)])
    b.poly(4,(5,16),(13,13),(28,16),(13,19))
    b.poly(6,(6,16),(14,14),(29,16),(14,18))
    b.line(7,(4,16),(10,10),(8,16),(10,22),(4,16))
    b.line(7,(11,10),(14,14),(17,11))
    b.line(6,(11,22),(14,18),(17,21))
    b.line(7,(4,16),(29,16))
    b.star((9,12,16,20)[t],16,4,7)
    # Each small crystal splits off from the opposite edge.
    for j,s in enumerate((-1,1)):
        xx=(8,13,20,15)[(t+2*j)%4]
        yy=16+s*(9,11,9,9)[(t+2*j)%4]
        b.poly(3,(xx-4,yy),(xx,yy-2),(xx+4,yy),(xx,yy+2))
        b.poly(5,(xx-4,yy),(xx,yy-2),(xx+3,yy))
        b.d.line([(xx-2,yy+1),(xx+1,yy+1)],rainbow[(t*2+2*j)%8])
        b.star(xx,yy,2,7)
        b.dot(4,5,16+s*(6+t%2))
    return b.finish()


def gunner(t):
    """A hostile scorpion sting, recognisable by its hooked copper vanes."""
    b=Cell(ramp('4d0a25 831526 bd2027 ff2631 ff6741 ffa849 ffdd87 fffae3'))
    # Copper plates converge on the base of a hooked red sting.
    sway=(0,-1,0,1)[t]
    for m in (0,1):
        k=(t+m*2)%4
        y=(9,6,8,10)[k] if m==0 else (18,19,17,19)[k]
        b.stamp(2+m,y,"""
..1211
.244323
.5532433
.4321122
.3110211
..10010
""")
        b.stamp(5,y+(2 if m==0 else -2),"""
...2211
..245432
.34554321
.43221201
.31001121
..100111
""")
    # Flanges pulse outward on the upstroke, drawing the eye to the core.
    for sign in (-1,1):
        def p(x,y):
            return x,16+sign*y
        b.poly(1,p(9,1),p(8,7),p(4,11+sway),p(11,9),p(14,6),p(15,1))
        b.poly(3,p(10,1),p(9,6),p(4,11+sway),p(11,8),p(14,5),p(15,1))
        b.line(6,p(6,10+sway),p(11,7),p(13,4))
    b.stamp(7,8,"""
.........233222
.......2345443332
.....23456554433332
....2345566555544332
...233445666766554332
..14334333556666654332
..21433220033556666543
..014332300123335566643
..014432331012333335553
..0134433220002222..333
..112344333322211....23
.22112334444443.......2
22521122333333
2354321122222
.1233321111
...11111
""")
    b.line(4,(11,17),(16,18),(20,17))
    b.line(5,(13,16),(15,17),(18,17))
    b.star(16+t*3,(11,12,13,14)[t],(2,3,3,2)[t],7)
    return b.finish('#260620')


ROWS = (fork,recall,blast,frost,chain,pierce,vortex,orbit,archer,knight,king,moth,dragon,
        ricochet,ember,toxin,prism,gunner)


def build(proof=None):
    atlas = Image.new('RGBA',(128,32*len(ROWS)))
    for i, painter in enumerate(ROWS):
        for t in range(4):
            cell = painter(t)
            x,y,right,bottom = cell.getbbox()
            assert min(x,y,32-right,32-bottom) >= 1, (painter.__name__, t, cell.getbbox())
            atlas.paste(cell,(32*t,32*i))
    out = Path(__file__).resolve().parents[2] / 'public/bolts.png'
    atlas.save(out)
    if proof:
        page=Image.new('RGBA',(3*134,6*37),'#151939')
        for i in range(len(ROWS)):
            row=atlas.crop((0,32*i,128,32*i+32))
            col, line = (i//6, i%6)
            page.alpha_composite(row,(134*col+3,37*line+2))
        page.resize((page.width*3,page.height*3),Image.Resampling.NEAREST).save(proof)


if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--proof',type=Path)
    build(parser.parse_args().proof)
