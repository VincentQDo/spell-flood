"""Draw Eclipse Moth's two four-frame cycles. Run with Python 3 and Pillow."""
from math import cos, sin
from pathlib import Path

from PIL import Image

from paint import base, outline, stamp, surface

# The tips of the wings and the antennae pick up the same warm rim light.
pal = {
    **base,
    **dict(zip('0123456', ['#171133','#271650','#422275','#6234a6',
                           '#9452d5','#cf8fff','#ffe1ff'])),
    **dict(zip('abcdef', ['#69224a','#9b3c39','#d1702f','#ffb138','#ffdf79','#fff9c7'])),
    **dict(zip('ABCDEF', ['#193374','#1d63b5','#15bbd1','#32f6f4','#9dffff','#ffffff'])),
    **dict(zip('PQRSTU', ['#711556','#bf1868','#ff2b7b','#ff73a7','#ffcbce','#ffffff'])),
}


def star(d, x, y, size=2, col='E'):
    d.line((x, y-size, x, y+size), pal[col])
    d.line((x-size+1, y, x+size-1, y), pal[col])
    d.point((x,y), pal['F'])


def wing(d, angle, stretch, bob, hinge=35):
    """Hinge the outlines around the thorax. Keep jewels and stars legible."""
    ca, sa = cos(angle), sin(angle)

    def pos(x,y):
        dx, dy = x-6, y-hinge
        return (round(6+(dx*ca-dy*sa)*stretch), round(hinge+bob+dx*sa+dy*ca))

    def poly(col, *points):
        d.polygon([pos(*p) for p in points], pal[col])

    def line(col, *points):
        d.line([pos(*p) for p in points], pal[col])
    return pos, poly, line


def lower(d, t, bob, attack):
    angle = (0,-.13,.1,.21)[t]
    pos, poly, line = wing(d, angle, (1,.87,.93,1)[t], bob, hinge=41)
    tip = (19,70) if t in (0,2) else ((22,67) if t==1 else (17,72))
    poly('4',(6,36),(20,34),(28,40),(32,48),(32,54),(29,52),
         (28,58),(24,60),(23,65),tip,(18,66),(19,60),
         (13,58),(9,55),(5,49))
    poly('1',(6,39),(20,35),(28,41),(31,48),(31,51),(28,49),
         (27,56),(21,60),(19,60),(12,56),(7,48))
    poly('2',(7,38),(24,37),(28,49),(24,46),(24,55),(19,59),(11,55))
    poly('3',(6,41),(16,47),(17,52),(12,54),(8,51))
    line('4',(6,42),(13,48),(15,52))
    poly('0',(6,37),(25,36),(28,40),(29,45),(19,44),(13,42))
    line('d',(29,51),(27,49),(26,55),(21,58),(21,63),tip)
    line('c',(25,55),(20,58),(19,62))
    line('5',(23,64),tip)
    col = 'R' if attack else 'D'
    star(d,*pos(20,50),3,col)
    for x,y in [(24,47),(23,54),(12,50),(14,54),(26,46),(16,46),(21,56)]:
        d.point(pos(x,y),pal['5'])
    # A small constellation around a faceted star.
    x,y = pos(20,50)
    for dx in (-1,1):
        d.point((x+dx,y-1),pal['Q' if attack else 'B'])
        d.point((x+dx,y+1),pal['Q' if attack else 'B'])
    star(d,*pos(15,54),2,'5')
    line('5',(29,42),(31,46),(32,51))


def fore(d, t, bob, attack):
    angle = (0, -.22, .09, .40)[t] + ((-.07,-.07,.06,.16)[t] if attack else 0)
    span = (1,.9,.9,.78)[t]
    if attack and t==3:
        span = .74
    pos, poly, line = wing(d, angle, span, bob)
    # A swept forewing with two trailing scallops.
    poly('4',(4,36),(9,25),(15,19),(24,14),(31,11),(37,10),(37,18),
         (35,25),(31,31),(34,30),(33,35),(31,39),(26,42),
         (21,42),(13,40),(6,38))
    poly('1',(4,35),(13,23),(23,18),(36,12),(36,18),(34,24),
         (29,32),(33,31),(31,37),(26,41),(22,41),(9,38))
    poly('2',(8,30),(15,24),(19,20),(35,14),(35,20),(30,29),
         (24,34),(12,38),(6,37))
    poly('3',(8,32),(18,21),(28,17),(23,27),(13,37),(8,37))
    poly('0',(6,35),(17,24),(23,24),(21,33),(10,38))
    line('4',(8,32),(18,20),(29,17))
    line('4',(9,38),(23,37),(29,34))
    # Narrow gold leading edge with a secondary row of shell-pink scales.
    poly('b',(5,35),(11,22),(19,17),(31,11),(37,10),
         (32,15),(23,19),(16,25),(9,34))
    poly('d',(7,32),(12,21),(22,15),(31,11),(37,10),
         (31,14),(20,19),(13,25))
    line('e',(8,29),(13,21),(23,15),(31,12),(37,10))
    line('f',(23,15),(30,12))
    line('e',(37,10),(36,17),(34,21))
    line('R',(16,23),(24,18),(33,15))
    line('c',(9,37),(22,39),(28,38),(32,34))
    line('e',(24,39),(28,38),(31,36))
    for x,y in [(12,31),(14,26),(29,21),(33,21),(30,28),(25,36),(30,35)]:
        d.point(pos(x,y),pal['5'])
    star(d,*pos(32,18),2 if t!=2 else 3,'e')
    star(d,*pos(13,33),2,'5')
    # A nearly eclipsed disk on each wing, ringed with hot pink fire.
    x,y = pos(22,28)
    stamp(d,x-7,y-7,"""
.....abcba
...acdeeedca
..cdbaaaaabdc
.cdaPPQQQPPadc
.baPQRSRRRQPab
cdaPRSTSRRRPada
daPQRSSSRRRQPaa
caPQRRQPPQRRPaa
caPQRRP@@@PQRPb
.aaPRP@@@@@PPa
.baPP@@@@@@@Pa
..caP@@@@@@Pa
...bcaaaaaab
.....bcdbc
""",pal)
    star(d,x+1,y-2,3 if t==1 or attack else 2,'T')
    if not attack:
        d.point((x+1,y+2),pal['E'])
        d.point((x,y+3),pal['D'])


def torso(d, t, bob, attack):
    # The striped abdomen and hanging filaments behind the gem.
    stamp(d,0,44+bob,"""
1122332111
022113422
102111233
1122111aa
1112232ab
11221211b
1011232aa
1101112a
1111122a
111122a
0011aa
abcca
1111a
1011a
abca
1112
aa2
cd
ba
b
""",pal)
    sway = (1,0,-1,0)[t]
    d.line([(6,44+bob),(12,48+bob),(13+sway,55+bob),(10+sway,60+bob)],pal['c'])
    d.line([(10+sway,60+bob),(11+sway,62+bob)],pal['e'])
    # Collar and the curved gold claws enclosing the core.
    stamp(d,0,31+bob,"""
aaabccccaa
aaaabcccddeff
adccbbbccdedee
caabcddeedcde
ddcdddeedccd
abaccccdccddef
012acbcddccc
123211bcccd
1223211bcdde
1112112bcd
00012221bc
00001121ba
00001112ac
00000112cd
00001112cd
0000112bd
000112bd
01112bc
1112bc
1aacc
acba
ba
""",pal)
    glow = dict(pal)
    if attack:
        glow.update(zip('ABCDEF', [pal[c] for c in 'PQRSTU']))
    if t in (1,2):
        glow['D']=glow['E']
    stamp(d,0,37+bob,"""
a
de
acd
Dacb
DCacb
DECac
FEDCac
FEDCab
EDBCba
DABCb
ABCb
BCb
Cb
b
""",glow)


def mask(d, t, bob, attack):
    bend = (0,-1,0,1)[t]
    stamp(d,4+bend,7+bob,"""
..........fe
........feda
......fedca
.....eedba
....dedbaf
...edcbded
...dcbdea
..dccdea
..ccdda
.bcdda
.ccdaa
.bcab
.ccb
.da
.ca
.b
""",pal)
    if t in (0,1):
        star(d,12+bend,9+bob,2,'f')
    stamp(d,0,17+bob,"""
d
ed...cb
edd..cdcb
dfeaacdeda
cdefccdded
dcdddeede
addcededaa
0badcccbda
01abcbbaab
001aa0001ab
000000000ab
000000000ab
100000001b
01000001bc
c210001ac
dab001bc
ca1abb
a001
""",pal)
    stamp(d,1,26+bob,"""
.....PQ
...PQRRS
..PQSTTS
.PRSTTSQ
.RSSSRQ
.PQRP
""",pal)
    if attack:
        star(d,5,29+bob,2,'T')


def moth(frame):
    t,attack = frame % 4, frame >= 4
    bob = (0,2,0,-2)[t]
    half,d = surface(40,80)
    lower(d,t,bob,attack)
    fore(d,t,bob,attack)
    torso(d,t,bob,attack)
    mask(d,t,bob,attack)
    if t in (0,1):
        star(d,1,42+bob,2,'T' if attack else 'E')
    im,_ = surface(80)
    im.paste(half.transpose(Image.Transpose.FLIP_LEFT_RIGHT),(0,0))
    im.paste(half,(40,0))
    return outline(im)


if __name__ == '__main__':
    path = Path(__file__).resolve().parents[2]/'public/sprites/moth.png'
    sheet,_ = surface(8*80,80)
    for i in range(8):
        frame = moth(i)
        print(i, frame.getbbox())
        sheet.paste(frame,(80*i,0))
    sheet.save(path)
