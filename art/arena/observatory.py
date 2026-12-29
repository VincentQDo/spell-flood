"""Paint Starfall Observatory. Run with python3 -B art/arena/observatory.py."""
from math import cos, sin, pi, tau
import random
from random import choice, randint, random as chance

import numpy as np
from PIL import Image, ImageDraw

import paint as p
from paint import (X, Y, H, W, CX, CY, circle, box, diamond, glow, line, noise,
                   oval, poly, pt, raster, swatches, blend)


STARS = swatches('302879 6049af 9065dc af90ff 98c9ff ccecff fff7c7')
BRASS = swatches('1c1332 43203c 73404c aa664c edaa58 ffdf89')
STONE = swatches('0a0822 1a1337 2f214d 463463 655285 937cb4')
GEMS = swatches('0e1037 282c84 3351cc 4388fc 63cdff d0f9ff')
DX, DY = np.minimum(X-26,614-X), np.minimum(Y-39,328-Y)
DIST = np.minimum(np.minimum(DX,DY), DX+DY-17)


def star(x, y, size, color):
    diamond(x,y,1,size+1,color)
    diamond(x,y,size,1,color)
    pt(x,y,STARS[6])


def fragment(x,y,size):
    """A fleck of rock drifting free of the observatory."""
    w,h = size,max(size//3,1)
    u = randint(-2,2)
    poly(STONE[0], (x-w,y), (x+w,y), (x+u+2,y+h), (x+u,y+h+w))
    poly(STONE[1], (x-w,y), (x,y+1), (x+u,y+h+w))
    poly(STONE[2], (x-w,y), (x+u,y+1), (x+u,y+h))
    diamond(x,y,w,h,STONE[3])
    line(STONE[5], (x-w,y), (x,y-h))
    if size>5:
        line(STONE[4], (x-w,y), (x,y+h))
        pt(x+1,y,STONE[2])


def cosmos():
    # Bands of nebulosity behind the drifting islands.
    wave = np.sin(X*.03 + Y*.015)
    mist = noise(39,19)*.57 + noise(11,6)*.18 + noise(4,2)*.08
    stream = (np.cos((Y+wave*25)*.15)*.5 + .42 + mist).clip(0,1)
    dust = np.floor((wave*.3 + .35 + .51*mist).clip(0,1)*7)/7
    sky = np.array([6,5,29]) + dust[:,:,None]*[24,12,63]
    sky += (stream*dust)[:,:,None]*[62,21,74]
    sky += ((1-dust)*stream)[:,:,None]*[9,18,80]
    raster(sky)
    for _ in range(2850):
        x,y=randint(0,W-1),randint(0,H-1)
        if DIST[y,x]>0:
            continue
        c=choice(STARS)
        pt(x,y,c)
        if chance()<.045:
            star(x,y,randint(1,2),c)
            glow(x,y,11,9,c,.32)
    for x,y in [(45,27),(127,31),(367,32),(432,21),(496,30),(635,143),
                (6,210),(600,347),(363,346),(282,359),(155,349),(83,356)]:
        line(STARS[0], (x-31,y-10), (x,y))
        line(STARS[3], (x-13,y-4), (x,y))
        line(STARS[5], (x-5,y-1), (x,y))
        glow(x,y,18,12,STARS[4],.5)
    for _ in range(112):
        x,y=randint(0,W-1),randint(0,H-1)
        if DIST[y,x]<-9:
            fragment(x,y,randint(2,6))
    for x,y,w in [(52,15,8),(129,9,10),(233,27,7),(272,13,11),(407,12,9),
                  (482,17,5),(565,23,8),(632,58,8),(629,139,7),(630,229,6),
                  (634,316,10),(526,348,7),(425,355,10),(114,350,9),(9,295,7),
                  (8,216,6),(9,58,6),(13,132,6)]:
        fragment(x,y,w)
        if w>7:
            p.tuft(x,y,p.leaf[1:5],4)
    return np.array(p.canvas)


def orrery():
    """Etch graduated brass scales, inclined orbits and an eight-point compass."""
    def solid(angle, color, *path):
        d.polygon([turn(angle,u,v) for u,v in path],fill=color)

    def turn(angle,u,v):
        return (CX+round(v*cos(angle)-u*sin(angle)),CY+round(v*sin(angle)+u*cos(angle)))

    def ring(x,y,r,c):
        d.ellipse((x-r,y-r,x+r,y+r),outline=c)

    def segment(a,b,c):
        d.line((a,b),fill=c)

    def orbit(radius,tilt,angle,color):
        pts=[turn(angle,tilt*sin(i*.02),radius*cos(i*.02)) for i in range(316)]
        d.line(pts, fill=color)

    pattern=Image.new("L",(W,H))
    d=ImageDraw.Draw(pattern)
    for r,c in [(95,50),(92,130),(91,65),(83,86),(82,50),(74,70),(59,68),
                (41,61),(24,91),(20,74),(9,159)]:
        ring(CX,CY,r,c)
    for j in range(144):
        a=j*tau/144
        segment(turn(a,0,90),turn(a,0,84 if j%3==0 else 87),136 if j%3==0 else 80)
        if j%3==0:
            segment(turn(a,0,71),turn(a,0,73),75)
    for j in range(12):
        a=j*tau/12
        for path in p.RUNES[j]:
            d.line([turn(a,u,78+v) for u,v in path],fill=148)
    for j in range(8):
        a=(j+.5)*tau/8
        segment(turn(a,0,25),turn(a,0,72),58)
        segment(turn(a,-2,53),turn(a,2,53),96)
    for a in [-.47,1.1]:
        orbit(108,39,a,95)
        orbit(105,37,a,58)
    for j in range(8):
        a=j*tau/8
        half = j%2==1
        tip=44 if half else 70
        width=5 if half else 7
        solid(a,0,(0,12),(-width-2,25),(0,tip+3),(width+2,25))
        solid(a,98,(0,13),(-width,25),(0,tip))
        solid(a,59,(0,13),(width,25),(0,tip))
        segment(turn(a,0,tip),turn(a,width,25),156)
        segment(turn(a,0,tip),turn(a,-width,25),183)
        segment(turn(a,0,tip-10),turn(a,0,23),26)
        solid(a,134,(0,100),(-4,90),(0,83),(4,90))
        solid(a,0,(0,97),(-3,90),(0,86),(3,90))
        solid(a,197,(0,93),(-1,90),(0,88),(1,90))
        if not half:
            solid(a,160,(0,109),(-2,104),(0,100),(2,104))
    for x,y,r in [(57,-14,6),(-40,-43,5),(-63,40,8),(38,39,3),(-8,58,3),
                  (16,-56,4),(-15,36,4),(-91,-25,4),(92,26,5)]:
        x+=CX
        y+=CY
        d.ellipse((x-r,y-r,x+r,y+r),fill=0)
        ring(x,y,r,178)
        d.arc((x-r+2,y-r+2,x+r-2,y+r-2),145,316,fill=116)
        if r>=6:
            segment((x-r-4,y+3),(x+r+4,y-3),135)
    for j in range(4):
        a=j*pi/2
        solid(a,128,(0,0),(-3,3),(0,13),(3,3))
    field=np.asarray(p.canvas).astype('f')
    alpha=np.asarray(pattern).astype('f')/255
    glint=(1+noise(14)*.36+noise(4)*.14).clip(.38,1.3)
    edge=(np.roll(alpha,1,axis=0)-alpha).clip(0,1)
    field+=((alpha*glint)[:,:,None]*[139,101,25])
    field-=(edge*glint)[:,:,None]*[43,32,39]
    raster(field)


def terrace(sky):
    p.paving()
    # A darker inner disk separates the brass mechanism from surrounding tile.
    radius=np.hypot(X-CX,Y-CY)
    field=np.asarray(p.canvas).astype('f')
    field[radius<92]*=[.84,.82,.88]
    field[radius<83]*=[.96,.96,1.06]
    raster(field)
    orrery()

    # Dark bands of stone with brass borders, following the chamfered corners.
    field=np.asarray(p.canvas).astype('f')
    fade=np.clip(1-DIST/75,0,1)
    field+=(np.array(STONE[0])-field)*(fade**1.4)[:,:,None]*.5
    field+=((1-fade)*noise(56))[:,:,None]*[7,5,10]
    field+=np.cos((X+Y*.86)*.038)[:,:,None]*[2,0,4]
    field[DIST<0]=sky[DIST<0]
    rib=np.where((X//18+Y//12)%2,1,0)
    faces=np.array([STONE[1],STONE[2]])[rib]
    below=np.minimum(DX,DY+6)
    below=np.minimum(below,DX+DY-11)
    outside=(DIST<0)&(below>=0)&(Y>310)
    field[outside]=faces[outside]
    for i,col in enumerate([STONE[0],STONE[4],STONE[2],STONE[3],STONE[3],
                             STONE[3],STONE[0],BRASS[2],STONE[1]]):
        field[DIST==i]=col
    for i,col in [(11,STONE[2]),(12,blend(STONE[3],BRASS[4],.27)),(13,STONE[1])]:
        field[DIST==i]=col
    raster(field)
    for x in range(56,589,24):
        for y in [42,325]:
            line(STONE[1],(x+12,y-2),(x+12,y+3))
            diamond(x,y,5,2,STONE[1])
            diamond(x,y,4,2,BRASS[3],True)
            diamond(x,y,1,1,BRASS[4])
    for y in range(75,310,24):
        for x in [29,611]:
            line(STONE[1],(x-2,y+12),(x+3,y+12))
            diamond(x,y,2,5,STONE[1])
            diamond(x,y,2,4,BRASS[3],True)
            diamond(x,y,1,1,BRASS[4])


def constellation(cx,cy,points):
    path=[(cx+x,cy+y) for x,y in points]
    line((68,56,104),*path)
    for i,(x,y) in enumerate(path):
        if i%3==0:
            diamond(x,y,2,3,(80,66,111))
            diamond(x,y,1,1,(116,94,128))
        else:
            diamond(x,y,1,1,(100,83,126))


def surroundings():
    for x,y,pts in [
        (64,102,[(0,0),(19,-9),(34,2),(54,-7),(66,-18),(75,-12)]),
        (530,88,[(0,0),(15,-7),(34,-2),(27,11),(12,18),(0,0)]),
        (509,273,[(0,0),(6,13),(24,15),(35,4),(44,-1),(68,5)]),
        (75,274,[(0,0),(13,8),(32,-7),(39,11),(18,21),(13,8)]),
    ]:
        constellation(x,y,pts)
    for _ in range(92):
        x,y=randint(40,600),randint(55,313)
        if DIST[y,x]<46:
            pt(x,y,choice([(84,62,123),(102,72,135),(117,97,127)]))
    for _ in range(55):
        x,y=randint(39,600),randint(52,312)
        if DIST[y,x]<32:
            p.rock(x,y,randint(1,3))
            if chance()<.5:
                p.leaf_blade(x+6,y+2,3,2)


def plinth(x,y):
    # An observatory pier with bronze relief and a floating blue prism.
    oval(x+1,y,15,5,STONE[0])
    p.block(x-12,y-9,25,8,7)
    p.block(x-9,y-10,19,6,5,BRASS)
    oval(x,y-8,7,3,STONE[0])
    diamond(x,y-1,4,4,BRASS[0])
    diamond(x,y-1,3,3,BRASS[4],True)
    diamond(x,y-1,1,2,GEMS[4])
    oval(x,y-21,10,8,BRASS[2],True)
    oval(x,y-22,10,8,BRASS[4],True)
    diamond(x,y-21,6,11,GEMS[0])
    poly(GEMS[2],(x,y-31),(x-5,y-21),(x,y-11))
    poly(GEMS[4],(x,y-31),(x-5,y-21),(x,y-23))
    poly(GEMS[3],(x,y-31),(x+5,y-21),(x,y-23))
    poly(GEMS[1],(x,y-22),(x+5,y-21),(x,y-11))
    poly(GEMS[3],(x,y-22),(x+2,y-21),(x,y-12))
    line(GEMS[5],(x-5,y-21),(x,y-31))
    line(GEMS[4],(x-4,y-20),(x,y-12))
    diamond(x-1,y-21,1,4,GEMS[5])
    star(x-3,y-26,1,GEMS[5])
    glow(x,y-22,40,39,GEMS[3],.48)


def armillary(x,y):
    p.block(x-18,y-3,37,6,5)
    p.block(x-14,y-5,29,7,4,BRASS)
    oval(x,y-3,12,4,BRASS[1])
    oval(x,y-4,11,3,BRASS[4],True)
    for q in [-1,1]:
        for j,c in enumerate([BRASS[1],BRASS[3],BRASS[5]]):
            u=y-j
            line(c,(x+q*8,u-2),(x+q*16,u-8),(x+q*19,u-13),(x+q*20,u-23))
        diamond(x+q*20,y-24,3,4,BRASS[3])
        diamond(x+q*20,y-24,2,3,BRASS[5])
    y-=20
    for r,k in [(17,2),(16,4),(15,1),(12,3)]:
        oval(x,y,r,r,BRASS[k],True)
    oval(x,y,11,11,GEMS[0])
    oval(x,y,9,9,GEMS[1])
    oval(x-1,y-1,8,8,GEMS[2])
    oval(x-2,y-2,6,6,GEMS[3])
    oval(x-3,y-3,4,4,GEMS[4])
    star(x-3,y-3,3,GEMS[5])
    for tilt in [-.5,.62]:
        pts=[]
        for j in range(32):
            a=j*pi/31
            u,v=20*cos(a),5*sin(a)
            pts.append((x+round(u*cos(tilt)-v*sin(tilt)),y+round(u*sin(tilt)+v*cos(tilt))))
        line(BRASS[1],*((a,b+1) for a,b in pts))
        line(BRASS[4],*pts)
        line(BRASS[5],*pts[9:21])
    glow(x,y,45,43,GEMS[3],.36)


def ornament():
    for x in [94,320,546]:
        for y in [38,330]:
            p.block(x-20,y-6,41,8,7)
            p.block(x-15,y-10,31,9,6)
            line(BRASS[3],(x-17,y+4),(x+17,y+4))
    for x in [94,546]:
        plinth(x,38)
        plinth(x,343)
    armillary(320,35)
    armillary(320,359)
    for x in [17,623]:
        for y in [115,191,287]:
            p.block(x-13,y-12,27,10,8)
            p.block(x-11,y-17,23,10,8)
        plinth(x,192)
    for x,y in [(174,18),(466,18)]:
        p.block(x-18,y+11,37,13,5)

    for x,y,k in [(29,62,11),(610,63,13),(24,328,14),(613,327,14),
                  (126,43,7),(578,43,8),(62,346,9),(503,350,10)]:
        p.crystals(x,y,k)
    for x,y,w,h in [(60,39,13,5),(241,36,14,5),(421,37,17,4),(580,38,13,5),
                    (29,71,7,8),(610,78,6,7),(22,298,11,7),(614,297,7,7),
                    (49,332,13,7),(127,333,12,6),(515,332,17,7),(583,330,13,7)]:
        p.shrub(x,y,w,h)
        p.bellflowers(x,y,True)
    for x,y in [(44,46),(115,38),(198,41),(402,43),(588,52),(609,114),
                (614,214),(585,312),(492,340),(136,324),(68,332),(20,214)]:
        p.bellflowers(x,y,True)
    for x,y in [(19,89),(19,261),(621,89),(621,261),(174,18),(466,18)]:
        p.torch(x,y)

    for x,y in [(320,93),(320,273),(230,183),(410,183)]:
        glow(x,y,19,18,(137,84,29),.21)
    for x,y in [(48,56),(577,37),(144,332),(531,320)]:
        glow(x,y,91,67,(64,36,161),.41)
    for x in [174,466]:
        glow(x,43,69,70,(183,106,61),.15)


def render():
    random.seed(247)
    p.nrng=np.random.default_rng(247)
    p.stone=STONE
    p.metal=BRASS
    p.leaf=swatches('0e0b32 221b4a 322760 443575 684191 9160c4 bb78dd efc6f9')
    p.floor,p.magic,p.flame=swatches('393455 f59032 ffe684')
    p.canvas=Image.new("RGB",(W,H))
    p.d=ImageDraw.Draw(p.canvas)
    terrace(cosmos())
    surroundings()
    ornament()
    p.ROOT.mkdir(parents=True,exist_ok=True)
    p.canvas.save(p.ROOT/'zone4.png')


if __name__=='__main__':
    render()
