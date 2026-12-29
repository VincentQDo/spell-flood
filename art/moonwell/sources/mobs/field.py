"""Spell Flood · regional bestiary.
Generate the native sprites, atlas data and reference sheets from the geometry
and palettes below. Requires Python 3.10+, Pillow and the DejaVu font family.
Usage: python field.py [output-directory]
All poses use the same center anchor, even when wings or arms extend.
"""
import sys, json, math
from pathlib import Path
from math import sin,cos,pi
from PIL import Image,ImageDraw,ImageFont,ImageColor
OUT=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[2]/"atlas/mobs"
OUT.mkdir(exist_ok=True,parents=True)
for sub in ("strips","cards","plates"): (OUT/sub).mkdir(exist_ok=True)
ink='#100d26'
def ramp(s): return [ink]+['#'+v for v in s.split()]
wood=ramp('301a35 56273e 914641 b76347 e69554 feca73 fff0b3')
jade=ramp('132338 134239 156549 299653 5ddc68 b2f872 edffb8')
sea=ramp('11233a 174059 12747c 14b2ae 36f9db a6fff4 f6ffea')
lime=ramp('251d3a 3c2e57 676036 91b51e ccf442 eaff96 f5ffd9')
iris=ramp('201842 3a2269 5930ad 8a53dd c388ff e7bbff fdecff')
ice=ramp('101839 192e6a 2556ae 218ee3 4ddff8 a9f9ff efffff')
sun=ramp('371630 78303c bb5832 ef8b26 ffc03b ffe982 fffdde')
fire=ramp('2c1531 691e41 b52036 ed4130 ff8122 ffcd39 fffea6')
rock=ramp('21192d 30243b 4a3244 765057 a16758 e79b71 ffd88a')
pink=ramp('2c1236 5d1b58 ae235d e93772 ff769c ffb9c3 fff7dd')
plum=ramp('291333 4c1d55 762968 ad4f86 f788c7 ffb9e9 fffff3')
ivory=ramp('271732 552948 98506a c58381 e9b98e ffe6b7 fffff0')
cloud=ramp('1b1637 332758 524181 7e70b7 b7b4e6 f2eeff ffffff')
BLACK=ink
class Pose:
    def __init__(d,N,t):
        d.im=Image.new('RGBA',(N,N))
        d.g=ImageDraw.Draw(d.im)
        d.N=N; d.t=t; d.active=t>=4
        d.bob=[0,-1,0,1,1,-2,1,0][t]
        d.swell=[0,0,0,0,1,2,3,1][t]
        d.stride=[1,0,-1,0,0,0,0,0][t]
        d.reset()
    def reset(d,x=0,y=0,s=1):
        d.x=x;d.y=y;d.s=s;return d
    def point(d,p):
        return (d.N//2+round(d.x+d.s*p[0]),d.N//2+round(d.y+p[1]))
    def dot(d,c,*points):d.g.point([d.point(p) for p in points],fill=c)
    def line(d,c,*points,w=1):d.g.line([d.point(p) for p in points],c,w,joint='curve')
    def poly(d,c,*points): d.g.polygon([d.point(p) for p in points],fill=c)
    def rect(d,c,x,y,r,b):d.g.rectangle([d.point((x,y)),d.point((r,b))] if d.s==1 else [d.point((r,y)),d.point((x,b))],fill=c)
    def oval(d,c,x,y,w,h=None):
        X,Y=d.point((x,y)); h=w if h is None else h
        d.g.ellipse((X-w,Y-h,X+w,Y+h),fill=c)
    def sym(d,x=0,y=0):
        old=(d.x,d.y,d.s)
        for s in (-1,1):
            d.reset(x,y,s);yield s
        d.reset(*old)
    def stroke(d):
        # One-pixel dark outline in the four cardinal directions.
        px=d.im.load()
        edges=[]
        for y in range(d.N):
            for x in range(d.N):
                if px[x,y][3]:continue
                if any(0<=x+a<d.N and 0<=y+b<d.N and px[x+a,y+b][3] for a,b in ((-1,0),(1,0),(0,-1),(0,1))):
                    edges.append((x,y))
        d.g.point(edges,ink)
        return d.im
def star(d,P,x,y,r=2):
    d.line(P[5],(x-r+1,y),(x+r-1,y));d.line(P[5],(x,y-r),(x,y+r))
    d.dot(P[7],(x,y))
def jewel(d,P,x,y,r=3,h=None):
    h=h or r+1
    d.poly(P[1],(x-r-1,y),(x,y-h-1),(x+r+1,y),(x,y+h+1))
    d.poly(P[3],(x-r,y),(x,y-h),(x+r,y),(x,y+h))
    d.poly(P[5],(x-r,y),(x,y-h),(x+r-1,y),(x,y+h-2))
    d.line(P[6],(x-r+1,y),(x,y-h+1),(x,y+1))
    d.dot(P[7],(x-1,y),(x,y-1))
def orb(d,P,x,y,r):
    d.oval(ink,x,y,r+1)
    d.oval(P[3],x,y,r)
    d.oval(P[5],x,y-1,max(0,r-1))
    if r>2:d.oval(P[6],x-1,y-1,r-2)
    d.dot(P[7],(x-1,y-1),(x,y-1))
def leaf(d,P,x,y,dx,dy,r):
    l=math.hypot(dx,dy)
    v,w=-r*dy/l,r*dx/l
    a=(x,y);b=(x+dx,y+dy)
    u=(x+.45*dx+v,y+.45*dy+w);q=(x+.44*dx-v,y+.44*dy-w)
    mid=(x+.55*dx,y+.55*dy)
    d.poly(P[1],a,u,b,q)
    d.poly(P[4],a,mid,b,q)
    d.poly(P[3],a,(x+.43*dx+v*.7,y+.43*dy+w*.7),b,mid)
    d.line(P[5],a,mid,b)
    d.line(P[6],q,(x+.8*dx-v*.35,y+.8*dy-w*.35))
def eyes(d,P,x,y,s=2,wide=1):
    for n in (-1,1):
        xx=x+n*s
        d.oval(ink,xx,y,wide+1,2)
        d.line(P[4],(xx-n,y),(xx+n*wide,y-1))
        d.line(P[6],(xx,y+1),(xx+n*wide,y))
        d.dot(P[7],(xx,y))
def feet(d,x,y,P,dx=4):
    for s in d.sym(x,y):
        u=dx+d.stride*s;v=-(d.stride*s==1)*2
        d.oval(ink,u,v,3,2)
        d.oval(P[3],u,v,2,1)
        d.line(P[5],(u-1,v-1),(u+1,v-1),(u+2,v))
def flame(d,P,x,y,h,w,phase):
    f=[-1,0,1,0,-1,1,0,1][phase]
    d.poly(P[3],(x-w,y),(x-w,y-h*.6),(x-w*.5,y-h*.4),(x+f,y-h*.8),(x+f*3,y-h),(x+w*.65,y-h*.6),(x+w*.6,y-h*.3),(x+w,y-h*.6),(x+w,y),(x+1,y+2))
    d.poly(P[5],(x-w*.7,y),(x-w*.6,y-h*.46),(x-1,y-h*.3),(x+f,y-h*.7),(x+2,y-h*.3),(x+w*.75,y-h*.42),(x+w*.7,y),(x,y+1))
    d.poly(P[6],(x-1,y),(x+f,y-h*.36),(x+2,y-1),(x+1,y+1))
    d.dot(P[7],(x,y))
def prism(d,P,x,y,dx,dy,r):
    a=(x,y);b=(x+dx-r,y+dy*.65);c=(x+dx,y+dy);q=(x+dx+r,y+dy*.7)
    d.poly(P[1],a,b,c,q,(x+r,y+1))
    d.poly(P[3],a,(b[0]+1,b[1]),c,(q[0]-1,q[1]))
    d.poly(P[5],(x+dx*.54,y+dy*.48),b,c,q)
    d.line(P[6],a,(x+dx*.8,y+dy*.47),c)
    d.line(P[7],b,c)
def briar(d):
    # Armor is two cut leaves. Their hooked spines unfold together.
    t=d.t;b=d.bob;a=d.swell
    feet(d,0,11,wood,5)
    d.oval(wood[2],0,2+b,8,8)
    for s in d.sym(0,b):
        d.line(wood[3],(4,-4),(9,-8),(9,-12),w=2)
        d.line(wood[5],(6,-5),(9,-7),(13,-9))
        leaf(d,jade,8,-8,5,-4,2)
        leaf(d,jade,1,-7,4,-6,2)
    d.oval(wood[2],0,-3+b,7,6)
    d.oval(ink,0,-2+b,6,4)
    eyes(d,sun if not a else fire,0,b-3)
    for s in d.sym(0,b):
        d.line(wood[5],(0,-7),(4,-9),(7,-7),(4,-5),(2,-5))
        d.line(wood[4],(5,-4),(7,-6),(7,-2))
        x=9+a
        d.poly(jade[1],(0,1),(6,-2),(x,-2),(x+2,2),(x,7),(5,11),(0,11))
        d.poly(jade[3],(1,1),(7,-1),(x,0),(x,5),(6,9),(2,10))
        d.poly(jade[4],(1,1),(8,-2),(x,2),(7,5),(3,5))
        d.line(jade[6],(1,2),(6,-1),(x,-2))
        d.line(jade[2],(2,8),(6,5),(x,4))
        for i in range(2):
            u=x-2*i;v=1+i*5
            d.poly(wood[3],(u-1,v-1),(u+4,v-3),(u+1,v+2),(u-2,v+2))
            d.line(sun[6],(u-1,v),(u+4,v-3))
    jewel(d,sea if a<2 else sun,0,b+5,2,3)
    if t==7:star(d,jade,11,4,2)

def sprout(d,x,y,r):
    P=jade
    d.oval(P[1],x,y,r+1,r)
    d.oval(P[3],x,y,r,r-1)
    d.oval(P[4],x-1,y-1,r-2,r-2)
    d.line(P[5],(x-r+1,y),(x-1,y-r+1),(x+2,y-r+2))
    d.dot(P[6],(x-1,y-r+1),(x+2,y-1),(x-2,y))
def treant(d):
    # Branches, moss, roots, and a bright sap fissure.
    a=d.swell;b=[0,-1,0,1,3,2,-2,1][d.t]
    feet(d,0,16,wood,7)
    for s in d.sym(0,b):
        d.line(wood[2],(5,-3),(11,-10),(11,-15),(15,-18),w=4)
        d.line(wood[5],(7,-5),(12,-11),(12,-15),(16,-18))
        d.line(wood[3],(12,-10),(16,-11),(17,-15),w=2)
        d.line(wood[4],(11,-11),(8,-16),(8,-18),w=2)
    sprout(d,-6,b-10,6);sprout(d,3,b-12,5)
    for s in d.sym(0,b):
        d.poly(wood[2],(0,-8),(5,-10),(10,-6),(7,3),(10,12),(5,10),(2,15),(0,12))
        d.poly(wood[3],(0,-7),(6,-8),(7,-1),(4,2),(6,8),(2,10),(0,9))
        d.line(wood[5],(2,11),(2,8),(4,5),(3,1))
        d.line(wood[4],(6,8),(5,3),(6,0),(9,-3))
        d.line(wood[6],(3,7),(4,5))
        u=14+d.stride*s
        v=6+d.stride*s*2-(a==2)*7+(a==3)*4
        d.line(wood[2],(7,-3),(u,1),(u,v),w=5)
        d.oval(wood[1],u,v,6,6)
        d.oval(wood[3],u,v,5,5)
        for k in [-3,0,3]:
            d.line(wood[2],(u+k,v-3),(u+k-1,v+2))
            d.line(wood[5],(u+k+1,v-3),(u+k,v))
        sprout(d,u,v-4,4)
        leaf(d,jade,9,-1,7,-6,4)
    d.oval(ink,0,b-1,7,4)
    eyes(d,fire if a else sun,0,b-2,4,2)
    for s in d.sym(0,b):
        d.line(wood[5],(0,-3),(5,-6),(9,-6),(7,-5))
        d.line(wood[4],(2,-4),(6,-7))
        d.line(jade[4],(0,-6),(3,-9),(5,-9))
    jewel(d,fire if a else sea,0,b+6,2,3)
    if a==3: star(d,sun,-16,14,2); star(d,sun,15,14,2)

def spore(d):
    b=d.bob;a=d.swell
    for i in (-1,0,1):
        s=1 if i>=0 else -1
        x=i*4;v=10+((d.t+i)%3)
        d.line(iris[2],(x,3+b),(x+s,7+b),(x+2*s,v),(x+4*s,v-2),w=2)
        d.line(pink[5],(x+s,8+b),(x+2*s,v),(x+4*s,v-2))
    d.reset(0,b)
    d.oval(iris[2],0,3,6,6);d.oval(ink,0,4,5,3)
    eyes(d,lime,0,5)
    d.oval(plum[2],0,-1,10,4)
    for x in [-7,-4,0,4,7]: d.line(pink[5],(x,1),(x+1,2))
    d.poly(iris[2],(-10,0),(-9,-5),(-6,-9),(0,-11),(5,-9),(9,-5),(11,-1),(8,0),(1,-1),(-5,1))
    d.poly(iris[4],(-9,-2),(-5,-9),(-1,-10),(5,-8),(8,-4),(2,-5),(0,-3))
    d.line(iris[6],(-7,-5),(-5,-8),(-1,-10),(2,-9))
    d.oval(lime[4],-3,-6,3,2);d.oval(lime[6],-4,-6,2,1)
    d.oval(lime[5],4,-5,1,1)
    d.line(lime[5],(-10,0),(-6,0),(0,-2),(9,-1))
    d.dot(lime[7],(-3,-7),(4,-6),(8,-3))
    for x,y,u in [(-9,6,0),(11,4,1),(-11,-5,2),(8,-9,0)]:
        yy=y-(d.t+u)%3
        d.oval(lime[5],x,yy,1); d.dot(lime[7],(x,yy))
    if a>1:
        for x,y in [(13,-3),(-7,-11),(-12,2),(7,8)]: star(d,lime,x,y,1)


def hart(d):
    b=d.bob;a=d.swell
    # A standing stag's antlers grow to form the Thornveil arch.
    for s in d.sym(0,b):
        d.line(wood[1],(6,-7),(15,-12),(20,-11),(24,-17),(24,-21),(28,-25),w=5)
        d.line(wood[4],(6,-9),(15,-13),(19,-12),(23,-17),(24,-22),(28,-26),w=3)
        d.line(wood[6],(8,-10),(14,-14),(19,-13),(22,-17),(23,-22),(27,-26))
        for x,y,dx,dy in [(13,-12,-2,-10),(19,-11,-2,-13),(23,-17,5,-3),(23,-19,-3,-9)]:
            d.line(wood[3],(x,y),(x+dx,y+dy//2),(x+dx,y+dy),w=3)
            d.line(wood[6],(x-1,y),(x+dx-1,y+dy//2),(x+dx-1,y+dy))
        leaf(d,jade,17,-19,-4,-7,3)
        leaf(d,jade,22,-14,6,-3,2)
        if a:star(d,sea,11,-22,3)
        # Knees and split hooves
        for j in (0,1):
            x=8+j*7;u=x+d.stride*s*2;v=25-j*3-(s*d.stride==1)*3
            d.line(wood[1],(5,6),(x,14),(u,v-2),w=5)
            d.line(wood[4],(x-1,13),(u-1,v-1))
            d.line(sun[5],(u-2,v-4),(u+1,v-4))
            d.poly(wood[1],(u-2,v-2),(u+1,v-2),(u+3,v+2),(u-2,v+2))
            d.line(ivory[5],(u,v),(u+1,v+1))
        # Cloak of overlapping leaves
        d.poly(jade[1],(0,0),(13,2),(17,9),(14,10),(19,15),(11,16),(8,21),(4,18),(0,23))
        for i in [3,2,1,0]:leaf(d,jade,2+i*2,4+i%2,3+i*4,15-i*3-a,5)
        d.line(sun[4],(0,16),(5,15),(16,8))
        leaf(d,wood,8,-5,11,-3,5)
        leaf(d,jade,13,-6,11,-3-a,4)
        d.line(sun[5],(18,-6),(18,-2),(20,1))
        jewel(d,sea,20,2,1,2)
        # Carved bone mask
        d.poly(ivory[2],(0,-13),(7,-10),(10,-4),(7,2),(4,4),(3,10),(0,11))
        d.poly(ivory[5],(0,-11),(6,-9),(9,-5),(6,0),(3,2),(3,7),(0,9))
        d.poly(ivory[6],(0,-10),(6,-9),(1,-4),(1,7),(0,8))
        d.line(ivory[7],(0,-9),(5,-9),(8,-6))
        d.poly(ink,(1,0),(8,-5),(6,0),(3,2))
        d.line(sea[5],(3,0),(6,-2))
        d.dot(sea[7],(4,-1))
        d.line(sun[4],(0,-4),(4,-7),(5,-12))
        d.line(sun[6],(1,-5),(4,-9))
    jewel(d,sea if a else sun,0,b-10,3,6)
    d.oval(ink,0,b+8,2,1)
    jewel(d,sun if a else sea,0,b+16,3,4)
    if a>=2:
        for s in d.sym(0,b):star(d,sea,25,4,3); star(d,jade,23,12,2)

def skater(d):
    # An armored river strider with two crystal blades.
    b=d.bob;a=d.swell
    for s in d.sym(0,b):
        u=12+d.stride*s
        v=9-(s*d.stride>0)*4
        d.line(ice[1],(0,0),(u-2,0),(u+1,v),w=3)
        d.line(ice[4],(4,0),(u-2,-1),(u+1,v-1))
        d.poly(ice[3],(u-4,v+2),(u,v-2),(u+4,v-2),(u+5,v-5),(u+5,v),(u+1,v+2))
        d.line(ice[6],(u-4,v+2),(u+2,v+1),(u+4,v-1))
        d.dot(ice[7],(u+5,v-3),(u+2,v))
        d.line(iris[2],(5,4),(9,7),(10,12),w=2)
        d.line(ice[5],(9,12),(13,11))
        v=-8-a+d.stride*s
        d.poly(ice[1],(0,0),(4,-7),(15,v-2),(11,v+2),(14,v+1),(10,0),(6,1))
        d.poly(ice[3],(2,-2),(5,-7),(14,v-2),(9,-4),(11,-5),(8,-1))
        d.poly(sea[5],(3,-4),(6,-7),(15,v-2),(11,v+1))
        d.line(ice[7],(6,-7),(15,v-2))
        d.line(ice[5],(6,1),(11,-2))
    d.oval(ice[1],0,b+2,6,6)
    eyes(d,pink if a else sun,0,b+3)
    jewel(d,ice,0,b-4,5,7)
    d.line(ice[6],(-3,b+6),(0,b+9),(3,b+6))
    if a>1:
        for s in d.sym(0,b):star(d,ice,16,-4,2)

def illusionist(d):
    a=d.swell;b=d.bob;t=d.t
    # Echoes carry a single pearl each.
    for s in d.sym(0,b):
        u=14+(a==3)*2
        v=4-a*3-d.stride*s
        d.line(iris[3],(7,6),(u-2,v+7),(u,v+5),(u,v+3),w=3)
        d.line(ice[4],(u-3,v+6),(u,v+5),(u+2,v+3))
        orb(d,ice if a<=1 else pink,u,v,3)
        d.line(sun[5],(u-2,v+3),(u,v+4),(u+2,v+3))
        # Gown
        d.poly(iris[1],(0,-4),(8,3),(10,9),(8,8),(12,14),(6,13),(5,16),(0,13))
        d.poly(iris[3],(1,0),(6,4),(7,9),(9,13),(5,10),(4,13),(0,10))
        d.poly(iris[4],(2,4),(6,7),(8,12),(3,8))
        d.line(iris[5],(4,7),(7,10),(7,11))
        d.line(sun[4],(0,9),(3,8),(6,4))
        d.line(ice[5],(1,12),(3,13),(5,13))
    # Tall split pointed crest
    d.oval(ink,0,b-3,8,7)
    for s in d.sym(0,b):
        d.poly(iris[2],(0,-9),(5,-13),(11,-14),(9,-11),(8,-4),(12,0),(8,1),(4,0),(4,-4),(0,-6))
        d.poly(iris[4],(2,-8),(6,-12),(11,-14),(7,-10),(7,-4),(9,-1),(5,-2))
        d.line(iris[6],(4,-9),(7,-12),(10,-13))
        d.line(sun[5],(0,-6),(5,-3),(6,1),(9,3))
        d.line(sea[4],(0,6),(6,3),(10,3))
    jewel(d,sea if not a else pink,0,b-10,3,6)
    d.oval(ice[5],0,b-1,4,2)
    d.oval(ice[7],0,b-2,2,1)
    d.line(iris[1],(0,b-3),(0,b))
    jewel(d,pink,0,b+6,2)
    if a>1:
        for s in d.sym(0,b):
            d.line(ice[4],(u,-8),(u+2,-11),(u,-14))
            star(d,ice,u-3,-10,2)

def volt(d):
    a=d.swell;b=d.bob
    d.reset(0,b)
    # Lightning filament and tiny prongs
    d.line(iris[3],(-2,3),(-5,8),(1,7),(-1,12),(5,7),w=3)
    d.line(ice[6],(-2,4),(-4,8),(2,7),(0,11),(4,8))
    for s in d.sym(0,b):
        y=-6-a-d.stride*s
        d.poly(ice[3],(3,2),(8,-1),(6,-4),(12,y-2),(8,y+2),(12,y+3),(8,2),(6,1))
        d.line(ice[6],(5,-2),(6,-5),(12,y-2),(8,y+2))
        d.line(iris[5],(4,3),(10,2),(9,5))
    d.oval(iris[3],0,0,6,6);d.oval(ink,0,1,5,4)
    eyes(d,ice if a<2 else sun,0,1,2,1)
    d.line(ice[5],(-4,-3),(0,-5),(4,-3))
    jewel(d,sun,0,-6,2,4)
    star(d,ice,8,8-b,1)
    star(d,sun,-7,-7+a,1)
    if a:star(d,sun,7,1,2)

def serpent(d):
    b=d.bob;a=d.swell;t=d.t
    # The crest is a collar of quarried crystals. Tail and body
    # overlap twice, with alternating ventral scales painted into each arc.
    for s in d.sym(0,b):
        for i in (2,1,0):
            prism(d,ice if i!=1 else iris,7+i*2,2+i*4,11+i*2,-24+i*6,5)
    for x,y,r,h in [(-2,17,19,9),(5,12,14,8),(-1,5,10,8)]:
        d.oval(ink,x,y+b,r+1,h+1)
        d.oval(ice[2],x,y+b,r,h)
        d.oval(ice[3],x-1,y+b-2,r-2,h-2)
        d.oval(ice[1],x-2,y+b-4,r-4,max(2,h-4))
        for i in range(-4,5):
            z=i*.29
            px=x+round((r-2)*sin(z));py=b+y+round((h-2)*cos(z))
            d.line(ice[5],(px-2,py-1),(px,py+1),(px+1,py))
            d.dot(ice[6],(px-1,py))
    d.reset(0,b)
    u=23+d.stride;v=8-a*4
    d.line(ink,(9,20),(18,21),(23,17),(u,v),w=7)
    d.line(ice[3],(8,20),(18,21),(23,17),(u,v),w=5)
    d.line(ice[5],(11,18),(18,19),(21,16),(u-2,v))
    jewel(d,sea,u,v,3,5)
    for s in d.sym(0,b):
        # Hood
        d.poly(iris[1],(0,-13),(8,-15),(14,-13),(18,-8),(17,-2),(13,4),(9,7),(6,11),(0,12))
        d.poly(iris[3],(0,-11),(10,-13),(16,-9),(16,-4),(13,1),(8,3),(8,7),(0,10))
        d.line(sun[4],(4,-13),(11,-14),(16,-11),(18,-7),(15,0),(9,4),(7,8))
        d.line(sun[6],(10,-14),(15,-12),(17,-9))
        jewel(d,ice if not a else pink,12,-6,3,4)
        d.line(iris[5],(9,0),(13,-1),(16,-4))
    d.oval(ice[1],0,-6,9,9)
    d.oval(ink,0,0,6,4+a)
    d.oval(pink[2],0,1,4,2+a)
    for s in d.sym(0,b):
        d.poly(ice[3],(0,-4),(2,-9),(8,-12),(8,-7),(4,-4),(3,-2),(0,0))
        d.line(ice[5],(1,-6),(4,-10),(9,-12))
        d.line(ice[7],(5,-10),(8,-12))
        d.poly(ivory[6],(3,0),(5,-1),(4,3+a))
        d.line(sun[5],(6,5+a),(2,6+a),(0,6+a))
        prism(d,ice,4,-11,5,-9,3)
    eyes(d,pink,0,-4,4,2)
    jewel(d,sea if not a else sun,0,-14,4,8)
    star(d,ice,-17,18+d.stride*2,1)
    if a>1:
        d.line(pink[5],(0,3),(-1,9),(1,12),(3,14))
        d.line(pink[5],(1,12),(-1,14))
        for s in d.sym(0,b):star(d,ice,23,-19,3)


def beetle(d):
    b=d.bob;a=d.swell
    # A horned lantern with a fuse across its shell.
    for s in d.sym(0,b):
        for i in (-1,0,1):
            u=12+(i!=0)*-2+s*d.stride*(-1 if i else 1);v=1+i*5
            d.line(rock[2],(4,v),(u,v-2),(u+2,v+2),w=3)
            d.line(rock[5],(6,v-1),(u,v-3),(u+2,v+1))
            d.dot(fire[5],(u+2,v+2))
    d.reset(0,b)
    d.oval(ink,0,-2,9,9)
    for s in d.sym(0,b):
        x=8+(a==3)*2
        d.poly(rock[3],(1,-10),(6,-8),(x,-4),(x,3),(5,5),(1,3))
        d.poly(rock[4],(2,-9),(6,-7),(6,-5),(2,-4))
        d.line(rock[6],(4,-8),(6,-7),(7,-5))
        d.line(fire[4+a//2],(1,-9),(1,-5),(5,-4),(3,-2),(x-1,-1))
        d.line(fire[5],(x,-3),(x,0),(x-2,3))
        d.poly(fire[2],(3,5),(10,6),(8,12),(6,13),(7,9),(4,8))
        d.line(fire[5],(5,6),(10,6),(8,11))
    d.oval(rock[1],0,5,6,5)
    eyes(d,fire,0,6,3,1)
    d.line(rock[5],(-4,4),(0,2),(4,4))
    d.line(fire[4],(0,6),(0,11))
    if a:flame(d,fire,0,-5,4+a,2+a//2,d.t)
    else:jewel(d,fire,0,-5,2,3)
    if a==3:star(d,sun,9,-9,2);star(d,sun,-11,-6,2)

def stone(d,x,y,w,h):
    d.poly(rock[1],(x-w,y),(x-w+2,y-h),(x+2,y-h-1),(x+w,y-h+3),(x+w,y+2),(x+w-3,y+h),(x-w+3,y+h),(x-w,y+2))
    d.poly(rock[3],(x-w+1,y-1),(x-w+2,y-h+1),(x+2,y-h),(x+w-1,y-h+3),(x+w-1,y+1),(x+2,y+h-2),(x-w+3,y+h-2))
    d.poly(rock[4],(x-w+1,y-1),(x-w+2,y-h+1),(x+2,y-h),(x+w-2,y-h+3),(x-1,y-1))
    d.line(rock[6],(x-w+2,y-h+1),(x+2,y-h),(x+w-2,y-h+3))
    d.line(rock[2],(x-1,y-1),(x+1,y+1),(x,y+h-1))
def fist(d,x,y,a):
    stone(d,x,y,7,7)
    d.line(fire[5],(x-5,y-3),(x,y-1),(x+4,y-2))
    for i in [-3,0,3]:
        d.line(rock[1],(x+i,y+1),(x+i,y+6))
        d.line(fire[3+(a>=2)*2],(x+i+1,y+2),(x+i+1,y+4))
    d.dot(fire[7],(x,y-1),(x+1,y-1))
def golem(d):
    b=d.bob;a=d.swell
    for s in d.sym(0,b):
        u=6+s*d.stride;v=15-s*d.stride
        stone(d,u,v,5,4)
        d.line(fire[4],(u-1,v-3),(u+1,v-1),(u+2,v+2))
        d.line(fire[3],(6,2),(11,0),(15,5),w=7)
        d.poly(rock[1],(0,-6),(10,-8),(9,7),(4,13),(0,12))
        d.poly(rock[3],(0,-3),(9,-6),(6,5),(8,7),(4,11),(0,10))
        d.line(fire[4],(0,3),(6,4),(8,1))
        d.line(fire[5],(0,9),(5,9),(4,7))
    d.reset(0,b)
    flame(d,fire,0,-9,7+a,5,d.t)
    stone(d,0,-5,7,6)
    d.oval(rock[1],0,-3,6,3)
    eyes(d,sun,0,-3,3,2)
    d.line(fire[5],(-2,-9),(0,-6),(3,-8))
    jewel(d,sun if a else fire,0,5,3,4)
    for s in d.sym(0,b):
        u=14+s*d.stride;v=8-s*d.stride*2-(a==2)*11+(a==3)*5
        if a>0:flame(d,fire,13,-9,5+a,4,d.t+s if d.t<7 else 5)
        stone(d,13,-4,6,6)
        d.line(fire[4],(9,-6),(12,-4),(13,-6),(15,-3),(19,-3))
        d.dot(fire[6],(15,-3))
        fist(d,u,v,a)
        if a==3: star(d,sun,u+5,v+5,2)

def visor(d,x,y,w):
    d.oval(ink,x,y,w,4)
    d.poly(fire[4],(x-w+1,y-2),(x,y),(x+w-1,y-2),(x+2,y+2),(x-2,y+2))
    d.line(sun[6],(x-w+1,y-1),(x,y+1),(x+w-1,y-1))
def knight(d):
    t=d.t;a=d.swell;b=d.bob
    feet(d,0,16,rock,5)
    d.reset(0,b)
    d.poly(fire[2],(-8,-2),(-17,7),(-16,13),(-9,11),(-11,14),(0,12),(8,14),(7,5))
    d.line(fire[4],(-6,-1),(-13,4),(-16,9))
    d.line(fire[3],(-7,3),(-11,7),(-12,11))
    stone(d,0,6,8,7)
    d.line(sun[4],(-6,10),(1,11),(6,9))
    d.line(rock[6],(-6,5),(0,8),(7,4))
    d.line(rock[2],(6,1),(12,8),w=6)
    # The sword pivots forward at the end of the windup.
    x,y=(12,8-a)
    lean=[1,0,-1,0,-2,-3,8,4][t]
    tip=(x+lean,y-17)
    d.line(wood[4],(x,y+5),(x,y-4),w=3)
    d.poly(fire[4],(x-2,y-4),(x-3+lean,y-11),tip,(x+3+lean,y-10),(x+2,y-4))
    d.line(fire[6],(x,y-4),(x+lean,y-13),tip,w=2)
    d.line(sun[7],(x+1,y-4),(x+lean+1,y-12))
    d.line(sun[4],(x-5,y-5),(x-3,y-3),(x+3,y-3),(x+5,y-5),w=2)
    d.line(sun[6],(x-3,y-4),(x+3,y-4))
    jewel(d,fire,x,y-2,1,1)
    stone(d,x,y+1,3,3)
    flame(d,fire,0,-11,7+a,5,t)
    d.oval(rock[1],0,-4,9,8)
    d.oval(rock[3],0,-6,8,6)
    d.oval(rock[4],-2,-7,5,3)
    visor(d,1,-3,7)
    d.line(sun[4],(-7,-7),(-2,-6),(1,-4),(5,-7),(7,-7))
    d.line(sun[6],(-6,-8),(-2,-7),(0,-6))
    d.line(rock[5],(0,-10),(1,-6))
    for i in [-2,1,4]: d.line(rock[5],(i,0),(i,2))
    # Kite shield, dark center and a single tongue of fire
    u=-10+(a==2)*2
    d.poly(rock[1],(u-7,1),(u,-3),(u+7,1),(u+6,11),(u,17),(u-6,11))
    d.line(sun[4],(u-6,2),(u,-2),(u+6,2),(u+5,10),(u,15),(u-5,10),(u-6,2))
    d.line(sun[6],(u-6,2),(u,-2),(u+5,1))
    flame(d,fire,u,9,7,3,d.t)
    if a>=2: star(d,sun,tip[0],tip[1],3)

def forge(d):
    # Molten bellows and a tiled iron grate.
    b=d.bob;a=d.swell
    for s in d.sym(0,b):
        stone(d,8+s*d.stride,22-s*d.stride,6,5)
        d.line(fire[4],(4,23),(7,21),(11,21))
        d.line(rock[1],(10,-1),(19,1),(22,6),w=10)
        d.line(fire[4],(12,-4),(17,-1),(22,3),w=3)
        for i in [0,1]:
            x=12+i*6;y=-14+i*4
            h=9-i*2+a
            flame(d,fire,x,y,h,4,(d.t+i)%8)
            d.rect(rock[1],x-3,y,x+3,-3)
            d.rect(rock[3],x-2,y,x+1,-4)
            d.line(sun[4],(x-3,y+1),(x+3,y+1))
            d.line(rock[5],(x-1,y+2),(x-1,-6))
    d.reset(0,b)
    flame(d,fire,0,-13,10+a,6,d.t)
    stone(d,0,4,15,16)
    d.oval(sun[3],0,8,12,11)
    d.oval(rock[1],0,8,11,10)
    d.oval(fire[3],0,8,9,8)
    d.oval(fire[5],0,9,7,6)
    d.oval(fire[6],0,11,5,3)
    for x in [-6,-3,0,3,6]:
        d.line(rock[1],(x,1),(x,13+a),w=2)
        d.line(rock[4],(x,3),(x,9))
    d.line(sun[4],(-10,5),(10,5))
    d.line(sun[6],(-9,5),(-5,5))
    if a>1:
        for i in (-4,0,4):
            d.line(fire[5],(i,13),(i,17),(i+1,20),(i,21+a),w=2)
            d.line(fire[7],(i,13),(i,17))
    d.oval(rock[2],0,-7,11,9)
    visor(d,0,-6,9)
    for s in d.sym(0,b):
        d.poly(rock[3],(0,-9),(6,-13),(11,-15),(12,-20),(14,-16),(12,-11),(5,-8),(0,-6))
        d.line(sun[4],(0,-9),(6,-13),(11,-15),(12,-20))
        d.line(sun[6],(2,-11),(6,-14),(10,-15))
        d.line(sun[4],(0,-1),(6,-3),(11,-6))
        d.dot(sun[6],(9,-5),(11,14),(12,16))
        stone(d,19,-2,7,6)
        d.line(sun[4],(15,-3),(20,-1),(25,-4))
        d.line(fire[4],(18,4),(23,7),w=5)
        y=12-12*(a==2)+6*(a==3)+2*s*d.stride
        fist(d,23,y,a)
        d.line(sun[5],(18,y-3),(23,y-4),(28,y-3))
        d.line(rock[6],(19,y-2),(23,y-3))
        if a>=2:star(d,fire,29,y-8,2)
    jewel(d,fire if not a else sun,0,b-13,3,5)


def lantern(d):
    # Petals on the underside make a little lantern chimney.
    b=d.bob;a=d.swell;t=d.t
    for s in d.sym(0,b):
        u=[16,12,9,14,12,17,16,11][t]
        v=[-9,-13,-10,-5,-12,-10,-3,-8][t]
        d.poly(plum[2],(2,2),(11,2),(12,8),(8,11),(5,8))
        d.poly(pink[4],(4,3),(11,2),(10,7),(8,9))
        d.line(pink[6],(6,3),(10,5),(9,8))
        d.poly(pink[3],(2,-5),(u-4,v),(u,v-1),(u-1,v+6),(u-4,v+9),(u-3,v+11),(5,5),(2,3))
        d.poly(pink[5],(3,-4),(u-4,v+1),(u-1,v),(u-3,v+4),(5,1))
        d.line(sun[6],(3,-5),(u-4,v),(u,v-1),(u-1,v+4))
        d.line(plum[2],(4,2),(u-5,v+6),(u-1,v+5))
        d.oval(sun[6],u-5,v+4,1)
        d.dot(ivory[7],(u-4,v+4),(u-2,v+1))
        d.line(wood[6],(0,-6),(3,-10),(5,-10))
    d.reset(0,b)
    d.oval(ink,0,2,5,8)
    d.oval(sun[4],0,4,4,5)
    d.oval(sun[6],0,4,2,4)
    d.line(sun[7],(0,1),(0,6))
    d.line(sun[3],(-3,8),(3,8))
    d.oval(plum[1],0,-3,4,4)
    eyes(d,pink if not a else sun,0,-3,2,1)
    d.line(sun[5],(-4,-1),(0,0),(4,-1))
    if a>1:
        for s in d.sym(0,b):star(d,sun,5,-10,2);star(d,sun,13,8,2)

def petal(d,P,x,y,r,w,ang):
    def p(q,k):
        return (x+q*cos(ang)-k*sin(ang),y+q*sin(ang)+k*cos(ang))
    a=p(0,0);z=p(r,0)
    d.poly(P[2],a,p(r*.55,w),p(r*.8,w-1),z,p(r*.75,-w),p(r*.48,-w))
    d.poly(P[4],a,p(r*.65,w-1),p(r-1,0),p(r*.72,-w+1),p(r*.44,-w+1))
    d.poly(P[5],p(r*.55,0),p(r*.72,w*.65),z,p(r*.63,-w*.82))
    d.line(P[6],p(r*.7,-w+1),z,p(r*.83,w*.5))
    d.line(P[3],p(2,0),p(r*.72,0))

def maw(d):
    b=d.bob;a=d.swell;t=d.t
    for s in d.sym(0,b):
        leaf(d,jade,0,6,15,7-d.stride*s*2,5)
        leaf(d,sea,2,7,6,10,3)
        leaf(d,jade,1,-2,14,-10,4)
    d.reset(0,b)
    for n in range(9):
        petal(d,pink,0,-1,15+(n%2)-a*(a==2),5,-pi/2+n*2*pi/9+.06*d.stride)
    d.oval(sun[4],0,-1,9,8+a//2)
    d.oval(ink,0,-1,8,7+a//2)
    d.oval(pink[2],0,2,4,a+1)
    # Eight teeth enclose a single eye.
    for i in [-6,-3,0,3,6]:
        y=-7+abs(i)//2-(a>=2)
        d.poly(ivory[6],(i-1,y),(i+1,y),(i,y+2+(i==0)))
        d.poly(ivory[5],(i-1,-y-2),(i+1,-y-2),(i,-y-4))
    d.oval(lime[5],0,-1,3,1+(a==3))
    d.line(ink,(0,-2),(0,0))
    d.dot(lime[7],(-2,-1))
    if a>1:
        for s in d.sym(0,b):star(d,pink,16,0,2)
def veil(d):
    b=d.bob;a=d.swell;t=d.t
    # Bell sleeves with petal wings and a suspended halo.
    for s in d.sym(0,b):
        u=12+d.stride*s
        petal(d,ivory,1,1,u+3,4,-.65-(a==2)*.25)
        petal(d,plum,3,2,u-1,3,-.2)
        d.poly(plum[2],(0,0),(5,2),(6,7),(9,11),(4,10),(2,14),(0,11))
        d.poly(pink[4],(1,2),(6,6),(4,6),(6,9),(3,8),(2,11))
        d.line(pink[6],(2,3),(4,6),(3,9))
    d.reset(0,b)
    d.oval(plum[2],0,-2,7,7)
    d.oval(ink,0,-1,5,5)
    eyes(d,sea,0,-1,2,1)
    for s in d.sym(0,b):
        d.line(ivory[6],(0,-5),(3,-7),(6,-7),(8,-6),(6,-3),(5,2))
        d.line(sun[5],(0,5),(5,4),(7,2))
        if a>=2:star(d,jade,10,6,2);star(d,sea,13,-6,1)
    jewel(d,sea,0,6,2,3)
    d.dot(sea[6],(8+d.stride*2,9-a))
    d.g.ellipse((d.N//2-7,d.N//2-13+b,d.N//2+7,d.N//2-9+b),outline=sun[5],width=1)
    star(d,sun,0,-10,2)

def matron(d):
    b=d.bob;a=d.swell;t=d.t
    for s in d.sym(0,b):
        for i in range(4):
            petal(d,pink if i%2 else plum,4,3,27-i*2,5,1.46-i*.26+a*.04)
        # Three upward-fanned feathers determine reach
        lift=[0,1,0.2,-1,-1,2,0,-1][t]
        for i in range(5):
            ang=-.92+.23*i-lift*.14
            petal(d,ivory,5,1,26-i,5,ang)
        for i in range(3):
            petal(d,pink,5,0,18-i*2,5,-.65+.22*i-lift*.14)
        d.line(sun[4],(5,3),(12,4),(20,-2-lift*2))
        jewel(d,sea,15,3,2,3)
        leaf(d,jade,3,10,13,9,5)
        d.line(wood[4],(4,8),(7,13),(8,21),w=3)
        d.line(sun[6],(5,13),(8,18),(8,21),(11,23))
        d.line(sun[4],(8,21),(7,23))
    d.reset(0,b)
    # Daybreak rosette behind the head
    d.g.ellipse((d.N//2-16,d.N//2-26+b,d.N//2+16,d.N//2+6+b),outline=sun[4],width=1)
    for i in range(7): petal(d,pink if i%2 else sun,0,-9,17,5,-pi*.96+.48*i)
    d.oval(plum[1],0,3,10,12)
    for s in d.sym(0,b):
        d.poly(pink[2],(0,3),(11,-3),(10,5),(13,7),(9,9),(0,19))
        d.poly(pink[4],(0,4),(9,1),(8,6),(11,7),(6,9),(0,16))
        d.line(sun[5],(10,2),(8,6),(0,10))
        d.line(pink[6],(6,10),(0,16))
    d.oval(ink,0,-6,10,10)
    for s in d.sym(0,b):
        # A beaked masquerade mask underneath three light rays
        d.poly(ivory[4],(0,-12),(6,-14),(12,-13),(9,-7),(8,-2),(4,3),(0,6))
        d.poly(ivory[6],(0,-11),(7,-13),(10,-12),(5,-7),(2,-3),(1,1))
        d.poly(ink,(1,-5),(8,-9),(6,-4),(3,-3))
        d.line(pink[5],(3,-4),(6,-6))
        d.dot(pink[7],(4,-5))
        d.line(sun[4],(0,-9),(6,-14),(8,-20))
        d.line(sun[6],(2,-10),(7,-15),(8,-20))
        d.line(sun[4],(9,-6),(11,-3),(11,0))
        jewel(d,sea,11,0,1,2)
        if a>=2:
            star(d,sun,22,8,3);star(d,sea,24,-18,2)
    jewel(d,sea if a<2 else sun,0,-13,3,6)
    d.poly(sun[4],(-3,-4),(0,-6),(3,-4),(0,3))
    d.line(sun[6],(0,-6),(0,1))
    jewel(d,sun if a<2 else sea,0,9,4,6)


# Creature, fixed frame width, name, behavior, strongest visual cue.
regions=[
 ("Thornveil Wood",jade,[
 (briar,40,"Briar Guard","Forms a mobile wall with the rest of its pack.","Find the opening between the split leaf shields."),
 (treant,48,"Charging Treant","Plants its feet and charges along one fixed line.","Move sideways when the two mossy fists rise."),
 (spore,32,"Sporecap","Leaves a short trail of poisonous spores.","The cap releases a ring of lime sparks."),
 (hart,68,"Crownroot Hart","Roots spread out from the tips of its antlers.","The blue crest flares before the roots break ground.")]),
 ("Glimmerfen",ice,[
 (skater,44,"Glass Skater","Glides past its target without turning.","Follow the crystal tip and cross the path behind it."),
 (illusionist,48,"Fen Illusionist","Casts echoes from two floating pearls.","A red forehead gem singles out the caster."),
 (volt,36,"Lightning Wisp","Sends a short arc through nearby wisps.","Look for the eyes to flash gold."),
 (serpent,76,"Opal Basilisk","Sweeps the marsh with a pair of crossing beams.","The two crystals in its hood turn pink as it aims.")]),
 ("Cinder Scar",fire,[
 (beetle,40,"Coal Beetle","Bursts on defeat and staggers its own pack.","Lead it into a crowd as the dorsal fuse ignites."),
 (golem,52,"Lava Golem","Hammers the ground with both fists.","The lava core brightens before the strike."),
 (knight,52,"Firebound Knight","Lunges from behind a burning kite shield.","Read the raised blade and step across the thrust."),
 (forge,68,"The Crucible","Pours a stream of molten ore through its grate.","When its fists rise, move clear of the grate.")]),
 ("Sunpetal Vale",pink,[
 (lantern,40,"Lantern Moth","Forms a paired flock with an opening in the middle.","Pass through the gap between the glowing wing tips."),
 (maw,44,"Snapbloom","Folds its petals into a ring of teeth.","Leave the circle when the petals draw inward."),
 (veil,40,"Bloom Spirit","Restores a nearby pack with a pulse of light.","Watch for green stars beneath the wings."),
 (matron,72,"Sunpetal Matron","Sends alternating waves of gilded pinions.","The breast jewel turns blue before the wings open.")]),
]
def dissolve(d,i,j):
    """Procedural death state. Each ink cluster lifts about a different pivot.
    The last two frames use a sparse region-specific particle field."""
    N=d.N;t=d.t
    d.t=7; d.swell=1; d.bob=0; d.stride=0
    regions[i][2][j][0](d)
    im=d.stroke();P=regions[i][1]
    target=Image.new('RGBA',(N,N))
    pixels=target.load()
    for py in range(N):
        for px in range(N):
            cell=im.getpixel((px,py))
            if not cell[3]:continue
            X,Y=px-N//2,py-N//2
            k=N//10
            u,v=(px+2)//k,py//k
            seed=(u*47+v*91+u*v*47+13*j)%109
            life=1+seed%6
            if t>life:continue
            dx=round(t**1.6*.14*((seed%3)-1))
            dy=round(-t**1.3*.34+((seed%4)-1)*t*.3)
            if t>=2:
                dx+=round(X*(t-1)*.06)
                dy+=round(Y*(t-1)*.04)
            fx=px+dx;fy=py+dy
            if 2<=fx<N-2 and 2<=fy<N-2:
                if t==0 and (px+2*py)%9<3 and cell!=(16,13,38,255):pixels[fx,fy]=ImageColor.getrgb(P[6])+(255,)
                elif t==life:pixels[fx,fy]=ImageColor.getrgb(P[4])+(255,)
                else:pixels[fx,fy]=cell
    d.im=target;d.g=ImageDraw.Draw(target);d.reset()
    for z in range(20):
        if z>13-t and t>=5:continue
        theta=z*2.4+j*.37;rad=(.11+(z%3)*.05+.023*t)*N
        x=round(cos(theta)*rad);y=round(sin(theta)*rad-t*.005*N)
        if abs(x)>N/2-4 or abs(y)>N/2-4:continue
        if (z+t)%4==1:star(d,P,x,y,2)
        elif t<6 and z%4==2:
            if i==0:leaf(d,P,x,y,-2,2,1)
            elif i==1:d.line(P[6],(x-1,y+1),(x+1,y-1))
            elif i==2:d.line(sun[5],(x,y),(x,y-2))
            else:d.line(P[6],(x-1,y),(x+1,y))
        else:d.dot(P[4+(z+t)%3],(x,y))
    return target
def font(n,bold=True,mono=False):
    family='DejaVuSans'+('Mono' if mono else '')
    return ImageFont.truetype(family+('-Bold' if bold else '')+'.ttf',n)
sky='#101225';line='#3a3e59';white='#fff2d5';soft='#c4c8dc';panel='#191c32'
def label(g,x,y,s,n=24,c=white,mono=False,bold=True,anchor='lm'):
    g.text((x,y),s,font=font(n,bold,mono),fill=c,anchor=anchor)
def board(n,w,h,title,kicker,P):
    im=Image.new('RGB',(w,h),sky)
    g=ImageDraw.Draw(im)
    g.rectangle((0,0,8,h),P[4])
    g.line((42,137,w-42,137),line,2)
    label(g,44,38,'SPELL FLOOD     /     '+kicker.upper(),19,P[6],True)
    label(g,44,91,title,49)
    label(g,w-42,91,'SF   /   '+str(n),23,soft,True,anchor='rm')
    return im,g
def slot(g,x,y,w,h):
    g.rounded_rectangle((x,y,x+w,y+h),radius=14,fill=panel,outline=line,width=2)
def place(im,f,x,y,scale=3):
    n=f.width*scale
    tile=f.resize((n,n),Image.Resampling.NEAREST)
    im.paste(tile,(int(x-n//2),int(y-n//2)),tile)
def write(path,im):
    im.save(OUT/path,optimize=True)
def strip(frames):
    n=frames[0].width
    art=Image.new('RGBA',(n*len(frames),n))
    for j,f in enumerate(frames): art.paste(f,(n*j,0))
    return art
def card(i,j,frames,code):
    region,P,cast=regions[i]
    _,n,title,desc,hint=cast[j]
    im,g=board(code,1584,956,title,region+'    /    '+('Shrine champion' if j==3 else 'Pack creature'),P)
    slot(g,44,165,422,442)
    # Reference scale and focal frame
    u=255;v=377
    for r in (160,126):g.ellipse((u-r,v-r,u+r,v+r),outline='#292e4c',width=2)
    place(im,frames[5],u,v,386//n)
    label(g,255,574,'POSE   06   /   WINDUP',16,P[6],True,anchor='mm')
    label(g,514,201,'ENCOUNTER',20,P[6],True)
    label(g,514,250,desc,29)
    label(g,514,315,'MOVEMENT CUE',20,P[6],True)
    label(g,514,365,hint,29)
    label(g,514,430,'KEY COLORS',20,P[6],True)
    for l,c in enumerate(P[1:]):
        g.rounded_rectangle((514+143*l,467,646+143*l,521),radius=6,fill=c,outline=line)
        label(g,514+143*l,546,c.upper(),17,soft,True)
    label(g,44,655,'01–04   /   TRAVEL',20,soft,True)
    label(g,811,655,'05–08   /   ATTACK',20,P[6],True)
    for idx,f in enumerate(frames):
        x=44+idx*188+(idx>3)*12
        slot(g,x,679,171,171)
        place(im,f,x+85,764,160//n)
    label(g,44,906,'RGBA    /    '+str(n)+' × '+str(n)+' PX    /    CENTER ANCHOR',19,soft,True)
    label(g,1537,906,'8 FRAMES    /    NEAREST NEIGHBOR',19,P[6],True,anchor='rm')
    return im
def overview(data):
    im,g=board('01',1740,1755,'Creatures of the Moonwell','Regional bestiary',sea)
    for i,(name,P,cast) in enumerate(regions):
        y=170+i*388
        label(g,44,y+15,'0'+str(i+1)+'     '+name.upper(),24,P[6],True)
        label(g,1690,y+15,'SHRINE CHAMPION',18,P[6],True,anchor='rm')
        for j,(_,n,title,_,_) in enumerate(cast):
            x=44+j*416
            slot(g,x,y+53,400,300)
            cx=x+200;cy=y+174
            g.ellipse((cx-94,cy-94,cx+94,cy+94),outline='#2c304a',width=2)
            g.line((x+30,y+53,x+105,y+53),P[5],3)
            label(g,x+21,y+83,'%02d'%(1+i*4+j),17,P[6],True)
            place(im,data[i,j][5 if j in (1,3) else 0],cx,cy,(257 if j==3 else 193)//n)
            label(g,cx,y+311,title,25,white,anchor='mm')
    label(g,44,1717,'16 CREATURES    /    4 REGIONS    /    256 NATIVE POSES',18,soft,True)
    return im
def plate(i,data):
    name,P,cast=regions[i]
    im,g=board('R'+str(i+1),1810,1235,name,'Movement and attack keys',P)
    for j,(_,n,title,desc,hint) in enumerate(cast):
        y=170+j*256;label(g,44,y+12,title,28,white)
        label(g,1758,y+12,desc,21,soft,anchor='rm')
        for a,f in enumerate(data[i,j][:8]):
            x=43+a*214+(a>3)*22
            slot(g,x,y+44,199,181)
            if a>=4: g.line((x+16,y+44,x+181,y+44),P[5],2)
            place(im,f,x+100,y+134,179//n)
    label(g,44,1200,'01–04  TRAVEL     /     05  GATHER     06  WINDUP     07  RELEASE     08  RECOVER',19,P[6],True)
    return im
def build():
    data={};catalog=[];manifest={}
    for i,(region,P,cast) in enumerate(regions):
        for j,(fn,n,title,desc,hint) in enumerate(cast):
            code=f'M{1+4*i+j:02}'; name=title.lower().replace(' ','-')
            frames=[]
            for t in range(8):
                d=Pose(n,t);fn(d)
                frames.append(d.stroke())
            for t in range(8):frames.append(dissolve(Pose(n,t),i,j))
            data[i,j]=frames
            slug=f'{code}-{name}'
            for state,ids,dur in [('action',range(8),[120]*4+[90,160,90,130]),('defeat',range(8,16),[64,55,57,65,77,88,90,110])]:
                art=strip([frames[q] for q in ids])
                if len(set(frames[q].tobytes() for q in ids))<8:
                    print("Repeated key",slug,state,[(a,b) for a in ids for b in ids if a<b and frames[a].tobytes()==frames[b].tobytes()])
                for idx in ids:
                    box=frames[idx].getbbox()
                    assert min(box[0],box[1],n-box[2],n-box[3])>=1,(title,idx,box)
                file=f'strips/{slug}-{state}.png'
                write(file,art)
                note=hint if state=='action' else f'{title} breaks apart into {region} particles.'
                catalog.append(dict(file=file,title=title+' · '+state.capitalize(),note=note,kind='sprite',tags=[region,title,state],frames=8,columns=8))
                manifest[file]=dict(width=n,height=n,anchor=[n//2,n//2],alpha='straight',creature=title,region=region,
                  clips={'travel':[0,1,2,3],'attack':[4,5,6,7]} if state=='action' else {'defeat':list(range(8))},
                  poses=[dict(x=k*n,y=0,w=n,h=n,ms=ms) for k,ms in enumerate(dur)])
            file=f'cards/{slug}.png'
            write(file,card(i,j,frames[:8],code))
            catalog.append(dict(file=file,title=title,note=desc,kind='sheet',tags=[region,title,'model']))
        file=f'plates/R{i+1}-{region.lower().replace(" ","-")}.png'
        write(file,plate(i,data))
        catalog.insert(i,dict(file=file,title=region+' · Movement',note='Travel, windup and release for each pack creature and its champion.',kind='sheet',tags=[region,'poses']))
    file='plates/00-bestiary.png'
    write(file,overview(data))
    catalog.insert(0,dict(file=file,title='Creatures of the Moonwell',note='Twelve regional enemies and four shrine champions.',kind='sheet',tags=['overview','bestiary']))
    (OUT/'catalog.json').write_text(json.dumps(catalog,indent=2,ensure_ascii=False)+'\n')
    (OUT/'frames.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
if __name__=='__main__':build()
