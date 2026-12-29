"""The Wildlands. Rebuild with python3 -B art/arena/wildlands.py.

One continuous 2048 by 1536 map. Each pixel corresponds to four world units.
The five shrines below reserve a 27-pixel clear radius for animated elements.
Material and botanical painting helpers come from the campaign courtyards.
"""
from math import cos, sin, tau, hypot, atan2
from functools import lru_cache
from pathlib import Path
import sys
import random

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'moonwell'/'sources'/'world'))
import lands
from random import randint as ri, random as rng, choice
import numpy as np
from PIL import Image, ImageDraw

import paint as p
import sanctuaries as garden
from paint import (blend, tint, swatches, noise, box, poly, pt, line, oval, diamond,
                   circle, glow, flag, rock, tuft, block, pillar, ivy, shrub, raster)

W,H=2048,1536
MOON,WOOD,FEN,ASH,VALE=range(5)
shrines=[(1024,768),(512,384),(1536,384),(512,1152),(1536,1152)]
# Moonwell Crossroads, Thornveil Wood, Glimmerfen, Cinder Scar, Sunpetal Vale
ground=swatches('242947 153732 13364a 42212f 392039')
trail=swatches('404867 475346 355668 653b3d 5c3b51')
grass=swatches('2b4160 205039 155160 50253a 542f4a')
lake=swatches('151f41 0d2835 103956 2c1222 21213e')
wood=swatches('0c1424 112635 163c3c 1a5541 27784c 489054 79ad60 b6cb72')
cinder=swatches('150d22 321328 591629 8d2430 b7332b e45126 ff8534 ffbf60')
leaves=[
  swatches('0b1028 131c39 182c48 214461 215569 267980 49a398 7edaa5'), wood,
  swatches('08152b 0b223c 0d3e52 115373 1e6e81 1c9399 56bdb2 8aebce'),
  cinder,
  swatches('1b102a 2b1739 471e41 662541 813550 a84660 ca6481 f7959f')]
stones=[
  swatches('10142b 191c38 292c4b 383f62 50577a 7c84a4'),
  swatches('0b1824 142731 24373c 394949 4f6158 78846a'),
  swatches('071531 10243a 19395a 28506b 3c7183 71a2ae'),
  swatches('160e21 241325 392034 562e3b 703d44 965450'),
  swatches('1c1026 291731 3b203c 58344c 744359 975d70')]
gem=swatches('ebc078 8cec79 5ceafa ff723b ffa4c9')
brass=swatches('180f26 392237 583245 8e4c46 d68a4f ffc976')
crystal=swatches('061b3f 133969 135782 1187ac 28b7c7 4be5ed 9df7f3 f0fff9')


def init():
    global W,H,X,Y,canvas,d
    random.seed(7844)
    p.nrng=np.random.default_rng(294753)
    p.W,p.H=W,H
    p.Y,p.X=Y,X=np.mgrid[:H,:W].astype('f')
    p.canvas=canvas=Image.new('RGB',(W,H))
    p.d=d=ImageDraw.Draw(canvas)
    p.metal=brass

def local(x,y):
    b=int(zones[max(0,min(H-1,y)),max(0,min(W-1,x))])
    p.stone,p.leaf,p.magic=stones[b],leaves[b],gem[b]
    return b

def climate(field):
    return np.einsum('hwb,bc->hwc',weights,np.asarray(field,dtype='f'),optimize=True)

def inlay(rgb,kind,opacity):
    # Use the exact periodic atlas materials. Irregular climate weights
    # soften transitions without seams at the 64 px tile boundaries.
    y,x=np.mgrid[:64,:64]
    surface=np.zeros_like(rgb)
    for b in range(5):
        n=(b-1)%5  # Moonwell is first on the old map, last in the atlas.
        lands.region(n)
        tile=lands.material(n,x,y,kind).astype('f')
        surface+=np.tile(tile,(H//64,W//64,1))*weights[:,:,b,None]
    return rgb+(surface-rgb)*opacity

@lru_cache(maxsize=30)
def prop(b,kind):
    lands.region((b-1)%5)
    return lands.build(kind)

def place(x,y,b,kind):
    item,ax,ay=prop(b,kind)
    canvas.paste(item,(x-ax,y-ay),item)

def smooth(k):
    f=np.clip(k,0,1)
    return f*f*(3-2*f)

def terrain():
    global weights,zones,alt,edge,green,water,flutes
    scale=noise(83,62)
    high=noise(29,22)
    low=noise(11,8)
    dust=noise(4,3)
    alt=scale*.6+high*.24+low*.1+dust*.06
    # Irregular ecotones run across the continent rather than tile seams.
    qx=X+noise(220,161)*122+scale*45+high*20+low*12+dust*6
    qy=Y+noise(179,138)*84+scale*55+low*14+dust*8
    west=smooth((1090-qx)/140)
    north=smooth((826-qy)/114)
    mid=smooth((358.5-np.hypot(X-1024,Y-768)+scale*24+low*9)/122)
    weights=np.stack([mid,(1-mid)*west*north,(1-mid)*(1-west)*north,
                      (1-mid)*west*(1-north),(1-mid)*(1-west)*(1-north)],axis=-1)
    zones=weights.argmax(axis=2).astype('u1')
    edge=np.minimum(np.minimum(X,W-1-X),np.minimum(Y,H-1-Y))
    green=(noise(94,72)*.46+noise(27,21)*.32+low*.14+dust*.08)
    # Broad drifts of moss and meadow flowers. Cut rock shelves have broken,
    # stair-stepped rims, a blue shadow and a narrow top lip.
    moss=np.clip((green+.02)*2.0,0,1)*.8
    base=inlay(climate(ground),0,.55)
    base+=(climate(grass)-base)*np.round(moss[:,:,None]*4)*.25
    field=alt*1.8+noise(220,160)*.7
    bank=(field>.42)
    cap=np.roll(bank,2,axis=0)
    rim=np.roll(bank,5,axis=0)
    lifts=np.where(bank,4,np.where(cap,-11,np.where(rim,-7,0)))+np.where(bank&~cap,5,0)
    tone=np.floor(alt*4)*2+lifts+np.round(high*3)+np.round(low*3)+np.round(dust*2)
    base+=tone[:,:,None]
    # Reflecting pools and shallow winding runnels. In Cinder Scar these
    # become sunken beds of angular basalt beneath the hot fissures.
    ox=scale*20+high*10+low*4+dust*2
    a=np.abs(Y-362-100*np.sin(X*.008+1)-84*np.sin(X*.004)-ox)
    c=np.abs(Y-1197-104*np.sin(X*.009-1.8)+112*np.sin(X*.003)-ox)
    e=np.abs(X-347-120*np.cos(Y*.008)-120*np.sin(Y*.004)-ox)
    f=np.abs(X-1764-137*np.sin(Y*.008+2.3)-87*np.sin(Y*.004)-ox)
    water=np.minimum(np.minimum(a,c),np.minimum(e,f))-12-noise(88,86)*26
    depth=inlay(climate(lake),2,.28)
    ripples=np.round(noise(14,2)*4)+np.round(noise(5,1)*2)
    depth+=ripples[:,:,None]
    depth+=(smooth((10+water)/15)*7)[:,:,None]
    for lo,shade in [(5,-4),(3,5),(1,-12)]:
        base=np.where((water<lo)[:,:,None],base+shade,base)
    base=np.where((water<0)[:,:,None],depth,base)
    flutes=noise(110,80)*.72+noise(30,19)*.18+noise(5,3)*.1
    raster(base)
    for _ in range(14000):
        x,y=ri(1,W-2),ri(1,H-2)
        if water[y,x]<-1:
            b=local(x,y)
            color=blend(lake[b],gem[b],rng()*.27)
            box(x,y,ri(1,7),1,color)
            if b!=ASH and rng()<.18:
                oval(x,y,ri(3,7),2,color,True)
                if b==VALE and rng()<.24: garden.blossom(x,y-1,4)


def curve(nodes):
    """Interpolate a path through the old road's surviving markers."""
    points=[nodes[0],*nodes,nodes[-1]]
    line=[]
    for a,b,c,e in zip(points,points[1:],points[2:],points[3:]):
        for t in np.arange(0,1,.04):
            line.append(tuple(round(.5*(2*j+t*(k-i+t*(2*i-5*j+4*k-l+
                         t*(-i+3*j-3*k+l))))) for i,j,k,l in zip(a,b,c,e)))
    return line+[nodes[-1]]

def paths():
    global road
    cx,nw,ne,sw,se=shrines
    routes=[
        [nw,(597,445),(753,496),(829,616),cx],
        [ne,(1403,455),(1323,573),(1184,621),cx],
        [sw,(625,1047),(813,1015),(916,871),cx],
        [se,(1440,1043),(1266,973),(1189,877),cx],
        [nw,(405,340),(310,385),(213,586),(244,747),(198,850),(238,1037),
             (345,1127),sw],
        [nw,(613,264),(782,176),(905,183),(1075,237),(1240,190),(1396,245),ne],
        [ne,(1696,399),(1814,557),(1803,692),(1868,851),(1825,982),(1660,1088),se],
        [sw,(647,1294),(827,1365),(953,1340),(1098,1271),(1297,1292),(1420,1260),se]]
    links=[
        [(310,385),(242,236),(148,162),(83,56)],
        [(1396,245),(1527,162),(1732,177),(1890,113),(2010,44)],
        [(238,1037),(116,1162),(139,1386),(57,1486)],
        [(1660,1088),(1755,1184),(1744,1305),(2012,1438)],
        [cx,(1006,607),(1080,442),(1075,237),(1013,44)],
        [cx,(955,988),(1008,1130),(1098,1271),(998,1507)]]
    surface=Image.new('L',(W,H))
    brush=ImageDraw.Draw(surface)
    # A height mask lets individual pavers fall away along the verges.
    for width,z in [(80,10),(69,19),(60,33),(54,47),(46,58),(39,72),(31,89),(24,109),(16,123)]:
        for i,nodes in enumerate(routes+links):
            pts=curve(nodes)
            brush.line(pts,fill=z,width=round(width*(1 if i<4 else .84 if i<8 else .53)),joint='curve')
    road=np.asarray(surface).astype('f')
    # Worn plazas around the shrines and a larger, broken octagonal forum.
    for i,(x,y) in enumerate(shrines):
        reach=147 if i==0 else 78
        dx,dy=np.abs(X-x),np.abs(Y-y)
        dist=np.maximum(np.maximum(dx,dy),.71*(dx+dy))
        road=np.maximum(road,np.minimum(127,(reach-dist)*2.4))
    road=np.maximum(road,0)
    bare=np.asarray(canvas).astype('f')
    broken=noise(16,11)*18+noise(7,4)*10+noise(3,2)*5+alt*18
    mud=climate(trail)+np.round((alt*11+noise(7,4)*3))[:,:,None]
    f=np.clip((road+broken-6)/82,0,1)*np.clip(road/18,0,1)
    earth=bare+(mud-bare)*f[:,:,None]*.81
    earth=inlay(earth,1,.58*f[:,:,None])
    # Stone slabs drawn by hand on top of the road mask.
    y=-7
    while y<H:
        h=choice([9,10,10,11,12])
        x=ri(-17,-3)
        while x<W:
            w=ri(12,23)
            u,v=min(x+w//2,W-1),min(y+h//2,H-1)
            if road[v,u]+broken[v,u]>36:
                b=local(u,v)
                col=tuple(int(c) for c in mud[v,u])
                flag(x,y,w,h,tint(col,ri(-6,6)))
            x+=w
        y+=h
    tiled=np.asarray(canvas).astype('f')
    chips=np.clip((road+broken-44)*.1,0,1)*.83
    raster(earth+(tiled-earth)*chips[:,:,None])


def scar():
    """A split caldera curls out of the southern plateau toward the forge."""
    local(350,1150)
    for x,y,r in [(244,1263,124),(529,962,80),(842,1217,92),(725,1426,86)]:
        for i in range(14):
            a=i*tau/14
            xx,yy=x+round(cos(a)*r*.45),y+round(sin(a)*r*.33)
            if road[yy,xx]>57:continue
            p.fracture(xx,yy,round(cos(a+.31)*r*.72),round(sin(a+.31)*r*.58),ri(2,5))
            if rng()<.6:p.spire(xx,yy,ri(8,18),ri(4,10))
        for _ in range(r):
            q=rng()*tau
            u=x+round(cos(q)*r*.4)
            v=y+round(sin(q)*r*.27)
            if road[v,u]>55:continue
            rock(u,v,ri(2,8))
    for _ in range(195):
        x,y=ri(25,1020),ri(780,H-21)
        if local(x,y)!=ASH or road[y,x]>18 or green[y,x]<.18:continue
        a=choice([.62,1.81,2.95])+rng()*.33
        f=ri(28,82)
        p.fracture(x,y,round(cos(a)*f),round(sin(a)*f),ri(1,4))
        if rng()<.35:p.spire(x,y,ri(12,23),ri(4,8))


def grit():
    # Grouped tufts and scattered petals are much smaller than a monster.
    for _ in range(24800):
        x,y=ri(5,W-6),ri(4,H-5)
        b=local(x,y)
        if water[y,x]<0 and road[y,x]<20:continue
        c=canvas.getpixel((x,y))
        if road[y,x]>60 and rng()<.68:continue
        roll=rng()
        if roll<.23:
            box(x,y+1,ri(1,4),1,tint(c,-10))
            box(x,y,ri(1,3),1,tint(c,ri(3,12)))
        elif roll<.39:
            u=ri(1,3)
            rock(x,y,u)
            if rng()<.31:rock(x+ri(4,6),y+1,2)
        elif roll<.64:
            if green[y,x]<-.08: continue
            if b==ASH:
                box(x,y,ri(1,3),1,choice(cinder[2:5]))
            else:
                tuft(x,y,p.leaf[1:5],ri(3,7))
        elif roll<.91:
            box(x,y,2,1,blend(c,p.leaf[5],.47))
            pt(x+1,y-1,blend(c,p.leaf[6],.35))
        elif b==VALE:
            box(x,y,2,1,choice(garden.PINK[3:6]))
            pt(x+1,y-1,garden.PINK[4])
        elif b!=ASH and green[y,x]>.18:
            for i in range(ri(2,6)):
                u,v=x+ri(-6,6),y+ri(-5,5)
                k=choice([gem[b],(208,127,175),(110,146,228)])
                line(p.leaf[3],(u,v),(u+1,v-4))
                box(u,v-4,2,2,blend(k,p.leaf[3],.28))
                pt(u+1,v-4,k)


def facet(x,y,size,lit=False):
    """A glacial cluster grows out of a dappled patch of earth."""
    a=crystal
    oval(x,y,size+3,4,a[0])
    for j in [-1,1,0]:
        u=x+j*size//2
        h=round(size*(2.54 if j==0 else rng()+.9))
        w=max(2,round(size*(.43 if j==0 else .31)))
        v=y+int(j==0)
        dx=u+j*ri(4,size+3)+ri(-1,1)
        peak=(dx,v-h)
        A,B=(u-w,v-2),(dx-w,v-2*h//3)
        C,E=(dx+w,v-2*h//3),(u+w,v-1)
        F=(dx-1,v-h//2)
        poly(a[0],A,B,peak,C,E,(u,v+1))
        poly(a[2],A,B,F,(u,v))
        poly(a[1],C,E,(u,v),F)
        poly(a[4],B,peak,C,F)
        poly(a[3],peak,C,F)
        line(a[3],A,B,peak,C)
        line(a[5],B,peak)
        line(a[4],F,(u,v))
        line(a[6],B,F)
        if size>10:
            line(a[2],C,(u+1,v))
            line(a[3],A,(u,v))
            line(a[5],(u,v-2),(dx-1,v-h//2-1))
            line(a[4],(dx+1,v-h//2),(dx+1,v-h//2+2))
        if lit:pt(*peak,a[7])
    for _ in range(size//2):
        u,v=x+ri(-size,size),y+ri(0,2)
        poly(a[2],(u-2,v),(u+1,v-ri(2,5)),(u+3,v))
        pt(u,v-1,a[4])
    glow(x,y-size,2*size+10,3*size,a[3],.45 if lit else .29)
    if lit:
        for j in range(4):
            u,v=x+ri(-size-3,size+3),y+ri(-3*size,-size)
            if j<2:
                diamond(u,v,1,3,a[4])
                diamond(u,v,2,1,a[4])
            pt(u,v,a[6])


def tree(x,y,big,s=1):
    """A twisted, low canopy with a spreading network of old surface roots."""
    bark=swatches('0b1324 1b1924 362235 513542 734442 a0674c')
    def branch(path,r):
        for k,w,u in [(0,r+3,3),(1,r+1,1),(2,r,0),(3,r//2,-1),(4,1,-2)]:
            d.line([(x+i*s,y+j+u) for i,j in path],fill=bark[k],width=max(1,w))
    oval(x,y+2,27,6,p.leaf[0])
    branch([(-29,7),(-21,2),(-16,3),(0,-3),(5,-9)],4)
    branch([(0,-3),(10,0),(23,1),(30,4)],5)
    branch([(3,0),(-2,-10),(4,-21),(4,-32),(-9,-40)],11)
    branch([(-2,-11),(-13,-17),(-26,-18),(-29,-28)],5)
    branch([(2,-15),(22,-22),(36,-21),(40,-28)],5)
    branch([(6,-8),(11,-23),(25,-32),(29,-41)],4)
    line(bark[4],(x,y),(x-3*s,y-12),(x+2*s,y-19),(x,y-16))
    if big:
        for dx,dy,r,h in [(-25,-33,15,9),(2,-46,22,12),(30,-39,16,9),
                          (39,-27,12,6),(-10,-32,16,9),(12,-29,14,6)]:
            shrub(x+dx*s,y+dy,r,h)
        for _ in range(6):
            u=ri(-31,31)
            ivy(x+u,y-ri(23,32),ri(7,17))
    else:
        for dx,dy,r,h in [(-24,-27,11,6),(-4,-37,14,9),(23,-34,12,7),
                          (35,-24,10,6),(9,-24,12,5)]:
            shrub(x+s*dx,y+dy,r,h)
    for j in range(4):
        tuft(x+ri(-22,22),y+ri(-3,6),p.leaf[1:6],ri(4,8))


def relic(x,y,b):
    """An idol worn to its plinth with a small sun disk or moon left intact."""
    m=stones[b]
    oval(x,y+3,21,6,m[0])
    for j in range(3):
        block(x-18+j*3,y-7-j*5,37-j*6,9,4)
    box(x-8,y-35,17,18,m[1])
    box(x-7,y-35,14,17,m[2])
    for u in [-6,-3,3,6]:
        box(x+u,y-31,1,12,m[3])
    block(x-12,y-37,25,6,4)
    for w,col in [(14,0),(13,4),(12,3),(9,2),(8,1)]:
        oval(x,y-44,w,w,m[col])
    oval(x,y-44,11,11,blend(m[3],gem[b],.36),True)
    diamond(x,y-44,3,9,m[4])
    diamond(x,y-44,9,3,m[4])
    diamond(x,y-44,4,5,brass[2])
    diamond(x,y-44,2,3,gem[b])
    glow(x,y-44,18,21,gem[b],.22)
    for _ in range(5):rock(x+ri(-17,17),y+ri(-3,4),ri(1,3))
    if b!=ASH:ivy(x+7,y-48,ri(18,30))


def ruin(x,y,length,b,vertical=False):
    """A stretch of fallen aqueduct. Stones sink into the vegetation."""
    m=stones[b]
    for i in range(length):
        u=x+(0 if vertical else 15*i)
        v=y+(10*i if vertical else 0)+ri(-1,1)
        if i and rng()<.25:
            for j in range(4):rock(u+ri(-7,7),v+ri(-1,3),ri(3,6))
            continue
        h=ri(1,3 if i==0 or i==length-1 else 2)
        oval(u,v,10,6,m[0])
        for j in range(h):
            block(u-8+(1 if j%2 else 0),v-9-j*6,16,7,5)
        if h>1 and rng()<.64:
            box(u-7,v-h*6-1,13,1,m[5])
        if b!=ASH and rng()<.6:
            ivy(u+ri(-5,5),v-2-h*6,ri(6,14))
        if b==WOOD or rng()<.4:
            tuft(u-8,v+ri(1,3),p.leaf[1:5],ri(3,6))
        else:rock(u+ri(-6,6),v+2,ri(1,5))
    if rng()<.42:
        pillar(x-4,y,ri(15,25),True)
        if b!=ASH:ivy(x-11,y-16,18)


def beacons(x,y,b,small=False):
    """Low stone waymarkers, inset with crystals matching the local shrine."""
    m=stones[b]
    k=gem[b]
    h=9 if small else 17
    oval(x+1,y,12,4,m[0])
    block(x-9,y-7,19,6,4)
    block(x-6,y-h-3,13,5,h-5)
    block(x-8,y-h-5,17,6,4)
    box(x-5,y-h-4,11,4,m[1])
    diamond(x,y-h-6,4,7,m[0])
    diamond(x,y-h-6,3,5,blend(m[3],k,.58))
    diamond(x-1,y-h-6,1,4,k)
    pt(x,y-h-8,(235,247,230))
    glow(x,y-h-6,22,24,k,.29)


def marker(x,y,b):
    """Deeply engraved gilt star or sun on a stone drum."""
    m=stones[b]
    k=gem[b]
    oval(x,y,22,8,m[0])
    for j in range(4,0,-1):oval(x,y-j,20,11,m[1] if j==1 else m[2])
    oval(x,y-6,20,11,m[4])
    oval(x,y-7,19,10,m[3])
    oval(x,y-7,16,8,m[2])
    oval(x,y-7,14,7,blend(m[3],k,.35),True)
    diamond(x,y-7,4,7,m[4])
    diamond(x,y-7,11,2,m[4])
    diamond(x,y-7,2,2,k)
    for j in range(6):rock(x+ri(-18,18),y+ri(3,8),ri(2,5))


def gardens():
    # Broken foundations, rune posts and groves. Keep the paths open and
    # space out landmarks, preserving broad fields for the wandering horde.
    items=[]
    buffer=[]
    for x,y in shrines:
        buffer.append((x,y,145 if (x,y)==shrines[0] else 80))
    for j in range(1900):
        x,y=ri(18,W-18),ri(40,H-28)
        b=local(x,y)
        r=rng()
        if road[y,x]>18 or (water[y,x]<-9 and rng()<.7):continue
        if b==WOOD:
            k=choice(['tree','tree','tree','bush','wall','wall','relic'])
        elif b==FEN:
            k=choice(['spire','crystal','crystal','crystal','crystal','bush','wall','relic'])
        elif b==ASH:
            k=choice(['basalt','basalt','basalt','wall','wall','rubble','relic'])
        elif b==VALE:
            k=choice(['cherry','crown','crown','bush','wall','wall','relic','lantern'])
        else:
            k=choice(['wall','wall','wall','bush','relic','marker','spire'])
        reach={'tree':39,'cherry':49,'wall':29,'rubble':22,'crystal':15,
               'relic':23,'marker':20,'lantern':19,'spire':22}.get(k,19)
        if k in ('tree','cherry') and flutes[y,x]<-.2:continue
        if any((x-u)**2+(y-v)**2<(reach+radius+6)**2 for u,v,radius in buffer):continue
        if j>1000 and flutes[y,x]<.16:continue
        items.append((y,x,k))
        buffer.append((x,y,reach))
    # Secondary growth comes in small patches, not uniformly placed trees.
    for _ in range(1200):
        x,y=ri(8,W-9),ri(8,H-9)
        b=local(x,y)
        if road[y,x]>24 or (green[y,x]<.15 and flutes[y,x]<.34):continue
        if any(hypot(u-x,v-y)<80 for u,v in shrines):continue
        items.append((y,x,'brush' if b!=ASH else 'rubble'))
    for y,x,k in sorted(items):
        b=local(x,y)
        # Reuse the road exclusion mask and the existing scatter spacing.
        variant=(x*13+y*23)%37
        if k in ('tree','cherry','basalt','crystal','spire') and variant<8:place(x,y,b,4)
        elif k=='brush' and variant<3:place(x,y,b,6)
        elif k=='wall' and variant<5:place(x,y,b,5)
        elif k=='relic' and variant<10:place(x,y,b,9)
        elif k=='tree':tree(x,y,rng()<.58,choice([-1,1]))
        elif k=='cherry':garden.tree(x,y,choice([-1,1]),rng()<.62)
        elif k=='crown':garden.crown(x,y,ri(10,18),ri(6,11))
        elif k=='brush':
            r=ri(4,10)
            if b==FEN and rng()<.55:facet(x,y,r)
            elif b==VALE and rng()<.41:garden.crown(x,y,r,r//2+1)
            else:shrub(x,y,r,r//2+1)
        elif k=='bush':shrub(x,y,ri(11,24),ri(7,12))
        elif k=='wall':ruin(x-15,y,ri(2,5),b,rng()<.4)
        elif k=='spire':pillar(x,y,ri(13,28),rng()<.65)
        elif k=='relic':
            if rng()<.45:relic(x,y,b)
            else:marker(x,y,b)
        elif k=='marker':marker(x,y,b)
        elif k=='lantern':garden.lantern(x,y)
        elif k=='crystal':facet(x,y,ri(6,14),rng()<.52)
        elif k=='basalt':
            for i in range(ri(2,5)):
                p.spire(x+ri(-12,12),y+ri(-3,1),ri(7,20),ri(4,8))
        elif k=='rubble':
            for i in range(ri(4,11)):rock(x+ri(-16,16),y+ri(-4,5),ri(2,6))
        if k in ('tree','cherry','wall','relic','crystal'):
            for _ in range(ri(4,9)):
                u,v=x+ri(-26,25),y+ri(-3,9)
                if b==ASH:rock(u,v,ri(2,5))
                elif b==VALE:garden.blossom(u,v,ri(3,4))
                else:tuft(u,v,p.leaf[1:6],ri(3,7))



def ring(x,y,r,color):
    oval(x,y,r,r,color,True)


def drum(b):
    """Low round steps, carved stones, bronze inlay and a different motif
    for each compass point. The central stone receives the live shrine."""
    x,y=shrines[b]
    local(x,y)
    st=stones[b]
    gl=gem[b]
    gold=blend(st[2],gl,.48)
    dull=blend(st[2],gl,.24)
    oval(x,y+4,54,53,st[0])
    for n,r in enumerate([53,50,47]):
        oval(x,y+3-n,r,r,st[1])
        oval(x,y+2-n,r,r,st[3])
        oval(x,y+1-n,r,r,st[5])
        oval(x,y-n,r,r,st[3])
    oval(x,y,47,47,st[1])
    def a(r,t):return circle(x,y,r,t)
    def strip(t,u,r,v,shade):
        poly(shade,a(r,t),a(r,u),a(v,u),a(v,t))
    for i in range(32):
        t=i*tau/32
        u=t+tau/32-.02
        strip(t,u,47,38,blend(st[3],st[4],rng()*.74))
        line(st[5],a(39,t),a(46,t))
        if i%2==0:
            strip(t+.04,u-.04,44,41,dull)
            line(gold,a(43,t+.04),a(43,u-.04))
    for r,color in [(52,st[4]),(49,st[1]),(47,st[5]),(46,dull),(39,gold),(38,st[0]),
                    (37,st[4]),(34,st[1]),(31,st[4]),(28,st[1])]:
        ring(x,y,r,color)
    for j in range(8):
        t=j*tau/8
        u,v=a(43,t)
        diamond(u,v,6,6,st[0])
        diamond(u,v,5,5,dull)
        diamond(u,v,5,5,gold,True)
        diamond(u,v,3,3,st[1])
        diamond(u,v,2,2,blend(st[2],gl,.85))
        pt(u,v,gl)
        for s in [-1,1]:pt(*a(43,t+s*.18),gold)
    # Interlocking leaf, crystal, ember and cherry motifs on the rim.
    oval(x,y,36,36,st[2])
    ring(x,y,36,st[5])
    for j in range(16):
        t=j*tau/16
        if b==MOON:
            line(gold,a(29,t-.20),a(35,t),a(29,t+.20))
            line(dull,a(32,t-.20),a(30,t),a(32,t+.20))
        elif b==WOOD:
            poly(dull,a(29,t),a(33,t+.1),a(35,t+.29),a(31,t+.18))
            line(gold,a(29,t),a(35,t+.29))
        elif b==FEN:
            line(gold,a(29,t),a(35,t+.1),a(35,t+.22),a(29,t+.31),a(29,t))
            pt(*a(32,t+.16),gold)
        elif b==ASH:
            poly(dull,a(29,t-.15),a(35,t+.11),a(29,t+.15))
            line(gold,a(29,t-.15),a(35,t+.11))
        else:
            u,v=a(32,t)
            for s in (-1,1):
                diamond(u+s*2,v,1,1,dull)
                diamond(u,v+s*2,1,1,dull)
            pt(u,v,gold)
    for r,c in [(29,dull),(28,gold),(27,st[1])]:ring(x,y,r,c)
    oval(x,y,26,26,blend(st[2],st[3],.18))
    for j in range(50):
        u,v=a(ri(15,24),rng()*tau)
        box(u,v,ri(1,3),1,st[choice([2,3])])
    glow(x,y,81,78,gl,.08)


def forum():
    """Broken colonnades shelter a compass rose at the central crossing."""
    x,y=shrines[MOON]
    local(x,y)
    st=stones[0]
    old=blend(st[2],gem[0],.36)
    faded=blend(st[2],gem[0],.21)
    def a(r,t):return circle(x,y,r,t)
    for r,c in [(66,st[3]),(69,faded),(78,st[2]),(80,old),(81,st[2]),(93,faded),
                (96,faded),(99,st[2]),(110,st[2]),(112,st[4])]:
        ring(x,y,r,c)
    for j in range(32):
        t=j*tau/32
        length=119 if j%8==0 else 104 if j%4==0 else 83 if j%2==0 else 66
        line(old,a(53,t-.16),a(length,t),a(53,t+.16))
        line(faded,a(53,t),a(length,t))
        line(faded,a(100,t),a(109,t+.10),a(100,t+.19))
        if j%4==2:
            u,v=a(92,t)
            diamond(u,v,4,6,st[2])
            diamond(u,v,3,5,old,True)
    # The gates align with the roads. Empty stretches of wall, sunken tiles
    # and fragments of masonry make the whole plaza feel walkable.
    for dx,dy,n in [(-76,-130,3),(35,-130,3),(-90,130,3),(46,130,3),
                    (-144,-45,3),(-145,30,3),(138,-63,3),(144,33,3)]:
        ruin(x+dx,y+dy,n,MOON,abs(dx)>110)
    for dx,dy in [(-96,-111),(95,-115),(-103,115),(106,110)]:
        pillar(x+dx,y+dy,24,True)
        ivy(x+dx-4,y+dy-20,ri(11,20))
        shrub(x+dx+ri(-18,18),y+dy,11,6)
    for dx,dy in [(-85,-37),(85,-37),(-85,45),(85,45)]:
        beacons(x+dx,y+dy,MOON,True)
    for _ in range(42):
        u,v=a(ri(86,151),rng()*tau)
        rock(u,v,ri(1,4))
        if rng()<.5:tuft(u+4,v+2,p.leaf[1:5],5)


def monuments():
    forum()
    for b in range(1,5):
        x,y=shrines[b]
        local(x,y)
        # The last standing sentinels and glyphs distinguish each road end.
        for i in range(32):
            t=tau*i/32
            u,v=circle(x,y,ri(61,75),t)
            rock(u,v,ri(1,4))
            if b!=ASH and i%2:tuft(u+2,v,p.leaf[1:5],ri(3,6))
        if b==WOOD:
            tree(x-102,y+30,True,-1)
            tree(x+111,y-14,True,1)
            for sign in [-1,1]:
                pillar(x+sign*68,y-43,25,sign==1)
                ivy(x+sign*68,y-69,22)
                shrub(x+sign*70,y-40,12,6)
                beacons(x+sign*42,y+67,b,True)
                p.bellflowers(x+sign*60,y+51,True)
            for xx in [-82,87]:p.bellflowers(x+xx,y-38,False)
        elif b==FEN:
            for s in [-1,1]:
                facet(x+77*s,y-27,16,True)
                facet(x+61*s,y-23,9,True)
                facet(x+94*s,y-22,7)
                pillar(x+66*s,y+51,19,True)
                facet(x+74*s,y+54,7)
                for j in range(4):tuft(x+s*ri(52,86),y+ri(40,59),p.leaf[1:6],6)
            for i in range(9):
                u,v=circle(x,y,ri(57,75),rng()*tau)
                diamond(u,v,1,2,crystal[3])
                pt(u,v,crystal[5])
        elif b==ASH:
            for s in [-1,1]:
                pillar(x+68*s,y-25,24)
                beacons(x+65*s,y+43,b)
                for j in range(3):
                    p.spire(x+s*ri(79,95),y+ri(-23,-4),ri(14,31),ri(4,8))
                p.fracture(x+s*78,y+36,64*s,21,5)
                p.fracture(x+s*90,y+34,19*s,-37,3)
            for j in range(-2,3):
                if j!=0:block(x+16*j-7,y-65+abs(j)*2,16,9,4)
        else:
            garden.torii(x,y-63)
            for s in [-1,1]:
                garden.lantern(x+s*70,y-16)
                garden.lantern(x+s*52,y+46)
                garden.tree(x+s*103,y+52,s,True)
                garden.crown(x+s*68,y-57,15,9)
                for _ in range(20):
                    u,v=x+s*ri(44,94),y+ri(-55,51)
                    box(u,v,2,1,choice(garden.PINK[4:6]))
        for j in range(8):
            t=tau*j/8
            u,v=circle(x,y,57,t)
            diamond(u,v,2,3,blend(stones[b][2],gem[b],.5))
            pt(u,v,gem[b])
    for b in range(5):drum(b)


def border():
    """Retaining wall along the outer cliffs with a continuous lit parapet."""
    for x in range(-12,W+14,17):
        for y in [-4,H-20]:
            b=local(x,y)
            block(x,y,18,11,ri(9,12))
            if b!=ASH and rng()<.48:ivy(x+ri(1,15),y+6,11)
            if rng()<.33:
                if b==ASH:p.spire(x+7,y+12,ri(12,24),ri(4,7))
                elif b==FEN:facet(x+8,y+20,ri(5,9))
                elif b==VALE:garden.crown(x+7,y+7,9,5)
                else:shrub(x+8,y+11,10,5)
    for y in range(-5,H+3,14):
        for x in [-1,W-18]:
            b=local(x,y)
            block(x,y,19,13,5)
            if rng()<.26:
                if b==ASH:p.spire(x+8,y+8,ri(14,29),ri(6,10))
                elif b==FEN:facet(x+9,y+12,ri(6,13))
                elif b==VALE:garden.crown(x+8,y,13,7)
                else:shrub(x+8,y+2,12,9)
    for k in range(8):
        tone=swatches('07091b 0b0f24 17172d 23243c 454361 383350 302745 251f41')[k]
        if k<5:d.rectangle((k,k,W-1-k,H-1-k),outline=tone)
    for x in range(63,W,128):
        for y in [34,H-7]:
            b=local(x,y)
            beacons(x,y,b)
    for y in range(65,H,114):
        for x in [15,W-15]:
            b=local(x,y)
            if y%3:pillar(x,y,16,True)
            else:beacons(x,y,b)
    for x in [19,W-19]:
        for y in [42,H-10]:
            b=local(x,y)
            pillar(x,y,23)


def small_wonders():
    """Regional landmarks beyond the shrines, away from the stone roads."""
    random.seed(7221)
    # Fairy rings and tiny blue caps grow in deep shade.
    fungi=swatches('111c3b 183c6a 256597 45bad5 9bdfff')
    for x,y,r in [(192,307,32),(570,118,28),(727,654,38),(110,615,24),(450,589,19)]:
        local(x,y)
        for j in range(17):
            a=tau*j/17+rng()*.19
            u=x+round(cos(a)*r)
            v=y+round(sin(a)*r*.61)
            if road[v,u]>54:continue
            h=ri(2,6)
            oval(u,v,4,1,p.leaf[0])
            box(u-1,v-h,2,h,stones[WOOD][5])
            oval(u,v-h,3,2,fungi[1])
            oval(u,v-h-1,3,1,fungi[2])
            box(u-2,v-h-3,4,2,fungi[3])
            pt(u,v-h-3,fungi[4])
            if j%3==0:glow(u,v-h,19,17,fungi[2],.31)
        for _ in range(8):
            u,v=circle(x,y,ri(1,r-3),rng()*tau)
            diamond(u,v,1,1,p.leaf[4])
            pt(u,v,p.leaf[7])
            glow(u,v,9,9,p.leaf[5],.36)
    # A star field of icy spires and shattered seams.
    for x,y,rad in [(1466,150,32),(1823,262,41),(1243,462,26),(1614,636,39)]:
        local(x,y)
        for j in range(6):
            a=tau*j/6+.25
            ends=[circle(x,y,rad*k/4,a+rng()*.26) for k in range(1,5)]
            line(crystal[1],(x,y),*ends)
            line(crystal[3],(x-1,y),*[(u-1,v) for u,v in ends])
            facet(*ends[-1],ri(4,7))
        facet(x,y,17,True)
        glow(x,y-9,55,55,crystal[3],.24)
    # The split rock around the Cinder Scar casts a dim
    # terracotta light on the black tips of the basalt spines.
    for x,y,r in [(244,1263,119),(529,962,77),(842,1217,87),(725,1426,81)]:
        local(x,y)
        for a in [0,2.1,4.2]:
            u,v=circle(x,y,r*.58,a)
            p.spire(u,v,ri(19,29),ri(7,11))
        for _ in range(42):
            u,v=circle(x,y,ri(8,r),rng()*tau)
            if road[v,u]>50:continue
            box(u,v,1,ri(1,2),cinder[ri(4,6)])
            glow(u,v,8,7,cinder[4],.13)
        glow(x,y,round(r*.80),round(r*.63),cinder[3],.36)
    # Old gateposts and fallen petals in the eastern gardens.
    for x,y,s in [(1287,1113,-1),(1718,1451,1),(1854,1225,1),(1470,948,-1)]:
        local(x,y)
        garden.tree(x,y,s)
        garden.lantern(x-34*s,y+3)
        for _ in range(48):
            u,v=x+ri(-48,45),y+ri(-23,29)
            box(u,v,2,1,garden.PINK[ri(3,6)])
            pt(u+1,v-1,garden.PINK[3])
    # Luminous flowers and small reflected leaves in the shallows.
    for _ in range(530):
        x,y=ri(34,W-33),ri(42,H-41)
        b=local(x,y)
        if road[y,x]>14 or b==ASH:continue
        if water[y,x]<-6 and b in (VALE,WOOD):
            for _ in range(ri(2,5)):
                u,v=x+ri(-10,10),y+ri(-5,5)
                oval(u,v+1,5,2,wood[0])
                oval(u,v,5,2,wood[3])
                line(wood[5],(u-4,v-1),(u,v-2),(u+3,v-1))
                if rng()<.29:garden.blossom(u,v-1,5)
        elif b==WOOD and green[y,x]>.05:
            p.bellflowers(x,y,rng()<.8)
        elif b==FEN and green[y,x]>.10:
            for j in range(3):
                u,v=x+ri(-9,9),y+ri(-4,4)
                diamond(u,v,1,3,crystal[3])
                diamond(u,v,3,1,crystal[3])
                pt(u,v,crystal[6])
            glow(x,y,22,22,crystal[3],.27)
    # Soft radial light behind the four inner pedestals at the crossing.
    x,y=shrines[MOON]
    for sx in [-1,1]:
        for v in [-52,30]:
            glow(x+sx*85,y+v-2,35,32,gem[MOON],.29)


def finish():
    # Pools of filtered moonlight. Shallow cool shadows push the landscape
    # below the contrast of the moving creatures, shots and UI markers.
    shade=(.973+noise(138,113)*.088+noise(48,44)*.032)
    shade*=.67+.33*smooth(edge/44)
    shaft=noise(48,304)
    beam=np.take_along_axis(shaft,((X+Y*.47).astype(int)%W),axis=1)
    light=np.clip(beam-.36,0,1)*(.5+.5*noise(115,120))
    terrain=np.asarray(canvas).astype('f')
    # Compress highlights on the luminous plants only at the top end.
    terrain*=shade[:,:,None]
    terrain+=light[:,:,None]*np.array([19,24,32],'f')
    terrain+=np.array([1.0,.3,3.0],'f')
    terrain-=np.maximum(terrain-104,0)*.21
    raster(terrain)

def paint():
    init()
    terrain()
    paths()
    scar()
    grit()
    gardens()
    monuments()
    border()
    small_wonders()
    for b,(x,y) in enumerate(shrines):
        reach=147 if b==MOON else 93
        place(x,y-reach,b,1)
        for direction in [-1,1]:
            place(x+direction*(reach-14),y+42,b,3)
    finish()
    return canvas


if __name__=='__main__':
    paint().save(p.ROOT/'wildlands.png')
