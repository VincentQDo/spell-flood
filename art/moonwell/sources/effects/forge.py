"""Spell Flood • luminous pixel effects. Run with Python 3.10+ and Pillow 10.1+.
All positions, curves, facets, timing, and sprite artwork are defined here.
No input images, installed fonts, or other assets are needed.
"""
from __future__ import annotations
from math import sin, cos, pi, tau, hypot, atan2, exp
from pathlib import Path
import json, random, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'atlas' / 'effects'
if __name__ == '__main__':
    for folder in ('sheets', 'strips', 'particles'):
        (OUT / folder).mkdir(parents=True, exist_ok=True)

def pal(codes):
    return [tuple(bytes.fromhex(c)) for c in codes.split()]
# Shadow, rim, body, glint, highlight and flash.
fire = pal('621a43 c82c32 ff581e ff9c25 ffe562 fffde6')
ice = pal('233a91 225ce0 11b3ed 53eef3 b9ffff ffffff')
arc = pal('412197 7941eb 9963fc 54d9ff cdfeff ffffff')
rose = pal('602285 bc2473 f45695 ff8ab2 ffdaca ffffe2')
mint = pal('0b425b 038681 00bd84 2efabb abffe1 fffff8')
sun = pal('722147 c75b31 f89625 ffcd51 fffee2 fffff5')
venom = pal('245144 4c922a 78c320 c1fc2b f4ff9b ffffe5')
violet = pal('291457 5a229b 9834d6 cf7aff f8c0ff ffffff')
smoke = pal('253161 464574 716496 ab92b1 f4caca fff5e8')
water = pal('1a3276 2b52b6 517fe3 7fcaff defdff ffffff')
ruby = pal('500f5c 9d154b e92f41 ff5b51 ffb99a fff8d2')
bone = pal('54284a 955a58 c78c7e f2c6ac ffedd2 fffff3')
tints = [fire,ice,arc,rose,mint,sun,venom,violet,smoke,water,ruby,bone]

def alpha(c,a):return c[:3]+(min(255,max(0,round(a))),)
def v(a,r,y=1):return complex(cos(a)*r,sin(a)*r*y)
def pts(z,a,*ps):
    return [z+v(a,1)*complex(*p) for p in ps]
def clamp(x):return min(1,max(0,x))
def ease(x):return 1-(1-clamp(x))**2
def path(n,fn):return [fn(i/n) for i in range(n+1)]
def bez(a,b,c,n=20):return path(n,lambda t:a*(1-t)**2+b*2*t*(1-t)+c*t*t)
def ring(z,r,y=1,start=0,end=tau,n=64):
    return path(n,lambda u:z+v(start+u*(end-start),r,y))
def roll(seed):return random.Random(9053*seed+91)
def mix(c,d,t):return tuple(round(a+(b-a)*clamp(t)) for a,b in zip(c[:3],d[:3]))

class Canvas:
    def __init__(self,size=128):
        self.size=size
        self.im=Image.new('RGBA',(size,size))
        self.d=ImageDraw.Draw(self.im)
        self.blooms=[]

    def xy(self,p):
        return round(p.real)+self.size//2,round(p.imag)+self.size//2

    def xywh(self,z,w,h):
        x,y=self.xy(z)
        return x-round(w),y-round(h),x+round(w),y+round(h)

    def poly(self,ps,c):
        if len(ps)>=3:self.d.polygon([self.xy(z) for z in ps],fill=c)
    def line(self,ps,c,w=1):
        if len(ps)>=2 and w>0:self.d.line([self.xy(z) for z in ps],fill=c,width=max(1,round(w)),joint='curve')
    def dot(self,z,c,w=0,h=None):
        if w<.45:self.d.point(self.xy(z),fill=c)
        else:self.d.ellipse(self.xywh(z,w,w if h is None else h),fill=c)
    def glow(self,z,r,p,a=120,y=1):
        if a>0 and r>1:self.blooms.append((z,r,p[2],a,y))
    def finish(self,opacity=255):
        # Paint local fields of light underneath the discrete shapes.
        out=Image.new('RGBA',self.im.size)
        for z,r,c,a,y in self.blooms:
            if r<=1:continue
            b=self.xywh(z,r,r*y)
            tile=Image.new('RGBA',(b[2]-b[0]+1,b[3]-b[1]+1))
            d=ImageDraw.Draw(tile)
            for i in range(14,0,-1):
                t=i/14
                w=round(t*r)
                h=round(t*r*y)
                x,yc=round(r),round(r*y)
                d.ellipse((x-w,yc-h,x+w,yc+h),fill=alpha(c,a*(1-t)**2))
            out.alpha_composite(tile,(b[0],b[1]))
        out.alpha_composite(self.im)
        if opacity<255:out.putalpha(out.getchannel('A').point(lambda x:round(x*opacity/255)))
        # Reserve a transparent one-pixel gutter around each cell for sampling.
        ImageDraw.Draw(out).rectangle((0,0,self.size-1,self.size-1),outline=(0,0,0,0))
        return out
    def star(self,z,n,p,a=0,aspect=.78):
        if n<=.85:self.dot(z,p[4]);return
        for k,s in ((1,1),(3,.72),(5,.46)):
            self.poly([z+v(a+i*pi/4,n*s*(1 if i%2==0 else .24),aspect) for i in range(8)],p[k])
        if n>3:self.glow(z,n*2,p,114)
        self.dot(z,p[5])
    def streak(self,ps,p,w=3,f=1):
        self.line(ps,alpha(p[1],130*f),w+2)
        self.line(ps,alpha(p[3],255*f),w)
        self.line(ps,alpha(p[5],255*f),max(w-2,1))
    def shard(self,z,a,n,w,p):
        # One split facet, a pale ridge and a dark heel.
        top,q,b,h,inside=pts(z,a,(n,0),(-n*.34,w),(-n*.77,0),(-n*.23,-w),(n*.03,-.06*w))
        self.poly([top,q,b,h],p[1])
        self.poly([top,q,b,inside],p[2])
        self.poly([h,b,inside],p[3])
        self.poly([top,inside,h],p[4])
        self.line([b,inside,top],p[3])
        self.line([h,top],p[5])
    def blade(self,ps,width,p,f=1):
        # Taper in the direction of travel.
        def face(ps,w,col):
            A=[];B=[]
            for i,z in enumerate(ps):
                delta=ps[min(len(ps)-1,i+1)]-ps[max(0,i-1)]
                n=1j*delta/(abs(delta) or 1)
                t=i/(len(ps)-1)
                q=w*(sin(t*pi)**.62)*(.6+.74*t)
                A.append(z+q*n);B.append(z-q*n)
            self.poly(A+B[::-1],col)
        face(ps,width,alpha(p[1],194*f))
        face(ps,width*.75,alpha(p[2],242*f))
        face(ps[len(ps)//8:],width*.42,alpha(p[3],255*f))
        face(ps[len(ps)//4:],max(.28,width*.19),alpha(p[5],255*f))
    def crack(self,z,b,p,seed=1,wiggle=.12,k=2):
        r=roll(seed)
        delta=b-z
        bend=(1j*delta)*wiggle
        ps=[z]+[z+delta*i/7+bend*r.uniform(-1,1) for i in range(1,7)]+[b]
        for i in (2,5):
            start=ps[i]
            end=start+delta*.2+bend*r.choice([-1.4,1.4])
            self.line([start,start+.1*delta,end],p[2],1)
        self.streak(ps,p,k,1)
    def pulse(self,z,r,p,y=1,w=2,f=1):
        ps=ring(z,r,y)
        self.line(ps,alpha(p[1],95*f),w+4)
        self.line(ps,alpha(p[2],198*f),w+1)
        self.line(ps,alpha(p[4],255*f),w)
        for a in [1.3,3.8]:self.line(ring(z,r,y,a,a+.55,8),alpha(p[5],255*f))
    def motes(self,z,p,count,reach,size,seed=0,y=.83,fall=0,spin=0):
        r=roll(seed)
        for i in range(count):
            a=i*tau/count+spin+r.uniform(-.18,.18)
            q=z+v(a,r.uniform(.48,1)*reach,y)+1j*fall
            h=r.uniform(.3,1)*size
            if h<.33:continue
            if i%6==0:self.star(q,h*1.42,p)
            elif i%3==0:self.shard(q,a,h,.5*h,p)
            else:self.line([q-v(a,h),q],p[r.randint(2,4)])
    def flame(self,z,h,w,p,sway=0,tilt=0):
        unit=v(tilt,1)
        for j,(k,u) in enumerate(((1,1),(2,.84),(3,.63),(4,.39),(5,.18))):
            c=(1-u)*w*.1j
            knots=[(-.86,.04),(-1,-.2),(-.65,-.48),(-.75,-.68),(-.26,-.51),(.17,-.83),(.12,-1.13),(.54,-.85),(.46,-.58),(.55,-.25),(.91,-.45),(.78,0),(.08,.19)]
            ps=[z+unit*(complex((x+sway*t*t)*w,t*h)*u+c) for x,t in knots]
            self.poly(ps,p[k])
    def smoke(self,z,n,p,seed=1):
        r=roll(seed)
        a=[(z+v(i*tau/6,n*.71,.76),n*r.uniform(.42,.66)) for i in range(6)]
        for off,k,s in [(1.1j,0,1.08),(0,1,1),(-.11j*n,2,.95),(-.28j*n,3,.72),(-.38j*n,4,.45)]:
            for pt,w in a:self.dot(pt+off,p[k],w*s)
            self.dot(z+off,p[k],n*s*.75)

# Here and below, coordinates are relative to the visual pivot. Down is positive.
# The standard burst opens quickly, reads at frame 3, then has a longer tail.
# Subframes let the motion pass sample the same curves at a higher cadence.
# Keep the original integer samples exact for the archived Moonwell sheets.
def sample(values,i):
    left=int(i)
    if i==left:return values[left]
    return values[left]+(values[left+1]-values[left])*(i-left)
def beat(i):return sample((.22,.51,.94,1,.88,.68,.45,.25),i)
def end(i):return sample((255,255,255,255,255,240,189,100),i)

def thermal(c,i):
    t=i/7;s=beat(i);d=ease((i-1)/6)
    c.glow(0,44*s,fire,192,.63)
    for side,p in [(-1,ice),(1,fire)]:
        pts=path(24,lambda u:complex(side*((1-u)*43+4),-sin(pi*u)*side*7+4))
        if i<4:c.blade(pts[:round(11+5*i)],2+4*s,p)
        if i>=2:
            for j in reversed(range(4)):
                z=complex(side*(3+d*(7+8*j)+sin(i*.7+j)*3),7-(9+12*j)*d)
                c.smoke(z,1+(4+2*j)*s,smoke,8+j)
            c.blade(bez(1j*8,side*33-6j,side*20-38j*d),2+4*s,p)
    if i>=2:
        c.pulse(6j,13+32*d,sun,.29,1.5*s)
        for a in [-1.86,-1.45,-1.18,.2,2.9]:
            c.shard(v(a,12*s)+3j,a,16*s,3*s,sun)
        c.star(1j,18*s,sun)
    else:c.star(3j,8*s,sun)
    c.motes(0,fire,22,14+36*t,4*s,12)
    c.motes(0,ice,18,14+36*t,3*s,14)

def shatter(c,i):
    s=beat(i);d=ease((i-1)/6)
    c.glow(0,38*s,ice,200)
    if i>=2:c.pulse(0,8+37*d,ice,.87,1,f=.64)
    for j in range(5):
        a=-pi/2+j*tau/5+.09*d
        q=v(a,3+37*d)
        if i>1:c.blade([v(a,r*d) for r in range(9,42,2)],4*s,water)
        c.shard(q,a,5+17*s,7*s,ice)
        if i>1:c.star(q+v(a,10*s),4*s,ice)
        c.shard(v(a+.38,4+28*d),a+.51,9*s,3*s,water)
    c.star(0,14*s,ice,.3)
    c.motes(0,ice,34,12+43*d,4*s,54,fall=6*d*d)

def conduction(c,i):
    s=beat(i);d=clamp(i/5)
    anchors=[-43+6j,-23-24j,-5+10j,18-16j,43+4j]
    for j,z in enumerate(anchors):
        if i<j:continue
        a=(i-j)/7;h=10*(1-a*.81)
        c.glow(z,19,venom,198)
        c.dot(z,alpha(mint[1],180),h,h*.58)
        c.pulse(z,h,venom,.58,1)
        c.motes(z,venom,5,h*1.55,2*s,j+41,fall=-a*13)
    for j in range(4):
        if j<=i:
            z,b=anchors[j:j+2]
            c.crack(z,b,ice if j%2 else arc,j*38+i,.23,2+2*s)
    for j,z in enumerate(anchors):
        if i>=j:c.star(z,(7+3*(i==j))*s,venom if j%2 else ice)
    if i>=2:
        c.crack(anchors[2],31+31j,ice,i,.12,1)
        c.crack(anchors[1],-42-34j,arc,2*i,.16,1)
        c.motes(0,ice,19,42,3*s,9)

def flashover(c,i):
    s=beat(i);t=i/7;d=ease((i-1)/6)
    c.glow(0,48*s,venom,189)
    c.dot(7j,alpha(venom[1],116),14+12*s,6+8*s)
    c.pulse(7j,16+29*d,venom,.32,1)
    for j in range(11):
        z=v(tau*j/11,5+d*29,.54)+7j
        c.smoke(z,(4+j%3*2)*s,smoke,j+1)
    for j in range(9):
        a=j*tau/9+.3*d
        z=v(a,6+29*d,.5)+7j
        p=fire if j%2 else venom
        c.flame(z,(11+j%4*4)*s,6*s,p,sin(a-i),cos(a)*.6)
        if i<6:c.shard(z,a,10*s,2*s,p)
    c.flame(4j,(14+21*s)*s,13*s,fire,1.2*cos(i))
    c.star(1-2j,18*s,sun)
    c.motes(0,venom,21,14+39*d,4*s,12)
    c.motes(0,fire,24,12+38*d,4*s,13,fall=-12*d)

def refract(c,i):
    s=beat(i);d=ease((i-1)/5)
    c.glow(-9,34*s,rose,216)
    for j,p in enumerate((ice,arc,violet,rose,sun)):
        a=(j-2)*.39
        q=-8+v(a,10+d*46)
        if i>=2:
            c.blade(path(8,lambda u:-8+(q+8)*u),4*s,p)
            c.star(q,5*s,p)
            c.shard(q,a,7*s,s*2,p)
    if i<6:c.streak([-52+14j,-12],ice,s*4)
    c.shard(-10,-pi/2,12+11*s,14*s,violet)
    c.shard(-10,pi/2,10+7*s,8*s,water)
    c.star(-10,16*s,rose,.1)
    c.motes(-10,rose,15,32,3*s,7,spin=.16*i)

def rift(c,i):
    t=i/7;s=beat(i);d=ease(t)
    c.glow(0,44*s,arc,191)
    for j,p in enumerate([rose,ice]):
        a=-pi/4-j*pi/2
        scale=13+28*d
        u=v(a,scale)
        for h in [-1,1]:
            c.blade(bez(-u,1j*u*h*.17,u),5*s,p)
            c.shard(u*.67*h,a+(pi if h==-1 else 0),12*s,3*s,p)
        c.motes(0,p,16,11+37*d,3*s,j+8)
    c.star(0,21*s,violet)


def tornado(c,i):
    # The cone turns exactly once per loop. Threads overlap in depth order.
    a=i*tau/8
    def helix(t,turn=0):
        k=a+turn+13*t
        return complex((9+29*t)*cos(k)-8*sin(5*t),34-67*t+(4+6*t)*sin(k))
    c.glow(-7j,47,fire,203)
    c.pulse(34j,19+2*sin(a),fire,.29,1)
    for j in range(7):
        u=(j/7+i/8)%1
        z=helix(u,pi*.5)
        c.line([z,z-v(a+5*u,5)],fire[j%3+1],1)
    for j in range(2):
        c.blade(path(77,lambda u:helix(u,j*pi)),5,fire)
    for j in range(6):
        t=.90+j*.015
        z=helix(t,tau*j/6)
        c.flame(z,9+sin(a+j)*3,6,fire,-.8+sin(a+3*j),.2)
    for j in range(3):
        t=j*.29+.075
        c.blade(path(32,lambda u:helix(t+u*.29,pi/3)),4+4*t,sun)
    c.motes(-4j,fire,33,51,3,4,y=.9,spin=a)

def nova(c,i):
    t=i/7;d=ease(t);s=beat(i)
    c.glow(0,39*s,ice,214)
    c.pulse(0,7+45*d,ice,.88,max(1,2*s))
    c.pulse(0,5+32*d,water,.88,max(1,s))
    for j in range(12):
        a=tau*j/12
        n=6+36*d
        z=v(a,n,.88)
        c.shard(z,a,(15 if j%2 else 19)*s,(4 if j%2 else 6)*s,ice)
        if i<6:
            c.line([v(a,5+6*d,.88),z],ice[3])
            for side in [-1,1]:
                b=v(a,n*.52,.88)
                c.line([b,b+v(a+side*.8,s*9)],ice[4],1)
                z1=v(a,n*.83,.88)
                c.line([z1,z1+v(a+side*.9,s*5)],ice[3],1)
    c.star(0,17*s,ice)
    c.motes(0,ice,35,15+39*d,3*s,24)

def vortex(c,i):
    t=i/8;phi=t*tau
    c.glow(0,54,violet,219,.87)
    for j,p in enumerate([violet,water,violet,arc]):
        k=phi+j*tau/4
        c.blade(path(68,lambda u:v(k+u*4.3,49-u*36,.79)),6,p)
        c.star(v(k,48,.79),4,p)
    c.dot(0,(19,9,38),16,14)
    c.pulse(0,16,violet,.85,1.5)
    c.blade(ring(0,16,.85,phi,phi+pi,24),3.5,rose)
    for j in range(12):
        u=(j/12+t)%1
        z=v(j*2.4+u*3,51-30*u,.81)
        c.shard(z,j+u*4,4,2,arc if j%3 else rose)
    c.motes(0,arc,27,54,2,71,spin=phi)

def chain(c,i):
    s=beat(i);t=i/7;d=ease((i-1)/6)
    c.glow(-2j,37*s,sun,163,.8)
    p=sun
    for j in [0,1]:
        r=8+44*ease(t-.17*j)
        c.pulse(1j*j*5,r,p,.57,2.1*s,.85-.21*j)
    for j in range(12):
        a=tau*j/12+.09*d
        z=v(a,10+34*d,.57)
        if j%2:
            c.star(z,5*s,fire)
            c.streak([z,v(a+.3,9+45*d,.57)],fire,1,.8)
        else:
            n=1+(1-d)*4
            # Diamond links flare at the leading edge.
            for side in [-1,1]:
                q=z+v(a+pi/2,3.4*side)
                b=[q+v(a+.9*side+k*pi/2,4+2*(k%2),.83) for k in range(4)]
                c.line(b+[b[0]],fire[1],3)
                c.line(b+[b[0]],sun[4])
                c.line(b[:2],sun[5])
            c.shard(z,a,10*s,2*s,fire)
    if i<=5:c.star(0,17*s,sun)
    c.motes(0,sun,27,16+36*d,3*s,2,y=.75)

def thunder(c,i):
    s=beat(i);t=i/7;d=ease((i-1)/6)
    c.glow(8j,44*s,ice,240,.64)
    c.glow(-19j,26*s,arc,196)
    if i>=1:
        for j in range(7):
            a=tau*j/7+.1
            q=10j+v(a,9+38*d,.62)
            c.crack(10j,q,arc if j%3 else ice,j+5,.14,1+s*1.2)
            c.star(q,3*s,ice)
        c.pulse(10j,8+38*d,ice,.42,1,.77)
    z=complex(10*sin(i*2),-54)
    end=(1-clamp(i/2))*z+clamp(i/2)*10j
    if i<=5:
        c.crack(z,end,arc,i,.17,2+4*s)
        c.crack(z-7,end,ice,i*2+1,.27,2)
    if i>=2:
        for j in range(7):
            a=pi+.35+j*.43
            c.shard(10j+v(a,9*s),a,15*s,2*s,arc)
        c.star(10j,22*s,ice)
    c.motes(10j,ice,24,9+38*d,3*s,5,fall=-4*d)
    if i<2:c.star(z,9,arc)

def miasma(c,i):
    # Constant footprint for a looping poison pool. Bubbles rise, pop, then respawn.
    a=tau*i/8
    c.glow(7j,51,venom,155,.69)
    for k,col in enumerate([mint[0],mint[1],venom[1]]):
        ps=path(58,lambda t:9j+v(t*tau,40-k*4+2.4*sin(5*t*tau+a)+2*sin(8*t*tau-a),.45))
        c.poly(ps,alpha(col,120+k*20))
        c.line(ps,alpha(venom[1+k],192),1)
    for k in range(3):
        c.blade(ring(9j,30,.44,a+2.1*k,a+2.1*k+1.5,18),2,mint)
    for j in range(10):
        u=(j*.381966+i/8)%1
        z=5j+v(2.11*j,30,.43)+complex(sin(a+j)*3,-38*u*u)
        r=(1-u**2)*(4+j%3*1.5)
        if u>.88:c.star(z,3.2,venom);continue
        c.dot(z,alpha(mint[0],190),r+1)
        c.dot(z,mint[1],r)
        c.dot(z+1j,venom[2],r*.74)
        c.line(ring(z,r,.97,pi,1.65*pi,9),venom[4])
        c.dot(z+r*(-.18-.42j),venom[5],1)
    c.motes(0,venom,24,46,2,2,y=.72,spin=a)

def parry(c,i):
    s=beat(i);t=i/7;d=ease(t)
    c.glow(0,37*s,sun,165)
    for j,p in enumerate([ice,sun]):
        a=-2.15+j*pi+d*.8
        c.blade(ring(0,17+d*24,.92,a,a+2.75,30),6*s,p)
        end=v(a+2.6,17+d*24,.92)
        c.star(end,s*9,p)
        c.shard(end,a-2.3,8*s,2*s,p)
    for side in [-1,1]:
        c.shard(12*s*side,pi if side<0 else 0,32*s,1.6*s,ice)
    c.star(0,26*s,sun,aspect=1.4)
    c.motes(0,sun,29,14+35*d,4*s,12,spin=.31*d)

def silk(c,i):
    s=beat(i);d=ease(i/7)
    c.glow(0,42*s,rose,181)
    for side in [-1,1]:
        z=side*6*d
        for j in range(3):
            a=(-.7+j*.6)
            if side<0:a=pi-a
            b=z+v(a,(22+14*d-j*4))
            mid=(z+b)/2
            curve=bez(z,mid+v(a-pi*.5*side,24*s),b)
            back=bez(b,mid+v(a+pi*.5*side,12*s),z)
            c.poly(curve+back,alpha(violet[1],108))
            c.line(curve,rose[3],2)
            c.line(back,violet[3])
            c.star(b,5*s,sun)
            c.shard(v(a,21*d),a,10*s,3*s,rose)
    c.blade(bez(-40-17j,-9+50j,47-4j),3*s,rose)
    c.blade(bez(40-17j,9+50j,-47-4j),3*s,sun)
    c.star(0,16*s,rose,aspect=1.3)
    c.motes(0,rose,24,11+38*d,3*s,8,y=.63,fall=8*d)

def dash(c,i):
    t=i/7;s=beat(i);d=ease(t)
    x=-36+d*74
    c.glow(x,27*s,ice,182)
    for j in range(5):
        y=(j-2)*6
        a=complex(-51+24*d-j*1.5,y+5)
        b=complex(x-abs(j-2)*7,y-3)
        m=(a+b)/2-1j*(9+3*j)
        c.blade(bez(a,m,b),2+s*2,water if j%2 else ice)
    for j in range(3):
        z=x-21*j
        if z<-42:continue
        p=ice if j==0 else water
        tip=z+10
        c.blade(bez(z-5-18j,z+8-6j,tip),4*s,p)
        c.blade(bez(z-7+16j,z+8+6j,tip),4*s,p)
    c.star(x+4,10*s,ice,.8)
    c.motes(-2,ice,26,47,3*s,56,y=.44)

def aegis(c,i):
    s=beat(i);d=ease(i/7)
    r=9+19*d
    c.glow(0,44*s,mint,161)
    c.pulse(11j,12+29*d,mint,.36,1)
    for j in range(6):
        a=-pi/2+tau*j/6
        q=v(a,r)
        b=v(a+tau/6,r)
        c.poly([q,0,b],alpha(mint[1+j%2],65+20*j))
        c.line([q,b],mint[2],4)
        c.line([q,b],mint[4],1)
        c.line([q*.85,b*.85],ice[2])
        c.star(q,s*5,sun)
    # Heraldic buckler with one gold spine.
    seq=[(-12,-9),(0,-13),(12,-9),(10,5),(0,15),(-10,5),(-12,-9)]
    ps=[complex(x,y)*s for x,y in seq]
    c.poly(ps,ice[0]);c.poly(ps[:5],mint[2])
    c.line(ps,sun[3],2);c.line(ps[:3],sun[5])
    c.star(0,10*s,sun,aspect=1.23)
    c.motes(0,mint,21,r+12,s*2.5,16)

def feather(c,i):
    d=ease(i/7);s=beat(i)
    c.glow(0,44*s,fire,210)
    for side in [-1,1]:
        for j in range(7):
            p=fire if j%2 else sun
            z=3j+complex(3*side,2*j)
            b=complex(side*(45-4*j)*d,12-(43-j*5)*s)
            b+=complex(side*7*(1-d),0)
            m=(z+b)/2+complex(side*13*s,(12-j)*s)
            c.blade(bez(z,m,b),s*(6-.3*j),p)
            c.star(b,2*s,p)
    c.blade(bez(-7+18j,13+4j,3-24j*s),8*s,fire)
    c.star(0,15*s,sun,aspect=1.25)
    for j in range(2):c.pulse(23j,8+23*d-6*j,sun,.29,1,.85-.24*j)
    c.motes(0,sun,32,14+39*d,4*s,8,y=.64,fall=-12*d)

def recall(c,i):
    d=ease(i/7);s=beat(i)
    c.glow(0,33*s,arc,186)
    for j,p in enumerate([ice,rose,arc]):
        a=tau*j/3-.7+d*3
        trail=path(45,lambda u:v(a+2.7*u,49-(19+21*d)*u,.82))
        c.blade(trail,6*s,p)
        c.star(trail[-1],7*s,p)
        c.shard(trail[-1],a-1.1,9*s,3*s,p)
    c.pulse(0,8+16*(1-d),arc,.88,1,.6)
    c.star(0,15*s,arc)
    c.motes(0,arc,23,42-d*22,s*3,5,spin=1.8*d)


def leaf(c,z,a,n,p):
    left,right,tip,stalk,core=pts(z,a,(.25*n,-.4*n),(.09*n,.38*n),(n,0),(-.57*n,0),(.32*n,.05*n))
    c.poly([stalk,left,tip,right],p[2])
    c.poly([stalk,left,tip,core],p[3])
    c.line([stalk,tip],p[4])

def briar(c,i):
    d=ease(i/7);s=beat(i)
    c.glow(4j,36*s,mint,153,.65)
    for side in [-1,1]:
        a=side*2+19j
        b=complex(side*(14+28*d),-24*s)
        m=complex(side*40,26)
        curve=bez(a,m,b,24)
        c.blade(curve,6*s,mint)
        for j in range(4):
            q=curve[6+j*5]
            r=b-q
            angle=atan2(r.imag,r.real)-side*.93
            c.shard(q,angle-(1.14 if side==1 else -1.14),13*s,3*s,mint)
            leaf(c,q,angle+side*2.31,10*s,venom)
        c.star(b,s*5,venom)
        c.blade(bez(-side*25+10j,side*14-12j,side*41-16j*s),2*s,venom)
    for j in range(5):
        a=-pi/2+.53*(j-2)
        c.shard(v(a,15*d)+6j,a,s*(19 if j==2 else 11),s*4,mint)
    c.motes(4j,venom,24,24+31*d,s*3,16,y=.7)
    c.star(11j,9*s,venom)

def spores(c,i):
    s=beat(i);d=ease(i/7)
    c.glow(0,47*s,venom,168)
    c.pulse(16j,16+28*d,venom,.32,1,.77)
    for j in range(7):
        a=pi+.18+j*.462
        z=15j+v(a,8+31*d)
        c.blade(bez(18j,z-17j,z),4*s,mint)
        c.smoke(z,3+(6+j%2*3)*s,mint,22+j)
        c.dot(z-3j,venom[3],3*s)
    for j in range(12):
        a=.1+pi+j*.266
        z=v(a,19+34*d,.95)+8j
        h=(3+(j%3))*s
        c.dot(z,venom[1],h+1)
        c.dot(z,venom[3],h)
        c.dot(z-1j,venom[5],h*.45)
        if j%2:c.line([z+1j*h,z+1j*h*2.3],venom[2])
    c.motes(0,venom,31,30+23*d,3*s,67,y=.71,fall=-12*d)

def skate(c,i):
    s=beat(i);d=ease(i/7)
    c.glow(1j,43*s,ice,152,.59)
    for j in range(4):
        q=complex(-36+13*j+14*d,21-9*j-10*d)
        c.line(ring(q,6+13*d,.32,0,tau,32),water[3])
        c.line(ring(q,3+10*d,.31,pi,1.7*pi,16),ice[4])
    for j in range(3):
        a=complex(-48+8*d,j*7+12)
        b=complex(-16+63*d,5*j-22)
        m=complex(17,8+j*7)
        c.blade(bez(a,m,b),1.7*s+1,ice if j!=1 else water)
    for j in range(9):
        z=complex(-34+j*9,-2-j*2)+v(j,3+12*d,.7)
        c.shard(z,-1+j*.016,(7+j%3*3)*s,(2+j%2)*s,ice)
    c.motes(0,ice,25,10+44*d,3*s,3,y=.52,fall=-7*d)

def basalt(c,z,n,p,angle):
    ps=[z+v(a+angle,n*f) for a,f in zip([.1,.7,1.9,2.71,4.2,5.3],[1,.74,.96,.83,.85,.7])]
    c.poly(ps,smoke[0])
    c.poly([z,ps[1],ps[2],ps[3]],smoke[1])
    c.poly([z,ps[3],ps[4],ps[5]],smoke[2])
    c.line(ps+[ps[0]],p[2])
    c.line([ps[5],ps[0],z,ps[3]],p[3])
    c.line([z,ps[3]],p[4])

def coal(c,i):
    s=beat(i);d=ease((i-1)/6)
    c.glow(0,42*s,fire,218)
    c.pulse(13j,12+33*d,fire,.38,1.5*s)
    for j in range(6):
        q=v(j*pi/3+.4,9+23*d,.63)+11j
        c.smoke(q,8*s,smoke,j)
    for j in range(9):
        a=tau*j/9+.15
        z=v(a,6+39*d,.91)+complex(0,-29*d+30*d*d)
        if i>1:c.blade(bez(9j,z*.62-8j,z),s*5,fire)
        basalt(c,z,(5+3*(j%2))*s,fire,a+d*2)
        if i>1:c.star(z-3j,3*s,sun)
    c.flame(8j,s*24,s*13,fire,.5*cos(i))
    c.star(0,13*s,sun)
    c.motes(0,fire,27,21+34*d,3*s,53,y=.76,fall=-4*d)

def scales(c,i):
    a=i*tau/8
    c.glow(0,45,rose,113,.79)
    for side in [-1,1]:
        for j in range(14):
            u=(j*.61803+i/8)%1
            z=complex(side*(7+u*32+sin(a+8*j)*9),-5-23*sin(u*pi)+36*u*u+j*.6)
            h=(1.5+j%4)*(.32+.68*sin(pi*u))
            p=[rose,sun,arc][j%3]
            if j%4==0:c.star(z,h*1.6,p,.07*sin(a))
            else:
                c.shard(z,pi/2+.75*sin(a+j),h*1.4,h*.7,p)
                c.dot(z-2j,p[5])
        c.blade(bez(side*4+11j,side*17-38j,side*41+2j+3j*sin(a)),1.4,rose,.62)
    c.motes(0,rose,31,42,2.3,59,y=.83,spin=a)

def petal(c,z,a,n,p):
    tip,right,foot,left=pts(z,a,(n,0),(.43*n,.33*n),(-.16*n,0),(.47*n,-.33*n))
    ps=bez(tip,right+v(a,n*.2),foot,12)+bez(foot,left+v(a,n*.25),tip,12)
    c.poly(ps,p[1]);c.line(ps,p[3])
    c.poly(bez(tip,right,foot)+[z],p[3]);c.line(ps[-10:],p[4])
    c.line([foot,tip],p[4])
    c.star(tip,2.8,p)

def blossom(c,i):
    s=beat(i);d=ease(i/7)
    c.glow(0,47*s,rose,177,.87)
    for j in range(8):
        a=tau*j/8+.5*d
        q=v(a,4+21*d,.96)
        petal(c,q,a,24*s,rose)
        leaf(c,v(a+.41,6+20*d),a+.51,13*s,mint)
    for j in range(6):
        a=tau*j/6-.37*d
        petal(c,v(a,3+9*d),a,15*s,rose if j%2 else sun)
    c.star(0,17*s,sun)
    c.motes(0,rose,28,18+36*d,3*s,25,spin=.38*d)
    c.motes(0,sun,18,12+31*d,2*s,11)

def shieldbreak(c,i):
    s=beat(i);d=ease((i-2)/5)
    c.glow(0,36*s,fire,133)
    if i>=2:c.pulse(4j,8+39*d,fire,.69,1)
    for side in [-1,1]:
        origin=complex(side*(19*d),7*d*d)
        rot=v(side*.92*d,1)
        def point(x,y):return origin+rot*complex(x*side,y)
        ps=[point(*p) for p in [(0,-25),(22,-16),(19,12),(0,28),(-4,8),(2,5),(-4,-3),(3,-8)]]
        c.poly(ps,smoke[0])
        c.poly([ps[j] for j in [0,1,2,5,6,7]],smoke[1])
        c.line(ps[:4],sun[2],3)
        c.line(ps[0:2],sun[5],1)
        c.line([point(3,-16),point(15,-12),point(14,8),point(1,17)],smoke[3],2)
        c.line(ps[3:]+ps[:1],fire[3],2)
        c.shard(point(10,-4),1.57+.85*side*d,7,3,ruby)
        if i>=2:
            for j in range(5):
                a=-1.2+.56*j
                z=complex(side*(16+32*d)*cos(a),44*sin(a)*d)
                c.shard(z,a if side>0 else pi-a,7*s,3*s,bone)
    if i>=1:
        c.star(0,20*s,sun,aspect=1.66)
        c.motes(0,fire,26,13+39*d,3*s,29)

def eclipse(c,i):
    s=beat(i);d=ease((i-1)/6)
    c.glow(0,54*s,rose,244)
    for side in [-1,1]:
        for j in range(5):
            a=-.96+.42*j
            if side<0:a=pi-a
            q=v(a,4+33*d,.92)
            petal(c,q,a,s*(19 if j in [0,4] else 15),rose if j%2 else violet)
            if i>=3:c.star(q+v(a,11),4*s,sun)
    c.dot(0,violet[0],19*s)
    c.pulse(0,19*s,sun,1,1.5)
    c.blade(ring(0,19*s,1,i*.45,i*.45+pi),4*s,sun)
    c.star(v(i*.45+.71,19*s),9*s,sun)
    c.star(0,6*s,rose)
    c.motes(0,sun,34,13+42*d,3*s,1,fall=9*d*d)
    c.motes(0,rose,29,15+38*d,3*s,52,fall=15*d*d)

def grounding(c,i):
    d=ease(i/7);s=beat(i)
    c.glow(0,46*s,ice,200)
    c.pulse(0,8+43*d,water,.86,1,.72)
    for side in [-1,1]:
        start=complex(side*23*d,-31*s)
        curve=path(56,lambda t:complex(side*(2+(31+11*d)*sin(t*pi)),(t-.5)*(39+26*d)))
        c.blade(curve,6*s,mint)
        for j in range(6):
            q=curve[6+8*j]
            c.shard(q,(-2.2 if side<0 else -.94)+.3*sin(j),8*s,4*s,ice)
        c.crack(start,curve[25],ice,9*i+side,.21,1+s)
        c.crack(curve[25],34j,ice,8*i+side,.23,1+s)
    if i<=5:c.crack(-47j,32j,arc,71+i,.13,4*s)
    c.star(0,17*s,ice,aspect=1.5)
    c.motes(0,mint,22,48,3*s,5,spin=.38*d)

def ashking(c,i):
    s=beat(i);d=ease((i-1)/6)
    c.glow(0,46*s,fire,194)
    c.pulse(17j,18+23*d,fire,.29,1,.71)
    for j in range(8):
        q=v(j*tau/8,19+18*d,.6)+9j
        c.flame(q,20*s*(1+.42*sin(i+j)),7*s,fire,cos(j+i),.3*sin(j))
    for side in [-1,1]:
        origin=complex(side*(6*d),-10*s+9*d*d)
        rot=v(side*.48*d,1)
        def point(x,y):return origin+rot*complex(x*side,y)
        crown=[point(*p) for p in [(0,-17),(9,-1),(25,-11),(19,11),(0,14),(-3,5),(2,1),(-2,-5)]]
        c.poly(crown,sun[1] if i<5 else smoke[0])
        c.poly([crown[j] for j in (0,1,2,3,4,5,6,7)],alpha(sun[2] if i<5 else smoke[1],170))
        c.line(crown[:5],sun[3] if i<5 else fire[1],3)
        c.line(crown[:3],sun[5] if i<5 else smoke[3])
        c.line(crown[4:]+crown[:1],fire[3],2)
        c.line([point(4,8),point(18,6)],sun[4] if i<5 else smoke[2],2)
        c.shard(point(11,3),-pi/2,4,2,rose)
        c.star(crown[2],5*s,sun)
    if i>=2:c.star(-7j,12*s,sun)
    c.motes(0,fire,37,19+35*d,3*s,11,y=.66,fall=-14*d)

def antlers(c,i):
    d=ease(i/7);s=beat(i)
    c.glow(0,47*s,mint,187)
    for side in [-1,1]:
        z=side*(5+24*d)
        curve=bez(side*5+3j,z+2j,complex(side*(16+28*d),-23*s))
        c.blade(curve,s*6,mint)
        for j in range(1,5):
            pt=curve[j*4]
            tip=pt+complex((8*j-21)*side,-(12+4*j))*s
            c.blade(bez(pt,(pt+tip)/2+side*6,tip),3*s,venom)
            c.star(tip,4*s,sun)
        c.shard(complex(10*side*s,7),pi/2-side*.22,16*s,6*s,bone)
        c.blade(bez(7*side+14j,side*26+28j,40*side+5j),2*s,mint)
    c.shard(0,-pi/2,22*s,9*s,mint)
    c.star(1j,11*s,sun)
    c.motes(0,venom,24,16+35*d,3*s,32,y=.68,fall=-9*d)

def harvest(c,i):
    s=beat(i);t=i/7;d=ease(t)
    c.glow(0,47*s,sun,173)
    for j in range(7):
        a=tau*j/7+.33
        z=v(a,6+36*d,.8)-9j*s
        p=sun if j%2 else violet
        c.blade(bez(0,z*.42-10j,z),3*s,p)
        c.shard(z,a+.2*d,9*s,4*s,p)
        c.star(z+v(a,4),3*s,p)
    c.pulse(5j,10+35*d,sun,.34,2)
    c.shard(0,-pi/2,19*s,9*s,violet)
    c.star(0,12*s,sun)
    c.motes(0,sun,32,22+29*d,4*s,72,y=.76,fall=-11*d)


def angular(z,n,r,inner,a=0,flat=1):
    seq=[z+v(a+pi*j/n,inner if j%2 else r,flat) for j in range(n*2)]
    return seq+seq[:1]

def moonwell(c,i):
    s=beat(i);t=i/7;d=ease(t)
    c.glow(0,49*s,ice,210,.71)
    for j,p in enumerate((ice,water,sun)):
        u=clamp(t-.11*j)
        r=7+44*ease(u)
        c.pulse(2j*j,r,p,.63,1 if j else 2,.98-j*.18)
    c.line(angular(0,8,11+36*d,8+19*d,t,.63),alpha(ice[4],188),1)
    for j in range(8):
        a=tau*j/8+t
        z=v(a,11+36*d,.63)
        c.star(z,5*s,sun)
        c.shard(z+v(a,3),a,6*s,2*s,ice)
    c.star(0,15*s,ice,aspect=1.6)
    c.motes(2j,ice,30,13+39*d,s*3,32,y=.77,fall=-12*d)

def blessing(c,i):
    s=beat(i);t=i/7;d=ease(t)
    c.glow(0,44*s,sun,173)
    for j in range(3):
        c.pulse(22j-9j*j*d,8+22*d+4*j,mint if j==0 else sun,.34,1,.88-.13*j)
    for j in range(9):
        a=tau*j/9+.42
        z=21j+v(a,16+18*d,.41)
        tip=z-1j*(23+35*(j%3)/2)*s
        c.blade([z,(z+tip)/2,tip],1+(j%2)*2*s,mint if j%3 else sun,.73)
        c.star(tip,4*s,sun)
    for j in range(3):
        a=-pi/2+tau*j/3
        z=v(a,8+8*s)-10j*s
        c.shard(z,a,10*s,5*s,sun)
    c.star(-10j*s,12*s,mint)
    c.motes(0,sun,23,39,s*3,5,y=.73,fall=-14*d)

def blood(c,i):
    s=beat(i);d=ease(i/7)
    z=-8j*s
    c.glow(z,46*s,ruby,240)
    c.pulse(16j,16+24*d,ruby,.36,1)
    for j in range(5):
        a=tau*j/5+.5
        c.blade(path(32,lambda u:z+v(a+2.1*u+d,38-(16+19*d)*u,.9)),4*s,ruby)
        q=z+v(a+d,38,.9)
        c.shard(q,a+1.2+d,6*s,3*s,ruby)
    n=15*s
    c.dot(z,ruby[1],n,n*1.12)
    c.poly([z-n,z-2j*n,z+n],ruby[1])
    c.dot(z-n*.08j,ruby[2],n*.78,n*.88)
    c.poly([z-.6*n,z-1.76j*n,z+.55*n],ruby[2])
    c.dot(z+n*(-.21+.35j),ruby[3],n*.53)
    c.star(z+n*(-.3-.18j),s*8,sun)
    c.motes(z,ruby,20,14+32*d,3*s,28,y=.89,fall=-4*d)

def rarity(c,i):
    s=beat(i);d=ease(i/7)
    c.glow(-4j,43*s,water,225)
    c.pulse(8j,13+29*d,ice,.35,1)
    z=(2-9*s)*1j
    for side in [-1,1]:
        for j in range(3):
            q=z+complex(side*(14+11*d-5*j),6*j)
            c.blade(bez(q-side*13,q+complex(side*14,5),q+complex(side*14,-(15-j*3)*s)),s*4,ice)
    c.shard(z,-pi/2,23*s,16*s,water)
    c.shard(z,-pi/2,16*s,9*s,ice)
    c.line(angular(z,4,24*s,16*s),sun[3])
    c.star(z,10*s,ice)
    c.motes(0,ice,23,17+28*d,s*3,11,fall=-11*d)
    c.motes(0,sun,12,16+28*d,s*3,14,fall=-12*d)

def unique(c,i):
    s=beat(i);d=ease(i/7)
    c.glow(0,51*s,sun,230)
    r=12+27*d
    c.pulse(0,r,sun,.98,2,.86)
    c.line(angular(0,10,r+8*s,r*.8,-pi/2),sun[4])
    for j in range(10):
        a=pi/5*j-pi/2
        z=v(a,r)
        p=fire if j%2 else sun
        c.shard(z,a,13*s if j%2==0 else 8*s,4*s,p)
        c.star(z,4*s,p)
    c.poly(angular(0,5,28*s,13*s,-pi/2),ruby[1])
    c.poly(angular(0,5,24*s,11*s,-pi/2),sun[3])
    c.star(0,14*s,sun)
    c.motes(0,sun,30,14+38*d,3*s,58)

def gate(c,i):
    t=i/8;a=t*tau
    c.glow(0,48,violet,206)
    c.dot(0,alpha(violet[0],220),28,34)
    c.pulse(0,28,violet,1.23,2)
    c.line(angular(0,6,37,29,-pi/2,1.22),violet[3])
    for j in range(6):
        k=tau*j/6
        q=v(k-pi/2,37,1.22)
        c.shard(q,k-pi/2,7,3,sun)
        c.blade(ring(0,26+2*sin(k+a),1.2,a+k,a+k+1.58,18),3,violet)
    u=path(48,lambda t:complex(18*cos(t*tau),14*sin(2*t*tau)))
    c.line(u,violet[2],3);c.line(u,rose[4])
    c.star(u[round(t*48)],6,rose)
    c.pulse(36j,37,rose,.26,1,.62)
    c.motes(0,violet,18,45,3,59,spin=a)

def arcane(c,i):
    s=beat(i);d=ease(i/7)
    c.glow(0,51*s,violet,205)
    c.pulse(0,8+39*d,violet,.93,2*s)
    for j in range(15):
        a=tau*j/15+.14
        z=v(a,6+18*d,.95)
        p=[arc,violet,rose][j%3]
        c.shard(z,a,s*(13+j%4*5),s*(3+j%3),p)
    c.poly(angular(0,8,23*s,11*s,.3),violet[3])
    c.poly(angular(0,8,16*s,9*s,.3),violet[4])
    c.star(0,23*s,violet)
    c.motes(0,arc,34,17+34*d,3*s,10,spin=.25*d)
    c.motes(0,rose,20,17+37*d,4*s,20,spin=.51*d)

def stagger(c,i):
    s=beat(i);d=ease(i/7)
    c.glow(0,37*s,sun,192)
    for j in range(12):
        a=tau*j/12+.3
        n=9+6*(j%4)
        q=v(a,4+23*d,.91)
        p=sun if j%2 else fire
        c.shard(q,a,n*s,(4+j%2*3)*s,p)
    c.star(0,27*s,sun,-.1,.62)
    c.motes(0,sun,27,18+31*d,3*s,7)

def freezer(c,i):
    s=beat(i);d=ease((i-2)/5)
    c.glow(0,44*s,ice,185)
    z=8j
    c.pulse(z,30+9*d,ice,.33,1)
    for j in range(7):
        a=j*tau/7
        q=z+v(a,17*(1+d),.59)
        b=-pi/2+cos(a)*(.31+.3*d)
        n=(18+13*(sin(a)*-.5+.5))*s
        c.shard(q+v(b,n*.36),b,n,s*9,water if j%3 else ice)
    c.shard(0,-pi/2,39*s,13*s,ice)
    c.star(-13j,9*s,ice)
    for side in [-1,1]:
        c.line([complex(6*side,-9),complex(-2*side,1),complex(8*side,4)],ice[4],1)
    c.motes(0,ice,33,18+29*d,4*s,39,fall=-11*d)

def poison(c,i):
    s=beat(i);d=ease(i/7)
    c.glow(4j,43*s,venom,177)
    # Droplets ballistic after the central glob bursts.
    for j in range(17):
        a=pi+.22+j*(pi-.44)/16
        speed=36+(j%4)*5
        z=12j+v(a,5+speed*d)+1j*(25*d*d-12*d)
        prev=z-v(a,(8+2*(j%3))*s)+7j
        c.blade(bez(prev,z-7j,z),3*s,mint)
        c.dot(z,venom[1],(3+j%2)*s+1)
        c.dot(z,venom[3],(3+j%2)*s)
        c.dot(z-1j,venom[5],s)
    c.pulse(14j,12+33*d,venom,.26,1)
    c.star(7j,16*s,venom)
    c.motes(7j,venom,24,18+34*d,3*s,18,y=.57,fall=-8*d)

def gravity(c,i):
    t=i/7;s=beat(i);d=ease(t)
    c.glow(0,44*s,violet,190)
    for j in range(9):
        a=tau*j/9+.21*d
        q=v(a,46-33*d,.85)
        c.shard(q,pi+a,(7+9*d)*s,3*s,arc)
        c.line([q,v(a,56-19*d,.85)],violet[3])
    c.pulse(0,36-20*d,violet,1,1)
    c.dot(0,violet[0],14*s)
    c.blade(ring(0,13*s,1,t*tau,pi+t*tau,21),4*s,violet)
    c.blade(bez(-37+22j,7+4j,35-20j),4*s,rose)
    c.star(v(t*tau,13*s),6*s,rose)
    c.motes(0,violet,23,47-25*d,s*4,27,spin=.65*d)

def scatter(c,i):
    s=beat(i);d=ease((i-1)/6)
    c.glow(0,43*s,rose,160)
    # A broken glass rosette keeps the central sight line short.
    for j in range(12):
        a=tau*j/12+.4
        z=v(a,5+d*(25+7*(j%2)),.82)
        p=[rose,water,violet,mint][j%4]
        q=[z+v(a+.5*d,m*s)+v(a+pi/2+.5*d,n*s) for m,n in [(17,1),(-7,6),(-10,-3),(1,-6)]]
        c.poly(q,p[1]);c.poly(q[:3],p[2]);c.line(q[2:]+[q[0]],p[4])
        c.line([q[0],z,q[1]],p[5])
        c.star(q[0],s*3,p)
    c.star(0,13*s,rose)
    c.motes(0,rose,17,12+40*d,3*s,6)
    c.motes(0,ice,13,21+31*d,3*s,19)


# Hero overlays. The center remains open for the actor. Impact effects
# render separately at real mark, enemy or spirit positions in the game.
def origin(c,p,a,r=38):
    y=.38
    c.line(ring(13j,r,y),alpha(p[2],140),2)
    c.line(angular(13j,8,r-1,r*.57,a,y),alpha(p[4],198))
    for j in range(8):
        z=13j+v(tau*j/8+a,r,y)
        c.shard(z,-pi/2,4,2,p)

def starfall(c,i):
    phase=i//5
    u=(i%5)/5
    a=phase*tau/18
    origin(c,violet,.4*i/15,32)
    c.glow(0,40,violet,108)
    if phase>0 and u<.45:
        c.line(ring(0,49),alpha(arc[2],129-112*u))
        c.line(angular(0,6,49,27,a-tau/18),alpha(violet[3],128-119*u))
    r=19+29*ease(u)
    c.pulse(0,r,violet,1,1.3,1-.47*u)
    c.line(angular(0,6,r-2,(r-2)*.58,a),violet[3],1)
    c.line(angular(0,6,r*.92,r*.53,a+pi/6),arc[4],1)
    for j in range(6):
        theta=a+j*tau/6
        z=v(theta,r)
        c.blade(ring(0,r,1,theta-.67,theta,12),3,arc)
        c.shard(z,theta,10-4*u,4,violet if j%2 else arc)
        c.star(z,7-3*u,sun)
    c.motes(0,violet,21,r+8,2.5,3,spin=i*.075)

def astral(c,i):
    t=i/15;s=sin(t*pi)**.6;d=ease(t)
    c.glow(0,43*s,arc,174)
    for j in range(5):
        a=tau*j/5-tau/4+.27*d
        b=a+1.8
        z=v(a,9+27*d)
        c.blade(bez(v(b,18),v(a+.36,40*d),z),3.7*s,arc)
        c.star(z,(4+2*(j%2))*s,violet)
    c.poly(angular(0,5,22*s,10*s,-tau/4+.33*d),violet[2])
    c.poly(angular(0,5,17*s,7*s,-tau/4+.33*d),violet[4])
    c.star(0,(23-9*t)*s,sun,.04)
    c.motes(0,arc,25,12+39*d,4*s,37,spin=.25*d)

def thornmark(c,i):
    # Draw once at each of the five independent mark positions.
    t=min(1,i/11)
    a=i*.035
    if i<11:
        c.line(ring(0,38),alpha(mint[3],194),2)
        c.line(ring(0,38*(1-.74*t)),alpha(venom[4],209))
        for j in range(5):
            q=v(j*tau/5+a,38)
            c.shard(q,pi+j*tau/5+a,5,3,mint)
        c.glow(0,39,mint,88+96*t)
        for j in range(7):
            target=v(j*2.4,14 if j else 0)
            begin=target.real+complex(14,-43)
            u=clamp((t-.045*j)/(.95-.045*j))
            z=begin+(target-begin)*u**1.6
            if j>0 and u<.08:continue
            c.streak([z+complex(3,-10),z],mint,1)
            c.shard(z,1.85,5,2,venom)
            c.dot(z,mint[5])
    else:
        u=(i-11)/5
        c.glow(0,42*(1-u*.5),mint,187)
        r=13+28*ease(u+.2)
        c.pulse(0,r,mint,1,2,1-u*.81)
        for j in range(10):
            b=tau*j/10+.23*u
            c.shard(v(b,r),b,9-5*u,3,mint)
            leaf(c,v(b,13+18*u),b+.37,10-5*u,venom)
        c.star(0,20*(1-u),venom)
        c.motes(0,mint,25,31+18*u,3.2,19,fall=-15*u)

def thornbow(c,i):
    t=i/16
    s=sin(clamp(t*1.3)*pi/2)**.44
    release=clamp((i-10)/5)
    mult=1-.44*release
    origin(c,mint,t*.34)
    for side in (-1,1):
        base=complex(2*side,21)
        end=complex(side*(12+26*s),-14-22*s+13*release)
        m=complex(side*(31+20*s),18-23*release)
        ps=bez(base,m,end)
        c.blade(ps,4*mult,mint)
        for j in range(4):
            leaf(c,ps[3+j*4],side*1.3-pi/2,7*mult,venom)
        c.star(end,6*mult,sun)
    for j in range(5):
        a=-pi/2+(j-2)*(.32+release*.28)
        z=v(a,18+7*s+23*release)
        c.shard(z,a,9*mult,3,mint)
        if i>=10:c.blade([z-v(a,20*release),z],2,venom)
    c.motes(0,mint,19,40+10*release,3*mult,41,spin=t*.37)

def sunward(c,i):
    # Three one-second arcs. Rotate by 30 degrees between pulses.
    t=i/16;a=t*pi/6
    origin(c,sun,a,36)
    c.glow(0,40,sun,125)
    ringrad=22+24*ease(t*1.5)
    c.line(angular(0,12,ringrad,ringrad*.68,-a),alpha(sun[3],240*(1-t)))
    c.line(angular(0,12,ringrad*.92,ringrad*.63,a),alpha(sun[4],244*(1-t)))
    c.pulse(0,ringrad,sun,1,1.5,1-t*.82)
    for j in range(20):
        b=tau*j/20-t*.23
        c.shard(v(b,ringrad),b,(12 if j%2 else 8)*(1-t),3*(1-t),fire if j%2 else sun)
    ps=angular(0,6,22,20,pi/2)
    c.line(ps,sun[2],3)
    c.line(ps,sun[4])
    for j in range(6):
        q=tau*j/6+a
        c.shard(v(q,25),q,6,3,sun)
        c.star(v(q,25),4,sun)
    c.motes(0,sun,19,ringrad+9,2.3,28,spin=t*.33)

def deflect(c,i):
    t=i/16
    s=sin(pi*(i+1)/17)
    c.glow(0,29*s,sun,218)
    c.pulse(0,9+31*ease(t),sun,.94,1,1-t*.67)
    for j in range(4):
        a=j*pi/2+.34
        q=v(a,7+t*29)
        h=v(a,1)
        c.shard(q,a,12*s,4*s,sun)
        c.blade(bez(q*0.55,q+h*(9-19j)*s,q+h*(12-6j)),3*s,fire)
        c.star(q,5*s,sun)
    c.star(0,22*s,sun,.13)
    c.motes(0,sun,13,4+41*ease(t),3*s,31)

def fox(c,z,p,a,h=1):
    # A flame-tail, tilted ears, a white mask and two dark almond eyes.
    c.glow(z,18,p,159)
    c.blade(bez(z+5j,z-v(a+.2,19),z-v(a+.7,20)),4,p)
    for side in (-1,1):
        def point(x,y):return z+complex(x*side,y)*h
        ps=[point(*pair) for pair in [(0,-4),(3,-3),(8,-10),(7,-1),(9,2),(6,5),(0,8)]]
        c.poly(ps,p[1]);c.line(ps,p[3])
        c.poly([point(*pair) for pair in [(0,-3),(4,-1),(6,-4),(6,0),(8,1),(0,7)]],p[4])
        c.poly([point(*pair) for pair in [(0,-2),(6,1),(0,6)]],p[5])
        c.line([point(2,2),point(5,1)],violet[0],2)
        c.dot(point(6,-5),rose[3])
        c.dot(point(6,3),p[3])
    c.dot(z-2j*h,p[2],1)
    c.dot(z+4j*h,violet[0])

def foxfire(c,i):
    t=i/16;a=t*2.5
    origin(c,rose,t*.48)
    c.line(ring(0,35),alpha(violet[3],103))
    for j,p in enumerate((ice,rose)):
        phi=a+j*pi
        q=v(phi,35)
        c.blade(ring(0,35,1,phi-1.4,phi,24),3,p)
        for k in range(6):
            b=phi-.18*k
            c.shard(v(b,35),b+pi/2,5-.65*k,2,p)
        fox(c,q,p,phi+pi/2)
        u=clamp((i%16)/9)
        if u<1:
            for k in range(5):
                b=tau*k/5+.7*u
                c.shard(q+v(b,8+11*ease(u)),b,5*(1-u),2,p)
                c.star(q+v(b,8+11*ease(u)),3*(1-u),p)
    c.motes(0,rose,18,44,2.3,27,spin=t)

def familiar(c,i,p):
    # Optional local pivot so the game can drive both familiars continuously.
    t=i/16
    z=-4j*sin(tau*t)
    c.glow(z,31,p,187)
    for j in range(3):
        theta=pi/2+.51*(j-1)+sin(t*tau)*.42
        end=z+v(theta,24+6*sin(t*tau+j))
        c.blade(bez(z+7j,end-13,end),6,p)
    fox(c,z,p,-pi/2+.4*cos(tau*t),1.7)
    if i<10:
        for j in range(5):
            a=tau*j/5+.33*t
            q=v(a,18+24*ease(i/10))
            c.shard(q,a,8*(1-t),3,p)
            c.star(q,4*(1-t),p)
    c.motes(0,p,18,34,3,25,spin=tau*t)

def foxice(c,i):familiar(c,i,ice)
def foxrose(c,i):familiar(c,i,rose)

def tempest(c,i):
    # Flares line up with three volleys at 0, 350 and 700 ms.
    phase=i//7;u=(i%7)/7
    a=phase*pi/5+u*.72
    origin(c,ice,a)
    c.glow(0,38,ice,165)
    for j in range(8):
        b=tau*j/8+a
        q=v(b,26+16*ease(u))
        next_=v(b+tau/8,26+16*ease(u))
        if j%2==0 or u<.58:c.crack(q,next_,ice if j%2 else arc,8*i+j,.24,2)
        c.star(q,7-4*u,ice)
        c.shard(q,b,8-3*u,3,ice)
    for j in range(3):
        phi=a+tau*j/3
        c.blade(ring(0,22,1,phi-1.41,phi,16),3,ice)
    if u<.39:
        q=v(a+pi,25)
        c.crack(-48j+phase*6,q,ice,28+i,.11,3)
    c.motes(0,ice,24,48,3,15,spin=u*.4)

def lightning(c,i):
    u=(i%7)/7
    s=1-u*.81
    d=ease(u)
    c.glow(0,41*s,ice,179)
    if i%7<5:
        c.crack(complex(14*cos(i),-54),0,ice,i+23,.19,4*s)
        c.crack(complex(19*sin(i),-46),0,arc,i+54,.11,2*s)
    c.pulse(0,9+31*d,ice,.41,2*s)
    for j in range(8):
        a=tau*j/8+.2
        c.shard(v(a,9+31*d,.41),a,(11-4*d)*s,2,ice)
    c.star(0,14*s,ice)
    c.motes(0,ice,17,13+31*d,s*3,41,spin=u*.4)


# Six-frame, 24 px particle cells. Spawn with arbitrary drift and absolute
# size. The shape language is hand tuned for small scales.
DUST = [
    ('Cinder Scar', 'Coal chip|Crown ash|Candle|Hot spark|Melt drop|Cinder puff|Magma crack|Scorch curl'),
    ('Glimmerfen', 'Rime needle|Broken ice|Snow star|Mist|Ice pearl|Glint|Puddle|Crackle'),
    ('Thornveil', 'Oak leaf|Briar thorn|Bog spore|Slime drop|Sap bead|Fern curl|Pollen|Seed wing'),
    ('Sunpetal', 'Wing scale|Rose petal|Sunflower|Butterfly|Forager|Silk curl|Firefly|Dew heart'),
    ('Moonwell', 'Moon shard|North star|Astral wheel|Crescent|Wisp flame|Dream prism|Tide|Comet'),
    ('Combat', 'Gold fleck|Sword nick|Dash arrow|Split ring|Heal tick|Ward glyph|Drain|Critical'),
]

def dust(c,i,j):
    a=tau*i/6
    s=.72+.28*cos(a)
    h=.8+.2*sin(a-.42)
    z=complex(.8*sin(a),cos(a))
    if j==0:basalt(c,z,6*h,fire,.24+a)
    elif j==1:
        for k in range(3):
            q=v(tau*k/3+a,4*s,.67)
            c.shard(q,a*.48+k,3*h,1.5,bone if k==0 else smoke)
    elif j==2:c.flame(4j,9*h,4,fire,.4*sin(a))
    elif j==3:
        q=v(a*.5-.3,7*h)
        c.blade([-q,0,q],2.7,fire)
        c.star(q*.6,3,sun)
    elif j==4:
        c.shard(z,a,7,4*h,fire)
        c.dot(z-v(a,1),sun[4],1)
    elif j==5:
        c.smoke(z,4*h,smoke,5)
        c.dot(z-3+4j,fire[3])
        c.dot(z-4j+4,sun[4])
    elif j==6:c.crack(-7+5j,7-6j,fire,i,.17,1)
    elif j==7:c.blade(ring(z,6,.72,a,a+pi*1.49,18),2.2,fire)
    elif j==8:c.shard(z,-1.2+.35*sin(a),9,2*s+.51,ice)
    elif j==9:
        c.shard(z-3,a*.45+.61,5,2,ice)
        c.shard(z+4+1j,-a*.5+.25,4,2.2,water)
        c.dot(z-2-7j,ice[4])
    elif j==10:
        for k in range(6):
            b=tau*k/6+a/6
            c.line([0,v(b,8*h)],ice[3])
            for side in [-1,1]:c.line([v(b,4*h),v(b+side*.4,6*h)],ice[4])
        c.star(0,3,ice)
    elif j==11:
        c.smoke(z+2-1j,4*s,water,5)
        c.smoke(z-3+2j,4*h,water,3)
    elif j==12:
        c.dot(z,water[1],6*h)
        c.dot(z,ice[2],4*h)
        c.line(ring(z,5*h,1,pi*.8,pi*1.6,11),ice[4],2)
        c.star(z-1-1j,3,ice)
    elif j==13:c.star(z,9*s,ice,.1,1)
    elif j==14:
        c.pulse(z,5+3*s,ice,.49,1)
        c.dot(z+complex(1,-4*h),ice[4],1)
    elif j==15:c.crack(1-8j,-2+8j,ice,i,.24,1)
    elif j==16:leaf(c,z,a*.23-.84,8*h,mint)
    elif j==17:
        c.shard(z,-1.05+.15*cos(a),8,3*h,venom)
        c.blade(bez(z-6+2j,z-3+6j,z+6+2j),1,mint)
    elif j==18:
        c.smoke(z,4*h,mint,7)
        for k in range(3):c.dot(z+v(a+tau*k/3,4),venom[3],1)
    elif j==19:
        c.blade(bez(z-8j,z+6+2j,z+5j),4,venom)
        c.dot(z+3j,venom[3],2*h)
        c.dot(z+2j-1,venom[5])
    elif j==20:
        c.dot(z,mint[1],5*h)
        c.dot(z+1j,venom[2],4*h)
        c.line(ring(z,5*h,1,pi,1.62*pi,10),venom[4],2)
        c.dot(z-1j,venom[5])
    elif j==21:
        c.blade(path(30,lambda u:v(a+u*7,1+u*7)),1.9,mint)
        leaf(c,v(a+.8,6),a+.6,3,venom)
    elif j==22:
        c.glow(z,10,sun,240)
        c.dot(z,sun[3],2*s+.5)
        c.dot(z,sun[5])
        for k in range(3):c.dot(z+v(a+tau*k/3,6*h),venom[4])
    elif j==23:
        c.blade(bez(z-6+5j,z-4-7j,z+6-3j),2.6,venom)
        c.shard(z-3+3j,-1+.38*sin(a),4,2,bone)
    elif j==24:
        c.shard(z,pi/2+.51*cos(a),7,4*s,rose)
        c.line([z-2-2j,z-1+1j,z+2-1j],sun[4])
    elif j==25:petal(c,z-v(a,3),a,9*h,rose)
    elif j==26:
        for k in range(6):
            b=a/6+k*tau/6
            c.shard(v(b,5),b,3*h,1.7,sun)
        c.dot(0,fire[3],2);c.dot(z,sun[5])
    elif j==27:
        for side in [-1,1]:
            c.shard(z+side*4*s-2j,pi+(side>0)*pi+.6*side,5*s,2.5,rose)
            c.shard(z+side*3*s+2j,pi+(side>0)*pi+.45*side,4*s,2,violet)
        c.shard(z,-pi/2,4,1,sun)
    elif j==28:
        c.dot(z,fire[2],5,3)
        c.line([z+2-2j,z+2+2j],smoke[0],2)
        c.line([z-1-2j,z-1+2j],smoke[0],2)
        c.shard(z-2j,-.78,5*s,2,water)
        c.dot(z-4,ice[5])
    elif j==29:
        c.blade(path(29,lambda t:complex(-7+14*t,4*sin(t*tau+a))),1.5,rose)
        c.star(z+3,3*s,sun)
    elif j==30:
        c.glow(z,9,sun,232);c.dot(z,sun[3],3*s);c.dot(z,sun[5],1)
        c.line([z-1,z-4-3j*s],mint[3]);c.line([z+1,z+4-3j*s],mint[3])
    elif j==31:
        c.dot(z-3,rose[2],3*h);c.dot(z+3,rose[2],3*h)
        c.poly([z-5,z+5,z+7j*h],rose[3]);c.dot(z-3-1j,rose[5],1)
    elif j==32:c.shard(z,a+.64,7,4*s,arc)
    elif j==33:
        c.star(z,8*h,sun,pi*.25)
        c.star(z,9*s,arc,aspect=1)
    elif j==34:
        c.line(angular(z,6,8*h,3+s,a*.167),violet[3])
        c.star(z,3*s,arc)
    elif j==35:
        c.blade(ring(z,6,1,a*.25+.2,a*.25+4.9,24),2.3,sun)
        c.star(z+2,3*s,water)
    elif j==36:c.flame(z+3j,8,4*s,violet,.7*sin(a))
    elif j==37:
        c.shard(z,-pi/2+.24*sin(a),8,4*h,violet)
        c.shard(z,pi/2+.24*sin(a),5,2*h,ice)
    elif j==38:
        c.blade(path(20,lambda u:complex((u-.5)*16,3*sin(tau*u+a))),2.1,ice)
        c.line(path(20,lambda u:complex((u-.5)*13,4+3*sin(tau*u+a))),water[3])
    elif j==39:
        c.blade(bez(-7+6j,-4j,5-5j),2.7,arc)
        c.star(4-4j,4*h,rose)
    elif j==40:
        c.shard(z,a+.24,6,4*s,sun);c.dot(z-3-3j,sun[4])
    elif j==41:
        c.shard(z,-.95,9,2*s,sun)
        c.shard(z-2j,.32,6,1,ice)
    elif j==42:
        for side in [-1,1]:c.blade(bez(z-5+side*6j*h,z+1+side*5j*h,z+6),2,ice)
    elif j==43:
        for side in [-1,1]:
            k=a+(0 if side==1 else pi)
            c.blade(ring(z,6,1,k,k+2.57,12),1.6,fire if side==1 else sun)
    elif j==44:
        c.line([z-6*h,z+6*h],mint[2],5)
        c.line([z-6j*h,z+6j*h],mint[2],5)
        c.line([z-5*h,z+5*h],mint[4],2)
        c.line([z-5j*h,z+5j*h],mint[4],2)
    elif j==45:
        ps=[z+complex(x*h,y*h) for x,y in [(-6,-4),(0,-7),(6,-4),(5,3),(0,7),(-5,3)]]
        c.poly(ps,water[1]);c.line(ps+ps[:1],sun[3]);c.star(z,4*h,mint)
    elif j==46:
        c.dot(z+1j,ruby[2],5*h)
        c.poly([z-5*h+1j,z-8j*h,z+5*h+1j],ruby[2])
        c.star(z-1,3*h,ruby)
    else:
        c.poly(angular(z,6,9*h,3,a/6),fire[2])
        c.star(z,8*s,sun,.17)


SECTIONS=[
 ('Spell reactions','Five elemental reactions and a dual impact study.',[
  (thermal,'Thermal shock','Heat and frost meet, forcing twin steam plumes upward.',22,3),
  (shatter,'Shatter','Five ice lances break from the center around a frozen star.',25,4),
  (conduction,'Conduction','Forked current links poisoned enemies in sequence.',23,4),
  (flashover,'Flashover','A ring of toxic vapour ignites from its center.',21,4),
  (refract,'Refraction','A struck crystal fans out into five distinct rays.',23,4),
  (rift,'Crosscut','Two opposing cuts cross at a violet rift.',26,3)]),
 ('Area magic','Looping hazards and short pulses for large groups.',[
  (tornado,'Fire tornado','A revolving flame funnel sheds embers from the rim.',14,3),
  (nova,'Chilled nova','Twelve ice tips expand from a six-axis snow crystal.',19,3),
  (vortex,'Vortex','Violet spiral arms circle a dark gravity well.',16,3),
  (chain,'Chain shockwave','A linked band of gold flies apart as it travels.',22,3),
  (thunder,'Ground lightning','A vertical bolt forks across the ground on impact.',23,3),
  (miasma,'Venom pool','Bubbles rise from an elliptical pool and pop above it.',13,0)]),
 ('Movement and wards','Small cues for successful dodges, protection and return.',[
  (parry,'Perfect dodge','Gold and blue crescents snap around a successful dodge.',27,3),
  (silk,'Silkstep','A winged afterimage traces the departure point.',19,3),
  (dash,'Quickstep','A cold slipstream marks the direction of travel.',27,4),
  (aegis,'Spectral shield','A mint buckler catches a hit inside a six-sided shell.',19,4),
  (feather,'Phoenix Feather','A double wingbeat announces a second chance.',15,3),
  (recall,'Recall','Three luminous tails curl inward to meet the caster.',22,4)]),
 ('Regional encounters','Distinct local materials for the four shrine regions.',[
  (briar,'Briar break','A broken thorn barrier sends leaves over the gap.',20,3),
  (spores,'Spore cloud','Green spores ride curling fern stalks through the air.',16,4),
  (skate,'Glass wake','Three skate tracks shear through ripples in Glimmerfen.',21,4),
  (coal,'Coal burst','A hot shell fractures into nine cooling basalt chunks.',23,4),
  (scales,'Lantern dust','Two sprays of glimmering scales mark fluttering wings.',14,3),
  (blossom,'Sunpetal bloom','A flower opens into a wheel of petals and healing light.',15,3)]),
 ('Finishing blows','Brief aftermaths for bosses, shrine guardians and elites.',[
  (shieldbreak,'Broken oath','The Oathbreaker’s shield cracks into two falling halves.',13,4),
  (eclipse,'Lost eclipse','The Eclipse Moth folds into a halo of gold scales.',13,4),
  (grounding,'Wyrm discharge','Two lightning arcs drain the Thunder Wyrm’s last charge.',15,3),
  (ashking,'Crown of ash','The Ash King’s crown splits and cools on the floor.',12,4),
  (antlers,'Spirit antlers','A guardian dissolves into a pair of branching antlers.',13,3),
  (harvest,'Elite harvest','A spray of gold splinters surrounds an elite crystal.',18,4)]),
 ('Shrines and rewards','Map, shrine and reward cues for one extraordinary moment.',[
  (moonwell,'Moonwell pulse','The central well sends a blue and gold wave outward.',14,4),
  (blessing,'Shrine blessing','A trio of golden diamonds rises above the shrine.',13,4),
  (blood,'Blood offering','An offered heart leaves a tightening crimson spiral.',18,3),
  (rarity,'Rare discovery','A cut sapphire spreads two silvery wings.',16,3),
  (unique,'Unique surge','A five-point star blooms inside a crown of ten rays.',15,4),
  (gate,'Endless gate','A purple gateway opens around a figure of eight.',13,3)]),
 ('Impact accents','Use one accent at the strongest contact in a cluster.',[
  (arcane,'Arcane explosion','A violet star breaks into a jagged pink corona.',24,4),
  (stagger,'Stagger','A short gold flash breaks into angular chips.',29,3),
  (freezer,'Deep freeze','A blue ice cluster rises and separates along its facets.',20,3),
  (poison,'Toxin splash','Gobs of venom fly upward and land around the target.',21,4),
  (gravity,'Singularity','Fragments collapse into a slash of light at the center.',22,4),
  (scatter,'Prism break','Multicolored glass rotates away from the hit point.',23,4)]),
]
LOOPS={tornado,vortex,miasma,scales,gate}
# Name, key, skill, clips, frame count, FPS, skill length, triggers and ink.
HERO=[
 ('Orin','hero','Starfall',[
   (starfall,'Starfall','Three six-point rings advance by twenty degrees per pulse.',3,'caster'),
   (astral,'Star core','An optional bright star forms at a separate impact point.',7,'impact')],
  15,20,750,[0,250,500],violet),
 ('Briar','ranger','Thorn Rain',[
   (thornmark,'Thorn Rain','Repeat on each of the five marked areas, striking at 550 ms.',12,'mark'),
   (thornbow,'Thorn bow','Five leaf tips gather above the caster before release.',9,'caster')],
  16,20,800,[550],mint),
 ('Valka','knightess','Sunward',[
   (sunward,'Sunward','Repeat for three pulses at one-second intervals around Valka.',3,'caster'),
   (deflect,'Sun deflection','Trigger at a cleared hostile shot for a four-way flash.',8,'impact')],
  16,16,3000,[0,1000,2000],sun),
 ('Yuzu','kitsune','Foxfire',[
   (foxfire,'Foxfire','A one-second orbit study with the two spirits opposite each other.',5,'orbit example'),
   (foxice,'Frost familiar','Attach to the cool spirit and repeat once each second.',4,'spirit 1'),
   (foxrose,'Rose familiar','Attach to the warm spirit and repeat once each second.',5,'spirit 2')],
  16,16,4000,[0,1000,2000,3000],rose),
 ('Raik','tempest','Tempest',[
   (tempest,'Tempest','Three electric flares match the three volley times.',2,'caster'),
   (lightning,'Storm contact','Each group of six to seven frames marks one chain contact.',7,'target')],
  20,20,1000,[0,350,700],ice),
]

def slug(title):return '-'.join(title.lower().split())
def write_json(name,contents):
    (OUT / name).write_text(json.dumps(contents,indent=2,ensure_ascii=False)+'\n')
def render(fn,count=8,fade=False,size=128):
    frames=[]
    for i in range(count):
        c=Canvas(size);fn(c,i)
        opacity=end(i) if fade else 255
        frames.append(c.finish(opacity))
    return frames

def pack(tiles,cols):
    w,h=tiles[0].size
    out=Image.new('RGBA',(cols*w,(len(tiles)+cols-1)//cols*h))
    for i,x in enumerate(tiles):
        out.paste(x,(i%cols*w,i//cols*h))
    return out

def strip(key,title,note,tags,tiles,fps,preview,loop=False,**fields):
    isdust=tiles[0].width==24
    file=('particles/' if isdust else 'strips/')+key+'.png'
    pack(tiles,len(tiles)).save(OUT/file)
    rec=dict(file=file,id=key,title=title,note=note,tags=tags,kind='particle' if isdust else 'sprite',
             frames=len(tiles),columns=len(tiles),rows=1,frameWidth=tiles[0].width,frameHeight=tiles[0].height,
             fps=fps,durationMs=round(len(tiles)*1000/fps,3),previewFrame=preview,loop=loop,
             anchor=[.5,.5],blend='normal',**fields)
    return rec

def all_art():
    groups=[];casts=[];specks=[]
    for j,(group,blurb,items) in enumerate(SECTIONS,1):
        batch=[]
        for k,(fn,name,note,fps,preview) in enumerate(items,1):
            key=f'fx-{j}{k}-'+slug(name)
            tiles=render(fn,8,fn not in LOOPS)
            info=strip(key,name,note,[group,'VFX'],tiles,fps,preview,fn in LOOPS)
            batch.append((info,tiles))
        groups.append(batch)
    for hero,code,skill,clips,count,fps,duration,pulses,ink in HERO:
        batch=[]
        for fn,name,note,preview,placement in clips:
            key=f'skill-{hero.lower()}-'+slug(name)
            tiles=render(fn,count)
            info=strip(key,hero+' / '+name,note,[hero,skill,'Hero skills'],tiles,fps,preview,
                       heroId=code,placement=placement,skillDurationMs=duration,skillPulsesMs=pulses)
            batch.append((info,tiles))
        casts.append(batch)
    for j,(category,names) in enumerate(DUST):
        batch=[]
        for k,name in enumerate(names.split('|')):
            index=j*8+k
            key=f'px-{index+1:02}-'+slug(name)
            tiles=render(lambda c,i:dust(c,i,index),6,size=24)
            info=strip(key,name,f'{category} particle with six phases for drift or rotation.',
                       ['Particles',category],tiles,12,0,True)
            batch.append((info,tiles))
        specks.append(batch)
    return groups,casts,specks


# Reference boards. The plate is opaque and the usable textures above are RGBA.
navy=(10,13,31)
paper=(255,243,216)
gold=(255,207,105)
aqua=(113,244,222)
lilac=(199,170,255)
muted=(167,183,215)
border=(47,54,86)
inks=[arc,fire,mint,venom,rose,sun,ice]
FONTS={}
def glyph(size):
    if size not in FONTS:FONTS[size]=ImageFont.load_default(size=size)
    return FONTS[size]
def width(text,size):
    return round(glyph(size).getlength(text))

# Chunky capitals keep the board titles legible on a small thumbnail.
LETTERS={
'A':'0e1111111f1111','B':'1e11111e11111e','C':'0f10101010100f','D':'1e11111111111e',
'E':'1f10101e10101f','F':'1f10101e101010','G':'0f10101711110f','H':'1111111f111111',
'I':'1f04040404041f','J':'1f02020202120c','K':'11121418141211','L':'1010101010101f',
'M':'111b1515111111','N':'11191915131311','O':'0e11111111110e','P':'1e11111e101010',
'Q':'0e11111115120d','R':'1e11111e141211','S':'0f10100e01011e','T':'1f040404040404',
'U':'1111111111110e','V':'11111111110a04','W':'1111111515150a','X':'11110a040a1111',
'Y':'11110a04040404','Z':'1f01020408101f','/':'01010204081010','-':'0000001f000000',
'0':'0e11131519110e','1':'040c040404040e','2':'0e11010204081f','3':'1e01010e01011e',
'4':'02060a121f0202','5':'1f10101e01011e','6':'0e10101e11110e','7':'1f010204080808',
'8':'0e11110e11110e','9':'0e11110f01010e','+':'0004041f040400','.':'00000000000404',
}

class Board:
    top=202
    foot=81
    margin=52
    def __init__(self,w,h,title,index,blurb,metric,accent=aqua):
        h0=h+self.top+self.foot
        self.w=w;self.h=h0;self.accent=accent
        self.im=Image.new('RGB',(w,h0),navy)
        self.d=ImageDraw.Draw(self.im)
        for j in range(self.top):
            self.d.line((0,j,w-1,j),mix((23,27,55),navy,j/self.top))
        self.d.rectangle((0,0,w,6),accent)
        x=self.margin;z=w-x
        self.pixel(x,36,'SPELL FLOOD',3,accent)
        self.pixel(x+221,36,'/',3,muted)
        self.pixel(x+260,36,'VFX COLLECTION',3,muted)
        self.pixel(z-len(index)*18,36,index,3,gold)
        self.pixel(x,82,title,8,paper)
        self.txt(x,154,blurb,27,muted)
        self.txt(z,154,metric,24,accent,'rt',1)
        self.d.line((x,h0-59,z,h0-59),border,2)
        self.txt(x,h0-42,'SPELL FLOOD     /     2.4 ART STUDIES',21,muted,'lt',1)
        self.txt(z,h0-42,'ORIGINAL 2D ART      +      STRAIGHT-ALPHA PNG',21,accent,'rt')
    def pixel(self,x,y,label,n,col):
        x=round(x);y=round(y)
        for ch in label.upper():
            if ch in LETTERS:
                for row,mask in enumerate(bytes.fromhex(LETTERS[ch])):
                    for k in range(5):
                        if mask & (1<<(4-k)):
                            a=x+k*n;b=y+row*n
                            self.d.rectangle((a,b,a+n-1,b+n-1),fill=col)
            x+=6*n
    def txt(self,x,y,s,n=25,col=paper,anchor='lt',bold=0):
        # Aileron is bundled in Pillow. Font-independent pixel titles stay sharp.
        self.d.text((x,y),s,font=glyph(n),fill=col,anchor=anchor,stroke_width=bold,stroke_fill=col)
    def wrap(self,x,y,s,w,n=24,col=muted):
        line=''
        for word in s.split():
            trial=(line+' '+word).strip()
            if width(trial,n)<=w:line=trial
            else:
                self.txt(x,y,line,n,col)
                y+=n+8
                line=word
        self.txt(x,y,line,n,col)
        return y
    def card(self,x,y,w,h,accent,hot=False):
        fill=(20,24,48) if not hot else mix((18,22,45),accent,.078)
        edge=mix(border,accent,.45) if hot else border
        a=11
        self.d.polygon([(x,y+a),(x+a,y),(x+w,y),(x+w,y+h-a),(x+w-a,y+h),(x,y+h)],
                         fill=fill,outline=edge,width=2)
        self.d.line((x+5,y+25,x+5,y+13,x+13,y+5,x+25,y+5),accent,2)
    def image(self,img,cx,cy,zoom=2):
        if zoom!=1:img=img.resize((round(img.width*zoom),round(img.height*zoom)),Image.Resampling.NEAREST)
        self.im.paste(img,(round(cx-img.width/2),round(cy-img.height/2)),img)
    def save(self,slug_,title,note,tags):
        file=f'sheets/{slug_}.png'
        self.im.save(OUT/file)
        return dict(file=file,title=title,note=note,kind='sheet',tags=['Reference board']+tags,
                    width=self.w,height=self.h)

def overview(groups):
    w,h=313,295
    b=Board(6*w+96,7*h,'Spell effects','01 / 16',
            'Key poses from seven families of combat and world effects.','42 STRIPS    /    336 FRAMES')
    for j,batch in enumerate(groups):
        for k,(rec,tiles) in enumerate(batch):
            x=52+k*w;y=b.top+j*h
            accent=inks[j][3]
            b.card(x,y,w-10,h-10,accent)
            b.pixel(x+18,y+18,f'{j+1}{k+1}',2,accent)
            if rec['loop']:b.pixel(x+w-77,y+18,'LOOP',2,muted)
            b.image(tiles[rec['previewFrame']],x+(w-10)/2,y+134,2)
            b.txt(x+(w-10)/2,y+h-53,rec['title'],26,paper,'mt',1)
    return b.save('00-vfx-collection','Spell effects / All 42','Key poses from seven families of combat and world effects.',['VFX'])

def sequence(j,batch):
    group,blurb,items=SECTIONS[j]
    w,h=268,264
    accent=inks[j][3]
    b=Board(8*w+556,6*h,group,f'{2+j:02} / 16',blurb,'8 FRAMES    /    128 PX CELLS',accent)
    for k,(rec,tiles) in enumerate(batch):
        y=b.top+k*h
        b.card(52,y,438,h-10,accent)
        b.pixel(78,y+23,f'FX {j+1}{k+1}',3,accent)
        tag='LOOP' if rec['loop'] else 'ONCE'
        b.txt(465,y+24,tag+'    /    '+str(rec['fps'])+' FPS',21,muted,'rt')
        b.txt(78,y+70,rec['title'],34,paper,'lt',1)
        b.wrap(78,y+127,rec['note'],377,24,muted)
        for col,tile in enumerate(tiles):
            x=504+col*w
            hot=col==rec['previewFrame']
            b.card(x,y,w-10,h-10,accent,hot)
            b.image(tile,x+w/2-5,y+h/2-5,2)
            b.pixel(x+19,y+19,f'{col+1:02}',2,accent if hot else muted)
    return b.save(f'{j+1:02}-'+slug(group),group,blurb,[group,'VFX','Sequence'])

def hero_overview(casts):
    w=1984;h=288
    b=Board(w,5*h,'Hero magic','09 / 16',
            'Five signature skills with separate impact, cast and spirit layers.','11 STRIPS    /    182 FRAMES',lilac)
    for j,batch in enumerate(casts):
        hero,code,skill,clips,count,fps,duration,pulses,p=HERO[j]
        ink=p[3]
        y=b.top+h*j
        b.card(52,y,w-104,h-10,ink)
        b.pixel(80,y+32,hero,5,ink)
        b.txt(80,y+93,skill,38,paper,'lt',1)
        b.txt(80,y+157,f'{duration/1000:g} s   /   {fps} FPS',24,muted)
        b.txt(80,y+202,'Pulses    '+ '  /  '.join(map(str,pulses))+'  ms',21,muted)
        for k,(rec,tiles) in enumerate(batch):
            cx=680+520*k
            b.image(tiles[rec['previewFrame']],cx,y+117,2)
            b.txt(cx,y+231,rec['placement'].upper(),20,ink,'mt',1)
        if len(batch)<3:
            rec,tiles=batch[0]
            b.image(tiles[-2],1720,y+117,2)
            b.txt(1720,y+231,'LATE PHASE',20,muted,'mt',1)
    return b.save('08-hero-magic','Hero magic / All five','Skill effects follow the timing of each hero.',['Hero skills'])

def hero_sequence(j,batch):
    hero,code,skill,clips,count,fps,duration,pulses,p=HERO[j]
    ink=p[3]
    cols=10 if count>16 else 8
    w=268
    h=646
    b=Board(w*cols+96,h*len(batch),hero+' / '+skill,f'{10+j:02} / 16',
            'Skill beats at '+', '.join(map(str,pulses))+' ms over '+str(duration/1000)+' seconds.',
            f'{len(batch)} STRIPS    /    {count} FRAMES EACH    /    {fps} FPS',ink)
    for k,(rec,tiles) in enumerate(batch):
        y=b.top+k*h
        b.pixel(52,y+13,rec['placement'],4,ink)
        b.txt(512,y+13,rec['note'],26,paper)
        b.txt(b.w-55,y+13,rec['title'].split(' / ')[-1].upper(),24,muted,'rt')
        for ix,tile in enumerate(tiles):
            col=ix%cols;row=ix//cols
            x=52+col*w;ty=y+61+row*283
            ms=ix*1000/fps
            hot=any(abs(ms-pulse)<.01 for pulse in pulses)
            b.card(x,ty,w-10,271,ink,hot)
            b.image(tile,x+w/2-5,ty+124,2)
            b.pixel(x+18,ty+17,f'{ix+1:02}',2,ink if hot else muted)
            b.txt(x+w-27,ty+241,f'{ms:g} ms',18,ink if hot else muted,'rt')
            if hot:b.pixel(x+18,ty+244,'PULSE',2,ink)
    return b.save(f'{j+9:02}-'+slug(hero+' '+skill),hero+' / '+skill,
                  f'{skill} effects for the {duration/1000:g}-second skill at {fps} FPS.',
                  ['Hero skills',hero,skill,'Sequence'])

def speck_overview(specks):
    w,h=238,230
    b=Board(w*8+96,h*6,'Particle library','15 / 16',
            'Tiny animated materials for the edge of a spell.','48 STRIPS    /    24 PX CELLS',gold)
    for j,batch in enumerate(specks):
        for k,(rec,tiles) in enumerate(batch):
            x=52+k*w;y=b.top+j*h
            ink=[fire,ice,mint,rose,arc,sun][j][3]
            b.card(x,y,w-10,h-10,ink)
            b.image(tiles[0],x+w/2-5,y+103,8)
            b.pixel(x+17,y+17,f'P{1+j*8+k:02}',2,ink)
            b.txt(x+w/2-5,y+h-52,rec['title'],23,paper,'mt',1)
    return b.save('14-particle-library','Particle library / All 48','Six families of individual animated flecks and fragments.',['Particles'])

def speck_sequence(specks):
    w,h=808,107
    b=Board(w*3+96,h*16,'Particle phases','16 / 16',
            'Six phases from left to right. Offset the starting frame to vary a cloud.','12 FPS    /    6 FRAMES EACH',gold)
    for j,batch in enumerate(specks):
        ink=[fire,ice,mint,rose,arc,sun][j][3]
        for k,(rec,tiles) in enumerate(batch):
            x=52+(j//2)*w
            y=b.top+((j%2)*8+k)*h
            b.card(x,y,w-10,h-9,ink)
            b.pixel(x+26,y+21,f'P{j*8+k+1:02}',2,ink)
            b.txt(x+26,y+47,rec['title'],23,paper,'lt',1)
            for ix,frame in enumerate(tiles):
                b.image(frame,x+260+ix*95,y+50,4)
    return b.save('15-particle-phases','Particle phases','Six phases for each animated particle.',['Particles','Sequence'])

def verify_catalog(catalog):
    """Reopen each PNG and validate the metadata, usable frame area and sampling gutter."""
    assert len({r['file'] for r in catalog})==len(catalog)
    count=0
    for r in catalog:
        with Image.open(OUT/r['file']) as im:
            im.load()
            if r['kind']=='sheet':
                assert im.size==(r['width'],r['height']),r['file']
                continue
            w,h=r['frameWidth'],r['frameHeight']
            assert im.mode=='RGBA' and im.size==(r['frames']*w,h),r['file']
            assert 0<=r['previewFrame']<r['frames'],r['file']
            for f in range(r['frames']):
                a=im.crop((f*w,0,(f+1)*w,h)).getchannel('A')
                assert a.getbbox(),(r['file'],f,'empty')
                x,y,right,bottom=a.getbbox()
                assert 0<x and 0<y and right<w and bottom<h,(r['file'],f,'touches edge')
                count+=1
    print(f'Verified {len(catalog)} images with {count} nonempty animation frames.')

def publish():
    groups,casts,specks=all_art()
    boards=[overview(groups)]
    boards.extend(sequence(j,b) for j,b in enumerate(groups))
    boards.append(hero_overview(casts))
    boards.extend(hero_sequence(j,b) for j,b in enumerate(casts))
    boards.extend([speck_overview(specks),speck_sequence(specks)])
    art=[r for batch in groups+casts+specks for r,tiles in batch]
    catalog=boards+art
    verify_catalog(catalog)
    write_json('catalog.json',catalog)
    print(f"Wrote {len(boards)} boards and {len(art)} transparent strips, {sum(r['frames'] for r in art)} individual frames.")

if __name__=='__main__':publish()
