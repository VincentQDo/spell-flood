"""Sunpetal Shrine and Tempest Spire. Run python3 -B art/arena/sanctuaries.py.

Pixel artwork at 640×360. Each painting uses its own seeded layers. Shared
coordinates keep the six animated lamps, collision rim and HUD registered.
"""
import random
from random import choice, randint as ri, random as rng
from math import pi, tau, sin, cos, hypot
import numpy as np
from PIL import Image, ImageDraw

import paint as p
from paint import (W, H, X, Y, CX, CY, pt, box, line, oval, diamond, poly,
                   swatches, blend, tint, noise, glow, raster, block)

LAMPS = [(19,89),(19,261),(621,89),(621,261),(174,18),(466,18)]
GOLD = swatches('20142b 422037 773642 b45938 ea9940 ffdd7a')
JADE = swatches('081c2c 0d2933 163e46 2a5656 487668 78a87c')
MOSS = swatches('0b1d2a 112e33 14463c 1d6042 30834a 60a94c 9cca5b d7e883')
RED = swatches('1a1026 431830 78293c b33938 e45d38 ff9661')
PINK = swatches('271732 552040 813054 b24465 dd6282 f78998 ffadae ffdbbc')
WATER = swatches('0b1733 102c47 124060 155f76 218794 45a69f 89d7c6 c4ffdc')
BRONZE = swatches('190f27 3a1d32 663641 aa5c46 e08f4a ffd684')
TEAL = swatches('080e22 0f1f35 153344 1c4e5a 33717c 60a5a1')
ELECTRIC = swatches('0b1538 183f6c 2669a6 2faae6 65edff e1ffff')

dx,dy = np.minimum(X-24,616-X),np.minimum(Y-37,329-Y)
rim = np.minimum(np.minimum(dx,dy),dx+dy-16)
radius = np.hypot(X-CX,Y-CY)


def init(zone,stone,metal,floor):
    random.seed(2026+zone)
    p.nrng=np.random.default_rng(6000+zone)
    p.canvas=Image.new('RGB',(W,H))
    p.d=ImageDraw.Draw(p.canvas)
    p.floor=swatches(floor)[0]
    p.stone=stone
    p.metal=metal
    p.leaf=MOSS


def mark(x,y,r,c):
    diamond(x,y,1,r,c)
    diamond(x,y,r,1,c)


def framed(sky,edges):
    field=np.array(p.canvas,dtype='f')
    field[rim<0]=sky[rim<0]
    # Thickness of the raised platform on its exposed southern face.
    shade=(rim<0)&(rim>=-8)&(dx>=0)&(Y>310)
    face=np.array(p.stone)[np.where(X%19<2,0,1)]
    field[shade]=face[shade]
    for k,col in enumerate(edges):
        field[rim==k]=col
    raster(field)


class Inlay:
    """Etched floor relief drawn in a rotating local frame."""
    def __init__(self):
        self.mask=Image.new('L',(W,H))
        self.pen=ImageDraw.Draw(self.mask)

    def circle(self,r,v,x=CX,y=CY):
        self.pen.ellipse((x-r,y-r,x+r,y+r),outline=v)

    def pos(self,a,u,v):
        return (CX+round(u*cos(a)-v*sin(a)),CY+round(v*cos(a)+u*sin(a)))

    def motif(self,a,col,*points,solid=False):
        pts=[self.pos(a,u,v) for u,v in points]
        if solid:
            self.pen.polygon(pts,fill=col)
        else:
            self.pen.line(pts,fill=col)

    def draw(self,tone):
        alpha=np.asarray(self.mask,dtype='f')/255
        wear=(.94+.21*noise(17)+.12*noise(3)).clip(.3,1.2)
        result=np.asarray(p.canvas,dtype='f')
        result+=(alpha*wear)[:,:,None]*np.array(tone)
        shadow=(np.roll(alpha,1,axis=0)-alpha).clip(0,1)
        result-=(shadow*wear)[:,:,None]*[31,38,35]
        raster(result)


def lotus():
    seal=Inlay()
    for r,c in [(97,66),(94,148),(93,70),(86,99),(83,84),(70,95),(53,50),(32,72),(12,128),(9,89)]:
        seal.circle(r,c)
    for j in range(96):
        a=j*tau/96
        seal.motif(a,145,(87,0),(90,2),(93,0))
        if j%2==0:
            seal.motif(a,126,(87,-3),(91,0),(87,3))
    for j in range(8):
        a=j*tau/8
        b=a+tau/16
        # An almond-shaped petal with double inset veins.
        for angle,start,end,width in [(b,16,65,13),(a,10,78,14)]:
            points=[(start,0),(start+9,-7),(end-26,-width),(end-16,1-width),
                    (end-8,-7),(end,0),(end-8,7),(end-16,width-1),
                    (end-26,width),(start+9,7),(start,0)]
            seal.motif(angle,6,*points,solid=True)
            seal.motif(angle,146,*points)
            for side in [-1,1]:
                seal.motif(angle,88,(start+1,0),(end-27,side*9),(end-17,side*8),(end-5,0))
            seal.motif(angle,117,(start+2,0),(end-18,4),(end-8,0),(end-18,-4),(start+2,0))
        seal.motif(a,163,(77,0),(90,-5),(103,0),(90,5),(77,0),solid=True)
        seal.motif(a,0,(81,0),(90,-4),(99,0),(90,4),(81,0),solid=True)
        seal.motif(a,191,(86,0),(91,-2),(94,0),(91,2),(86,0),solid=True)
        for side in [-1,1]:
            seal.motif(b,125,(64,0),(72,side*2),(74,side*7),(71,side*10),
                       (70,side*7),(76,side*4),(79,side*9),(77,side*14),
                       (73,side*20),(72,side*23))
            seal.motif(b,89,(75,0),(79,side*4),(84,0))
    seal.draw((110,93,32))

    # Small carp carved into opposite corners of the slate walk, turning
    # towards the lotus in the middle. The engraving is almost worn away.
    wave=Inlay()
    for side in [-1,1]:
        def turn(u,v):
            return CX+side*(185+u), CY+side*(68+v)
        def curl(color,*path,solid=False):
            points=[turn(u,v) for u,v in path]
            if solid:
                wave.pen.polygon(points,fill=color)
            else:
                wave.pen.line(points,fill=color)
        curl(76,(-26,-9),(-19,-15),(-12,-15),(0,-9),(6,1),(17,9),(25,8))
        curl(72,(-26,-9),(-18,-6),(-9,-5),(-1,-1),(7,8),(14,10),(25,8))
        curl(67,(-12,-15),(-5,-19),(3,-18),(-5,-12))
        curl(70,(-14,-5),(-11,1),(-8,3),(-2,2),(-9,-5))
        curl(76,(13,9),(22,4),(33,1),(28,7),(21,10),(30,11),(35,17),(24,16),(16,11))
        curl(60,(-16,-15),(-14,-12),(-15,-10),(-20,-6))
        curl(48,(-10,-10),(-1,-5),(3,2),(11,7))
        curl(100,(-21,-10),(-20,-12),(-18,-11),(-20,-10),solid=True)
        for x,y,r in [(-8,-9,29),(-8,-9,34),(28,8,19),(28,8,24)]:
            u,v=turn(x,y)
            q=0 if side==1 else 180
            wave.pen.arc((u-r,v-r,u+r,v+r),q+68,q+164,fill=49)
            wave.pen.arc((u-r,v-r,u+r,v+r),q+236,q+287,fill=48)
        for x,y,r in [(-32,-19,2),(-37,-12,1),(3,13,2),(35,-6,1)]:
            wave.circle(r,57,*turn(x,y))
    # Keep the etched fish wear independent from the foliage placement seed.
    scene_noise=p.nrng
    p.nrng=np.random.default_rng(366)
    wave.draw((88,94,41))
    p.nrng=scene_noise


def carp(x,y,side=1,turned=False):
    """Paint a koi from above, including a fan tail and pale fins."""
    def xy(u,v):
        return (x+v,y+u*side) if turned else (x+u*side,y+v)
    def shape(col,*uv):
        poly(col,*(xy(u,v) for u,v in uv))
    c=swatches('102a45 a45a33 d78536 ffb847 ffe889 fff5c9')
    body=[(-7,0),(-3,-3),(3,-3),(7,-1),(7,1),(5,3),(0,3),(-7,1)]
    shape(c[0],*((u,v+2) for u,v in body))
    shape(c[2],(-6,0),(-12,-3),(-11,0),(-13,3),(-8,2))
    shape(c[3],(-6,0),(-12,-2),(-9,1),(-11,2))
    for s in [-1,1]:
        shape(c[4],(2,2*s),(-2,5*s),(0,2*s))
    shape(c[3],*body)
    shape(c[2],(-3,0),(3,1),(6,0),(5,3),(0,3))
    shape(c[5],(1,-2),(4,-2),(4,0),(1,2))
    shape(c[4],(-6,0),(-2,-2),(0,-2),(-2,0))
    for s in [-1,1]:
        pt(*xy(5,s),c[0])
    glow(x,y,19,12,GOLD[4],.11)


def pond():
    patches=noise(23,10)*.74 + noise(9,3)*.44 + noise(4,1)*.15
    levels=(2.6+patches*2).clip(0,5).astype(int)
    a=np.array(WATER)[levels]
    raster(a)
    for _ in range(2900):
        x,y=ri(0,639),ri(0,359)
        if rim[y,x]>0: continue
        c=WATER[ri(2,5)]
        box(x,y,ri(1,7),1,c)
        if rng()<.09:
            box(x+1,y-1,ri(1,3),1,WATER[6])
    for x,y in [(13,136),(622,214),(196,29),(512,15),(97,349),(418,348)]:
        for r in [6,10,16]:
            p.d.arc((x-r,y-r//2,x+r,y+r//2),20,158,fill=WATER[5])
            p.d.arc((x-r,y-r//2,x+r,y+r//2),199,323,fill=WATER[4])
        mark(x,y,2,WATER[7])
    for x,y in [(122,31),(141,26),(209,6),(271,13),(395,5),(448,29),
                (527,24),(6,69),(18,114),(11,221),(624,151),(620,247),
                (630,282),(129,343),(217,337),(443,344),(523,353)]:
        for _ in range(ri(2,4)):
            xx,yy=x+ri(-8,8),y+ri(-3,3)
            w=ri(3,6)
            oval(xx,yy+1,w,3,WATER[0])
            oval(xx,yy,w,3,MOSS[3])
            line(MOSS[5],(xx-w,yy),(xx-2,yy-2),(xx+2,yy-2))
            line(WATER[1],(xx+1,yy+1),(xx+w,yy+2))
        if rng()<.5:
            oval(x,y-2,3,2,PINK[4])
            box(x-1,y-3,3,2,PINK[7])
    for x,y,s in [(115,15,1),(205,18,-1),(235,12,1),(398,27,1),(514,21,-1),
                  (191,348,-1),(242,342,1),(410,349,-1),(485,344,1)]:
        carp(x,y,s)
    for x,y,s in [(13,143,-1),(15,232,1),(625,134,1),(631,223,-1)]:
        carp(x,y,s,True)
    return np.array(p.canvas)


def shrine_stones():
    p.paving()
    field=np.asarray(p.canvas,dtype='f')
    fade=np.clip(1-rim/72,0,1)
    field+=(np.array(JADE[0])-field)*(fade**1.5)[:,:,None]*.55
    field[radius<94]*=[.91,.92,1.03]
    field[radius<84]*=[1,.91,.93]
    field+=noise(48)[:,:,None]*[7,6,4]
    raster(field)
    lotus()
    # Patches of moss spreading inward through the seams.
    growth=p.patches()
    field=np.asarray(p.canvas,dtype='f')
    dapple=noise(12,7)+noise(5,3)*.47+noise(2)*.31
    leaf=np.array(MOSS)[np.clip((3.4+growth*.48+dapple).astype(int),1,5)]
    field+=(leaf-field)*np.clip(np.floor((growth+.08)*5)/4,0,.92)[:,:,None]
    raster(field)
    for _ in range(3700):
        x,y=ri(20,620),ri(29,339)
        if growth[y,x]>.09:
            k=ri(2,4)
            box(x,y,ri(1,4),1,MOSS[k])
            if rng()<.2: p.tuft(x,y,MOSS[1:k+2],ri(3,6))
        elif growth[y,x]>0: p.leaf_blade(x,y,ri(2,4),ri(1,2))
    for _ in range(128):
        x,y=ri(32,608),ri(42,325)
        if rim[y,x]>55 and rng()>.23: continue
        for _ in range(ri(1,4)):
            u,v=x+ri(-8,8),y+ri(-6,6)
            c=blend(PINK[ri(4,6)],p.floor,.43 if rim[y,x]<34 else .68)
            box(u,v,2,1,c)
            pt(u+2,v-1,c)
    for x in [83,557]:
        for y in [82,287]:
            glow(x,y,122,98,(46,119,55),.19)


def lantern(x,y):
    # Warm light behind paper lattice in carved stone garden lanterns.
    oval(x,y+16,12,5,JADE[0])
    block(x-9,y+11,19,6,3)
    block(x-5,y+7,11,7,3)
    block(x-10,y+3,21,5,3)
    box(x-7,y-8,15,14,JADE[0])
    box(x-5,y-6,11,11,GOLD[3])
    box(x-4,y-4,9,8,GOLD[5])
    for u in [-3,3]:
        box(x+u,y-6,1,10,GOLD[2])
    box(x-5,y-2,11,1,GOLD[3])
    diamond(x,y,3,4,(255,249,170))
    for w,u,c in [(13,-6,0),(12,-8,2),(11,-9,4),(9,-10,3),(6,-12,4),(4,-13,5)]:
        box(x-w,y+u,2*w+1,2,JADE[c])
    for s in [-1,1]:
        line(JADE[5],(x+s*12,y-8),(x+s*9,y-8),(x+s*4,y-13))
    diamond(x,y-15,3,4,GOLD[2])
    diamond(x,y-16,2,3,GOLD[5])
    glow(x,y,47,48,(255,137,39),.44)
    glow(x,y,16,16,(255,210,86),.33)


def torii(x,y):
    # Vermilion gate with a swept black-tile cap and a festival rope.
    for s in [-1,1]:
        xx=x+27*s
        block(xx-7,y-8,15,8,4)
        box(xx-4,y-33,9,33,RED[0])
        box(xx-3,y-32,7,29,RED[3])
        box(xx-3,y-26,2,21,RED[4])
        box(xx+2,y-27,2,22,RED[2])
        box(xx-4,y-7,9,6,RED[0])
        box(xx-4,y-8,9,2,GOLD[4])
    box(x-36,y-23,73,5,RED[0])
    box(x-36,y-23,73,3,RED[3])
    box(x-35,y-23,71,1,RED[5])
    for u in [-36,36]:
        box(x+u,y-23,2,4,GOLD[4])
    for u in range(-46,47):
        v=y-32-max(0,abs(u)-27)**2//61
        box(x+u,v-2,1,7,RED[0])
        box(x+u,v,1,2,RED[4])
        box(x+u,v-4,1,4,JADE[0])
        pt(x+u,v-4,JADE[5] if u%3==0 else JADE[3])
        if abs(u)<37:
            box(x+u,y-27,1,2,RED[3])
    box(x-5,y-31,11,14,GOLD[0])
    box(x-4,y-30,9,11,GOLD[4])
    box(x-3,y-29,7,9,RED[1])
    diamond(x,y-25,2,3,GOLD[5])
    for u in range(-23,24):
        v=y-12-u*u//78
        box(x+u,v,1,2,GOLD[2])
        pt(x+u,v,GOLD[5])
        if u%8==0:
            line((250,240,188),(x+u,v+1),(x+u-2,v+3),(x+u,v+4),(x+u-2,v+7))


def bridge():
    for i in range(9):
        for y in [i*5-4,324+i*5]:
            block(290,y,61,5,2,[RED[0],RED[1],RED[1],RED[2],RED[2],RED[3]])
            for x in [295,345]:
                pt(x,y+2,GOLD[3])
    for x in [289,351]:
        for y in [-9,328]:
            box(x-2,y,5,43,RED[0])
            box(x-1,y,3,42,RED[3])
            box(x-1,y,1,42,RED[4])
            for v in (0,19,38):
                block(x-3,y+v,7,5,3,GOLD)
    for x in [0,612]:
        for i in range(6):
            block(x+5*i,168,6,31,3,[RED[0],RED[1],RED[1],RED[2],RED[2],RED[3]])
    for x in [0,609]:
        for y in [166,199]:
            box(x,y,31,4,RED[1])
            box(x,y,31,2,RED[4])
            block(x+11,y-4,8,5,6,GOLD)
    torii(320,40)
    torii(320,362)


def blossom(x,y,k):
    for u,v in [(0,-2),(-2,-1),(2,-1),(-1,1),(1,1)]:
        box(x+u,y+v,2,2,PINK[k])
    box(x,y,2,1,GOLD[5])


def crown(cx,cy,w,h):
    # Scalloped shelves of blossoms. Their undersides stay plum-colored.
    buds=[]
    for _ in range(w*h//6):
        a=rng()*tau
        r=rng()**.54
        x=cx+round(cos(a)*r*w)
        y=cy+round(sin(a)*r*h)
        buds.append((x,y,ri(3,7),ri(3,5)))
    for x,y,u,v in buds:
        oval(x,y+3,u+1,v+1,PINK[0])
    for x,y,u,v in buds:
        oval(x,y+2,u,v,PINK[1])
        for _ in range(4):
            oval(x+ri(-u,u),y+ri(-v,v),ri(1,3),ri(1,3),PINK[ri(1,3)])
    for x,y,u,v in buds:
        k=ri(2,4) if y>cy-1 else ri(3,5)
        oval(x,y-2,u-1,v-1,PINK[k])
        for _ in range(4):
            xx,yy=x+ri(-u,u),y+ri(-v,v)-2
            box(xx,yy,ri(2,4),ri(1,3),PINK[choice([k+1,k,k,k-1])])
            if rng()<.4: pt(xx+1,yy-1,PINK[k+2])
    for _ in range(w*h//14):
        x=cx+ri(-w,w)
        y=cy+ri(-h,h)-1
        if hypot((x-cx)/w,(y-cy)/h)>1: continue
        k=ri(3,5) if y>cy else ri(4,6)
        box(x-1,y-1,3,2,PINK[k+1])
        box(x,y-2,1,3,PINK[k])
        pt(x+2,y+1,PINK[k+1])
    for _ in range(w//12):
        blossom(cx+ri(-w,w),cy+ri(-h,h),ri(5,6))


def tree(x,y,s,low=False):
    bark=swatches('140f24 2b1728 492030 652e35 8b4946 b56852')
    def branch(pts,width):
        for k,w,n in [(0,width+3,2),(1,width+1,0),(2,width//2+1,-1),
                      (3,width//3,-2),(4,1,-3)]:
            p.d.line([(x+u*s,y+v+n) for u,v in pts],fill=bark[k],width=max(w,1))
    branch([(-7,6),(1,0),(-2,-14),(8,-26),(9,-39),(6,-46)],9)
    branch([(0,-9),(19,-18),(26,-25),(35,-22),(48,-31)],5)
    branch([(5,-23),(-9,-28),(-13,-40),(-31,-45)],5)
    branch([(25,-23),(27,-38),(44,-46)],3)
    branch([(3,-2),(24,0),(33,-6)],3)
    for u,v,w,h in ([(-21,-22,16,8),(9,-31,15,9),(29,-20,14,6),(49,-30,15,6)]
                    if low else [(-14,-32,23,13),(6,-49,25,15),(42,-46,19,9),
                                 (66,-36,16,7),(20,-38,17,9),(49,-29,17,7),
                                 (13,-23,17,7),(-19,-11,14,8)]):
        crown(x+s*u,y+v,w,h)
    for _ in range(5):
        xx=x+s*ri(-8,25)
        p.tuft(xx,y+ri(-1,5),MOSS[1:6],ri(3,9))


def shrine():
    init(5,JADE,GOLD,'2d514d')
    sky=pond()
    shrine_stones()
    framed(sky,[JADE[0],JADE[4],JADE[3],JADE[2],JADE[3],JADE[1],JADE[3]])
    for x in range(42,600,19):
        for y in [40,326]:
            box(x,y-2,1,6,JADE[1])
            diamond(x+9,y,4,2,JADE[2])
            diamond(x+9,y,3,1,JADE[4])
    for y in range(59,312,19):
        for x in [27,613]:
            box(x-2,y,6,1,JADE[1])
    bridge()
    for x,y,w,h in [(25,58,19,11),(73,37,15,7),(150,37,12,6),(262,30,15,6),
                    (382,23,17,6),(493,38,17,4),(591,36,20,7),(626,56,19,11),
                    (24,115,7,8),(19,157,10,7),(614,229,8,11),(614,294,9,8),
                    (31,322,17,14),(78,333,22,11),(254,330,19,6),(390,327,17,5),
                    (503,328,14,6),(561,337,23,10),(616,329,20,10)]:
        p.shrub(x,y,w,h)
    tree(19,52,1)
    tree(621,46,-1)
    tree(30,363,1)
    tree(617,362,-1)
    tree(8,313,-1,True)
    tree(632,330,1,True)
    crown(258,3,18,6)
    crown(372,2,21,6)
    crown(142,-4,15,6)
    crown(389,361,19,7)
    crown(251,360,18,8)
    for x,y in LAMPS:
        lantern(x,y)
    for x,y in [(127,39),(229,32),(412,40),(553,37),(156,328),(448,334)]:
        block(x-5,y-4,11,8,4)
        diamond(x,y-6,3,5,GOLD[2])
        diamond(x,y-7,2,4,GOLD[5])
        glow(x,y-6,31,31,(255,165,42),.28)
    # Lantern tassels under the flowering boughs.
    for x,y,h in [(67,27,11),(93,15,13),(556,20,18),(593,25,12),(57,331,13),(578,334,14)]:
        line(RED[1],(x+1,y),(x+1,y+h+5))
        line(GOLD[4],(x,y),(x,y+h))
        diamond(x,y+h,2,3,GOLD[3])
        diamond(x,y+h-1,1,2,GOLD[5])
        line(RED[4],(x,y+h+3),(x,y+h+6))
        glow(x,y+h,15,14,GOLD[4],.14)
    # Gently striped peach shafts of light stream through the trees.
    field=np.asarray(p.canvas,dtype='f')
    light=np.zeros((H,W),'f')
    for offset,width,power in [(154,32,.52),(187,7,.51),(229,17,.33),(382,52,.55),
                               (423,13,.54),(453,5,.4),(559,26,.35),(683,50,.53)]:
        light+=np.maximum(0,1-abs(X+.78*Y-offset)/width)**.8*power
    light*=1-Y/H
    field+=np.floor(light*6)[:,:,None]*[9,7,2]
    shaded=np.maximum(0,1-np.hypot(dx/110,dy/83))
    field+=(np.array(JADE[0])-field)*(shaded*(rim>=0))[:,:,None]*.33
    field+=np.clip(-rim/22,0,1)[:,:,None]*[-6,-5,-1]
    raster(field)
    p.canvas.save(p.ROOT/'zone5.png')



# Tempest Spire ---------------------------------------------------------------

CLOUD = swatches('101632 172449 263366 364781 485d94 597ab0 7c9bc8 95bbdb bde4f3')
DECK = swatches('0e162c 19233c 22314a 304460 415573 516a82')
SHIP = swatches('141432 30254c 60446a a26868 e6a170 ffda91')


def thunderhead(x,y,w,h,k):
    # Distinct overlapping shelves with broken silver linings at the top.
    masses=[]
    for _ in range(ri(7,14)):
        a=rng()*pi
        xx=x+round(w*cos(a)*rng())
        yy=y-round(h*sin(a)*.55)+ri(-3,3)
        u=ri(w//5,w//2)
        v=ri(h//3,h)
        masses.append((xx,yy,u,v))
    for j,col in [(0,k+2),(2,k+1),(5,k),(11,k-1)]:
        for xx,yy,u,v in masses:
            oval(xx,yy+j,u,v,CLOUD[col])
    for _ in range(w//3):
        xx=x+ri(-w,w)
        yy=y+ri(-h,h//3)
        box(xx,yy,ri(2,10),1,CLOUD[k-1 if rng()<.6 else k])


def lightning(x,y,flip):
    a=[(x,y),(x+8*flip,y+9),(x+4*flip,y+10),(x+19*flip,y+21),
       (x+13*flip,y+21),(x+34*flip,y+39)]
    b=[a[3],(x+26*flip,y+22),(x+30*flip,y+28),(x+43*flip,y+31)]
    c=[a[1],(x+16*flip,y+9),(x+21*flip,y+14)]
    p.d.line(a,width=4,fill=CLOUD[4])
    p.d.line(b,width=2,fill=CLOUD[4])
    line(CLOUD[7],*b)
    line(CLOUD[7],*c)
    line(CLOUD[8],*a)
    glow(x+13*flip,y+16,40,41,CLOUD[6],.51)


def airship(x,y,s,w=18):
    """A bronze-ribbed dirigible with its little suspended nacelle."""
    k=SHIP
    def xy(a,b):
        return (x+s*a,y+b)
    def shape(c,*path):
        poly(c,*(xy(a,b) for a,b in path))
    shape(k[0],(-w+5,-4),(-w-4,-10),(-w-1,-2),(-w-4,7),(-w+6,3))
    shape(k[3],(-w+4,-4),(-w-3,-9),(-w+1,-3))
    for a in [-10,-6,1,8]:
        line(k[0],xy(a,3),xy(a//2,12))
    shape(k[0],(-9,9),(10,9),(6,14),(-5,14))
    shape(k[2],(-7,10),(8,10),(5,12),(-5,12))
    line(k[4],xy(-6,11),xy(7,11))
    for a in [-4,0,4]:
        pt(*xy(a,11),k[5])
    oval(x,y,w,8,k[0])
    oval(x,y-1,w-1,6,k[1])
    oval(x,y-2,w-2,5,k[2])
    oval(x,y-3,w-4,3,k[3])
    line(k[4],xy(-w+3,-3),xy(w-3,-3))
    for a in [-13,-7,0,7,13]:
        m=1 if a>0 else -1 if a<0 else 0
        v=7 if abs(a)<10 else 5
        line(k[0],xy(a,-v),xy(a+m,0),xy(a,v))
        line(k[3],xy(a-1,-v),xy(a+m-1,0),xy(a-1,v))
        pt(*xy(a-1,-3),k[5])
    line(k[3],xy(-w+1,1),xy(w,1))
    diamond(*xy(w-1,0),3,3,k[1])
    diamond(*xy(w-1,0),2,2,k[4])
    pt(*xy(w,0),k[5])
    glow(*xy(w,0),11,8,GOLD[4],.27)


def storm():
    box(0,0,W,H,CLOUD[0])
    for y in [-6,19,42,78,120,165,213,252,285,318,349,374]:
        for x in range(0,W+36,42):
            if x>55 and x<585 and 62<y<315:continue
            thunderhead(x+ri(-9,9),y+ri(-7,7),ri(22,43),ri(14,23),ri(1,4))
    for x,y,s in [(105,-4,1),(256,-10,-1),(580,-4,-1),(8,102,-1),
                  (644,188,-1),(108,325,1),(490,322,1),(567,333,-1)]:
        lightning(x,y,s)
    for x,y in [(0,69),(175,51),(644,234),(516,37),(83,361),(355,374),(555,351)]:
        glow(x,y,112,85,(68,122,174),.46)
    for x,y in [(56,14),(150,9),(271,7),(400,33),(557,14),(612,6)]:
        # The occasional far-off tower breaks through the clouds.
        poly(CLOUD[1],(x,y-24),(x-6,y+3),(x-4,y+29),(x+5,y+32),(x+4,y-1))
        line(CLOUD[4],(x,y-24),(x-6,y+3),(x-5,y+15))
        box(x+1,y+1,1,6,CLOUD[5])
    airship(210,10,1)
    airship(499,12,-1)
    airship(135,347,-1)
    for x,y in [(10,179),(143,42),(233,45),(470,49),(614,176),(103,376),(344,372),(518,375)]:
        thunderhead(x,y,41,16,4)
    for _ in range(1250):
        x,y=ri(0,639),ri(0,359)
        if rim[y,x]>0:continue
        box(x,y,ri(1,7),1,CLOUD[ri(2,5)])
    # Bring value contrast down below the game's sparks and warnings.
    field=np.asarray(p.canvas,dtype='f')
    field*=np.array([.84,.9,1.0])
    raster(field)
    return np.asarray(p.canvas)


def dynamo():
    copper=Inlay()
    plasma=Inlay()
    for r,col in [(99,66),(96,143),(95,107),(86,143),(82,81),(78,87),(70,64),
                  (48,132),(46,73),(39,113),(26,96),(17,139),(13,80)]:
        copper.circle(r,col)
    for j in range(48):
        a=tau*j/48
        copper.motif(a,83,(86,-3),(89,-3),(91,-1),(95,-1))
        copper.motif(a,120,(86,3),(89,3),(91,1),(95,1))
        if j%2==0:
            copper.motif(a,108,(70,-4),(76,-4),(76,4),(70,4))
            copper.motif(a,66,(70,-2),(74,-2),(74,2),(70,2))
    for j in range(12):
        a=tau*j/12
        # Swept regulator vanes in the outer casing.
        blade=[(46,8),(54,7),(63,2),(68,-6),(62,-21),(58,-22),(56,-11),(49,-2),(46,3)]
        copper.motif(a,46,*blade,solid=True)
        copper.motif(a,134,*blade)
        copper.motif(a,96,(48,6),(54,4),(61,-4),(62,-16))
        copper.motif(a,76,(80,-5),(88,-5),(91,-3),(98,-3),(99,3),(91,3),(88,5),(80,5))
        plasma.motif(a,127,(80,-2),(86,-2),(89,0),(86,2),(80,2),solid=True)
        if j%3==0:
            copper.motif(a,151,(87,-6),(99,-6),(107,0),(99,6),(87,6))
            plasma.motif(a,178,(90,0),(98,-3),(103,0),(98,3),solid=True)
    for j in range(6):
        a=tau*j/6
        plasma.motif(a,149,(16,0),(31,-9),(27,-2),(44,-4),(26,7),(30,1),(16,0))
        plasma.motif(a,86,(20,0),(29,-4),(27,-2),(38,-3),(28,4),(30,0))
        plasma.motif(a,132,(0,0),(9,-2),(13,0),(9,2),(0,0))
        copper.motif(a,113,(37,12),(43,14),(39,19),(37,12))
    for r in [12,42,81,92]:
        plasma.circle(r,83)
    # Copper busbars link the central turbine to the four landing pads.
    for s in [-1,1]:
        for v in [-1,1]:
            def wire(mask,offset,color):
                path=[(95,offset),(121,offset),(149,offset+28),(149,offset+48),
                      (181,offset+80),(238,offset+80),(264,offset+106)]
                pts=[(CX+s*x,CY+v*y) for x,y in path]
                mask.pen.line(pts,fill=color)
            for q in [0,5,7]:
                wire(copper,8+q,84)
            wire(plasma,11,65)
            for x,y,r in [(122,11,4),(146,57,5),(216,91,4),(239,91,7),(274,111,9)]:
                x,y=CX+x*s,CY+y*v
                copper.circle(r,94,x,y)
                copper.circle(r-2,77,x,y)
                plasma.circle(1,115,x,y)
    # Winged lightning insignia on either side of the landing deck.
    for s in [-1,1]:
        def trace(mask,k,*points):
            mask.pen.line([(CX+s*(266-u),CY+v) for u,v in points],fill=k)
        def bolt(mask,k,*points):
            mask.pen.polygon([(CX+s*(266-u),CY+v) for u,v in points],fill=k)
        for i in range(4):
            x=7+i*7
            y=-12+i*7
            trace(copper,82,(0,y-2),(x+9,y-2),(x+17,y-9),(58,y-9))
            trace(copper,53,(4,y+1),(x+10,y+1),(x+19,y-6),(62,y-6))
        copper.pen.ellipse((CX+s*204-17,CY-17,CX+s*204+17,CY+17),fill=0)
        copper.circle(17,87,CX+s*204,CY)
        copper.circle(20,72,CX+s*204,CY)
        plasma.circle(15,60,CX+s*204,CY)
        bolt(plasma,72,(59,-10),(69,-10),(61,-1),(67,-1),(55,12),(59,2),(54,2))
        trace(copper,72,(82,0),(103,0),(108,-5),(120,-5))
        trace(copper,55,(83,4),(100,4),(103,7),(108,7))
    copper.draw((114,71,25))
    plasma.draw((34,119,131))


def plate(x,y,w,h):
    # Hammered steel plating with a sheared corner, welds and raised rivets.
    c=tint(p.floor,ri(-6,5))
    box(x,y,w,h,tint(c,-15))
    box(x+1,y+1,w-2,h-2,tint(c,-6))
    poly(c,(x+2,y+2),(x+w-3,y+2),(x+w-3,y+h-5),(x+w-6,y+h-2),(x+2,y+h-2))
    line(tint(c,7),(x+1,y+h-5),(x+1,y+1),(x+w-3,y+1))
    for xx,yy in [(x+3,y+3),(x+w-5,y+h-5)]:
        box(xx,yy,2,2,tint(c,-11))
        pt(xx,yy,tint(c,10))
    if rng()<.55:
        v=ri(5,h-3)
        u=ri(6,w-7)
        line(tint(c,3),(x+u,y+v),(x+u+3,y+v-3))
    if rng()<.13:
        for u in [0,3,6]:
            line(tint(c,-8),(x+w-11+u,y+7),(x+w-9+u,y+5))


def skydeck():
    for j in range(18):
        for i in range(19):
            x,y=i*38-18*(j%2),j*22-5
            plate(x,y,38,22)
    field=np.asarray(p.canvas,dtype='f')
    dark=(1-rim/95).clip(0,1)
    field+=(np.array(TEAL[0])-field)*(dark**1.32)[:,:,None]*.59
    field[radius<96]*=[.88,.83,.88]
    field[radius<80]*=[.95,1.04,1.09]
    field+=noise(41)[:,:,None]*[7,8,9]
    field+=noise(9,7)[:,:,None]*[2,3,4]
    raster(field)
    dynamo()


def conduit(x,y,length,vertical=False):
    """Copper pipes bound with intermittent brass straps."""
    for q in [0,6]:
        for j,col in enumerate([0,2,4,3,2,0]):
            u=q+j
            if vertical: box(x+u,y,1,length,BRONZE[col])
            else: box(x,y+u,length,1,BRONZE[col])
    for i in range(1,length-5,23):
        if vertical:
            box(x-1,y+i,14,6,TEAL[0])
            box(x-1,y+i,14,4,TEAL[3])
            box(x-1,y+i,14,1,TEAL[5])
            box(x-1,y+i+3,14,1,TEAL[1])
        else:
            box(x+i,y-1,6,14,TEAL[0])
            box(x+i,y-1,4,14,TEAL[3])
            box(x+i,y-1,1,14,TEAL[5])
            box(x+i+3,y-1,1,14,TEAL[1])


def bezel(x,y,r):
    for radius,k in [(r+2,0),(r+1,2),(r,4),(r-1,3),(r-2,1)]:
        oval(x,y,radius,radius,BRONZE[k])
    for i in range(8):
        a=tau*i/8
        u=x+round(cos(a)*(r-1))
        v=y+round(sin(a)*(r-1))
        pt(u,v,BRONZE[5])


def turbine(x,y,r):
    # An open fan with a double copper shroud.
    oval(x,y+3,r+5,r+5,TEAL[0])
    for j,c in [(4,2),(3,3),(2,1)]:
        oval(x,y,r+j,r+j,TEAL[c])
    bezel(x,y,r)
    oval(x,y,r-2,r-2,TEAL[0])
    for i in range(8):
        a=tau*i/8
        def tip(u,v):
            return x+round(cos(a)*u-sin(a)*v),y+round(sin(a)*u+cos(a)*v)
        poly(TEAL[3],tip(1,0),tip(r-7,-6),tip(r-3,-3),tip(r-3,2))
        poly(TEAL[4],tip(1,0),tip(r-3,-2),tip(r-3,2))
        line(TEAL[5],tip(4,0),tip(r-5,1))
        pt(*tip(r-4,2),ELECTRIC[3])
    bezel(x,y,5)
    diamond(x,y,3,3,ELECTRIC[2])
    diamond(x,y,2,2,ELECTRIC[4])
    pt(x,y,ELECTRIC[5])
    glow(x,y,37,38,ELECTRIC[3],.32)


def spire(x,y,h,w):
    """Turquoise flying buttress of the conductor sanctuary."""
    block(x-w-3,y-10,2*w+7,7,6)
    block(x-w-1,y-13,2*w+3,7,5)
    poly(TEAL[0],(x-w,y-9),(x-w,y-h//2),(x,y-h),(x+w,y-h//2),(x+w,y-9))
    poly(TEAL[2],(x-w+1,y-9),(x-w+1,y-h//2),(x,y-h+3),(x,y-9))
    poly(TEAL[3],(x-w+1,y-9),(x-w+1,y-h//2),(x,y-h+3),(x-2,y-12))
    poly(TEAL[1],(x+1,y-10),(x,y-h+3),(x+w-2,y-h//2),(x+w-2,y-10))
    line(TEAL[5],(x-w+1,y-10),(x-w+1,y-h//2),(x,y-h+2))
    line(TEAL[4],(x+w-1,y-10),(x+w-1,y-h//2),(x,y-h+2))
    for s in [-1,1]:
        line(BRONZE[2],(x+s*(w-3),y-11),(x+s*(w-3),y-h//2),(x,y-h+6))
        line(BRONZE[4],(x+s*(w-4),y-11),(x+s*(w-4),y-h//2),(x,y-h+6))
        line(TEAL[4],(x+s*(w-1),y-h//2),(x,y-h//3))
        poly(BRONZE[1],(x+s*w,y-10),(x+s*(w+3),y-h//2+1),
             (x+s*(w-1),y-h//2+3),(x+s*(w-4),y-11))
    diamond(x,y-h//2,4,h//3,TEAL[0])
    diamond(x,y-h//2,3,h//3-4,BRONZE[3],True)
    diamond(x,y-h//2,1,h//3-6,ELECTRIC[3])
    line(ELECTRIC[5],(x,y-h//2-2),(x,y-h//2+4))
    diamond(x,y-h+4,2,4,BRONZE[4])
    glow(x,y-h//2,19,33,ELECTRIC[3],.25)


def pylon(x,y):
    # Suspended high-voltage shard, two copper horns, and an induction coil.
    block(x-11,y+10,23,9,5)
    for k in range(3):
        oval(x,y+17-3*k,8,3,BRONZE[0])
        oval(x,y+16-3*k,8,3,BRONZE[3])
        line(BRONZE[5],(x-6,y+17-3*k),(x-3,y+18-3*k))
    oval(x,y+9,6,3,TEAL[0])
    oval(x,y+9,4,2,ELECTRIC[3])
    for s in [-1,1]:
        poly(TEAL[0],(x+s*5,y+15),(x+s*14,y+5),(x+s*13,y-9),
             (x+s*8,y-3),(x+s*8,y+4),(x+s*4,y+9))
        poly(BRONZE[2],(x+s*6,y+12),(x+s*13,y+4),(x+s*12,y-7),
             (x+s*9,y-3),(x+s*9,y+4))
        line(BRONZE[4],(x+s*6,y+11),(x+s*11,y+5),(x+s*11,y-5))
        diamond(x+s*11,y-6,2,3,BRONZE[5])
        line(ELECTRIC[4],(x+s*11,y-6),(x+s*8,y-1),(x+s*6,y-3),(x+s*4,y+1))
    diamond(x,y-1,7,13,ELECTRIC[0])
    diamond(x,y-1,6,12,ELECTRIC[3])
    poly(ELECTRIC[2],(x-5,y),(x,y-12),(x,y+8))
    poly(ELECTRIC[4],(x+1,y-11),(x+5,y-1),(x,y+9))
    poly(ELECTRIC[1],(x-5,y),(x,y+3),(x,y+9))
    line(ELECTRIC[5],(x,y-13),(x-5,y-2))
    diamond(x,y-2,2,7,ELECTRIC[5])
    mark(x-3,y-6,2,ELECTRIC[5])
    glow(x,y,55,54,ELECTRIC[3],.45)
    glow(x,y-1,20,23,ELECTRIC[4],.35)


def sanctuary(x,y):
    # Riveted temple doorway flanked by tall paired spires.
    box(x-33,y-51,67,56,TEAL[0])
    for j in range(9):
        w=26-j
        k=y-j*4
        box(x-w,k,2*w+1,4,TEAL[1])
        box(x-w,k,2*w+1,1,TEAL[3])
        box(x-3,k,7,1,BRONZE[2])
    for side in [-1,1]:
        xx=x+side*36
        spire(xx+side*17,y-3,33,7)
        spire(xx,y,49,11)
        for i in range(5):
            box(x+side*(25-i)-1,y-2-i*4,4,3,BRONZE[4-i%2])
    poly(TEAL[0],(x-22,y-12),(x-22,y-31),(x,y-47),(x+22,y-31),(x+22,y-12))
    for i,col in [(1,TEAL[4]),(3,BRONZE[3]),(5,TEAL[2])]:
        line(col,(x-22+i,y-13),(x-22+i,y-31),(x,y-47+i),
             (x+22-i,y-31),(x+22-i,y-13))
    for i in range(-4,5):
        box(x+3*i,y-32,1,20,TEAL[2])
    turbine(x,y-24,11)
    line(BRONZE[4],(x-25,y-12),(x+25,y-12))


def pennant(x,y,s):
    # Long wind-whipped, gold-stitched pennants below the deck.
    v=swatches('181532 3c1e46 74234d b33c56 e76b59 fdb766')
    def pts(*points):
        return [(x+s*a,y+b) for a,b in points]
    poly(v[0],*pts((-4,0),(15,2),(28,0),(44,5),(39,9),(47,16),(27,12),(12,15),(-4,11)))
    poly(v[2],*pts((-3,1),(15,3),(28,1),(42,5),(36,9),(43,14),(27,11),(12,14),(-3,10)))
    poly(v[3],*pts((-3,1),(11,3),(9,13),(-3,10)))
    poly(v[3],*pts((16,3),(28,1),(33,3),(31,11),(19,12)))
    line(v[5],*pts((0,2),(12,5),(28,2),(39,5)))
    line(v[4],*pts((0,9),(12,12),(27,10),(41,13)))
    diamond(x+8*s,y+8,5,3,v[5],True)
    diamond(x+8*s,y+8,1,1,v[5])


def sky_mist():
    # Small banks spill across the steel. The corner vents stay readable.
    before=np.array(p.canvas,dtype='f')
    for x,y,w,h in [
        (2,135,26,6),(44,117,29,7),(125,52,43,9),(223,56,51,11),
        (481,51,66,9),(593,80,44,14),(609,205,31,6),
        (598,300,44,9),(502,328,55,10),(192,328,62,11),(65,311,52,9),
        (32,250,58,12),(548,110,34,7),(629,140,23,6)]:
        thunderhead(x,y,w,h,4)
        for j in range(ri(3,6)):
            q=ri(-w,w)
            box(x+q,y+ri(-h,h),ri(3,32),1,CLOUD[ri(4,6)])
    mist=np.asarray(p.canvas,dtype='f')
    alpha=(.245-rim.clip(0,80)*.0022 + noise(12,8)*.067).clip(.015,.28)
    field=before+(mist-before)*alpha[:,:,None]
    # Pockets of pale turquoise discharge over the edges, cool purple shadows.
    field+=noise(33,16)[:,:,None]*[2,3,5]
    field+=((1.0+np.sin(X*.023+Y*.015))*2)[:,:,None]*[-1,0,2]
    raster(field)
    for x,y in [(50,132),(207,53),(424,322),(591,89),(590,289)]:
        glow(x,y,102,61,(24,98,144),.26)


def tempest():
    init(6,TEAL,BRONZE,'314259')
    sky=storm()
    skydeck()
    framed(sky,[TEAL[0],TEAL[4],TEAL[3],TEAL[1],BRONZE[2],BRONZE[3],
                TEAL[0],TEAL[2],TEAL[2],TEAL[1]])
    for y in [39,327]:
        for x in range(41,610,19):
            box(x,y-1,1,6,TEAL[0])
            diamond(x+9,y+1,3,2,TEAL[0])
            pt(x+9,y+1,BRONZE[4])
    for y in range(60,317,14):
        for x in [26,614]:
            box(x-1,y,6,1,TEAL[0])
    for y in [35,331]:
        for x in [53,106,231,395,513,572]:
            block(x-17,y-5,35,8,7)
    for x in [12,616]:
        for a,b in [(35,89),(107,150),(213,261),(288,333)]:
            conduit(x,a,b-a,True)
    for y in [27,327]:
        for x,length in [(24,136),(177,106),(356,103),(474,142)]:
            conduit(x,y,length)
    for x in [47,162,192,359,415,522]:
        pennant(x,335,1)
    sanctuary(320,39)
    sanctuary(320,359)
    for x in [18,622]:
        spire(x,156,46,10)
        spire(x,242,52,11)
        turbine(x,175,14)
    for x,y in [(68,32),(572,33),(114,38),(532,38),
                (96,340),(251,344),(389,344),(552,348)]:
        spire(x,y,ri(30,41),8)
    for x,y in [(25,27),(615,27),(27,331),(613,331)]:
        turbine(x,y,20)
    for x,y in LAMPS:
        pylon(x,y)
    for x,y in [(174,46),(466,46),(28,108),(612,108),(27,273),(616,275),
                (28,330),(612,330)]:
        glow(x,y,88,78,(14,125,165),.2)
    # Cloud shadows and a cool break of sunlight crossing the central deck.
    field=np.asarray(p.canvas,dtype='f')
    light=np.zeros((H,W),'f')
    for offset,width,power in [(-73,43,.4),(73,30,.21),(202,83,.52),(304,11,.27),
                               (318,33,.31),(484,71,.29),(515,9,.24)]:
        light+=np.maximum(0,1-abs(X-.63*Y-offset)/width)**1.3*power
    field+=np.floor(light*7)[:,:,None]*[1,5,6]
    raster(field)
    sky_mist()
    p.canvas.save(p.ROOT/'zone6.png')


if __name__=='__main__':
    p.ROOT.mkdir(parents=True,exist_ok=True)
    shrine()
    tempest()
