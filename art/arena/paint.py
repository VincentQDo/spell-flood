"""Procedural pixel-art courtyards for Spell Flood.

Run with Python 3 + numpy + Pillow. All artwork is drawn directly at 640 x 360.
"""
from math import pi, tau, sin, cos, hypot
from pathlib import Path
import random
from random import choice, randint as ri, random as rng
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2] / 'public' / 'arena'
W, H = 640, 360
Y, X = np.mgrid[0:H, 0:W].astype('f')


def swatches(s):
    return [tuple(bytes.fromhex(t)) for t in s.split()]


def blend(a, b, f):
    return tuple(round(a[i]*(1-f) + b[i]*f) for i in range(3))


def tint(a, v):
    return tuple(max(0, min(255, e+v)) for e in a)


def pt(x, y, c):
    d.point((x,y), fill=c)


def box(x, y, w, h, c):
    if w > 0 and h > 0:
        d.rectangle((x,y,x+w-1,y+h-1), fill=c)


def poly(c, *points):
    d.polygon(points,fill=c)


def line(c, *points):
    d.line(points,fill=c)


def oval(x, y, w, h, c, ring=False):
    xy = (x-w,y-h,x+w,y+h)
    if ring:
        d.ellipse(xy,outline=c)
    else:
        d.ellipse(xy,fill=c)


def diamond(x,y,w,h,c,ring=False):
    xy = [(x,y-h),(x+w,y),(x,y+h),(x-w,y)]
    if ring:
        d.polygon(xy,outline=c)
    else:
        d.polygon(xy,fill=c)


def circle(cx, cy, r, angle):
    return (cx+round(r*cos(angle)), cy+round(r*sin(angle)))


def noise(periodx, periody=None):
    """Interpolate seeded values, preserving pixel clusters."""
    periody = periody or periodx
    field = nrng.uniform(-1,1,(1+int(H/periody), 1+int(W/periodx))).astype('f')
    return np.asarray(Image.fromarray(field).resize((W,H), Image.Resampling.BICUBIC))


def raster(field):
    canvas.paste(Image.fromarray(np.clip(field,0,255).astype('uint8')))


def glow(x, y, rx, ry, color, power=1.0):
    # Add light in linear energy to avoid blowing out tiny highlights.
    xl, yt = max(0,x-rx), max(0,y-ry)
    xr, yb = min(W,x+rx+1), min(H,y+ry+1)
    if xl>=xr or yt>=yb:
        return
    field = np.asarray(canvas.crop((xl,yt,xr,yb))).astype('f')
    r = np.hypot((X[yt:yb,xl:xr]-x)/rx,(Y[yt:yb,xl:xr]-y)/ry)
    light = np.maximum(0, 1-r)**2.3
    field += np.array(color) * light[:,:,None]*power
    canvas.paste(Image.fromarray(np.clip(field,0,255).astype('uint8')), (xl,yt))


def flag(x,y,w,h,color):
    """A single chiseled flagstone with chipped corners and occasional cracks."""
    n = choice([0,0,0,0,1,1,1,2])
    shadow = blend(color, stone[0], .28)
    edge = blend(color, stone[0], .19)
    box(x,y,w,h,shadow)
    box(x,y+1,w-1,h-2,edge)
    box(x+1,y,w-2,h-2,color)
    box(x+1,y,ri(w//3, w-2),1,tint(color,6))
    box(x,y+1,1,ri(1,h-3),tint(color,2))
    if n:
        xx = x+ri(2,w-3)
        poly(edge,(xx-n,y),(xx+n,y),(xx,y+n))
        line(tint(color,6),(xx,y+n+1),(xx+n,y+1))
    for _ in range(ri(0,4)):
        box(x+ri(1,w-5), y+ri(2,h-3),ri(1,4),1,tint(color,ri(-5,4)))
    if rng()<.13:
        xx=x+ri(4,w-4)
        yy=y
        for _ in range(ri(2,4)):
            u = max(x,min(x+w-1,xx+ri(-4,4)))
            v = min(y+h-1, yy+ri(1,3))
            line(tint(color,4),(xx+1,yy),(u+1,v))
            line(edge,(xx,yy),(u,v))
            xx,yy=u,v


def paving():
    y=-10
    while y<H:
        h=choice([12,14,14,14,16])
        x=ri(-28,-3)
        while x<W:
            w=choice([14,17,19,23,23,26,27,31,36])
            color = tint(floor, choice([-4,-3,-2,-1,-1,0,0,0,1,2,3,4]))
            if rng()<.1 and h>=14:
                flag(x,y,w,h//2,color)
                flag(x,y+h//2,w,h//2,tint(color,-2))
            else:
                flag(x,y,w,h,color)
            x+=w
        y+=h
    a = np.asarray(canvas).astype('f')
    mottling = 5*noise(12,9)+9*noise(35,24)+2*noise(3,2)
    a+=np.round(mottling/3)[:,:,None]*2
    raster(a)

CX, CY = 320,183

# Rune paths are specified in a local tangential / radial frame around the seal.
RUNES = [
    [[(-2,2),(0,-3),(2,2)], [(0,1),(0,3)]],
    [[(-2,2),(-1,-2),(2,0),(-2,2),(1,3)]],
    [[(-1,3),(-1,-3),(2,0),(-1,1)]],
    [[(-2,2),(1,-3),(1,2)], [(-1,-2),(2,2)]],
    [[(2,-3),(-1,-1),(1,1),(-2,3)]],
    [[(2,-3),(-1,-1),(-1,3)], [(-1,1),(2,-1)]],
    [[(0,-3),(0,3)], [(-2,-1),(0,1),(2,-1)]],
    [[(-1,-2),(-2,2),(2,-2),(2,2)]],
    [[(1,-3),(-1,3)], [(-2,-2),(2,2)]],
    [[(-2,-2),(0,0),(-2,2)], [(2,-2),(0,0),(2,2)]],
    [[(-1,3),(-1,-2),(1,0),(1,-3)]],
    [[(0,-3),(2,0),(0,3),(-2,0),(0,-3)]],
]


def seal():
    global d
    mask = Image.new('L',(W,H),0)
    d = ImageDraw.Draw(mask)

    def ring(radius, color=125):
        oval(CX,CY,radius,radius,color,True)

    def motif(a, ink, *path, solid=False):
        vertices=[(round(CX + r*cos(a) - u*sin(a)),round(CY+r*sin(a)+u*cos(a))) for u,r in path]
        if solid:
            poly(ink, *vertices)
        else:
            line(ink, *vertices)

    count = [4,6,8][zone-1]
    for r,c in [(87,96),(84,183),(83,84),(73,150),(70,81),(59,86),(40,65),(29,80),(16,155),(13,64)]:
        ring(r,c)
    for i in range(144):
        a=tau*i/144
        motif(a,110,(0,88),(0,90 if i%3==0 else 89))
        if i%3==0:
            for path in choice(RUNES):
                motif(a,175,*[(u,r+78) for u,r in path])
    for i in range(count):
        a=tau*i/count
        t=tau/count
        z=a+t/2
        motif(a,165,(0,62),(5,77),(0,98),(-5,77),(0,62),solid=True)
        motif(a,0,(0,67),(4,77),(0,94),(-4,77),(0,67),solid=True)
        motif(a,210,(0,72),(2,78),(0,88),(-2,78),solid=True)
        motif(z,180,(-4,78),(0,84),(4,78),(0,72),(-4,78))
        motif(z,160,(0,76),(0,80))
        motif(a,120,(-7,28),(0,61),(7,28),(0,17),(-7,28))
        motif(a,105,(0,20),(0,49))
        for f in [-1,1]:
            motif(a,125,(f*7,70),(f*4,64),(f*11,52),(f*4,28))
        if zone==1:
            # A crescent between each pair of corner stones.
            x,y=circle(CX,CY,55,z)
            d.arc((x-21,y-21,x+21,y+21),z*360/tau+42,z*360/tau+318,fill=103)
            d.arc((x-18,y-18,x+18,y+18),z*360/tau+38,z*360/tau+322,fill=82)
            for r in (26,49):
                motif(z,160,(-4,r),(0,r+7),(4,r),(0,r-7),(-4,r))
            for f in [-1,1]:
                for j in range(4):
                    aa=a+f*(.224+j*.113)
                    motif(aa,145,(0,68),(f*2,64),(f*6,61),(f*4,65),(0,68),solid=True)
        elif zone==2:
            for r in [41,51]:
                motif(a,144,(-13,r+8),(0,r),(13,r+8))
                motif(a,156,(-9,r+8),(0,r+2),(9,r+8))
            motif(z,130,(-15,31),(0,65),(15,31))
            motif(z,167,(-3,44),(0,54),(3,44),(0,34),(-3,44))
        else:
            motif(z,130,(-12,35),(0,69),(12,35))
            motif(z,130,(-8,35),(0,59),(8,35))
            motif(z,152,(0,35),(0,52))
            motif(a,116,(-11,53),(0,29),(11,53))
    diamond(CX,CY,7,11,143,True)
    diamond(CX,CY,3,6,172)
    d=ImageDraw.Draw(canvas)
    alpha = np.asarray(mask).astype('f')/255
    w = (.66 + .21*noise(14) + .11*noise(3)).clip(.1,1)
    offset = (np.roll(alpha,1,axis=0) - alpha).clip(0,1)
    a=np.asarray(canvas).astype('f')
    a += (alpha*w)[:,:,None] * (np.array(inlay)-floor)
    a -= (offset*w)[:,:,None]*29
    raster(a)


def ground():
    paving()
    seal()
    # A cool shaft of light; large and quiet, leaving room for the combat sprites.
    field = np.asarray(canvas).astype('f')
    edge = np.minimum(np.minimum(X-23,617-X),np.minimum(Y-36,330-Y))
    mask = 1-(edge/63).clip(0,1)
    vignette = ((X-CX)/385)**2 + ((Y-CY)/276)**2
    dark = np.clip(.36*mask**1.6 + .36*vignette + .07*noise(48),0,1)
    field += (np.array(stone[0])-field)*dark[:,:,None]
    beams = np.sin((X+Y*.75)*.046)*.6+.4*np.sin((X+Y*.75)*.09)
    field += np.floor(beams[:,:,None]*3)
    raster(field)
    glow(CX,CY,185,167,magic,.085)

def floor_border():
    edge=blend(stone[2],floor,.35)
    lip=blend(stone[4],floor,.59)
    band=blend(metal[4],floor,.58)
    a=blend(inlay,floor,.6)
    for j in range(2):
        y=(43,323)[j]
        x=(29,611)[j]
        for l,r in [(31,269),(371,609)]:
            for k,c in [(-3,edge),(-2,lip),(1,edge),(0,band),(2,lip),(3,edge)]:
                line(c,(l,y+k),(r,y+k))
            for xx in range(l+11,r,24):
                diamond(xx,y,5,4,edge)
                diamond(xx,y,4,3,lip,True)
                diamond(xx,y,2,1,a)
        for l,r in [(45,152),(215,321)]:
            for k,c in [(-3,edge),(-2,lip),(1,edge),(0,band),(2,lip),(3,edge)]:
                line(c,(x+k,l),(x+k,r))
            for yy in range(l+10,r,23):
                diamond(x,yy,4,5,edge)
                diamond(x,yy,3,4,lip,True)
                diamond(x,yy,1,2,a)
        for s in [43,323]:
            diamond(x,s,12,9,edge)
            diamond(x,s,10,8,lip,True)
            diamond(x,s,7,5,band,True)
            diamond(x,s,4,3,a)
    for p in [-1,1]:
        for q in [-1,1]:
            x,y=320+51*p,183+140*q
            diamond(x,y,11,6,edge)
            diamond(x,y,9,5,lip,True)
            diamond(x,y,6,3,band,True)
            diamond(x,y,3,1,a)
            x,y=320+p*291,183+31*q
            diamond(x,y,6,11,edge)
            diamond(x,y,5,9,lip,True)
            diamond(x,y,3,6,band,True)
            diamond(x,y,1,3,a)


def block(x,y,w,h,depth,colors=None):
    """Layered cut stone, with the front side facing downscreen."""
    c=colors or stone
    box(x,y,w,h+depth,c[0])
    box(x+1,y+1,w-2,h+depth-2,c[1])
    box(x+1,y+h,w-3,depth-1,c[2])
    box(x+2,y+h,w-5,1,c[1])
    box(x+1,y+h+1,1,depth-2,c[3])
    box(x+1,y+1,w-2,h-1,c[3])
    box(x+2,y+1,w-4,h-2,c[4])
    box(x+2,y+1,w-4,1,c[5])
    box(x+1,y+2,1,h-3,c[5])
    box(x+2,y+h-1,w-4,1,c[5])
    for _ in range(w*h//90):
        xx=x+ri(2,w-4)
        yy=y+ri(2,h-2)
        box(xx,yy,ri(1,2),1,c[3])
        pt(xx,yy+1,c[5])
    if w>14 and rng()<.43:
        xx=x+ri(3,w-7)
        for i in range(ri(1,4)):
            line(c[2],(xx+i,y+h-1-i),(xx+i+1,y+h-i-1))
            pt(xx+i+2,y+h-1-i,c[5])


def arch(x,y):
    # Deep arrow slit under a pointed arch.
    poly(stone[0], (x-5,y),(x-5,y-11),(x,y-16),(x+5,y-11),(x+5,y))
    line(stone[4], (x-6,y),(x-6,y-11),(x,y-17),(x+6,y-11),(x+6,y))
    line(stone[3], (x-4,y),(x-4,y-10),(x,y-14),(x+4,y-10),(x+4,y))
    diamond(x,y-6,2,5,magic)
    diamond(x,y-6,1,2,flame)
    box(x-7,y,15,1,stone[4])
    glow(x,y-5,19,19,magic,.5)


def walls():
    # Behind the parapet.
    box(0,0,W,34,stone[0])
    box(0,0,22,H,stone[0])
    box(W-22,0,22,H,stone[0])
    box(0,330,W,H-330,stone[0])
    for y in [16,25]:
        x=ri(-15,0)
        while x < W:
            w=ri(15,25)
            block(x,y-4,w+1,5,9)
            x+=w
    for x in range(0,W,26):
        block(x,2,27,10,5)
        block(x,29,27,5,3)
    for x in [54,131,219,421,509,586]:
        arch(x,28)
    for x in [11,629]:
        for y in range(30,331,20):
            block(x-10,y,21,21,5)
            box(x-7,y+4,15,14,stone[2])
            box(x-6,y+5,13,12,stone[3])
            if rng()>.3:
                diamond(x,y+11,5,5,stone[2])
                diamond(x,y+11,4,4,stone[4],True)
    for y in [330,343,354]:
        for x in range((-12 if y==343 else 0),W,24):
            block(x,y,25,7,7)
    # Steps at the cardinal entrances.
    for y in range(-2,43,5):
        w=27+y//4
        block(320-w,y,2*w+1,4,3)
        box(320+choice([-12,10]),y+1,1,5,stone[2])
    for y in range(327,360,5):
        w=38-(y-327)//4
        block(320-w,y,2*w+1,4,3)
        box(320+choice([-11,12]),y+1,1,5,stone[2])
    for j in range(7):
        h=15+j
        for x in [j*5,635-5*j]:
            box(x,183-h,5,h*2+1,stone[3])
            box(x,183-h,4,h*2+1,stone[4])
            box(x,183-h,2,h*2+1,stone[5])
            box(x+4,183-h,1,h*2+1,stone[2])
    for s in [-1,1]:
        for j in range(3):
            x=320+s*(32+j*4)
            block(x-5,-5+j*15,11,17,5)
            block(x-5,358-j*15,11,16,6)
            for y in [183-19-j*2,183+19+j*2]:
                xx=(0 if s<0 else 640)+(-s)*(8+j*12)
                block(xx-7,y-6,14,9,4)


def pillar(x,y,h=29,broken=False):
    oval(x+2,y,17,5,stone[0])
    block(x-14,y-11,29,8,6)
    block(x-12,y-14,25,8,5)
    box(x-9,y-h,19,h-7,stone[0])
    for u,k in enumerate([1,4,5,3,2,5,4,3,3,2,4,3,2,2,4,2,1]):
        box(x-8+u,y-h,1,h-8,stone[k])
    box(x-8,y-h,17,3,stone[1])
    box(x-8,y-11,17,1,stone[5])
    box(x-8,y-10,17,1,stone[3])
    if broken:
        block(x-9,y-h-5,19,9,3)
        for _ in range(7):
            xx=x+ri(-8,6)
            block(xx-1,y-h-ri(1,6),ri(4,7),ri(4,6),ri(2,4))
    else:
        block(x-11,y-h-6,23,5,6)
        block(x-14,y-h-11,29,8,5)
        line(metal[2],(x-10,y-h-3),(x-10,y-h+2),(x,y-h+9),(x+10,y-h+2),(x+10,y-h-3))
        diamond(x,y-h+3,6,7,metal[0])
        diamond(x,y-h+3,5,6,metal[3],True)
        diamond(x,y-h+3,3,4,metal[5],True)
        diamond(x,y-h+3,2,3,magic)


def torch(x,y):
    # Brass bowl, stand, and star-cut jewel.
    block(x-10,y+12,21,8,4)
    block(x-8,y+10,17,7,4)
    box(x-6,y+6,13,10,metal[0])
    box(x-5,y+6,11,9,metal[2])
    box(x-5,y+6,2,9,metal[4])
    box(x-2,y+6,2,9,metal[3])
    box(x-4,y+14,9,1,metal[5])
    for k in range(6):
        w=12-k
        box(x-w,y+5+k,2*w+1,1,metal[0])
        box(x-w+1,y+5+k,2*w-1,1,metal[3 if k==1 else 2])
        box(x-w+2,y+5+k,4,1,metal[5 if k==1 else 4])
    box(x-12,y+5,25,1,metal[5])
    box(x-11,y+7,23,1,metal[0])
    diamond(x,y+9,4,5,metal[0])
    diamond(x,y+9,3,4,metal[4],True)
    diamond(x,y+9,1,2,magic)
    for i in [-1,1]:
        xx=x+11*i
        box(xx-1,y,3,6,metal[0])
        diamond(xx,y,2,4,metal[3])
        diamond(xx,y,1,2,metal[5])
    # Flame tongue silhouettes.
    def shape(col, points):
        poly(col, *((x+u,y+v) for u,v in points))
    shape(magic, [(-8,4),(-9,-2),(-7,0),(-7,-5),(-4,-9),(-4,-4),(-1,-7),(0,-13),(4,-9),(4,-3),(7,-6),(6,-1),(9,-3),(8,2),(6,4)])
    shape(flame, [(-6,4),(-7,-1),(-4,1),(-5,-5),(-2,-2),(1,-8),(3,-5),(2,0),(6,-2),(5,4)])
    shape((255,255,228), [(-4,4),(-4,1),(-2,2),(0,-4),(2,2),(4,0),(3,4)])
    for _ in range(7):
        pt(x+ri(-9,9),y-ri(5,17),choice([flame,magic]))
    glow(x,y,65,58,magic,.36)
    glow(x,y,21,22,flame,.22)



def patches():
    """Varying wedges of growth coming in from the corners."""
    cover=np.full((H,W),-1.0,'f')
    for i in [-1,1]:
        for j in [-1,1]:
            u=i*(X-CX)
            v=j*(Y-CY)
            bias=ri(20,40)
            mask=np.hypot(np.maximum(0,305-u)/(bias*2.75),np.maximum(0,151-v)/bias)
            cover=np.maximum(cover,1.35-mask)
            for k in range(5):
                if k%2:
                    p,q=ri(45,277),ri(141,155)
                    l,m=ri(23,62),ri(15,34)
                else:
                    p,q=ri(296,309),ri(28,144)
                    l,m=ri(20,44),ri(28,49)
                mask=np.hypot((u-p)/l,(v-q)/m)
                cover=np.maximum(cover,1-mask)
    return cover + noise(13,7)*.34 + noise(5,3)*.27 + noise(2)*.12


def tuft(x,y,c,s):
    for _ in range(ri(3,7)):
        xx=x+ri(-4,4)
        h=ri(2,s)
        bend=ri(-2,2)
        line(c[0],(xx,y),(xx+bend,y-h))
        line(choice(c[1:]),(xx+1,y-1),(xx+bend+1,y-h))
        if h>3:
            line(c[1],(xx-1,y),(xx+bend-1,y-h+2))


def leaf_blade(x,y,k=3,size=1):
    a=rng()*pi
    u,v=round(cos(a)*size*1.6),round(sin(a)*size*1.1)
    p=[(x-u,y+v),(x-v,y-u//2),(x+u,y-v),(x+v,y+u//2)]
    poly(leaf[k],*p)
    poly(leaf[k+1],*p[:3])


def rock(x,y,size=3):
    w=size
    h=ri(1,size)
    c=choice([2,2,2,3])
    poly(stone[1],(x-w,y-1),(x-w+2,y-h),(x+w-1,y-1-h),(x+w+2,y),(x+w-2,y+2),(x-w+1,y+1))
    poly(stone[c],(x-w,y-1),(x-w+2,y-h),(x+w-1,y-1-h),(x+w,y),(x-w+1,y))
    if w>1:
        line(stone[c+1],(x-w+1,y-h),(x+w-1,y-1-h),(x+w,y-h+1))


def encroach():
    g=patches()
    a=np.asarray(canvas).astype('f')
    if zone==1:
        base=np.array(leaf[2])
        dapple=np.round((1.4*noise(12,6)+noise(4,2)+noise(2))[:,:])
        palette=np.array(leaf)
        top=palette[np.clip((3.3+g*.5 + .9*dapple).astype(int),1,5)]
        mask=np.clip(np.floor((g+.1)*5)/4,0,1)[:,:,None]
        a += ((top+base)*.5-a)*mask*.85
        raster(a)
        for _ in range(4700):
            x,y=ri(7,W-8),ri(25,H-19)
            if g[y,x]>.11:
                k=ri(2,4)
                box(x,y,ri(1,4),ri(1,2),leaf[k])
                if rng()<.28:
                    tuft(x,y,leaf[1:k+2],ri(3,7))
            elif g[y,x]>0:
                leaf_blade(x,y,ri(2,4),ri(1,2))
    elif zone==2:
        powder=np.round(noise(12,6)+noise(3,2)*.6)
        top=np.array(leaf)[np.clip((2+g*3.2+powder*.5).astype(int),1,7)]
        mask=np.clip(np.floor((g+.1)*6)/4,0,1)[:,:,None]
        a+=(top-a)*mask*.87
        raster(a)
        for _ in range(2200):
            x,y=ri(7,W-8),ri(25,H-19)
            if g[y,x]>.14:
                c=leaf[min(7,ri(2,4)+int(g[y,x]*3))]
                box(x,y,ri(1,5),1,c)
                if rng()<.16:
                    line(c,(x-2,y),(x+3,y-5),(x+8,y-5))
    else:
        top=np.array(leaf)[np.clip((g*5+noise(8,4)).astype(int),1,4)]
        mask=np.clip(np.floor((g+.1)*5)/4,0,1)[:,:,None]
        a+=(top-a)*mask*.8
        raster(a)
        for _ in range(2300):
            x,y=ri(7,W-8),ri(25,H-19)
            if g[y,x]>.1:
                box(x,y,ri(1,4),ri(1,2),leaf[ri(1,3)])
                if rng()<.24:
                    rock(x,y,ri(1,3))
    for _ in range(165):
        x,y=ri(21,W-22),ri(40,H-39)
        if hypot(x-CX,y-CY)<97 or (g[y,x]<=.1 and rng()<.76):
            continue
        for _ in range(ri(2,5)):
            u=x+ri(-12,12)
            v=y+ri(-7,7)
            if rng()<.4:
                rock(u,v,ri(1,3))
            elif zone==1:
                leaf_blade(u,v,choice([2,3,3,4]),ri(1,2))
            elif zone==2:
                line(leaf[4],(u,v),(u+2,v-2))
            else:
                line(leaf[3],(u,v),(u+3,v-1))


def shadow():
    a=np.asarray(canvas).astype('f')
    x=np.minimum(X,639-X)
    y=np.minimum(Y-12,356-Y)
    frame=np.minimum(x,y)
    mask=np.maximum(0, 1-frame/50)**2
    mask+=((X>22)&(X<618)&(Y>34)&(Y<56))*(56-Y)/70
    mask+=((X>22)&(X<35)&(Y>34)&(Y<327))*(35-X)/42
    for xx in [92,277,363,548]:
        mask+=np.clip(1-((X-xx-2)/21)**2-((Y-37)/11)**2,0,1)
    for yy in [53,154,239,344]:
        mask+=np.clip(1-((x-14)/23)**2-((Y-yy)/12)**2,0,1)
    a+=(np.array(stone[0])-a)*np.clip(mask[:,:,None]*.85,0,.95)
    raster(a)


def ivy(x,y,h):
    u=x
    for v in range(y,y+h):
        u+=choice([0,1,-1])
        pt(u+1,v+1,leaf[0])
        pt(u,v,leaf[3])
        if rng()<.58:
            xx=u+choice([-2,2])
            oval(xx,v+1,2,1,leaf[1])
            leaf_blade(xx,v,ri(2,4),ri(1,2))


def shrub(x,y,w,h):
    # A canopy of overlapping leaf clusters with larger silhouettes beneath.
    oval(x,y+3,w,h+2,leaf[0])
    for _ in range(w):
        a=rng()*tau
        xx=x+round(cos(a)*w)
        yy=y+round(sin(a)*h)
        oval(xx,yy,ri(3,7),ri(3,5),leaf[0])
    oval(x,y,w,h,leaf[2])
    for _ in range(w*h//5):
        a=rng()*tau
        f=rng()**.5
        xx=x+round(cos(a)*w*f)
        yy=y+round(sin(a)*h*f)
        oval(xx,yy,ri(2,5),ri(2,4),leaf[ri(1,2)])
        for _ in range(ri(2,4)):
            leaf_blade(xx+ri(-2,2),yy+ri(-2,2),ri(1,3),ri(2,4))
    for _ in range(w*h//10):
        a=rng()*tau
        f=rng()**.5
        xx=x+round(cos(a)*w*f)
        yy=y+round(sin(a)*h*f)-2
        k=ri(3,4) if yy<y else ri(2,3)
        for u,v in [(-3,0),(1,-2),(3,0)]:
            leaf_blade(xx+u,yy+v,k,ri(2,3))
            box(xx+u,yy+v-2,2,1,leaf[k+2])
    if rng()<.44:
        for _ in range(ri(3,6)):
            u,v=x+ri(-8,8),y+ri(-6,4)
            box(u,v+1,3,2,leaf[1])
            box(u,v,3,1,(197,118,211))
            box(u+1,v-1,1,3,(230,150,235))
            pt(u+1,v,(255,221,132))


def forest():
    for x,y,w,h in [
        (6,9,33,21),(47,-1,22,15),(83,1,12,11),(122,-3,28,9),(198,-5,25,13),
        (240,1,18,11),(264,-6,15,11),(382,-4,14,13),(410,-6,22,10),(494,1,13,11),
        (533,-2,20,15),(589,1,21,10),(631,8,30,21),
        (3,55,14,14),(3,121,9,17),(6,200,18,9),(2,225,12,10),(2,297,11,27),
        (638,53,12,13),(637,118,15,16),(634,155,9,8),(642,234,12,14),(639,298,14,23),
        (6,338,27,22),(38,347,18,16),(67,362,27,15),(120,351,23,12),
        (147,348,16,16),(193,363,26,17),(232,360,25,13),(257,344,9,8),
        (387,358,14,11),(428,362,27,21),(460,350,19,13),(513,354,21,14),
        (584,361,26,19),(624,346,25,19),(637,322,12,15)
    ]:
        shrub(x,y,w,h)
        if y<10:
            for _ in range(ri(2,6)):
                ivy(x+ri(-w,w),y+h-3,ri(6,32))
    for x,y in [(31,43),(85,40),(243,35),(432,42),(561,36),(599,39),(590,323),(118,331),(233,325)]:
        for _ in range(ri(5,9)):
            tuft(x+ri(-14,14),y+ri(0,3),leaf[1:6],ri(4,9))


def gate(x,y):
    # Twin doors with nested bronze / silver fittings.
    c=metal if zone==3 else leaf[:6]
    box(x-31,y-49,63,50,stone[0])
    for side in [-1,1]:
        for j in range(5):
            xx=x+side*(3+j*5)
            box(xx-2,y-43,4,40,stone[1])
            box(xx-2,y-43,1,40,stone[2])
        for yy in [y-9,y-30]:
            xx=x+16*side
            box(xx-10,yy,21,4,c[0])
            box(xx-10,yy,21,1,c[4])
            box(xx-10,yy+1,21,2,c[2])
            for t in range(-8,10,5):
                pt(xx+t,yy+1,c[5])
        for j in range(4):
            block(x+side*29-4,y-10-j*11,9,5,7)
    for i in range(1,4):
        diamond(x,y-17,21-i,24-i,c[0],True)
    diamond(x,y-17,19,22,c[3],True)
    diamond(x,y-17,14,17,c[0])
    diamond(x,y-17,13,16,c[4],True)
    diamond(x,y-17,11,13,c[2],True)
    if zone==2:
        for i in range(6):
            line(magic, (x,y-17),circle(x,y-17,8,i*tau/6+pi/2))
        diamond(x,y-17,5,8,flame,True)
        diamond(x,y-17,2,4,flame)
    else:
        # A lava-bright, slitted eye.
        diamond(x,y-17,10,6,c[3],True)
        diamond(x,y-17,8,4,magic)
        diamond(x,y-17,6,3,flame)
        diamond(x,y-17,2,5,stone[0])
    glow(x,y-17,48,42,magic,.42)


def crystals(x,y,scale):
    v=swatches('152957 32478b 426ec1 6694e5 75bbef 8aeeff b9ffff faffff')
    def shard(x,y,u,h,w):
        peak=x+u,y-h
        a=x-w,y-2
        b=x+u-w,y-h*2//3
        c=x+u+w,y-h*2//3
        e=x+w,y-1
        f=x+u-1,y-h//2
        poly(v[0],a,b,peak,c,e,(x,y+1))
        poly(v[3],a,b,f,(x,y))
        poly(v[2],c,e,(x,y),f)
        poly(v[5],b,peak,c,f)
        poly(v[4],peak,c,f)
        line(v[4],a,b,peak,c)
        line(v[6],b,peak)
        line(v[5],f,(x,y))
        line(v[6],b,f)
        pt(*peak,v[7])
    oval(x,y,scale+4,4,leaf[0])
    for i in [-1,1]:
        shard(x+i*scale//2,y,i*ri(3,scale),ri(10,scale*2),ri(3,5))
    shard(x,y,ri(-3,3),round(scale*2.7),ri(4,6))
    shard(x-2,y+2,-4,ri(7,11),3)
    shard(x+4,y+2,5,ri(5,10),3)
    for _ in range(ri(4,8)):
        xx=x+ri(-scale,scale)
        yy=y+ri(0,3)
        poly(v[3], (xx-3,yy),(xx,yy-ri(2,4)),(xx+3,yy))
        pt(xx,yy-2,v[6])
    glow(x,y-scale,37,42,v[2],.24)


def snow(x,y,w):
    c=swatches('182b55 365381 557aae 80accd 9fc4df b5dce9')
    for _ in range(max(1,w//4)):
        ux=x+ri(-w,w)
        length=ri(6,19)
        poly(c[2],(ux,y+length),(ux-2,y),(ux+2,y))
        line(c[4],(ux-1,y),(ux,y+length-1))
    lumps=[(x+i,y+ri(-1,1),ri(3,7),ri(2,4)) for i in range(-w+2,w,4)]
    for i,col in enumerate([c[0],c[2],c[3],c[4],c[5]]):
        for u,v,ww,hh in lumps:
            oval(u,v+4-i*2,ww,hh,col)


def winter():
    gate(320,33)
    for x,y,w in [
        (63,5,29),(93,1,9),(127,8,21),(162,4,21),(225,4,35),(275,0,19),
        (388,1,32),(432,5,19),(491,2,19),(563,2,34),(606,6,33),(16,15,20),
        (14,129,9),(623,128,9),(14,315,9),(627,315,9),
        (43,336,33),(95,331,12),(130,335,12),(171,339,23),(239,338,34),(277,330,12),
        (364,331,12),(406,337,23),(460,339,22),(537,330,21),(590,339,19)
    ]:
        snow(x,y,w)
    for x,y,k in [
        (14,31,16),(36,39,8),(113,19,9),(204,32,12),(249,31,8),(395,34,12),
        (528,29,13),(594,33,8),(624,36,16),
        (5,77,10),(8,134,8),(624,154,8),(638,77,11),(13,239,11),(632,240,10),
        (10,338,16),(37,347,13),(86,357,9),(165,356,16),(229,358,13),(391,355,9),
        (481,352,13),(555,359,8),(594,358,14),(631,335,18)
    ]:
        crystals(x,y,k)
    for x in [22,618]:
        for y in [61,102,245,287]:
            snow(x+ri(-6,4),y,6)


def fracture(x,y,u,v,k):
    # A cooling vein of lava, wide at its root.
    pts=[(x,y)]
    segments=max(3,int(hypot(u,v)/7))
    for j in range(1,segments+1):
        pts.append((x+u*j//segments+ri(-3,3),y+v*j//segments+ri(-3,3)))
    for j in range(segments):
        a,b=pts[j],pts[j+1]
        w=max(1,int(k*(1-j/segments)))
        d.line([a,b],fill=leaf[0],width=w+3)
        d.line([a,b],fill=leaf[3],width=w+1)
        d.line([a,b],fill=leaf[5 if w>1 else 4],width=w)
        if w>2:
            d.line([a,b],fill=leaf[6],width=w-2)
        if w>3:
            glow(*a,24,18,leaf[4],.25)
        if j>1 and w>2 and rng()<.27:
            uu,vv=choice([-1,1])*ri(7,19),choice([-1,1])*ri(8,16)
            fracture(a[0],a[1],uu,vv,1)


def spire(x,y,h,w):
    f=choice([-1,1])
    x1=x+f*ri(1,5)
    x2=x1+f*ri(2,6)
    poly(stone[0],(x-w,y-2),(x1-w,y-h*2//3),(x2,y-h),(x1+w,y-h//2),(x+w,y-2),(x,y))
    poly(stone[1],(x-w+1,y-3),(x1-w+1,y-h*2//3),(x2,y-h+1),(x-1,y))
    poly(stone[2],(x-w+1,y-3),(x1-w+1,y-h*2//3),(x2-1,y-h+3))
    line(leaf[4],(x-w,y-2),(x1-w,y-h*2//3),(x2,y-h))
    line(leaf[5],(x1-w,y-h*2//3),(x2,y-h))
    for _ in range(ri(3,6)):
        rock(x+ri(-w,w),y+ri(-1,1),ri(2,4))


def chain(x,y,u,v):
    n=round(hypot(u,v)/5)
    for j in range(n):
        a=x+round(u*j/n)
        b=y+round(v*j/n+5*sin(pi*j/n))
        w=2 if j%2==0 else 1
        oval(a,b,w+1,4,stone[0],True)
        oval(a,b,w,3,stone[3],True)
        line(stone[4],(a-w,b-2),(a-w,b))
        pt(a-w,b-1,stone[5])


def cinder():
    # Outside the dais, bright rivers break up the masonry.
    s=np.minimum(X,639-X)
    r=np.minimum(Y,359-Y)
    brim=(np.minimum(s+1,r)<(4+4*noise(17,9)+1.4*noise(5,3))) & (s<280) & (abs(Y-CY)>23)
    value=(noise(12,6)+.44*noise(4,2))
    outside=np.array(leaf)[np.clip((6.5+value*1.4).astype(int),3,7)]
    a=np.asarray(canvas).copy()
    a[brim]=outside[brim]
    raster(a)
    for x,y,u,v in [
        (42,12,35,62),(105,0,69,13),(241,18,-55,42),(532,9,-31,49),(601,8,-18,76),
        (0,33,61,21),(4,143,59,-31),(4,278,35,7),(639,115,-57,-32),(639,239,-39,27),
        (1,330,91,-26),(133,355,-12,-41),(189,357,38,-52),
        (410,355,-22,-41),(493,355,-43,-24),(581,358,-7,-41),(639,309,-76,-19)
    ]:
        fracture(x,y,u,v,ri(3,7))
    gate(320,34)
    for x,y,w,h in [
        (10,46,14,48),(31,40,8,27),(69,28,6,33),(121,29,11,34),
        (223,28,10,36),(250,24,6,28),(399,29,8,31),(519,31,9,41),(570,24,6,23),
        (610,42,9,30),(628,39,16,46),
        (8,148,12,48),(629,140,14,44),(5,229,10,26),(636,240,11,42),
        (8,335,13,49),(43,345,15,36),(62,352,9,22),(132,353,9,34),
        (211,354,16,43),(236,355,8,35),(400,353,9,31),(442,355,12,25),
        (538,356,12,38),(583,355,8,28),(612,351,15,46),(634,348,11,55)
    ]:
        spire(x,y,h,w)
    for x,y,u,v in [
        (42,-8,19,42),(148,-4,-21,47),(204,-13,10,45),(389,-7,-15,44),
        (483,-9,13,47),(573,-5,21,42),(2,126,15,35),(639,184,-15,39),
        (7,239,-8,35),(35,321,27,50),(146,332,-24,46),(411,339,-21,34),(551,333,40,49)
    ]:
        chain(x,y,u,v)
    for x,y in [(17,12),(85,0),(578,2),(622,11),(0,303),(631,323),(203,356),(469,359)]:
        glow(x,y,92,72,magic,.31)


def bellflowers(x,y,purple):
    petals=swatches('3e276b 7543a0 ad58d0 f3abe9') if purple else swatches('0d4166 267bbf 53c3f9 b6fbff')
    for _ in range(ri(2,4)):
        xx,yy=x+ri(-6,6),y+ri(-1,2)
        h=ri(4,11)
        line(leaf[3],(xx-1,yy),(xx,yy-h))
        line(leaf[5],(xx,yy-1),(xx+1,yy-h))
        for i in range(3):
            leaf_blade(xx+ri(-4,4),yy-ri(1,4),ri(3,5),ri(1,3))
        for i in range(3 if purple else 1):
            u=xx+(i%2)*2-1
            v=yy-h+i*3
            oval(u,v+1,2,2,petals[0])
            oval(u,v,2,2,petals[1])
            line(petals[2],(u-2,v-1),(u,v+1),(u+2,v-1))
            line(petals[2],(u,v),(u,v-3))
            box(u,v-1,1,2,petals[3])
    glow(x,y-6,24,25,petals[1],.32)


def lighting():
    a=np.asarray(canvas).astype('f')
    rim=np.minimum(np.minimum(X,639-X),np.minimum(Y,359-Y))
    if zone!=3:
        # Low moonlight refracted through the canopy onto the plaza.
        ray = X+Y*.66
        beam = np.zeros((H,W),'f')
        for start,width,strength in [
            (130,41,.7),(163,8,.55),(201,3,.35),(224,26,.5),(342,83,.59),
            (388,15,.4),(428,25,.54),(458,6,.5),(515,8,.2),(639,66,.62),(693,9,.5)
        ]:
            beam += np.maximum(0,1-abs(ray-start)/width)**.55 * strength
        beam *= (1-Y/H)**1.25 * (1+noise(26)*.19)
        a+=np.floor(beam*6)[:,:,None]*np.array([2,5,7])
    # Fade the extreme edges towards the shadows to let sprites pass in front.
    if zone==2:
        a+=(np.array(stone[0])-a)*((1-(rim/46).clip(0,1))**1.5*.36)[:,:,None]
        a*=np.array([.91,.95,1.045])
        a+=(np.array([32,31,74])-a)*.06
    elif zone==1:
        a*=np.array([.88,.925,1.07])
        a[:,:,2] += (np.sin((X-Y)*.019)*3+noise(58)*3)
    else:
        a*=np.array([1,.95,1.04])
        a+=(np.array(stone[0])-a)*((1-(rim/26).clip(0,1))**1.25*.26)[:,:,None]
        a+=((np.sin(X*.023+Y*.01)*.03+.05)*np.maximum(0,1-rim/84))[:,:,None]*np.array([255,56,21])
    raster(a)
    if zone==1:
        for x,y in [(32,79),(148,45),(459,53),(581,48),(607,240),(553,317),(72,319)]:
            glow(x,y,84,54,(25,68,152),.23)
    if zone==2:
        for x,y in [(39,47),(254,22),(479,34),(604,97),(211,331),(391,334)]:
            glow(x,y,105,85,(30,75,148),.26)
    if zone==3:
        for x,y in [(23,57),(146,9),(491,26),(636,143),(203,329),(480,354)]:
            glow(x,y,126,108,(164,44,39),.24)

def render(index):
    global zone, stone, floor, inlay, magic, flame, metal, leaf, nrng, canvas, d
    random.seed(18+index)
    nrng=np.random.default_rng(490+index)
    zone=index
    canvas=Image.new('RGB',(W,H))
    d=ImageDraw.Draw(canvas)
    metal=swatches('180f25 372339 60334a 995453 da8c52 ffcd72')
    if zone==1:
        stone=swatches('0d1027 1e1c3c 282a4b 3c4168 555b85 7887ad')
        leaf=swatches('0a1027 0a1b3d 103146 154e51 206850 478551 88ac61 c0df7a')
        floor,inlay,magic,flame=swatches('343e62 609cac 159ccc 7effed')
    if zone==2:
        stone=swatches('0f1638 1c2852 283766 3f5b82 587aa0 8cb3c6')
        leaf=swatches('0b1732 203364 2c487d 41689e 578dbc 7cb3d3 9dd6e3 c5f1f9')
        floor,inlay,magic,flame=swatches('364b6c 71a2c6 924aff ffd0ff')
    if zone==3:
        stone=swatches('130d24 27152e 402036 5d3445 844956 b06a62')
        leaf=swatches('130d24 281428 4c1c2a 6e2c31 963e32 c85b33 ff843e ffc64e')
        floor,inlay,magic,flame=swatches('483343 b56557 e94714 ffbd40')
    ground()
    floor_border()
    encroach()
    walls()
    shadow()
    for x in [92,277,363,548]:
        pillar(x,36,24)
    for x in [95,275,365,545]:
        pillar(x,359,18)
    for x in [13,627]:
        pillar(x,53)
        pillar(x,154,22)
        pillar(x,239,24)
        pillar(x,344,26)
    if zone==1:
        forest()
        for i,(x,y) in enumerate([(23,54),(47,45),(202,43),(266,22),(509,45),(585,35),(606,59),
            (14,119),(29,224),(14,304),(621,123),(620,233),(603,318),(567,336),(438,352),
            (399,332),(222,338),(159,328),(98,348),(43,328),(12,341)]):
            bellflowers(x,y,i%3==0)
    if zone==2:
        winter()
    if zone==3:
        cinder()
    lighting()
    for x,y in [(19,89),(19,261),(621,89),(621,261),(174,18),(466,18)]:
        torch(x,y)
    canvas.save(ROOT/f'zone{zone}.png')


if __name__=='__main__':
    ROOT.mkdir(exist_ok=True, parents=True)
    for zone in [1,2,3]:
        render(zone)
