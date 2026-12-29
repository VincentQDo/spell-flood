"""Spell Flood · boss choreography.
Render the new positions from the original pixel stamps, wing geometry and
articulated parts in this folder. No game files or external images needed.
Usage: python rituals.py [output-directory]
Requires Python 3.10+, Pillow and DejaVu Sans fonts for the sheets.
"""
import json,sys
from pathlib import Path
from math import sin, cos, pi
from PIL import Image,ImageDraw,ImageFont
from paint import surface,outline,cherry,gilt
import knight as K, moth as M, dragon as W, king as A

OUT=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[2]/'atlas/bosses'
for name in ('strips','plates'): (OUT/name).mkdir(exist_ok=True,parents=True)
ink='#110d24'
FIRE=K.flame;STORM=W.bolt;ROSE=A.ghost;SUN=gilt
PURPLE=['#49126f','#832fa3','#ab48f6','#d476ff','#f1c6ff','#fffefa']
C=72
N=C*2
def spark(d,x,y,k,P):
    d.line((x-k+1,y,x+k-1,y),P[2])
    d.line((x,y-k,x,y+k),P[3])
    if k>=3:d.line((x-1,y,x+1,y),P[4]);d.line((x,y-2,x,y+2),P[4])
    d.point((x,y),P[5])
def orb(d,x,y,r,P):
    for color,n in ((P[0],r+2),(P[2],r+1),(P[3],r),(P[4],max(1,r-2)),(P[5],max(0,r-4))):
        d.ellipse((x-n,y-n,x+n,y+n),color)
    d.point((x-r//2,y-r//2),P[5])
def arc(d,x,y,r,h,start,end,P,width=3):
    a=[(x+round(cos(start+(end-start)*i/60)*r),y+round(sin(start+(end-start)*i/60)*h)) for i in range(61)]
    d.line(a,P[1],width+1)
    d.line(a[5:],P[3],width)
    d.line(a[24:],P[5],1)
    return a[-1]
def lightning(d,p,q,t,P=STORM,k=5):
    x,y=p;u,v=q
    z=max(abs(x-u),abs(y-v)) or 1
    seg=[p]
    for i in range(1,8):
        pulse=(1 if i%2 else -1)*(k*.45+k*.55*((t+2*i)%5)/4)
        seg.append((round(x+(u-x)*i/8-(v-y)*pulse/z),round(y+(v-y)*i/8+(u-x)*pulse/z)))
    seg.append(q)
    d.line(seg,P[1],3);d.line(seg,P[4])
    mid=seg[3]
    d.line((mid,(mid[0]+3,mid[1]-4),(mid[0]+5,mid[1]-3),(mid[0]+7,mid[1]-6)),P[3])
    spark(d,*q,2,P)
def part(im,size,pivot,target,angle,draw):
    """Render an articulated layer around its joint. Angles turn clockwise."""
    layer,d=surface(size);draw(d)
    dst=(int(target[0]-pivot[0]),int(target[1]-pivot[1]))
    if angle:layer=layer.rotate(-angle,center=pivot,resample=Image.Resampling.NEAREST)
    im.alpha_composite(layer,dst)
def wave(i):return i*pi/4
def taper(q):return sin((q+1)/9*pi)
def dust(d,x,y,i,power,P):
    for j in range(power):
        a=j*2.4+i*.16;r=6+j+4*sin(i+j*2.5)
        px=round(x+r*cos(a));py=round(y+r*sin(a))
        if (j+i)%4==0:spark(d,px,py,2,P)
        else:d.point((px,py),P[3+j%3])
def slash(d,p,angle,span,r,P,side=1):
    x,y=p
    def polar(deg,rad):
        q=deg*pi/180
        return (x+round(rad*sin(q)), y-round(rad*cos(q)))
    for j in range(3):
        u=[polar(angle-side*span*i/52,r-j*2-(i//18)) for i in range(53)]
        d.line(u,P[2-j//2],width=2)
        d.line(u[:35-j*5],P[4-j])
        if not j:d.line(u[:20],P[5])
    for i in range(9):
        pos=polar(angle-side*(i+1)*span/10,r+3+i%4)
        d.point(pos,P[3+i%3])
def break_apart(im,t,P,style):
    """Rasterize each procedural fragment from its local source palette."""
    out,d=surface(N)
    dest=out.load()
    if t<7:
        px=im.load()
        for y in range(N):
            for x in range(N):
                color=px[x,y]
                if not color[3]:continue
                u=(x+y//8)//5;v=(y+x//6)//4
                seed=(17*u+v*23+7*u*v+23*style)%101
                lifespan=3+seed%4
                if t>lifespan:continue
                drift=max(0,t-1)
                dx=round((x-C)*.09*drift)+round((seed%5-2)*drift)
                dy=round((y-C)*.05*drift)+round((seed%7-4)*drift)
                if t<2:dx=dy=0
                fx=x+dx;fy=y+dy
                if min(fx,fy,N-fx,N-fy)<5:continue
                if t==2 and (x+y)%9<4:dest[fx,fy]=(255,239,171,255)
                elif t==lifespan:d.point((fx,fy),P[3])
                else:dest[fx,fy]=color
    if t>0:
        for j in range(54 if t<=5 else 16):
            a=j*2.398+t*.07;r=(4+j%11*1.8+t*6)*(1 if style!=0 else .8)
            x=C+round(cos(a)*r);y=C+round(sin(a)*r*.7)+(10 if style==0 else 0)
            if j%4==0:spark(d,x,y,3 if t<7 else 1,P)
            elif style==1 and t<6:
                d.polygon(((x-2,y),(x,y-3),(x+2,y),(x,y+2)),P[2])
                d.line((x-1,y,x,y-2),P[5])
            else:d.line((x,y,x+round(cos(a)*3),y+round(sin(a)*3)),P[2+j%4])
    return out,d

def oath(clip,i):
    """Pose the sword and offhand separately around two shoulder joints."""
    im,d=surface(N)
    t=i%4
    a=wave(i);s=round(4*sin(a));bob=round(-1.5*abs(sin(a)))
    x=C-28;y=C-28+bob
    sword=4*sin(a);lift=round(2*sin(a));lean=1; shield=0; angle=0
    if clip==1:
        # Shield closes, sword lifted over the head.
        k=i/7;s=round(2-6*k);lean=round(-5*k);sword=-60*k
        lift=round(-23*k);shield=round(11*k);y+=round(3*k);angle=-12*k
    if clip==2:
        lean=[-5,-5,-3,1,4,6,5,4][i];s=[-4,-5,-4,0,3,5,4,2][i]
        sword=[-60,-66,-54,-20,18,55,87,104][i]
        lift=[-23,-24,-24,-21,-15,-7,-4,-2][i]
        shield=[11,9,7,4,1,-3,-4,-4][i];angle=[-12,-15,-12,-7,1,4,8,6][i]
        y+=round(2*cos(a))
    if clip==3:
        k=taper(i);lean=round(3*k);shield=round(12*k)
        s=-3;sword=28*k;lift=round(-5*k)
    if clip==4:
        k=(7-i)/7;s=round(2*k);lean=round(4*k)
        sword=104*k;lift=round(-2*k+7*taper(i));shield=round(-4*k)
        angle=6*k;y+=round(3*k)
    if clip==5:
        s=0;lean=-min(5,i*2);angle=-min(27,i*6)
        sword=min(i*25,130);lift=3*i;shield=-i;y+=min(9,i*3)
    # Cape on the back leg and boots, pinned to the shoulder line.
    for j in range(27):
        xx=x+3+j
        top=y+21+max(0,10-j)
        end=y+46-j%6-(j%3==0)*2
        bend=round((j/28-1)*(9+lean*2+sin(a+j/4)*6))
        d.line((xx+lean,top,xx+bend,end),cherry[0 if j>12 else 1],2)
        if j%7<2:d.line((xx+lean,top,xx+bend-1,end-2),cherry[2 if j<15 else 1])
    K.sabaton(d,x+28+s,C+11+min(0,s))
    K.sabaton(d,x+14-s,C+11+min(0,-s))
    x+=lean
    K.torso(d,x+12,y+19)
    K.pauldron(d,x+29,y+17+lift//4)
    K.gauntlet(d,x+33,y+30+lift//3)
    blade=(x+46+round(lift*.18),y+34+lift)
    d.line((x+35,y+24,blade[0]-3,blade[1]+3),K.steel[1],9)
    d.line((x+35,y+24,blade[0]-3,blade[1]+3),K.steel[3],5)
    d.line((x+35,y+22,blade[0]-3,blade[1]+1),K.steel[5])
    part(im,56,(28,28),(x+25,y+24),angle,lambda g:K.visor(g,14,8))
    K.pauldron(d,x+7+shield//2,y+17-shield//4)
    bx=x+6+shield;by=y+29-max(shield,0)//2
    K.shield(d,bx,by)
    if clip==2 and i>=3:
        slash(d,blade,sword,45+i*10,28,FIRE)
    part(im,64,(32,32),blade,sword,lambda g:K.sword(g,32,32,t))
    if clip==1:
        spark(d,bx+8,by+7,2+i//2,SUN)
        dust(d,bx+8,by+7,i,6+i,SUN)
    if clip==2:
        for j in range(7):
            z=x-10+j*3
            d.line((z,y+17+5*j,z-8-i,y+17+5*j),FIRE[j%3])
        spark(d,*blade,4,FIRE)
    if clip==3:
        # Guard break sends a spreading, thin rim of embers.
        r=10+4*i;u=bx+8;v=by+8
        for j in range(4):
            arc(d,u,v,r,r*.66,j*pi*.5+i*.18,j*pi*.5+i*.18+1.2,FIRE,2)
        spark(d,u,v,3+min(i,4),SUN)
        if i>2:
            for j in range(5):
                p=j*1.26+wave(i)*.3
                spark(d,u+round(r*cos(p)),v+round(r*.66*sin(p)),3,SUN)
    if clip==4 and i<5:
        dust(d,blade[0],blade[1],i,9-i,FIRE)
    im=outline(im)
    if clip==5:
        im,d=break_apart(im,i,FIRE,0)
        if i>=3:
            K.shield(d,C-9,C+12+(i-3))
            spark(d,C-1,C+16+i,8-i,FIRE)
    return im

def eclipse(clip,i):
    """Independent upper and lower wing clocks, with curved folded attack poses."""
    im,d=surface(N)
    a=wave(i)
    t=i%4
    bob=round(3*sin(a));attack=clip in (1,2,3)
    # The angular controls below override the old four-point animation.
    pitch=-.09+.4*sin(a)
    span=.99-.17*abs(sin(a))
    lower=.2*sin(a+.74);wide=.91+.08*cos(a)
    if clip==1:
        k=i/7
        bob=-round(6*k);pitch=.11+.79*k;span=1-.52*k
        lower=-.27*k;wide=1-.55*k
    if clip==2:
        k=[0,0,.2,.55,1,1,.96,.9][i]
        pitch=.9-1.51*k;span=.48+.87*k;lower=-.27+.34*k;wide=.45+.78*k
        bob=round(-6+13*k)
    if clip==3:
        pitch=-.19+.25*cos(a);span=1.1;lower=-.01+.26*sin(a);wide=1.15
        bob=round(-3+4*sin(a))
    if clip==4:
        k=(7-i)/7
        pitch=.03-.5*k;span=1+.26*k;lower=.25*sin(a);wide=1+.16*k
        bob=round(k*6+sin(a)*3)
    if clip==5:
        k=i/7
        pitch=.08+.63*k;span=1+.24*k;lower=-.3*k;wide=1-.24*k
        bob=round(9*k)
    half,g=surface(C,N)
    # Counterbalance the four legacy poses for an eight-key wingbeat.
    b=C-40+bob
    pre=(0,-.22,.09,.40)[t]+((-.07,-.07,.06,.16)[t] if attack else 0)
    sp=(1,.9,.9,.78)[t] if not(attack and t==3) else .74
    M.lower(g,t,b,attack,lower-(0,-.13,.10,.21)[t],wide/(1,.87,.93,1)[t])
    M.fore(g,t,b,attack,pitch-pre,span/sp)
    M.torso(g,t,b,attack);M.mask(g,t,b,attack)
    if attack:
        p=M.wing(g,pitch,span,b)[0]
        M.star(g,*p(34,15),4,'f')
        M.star(g,*p(18,35),3,'T')
    im.alpha_composite(half.transpose(Image.Transpose.FLIP_LEFT_RIGHT),(0,0))
    im.alpha_composite(half,(C,0))
    if clip==1:
        for side in (-1,1):
            r=30+3*i
            x,y=arc(d,C,C+bob,r,r*.73,side*pi*.5+i*.3,side*pi*.5+i*.3+1.92,ROSE,1)
            spark(d,x,y,4,SUN)
        spark(d,C,C+3+bob,3+i//2,ROSE)
    elif clip==2:
        for side in (-1,1):
            for j in range(6):
                if j>i+1:continue
                x=C+side*(10+j*8); y=C-19+round((i-j)*7.7+j*2)
                spark(d,x,y,2+(i+j)%3,ROSE if j>0 else SUN)
                d.point((x+side*3,y-4),SUN[4])
            if i>2:
                d.line((C+side*10,C+i*3,C+side*10,C+7+i*4),SUN[4],2)
    elif clip==3:
        for j in range(7):
            p=j*2*pi/7+a;u=C+round(50*cos(p));v=C+round(41*sin(p))
            r=2+(j+i)%3
            d.polygon([(u-r-1,v),(u,v-2*r),(u+r+1,v),(u,v+2*r)],ROSE[2] if j else SUN[3])
            spark(d,u,v,r+1,SUN if not j else ROSE)
            arc(d,C,C,50,41,p-.39,p-.14,PURPLE,1)
    elif clip==4:
        for j in range(12-i):
            u=C+round(44*cos(j*1.92+i*.14));v=C+round(25*sin(j*1.92+i*.14))+3*i
            spark(d,u,v,1+j%3,ROSE)
    im=outline(im)
    if clip==5:
        im,d=break_apart(im,i,ROSE,1)
        if i>=4:
            for j in range(6):
                u=C+round(15*cos(j*pi/3));v=C+round(8*sin(j*pi/3))+18
                spark(d,u,v,3,SUN)
            orb(d,C,C+18,10-i,ROSE)
    return im


def tempest(clip,i):
    """A flared wrist, rear talon, living tail and hinged horned head."""
    im,d=surface(N)
    a=wave(i)
    t=i//2
    b=round(3*sin(a))
    wing=round(6*cos(a))
    flare=round(4*sin(a))
    tail=round(3*sin(a+.6))
    head=round(-5*cos(a));jolt=round(2*sin(a))
    reach=round(3*sin(a-.63))
    charged=clip in (1,2,3)
    if clip==1:
        k=i/7;wing=round(-14*k);flare=round(-6*k);t=[0,0,0,1,1,1,1,1][i]
        head=-27*k;b=-round(4*k);reach=-round(6*k);jolt=-round(4*k)
        tail=round(7*k)
    if clip==2:
        k=[0,.05,.24,.67,.95,1,.96,.92][i]
        wing=round(-14+27*k);flare=round(-6+15*k);t=[1,1,1,2,2,2,3,3][i]
        b=round(-4+10*k);head=-27+50*k;reach=round(-6+13*k);jolt=round(-4+9*k)
        tail=round(7-10*k)
    if clip==3:
        k=taper(i);flare=round(k*9);wing=round(7*cos(a));reach=round(7*sin(a))
        head=round(12*cos(a));tail=round(6*cos(a))
    if clip==4:
        k=(7-i)/7;t=[3,3,3,2,2,0,0,0][i]
        wing=round(11*k+cos(a)*3);flare=round(7*k)
        head=round(21*k);b=round(5*k+2*sin(a));reach=round(6*k)
        jolt=round(4*k)
    if clip==5:
        t=3;b=i*2;wing=i*4;flare=-i;head=5*i;reach=-i
        jolt=2*i;charged=True
    # Every part is rendered on the same 144-pixel footprint.
    class Pivot:
        def __init__(self,g):
            self.g=g
        def xy(self,pts):
            if isinstance(pts[0],(tuple,list)):
                return [(x+24,y+24) for x,y in pts]
            return [z+24 for z in pts]
        def __getattr__(self,key):
            return lambda xy,*args,**kwargs:getattr(self.g,key)(self.xy(xy),*args,**kwargs)
    g=Pivot(d)
    W.membrane(g,False,t,b,charged,wing,flare)
    W.membrane(g,True,t,b,charged,wing,flare)
    W.tail(g,t,b,charged,tail)
    W.forearm(im,79+reach,65+b-reach//2,True,charged)
    W.underbelly(g,t,b)
    W.forearm(im,47-reach,64+b+reach//3,False,charged)
    # Turn the skull about the upper neck. The mouth follows that joint.
    pivot=(C+1,C-6+b+jolt)
    part(im,108,(54,54),pivot,head,lambda q:W.head(q,37,31,t,charged))
    theta=head*pi/180
    mouth=(pivot[0]+round(7*cos(theta)-6*sin(theta)),pivot[1]+round(7*sin(theta)+6*cos(theta)))
    if clip==1:
        orb(d,*mouth,2+i//2,STORM)
        for j in (-1,1):
            lightning(d,mouth,(C+j*(37-i),C-17-(i%3)*5),i+2*j,k=3+i//2)
        for j in range(i+1):
            p=C+round(44*cos(j*2.4+i*.15)),C+round(36*sin(j*2.4+i*.15))
            spark(d,*p,2+(j%2),STORM)
    if clip==2:
        x,y=mouth
        if i==0:
            orb(d,x,y,5,STORM)
        else:
            k=taper(i);aim=(min(126,x+10+5*i),min(128,y+8+5*i))
            span=int(9*k)
            d.line((mouth,aim),STORM[0],span+4)
            d.line((mouth,aim),STORM[2],span)
            d.line((mouth,aim),STORM[4],max(1,span-4))
            for s in (-1,1):
                lightning(d,mouth,(aim[0]+s*6,aim[1]-s*8),i+s,STORM,6)
            orb(d,*aim,round(6*k),STORM)
            spark(d,*aim,6+i%3,STORM)
    if clip==3:
        for s in (-1,1):
            x=C+s*(41+round(sin(a)*8));y=C-19+round(14*cos(a+s*.52))
            p=arc(d,C,C,57,49,a+(1+s)*pi/2,a+(1+s)*pi/2+1.52,STORM,2)
            lightning(d,(x,y),p,i+1)
            orb(d,x,y,2+int(taper(i)*3),STORM)
            spark(d,x,y,5,STORM)
        spark(d,*mouth,3,STORM)
    if clip==4:
        dust(d,mouth[0]+9,mouth[1]+4,i,10-i,STORM)
    im=outline(im)
    if clip==5:
        im,d=break_apart(im,i,STORM,2)
        for j in range(6-i//2):
            phi=j*2*pi/(6-i//2)
            r=46-i*4
            lightning(d,(C,C+16),(C+round(r*cos(phi)),C+16+round(r*.7*sin(phi))),i+j,k=6)
        orb(d,C,C+16,max(1,9-i),STORM)
    return im

def monarch(clip,i):
    """The king has separate levitation cycles for his hands, head and crown."""
    im,d=surface(N)
    t=i%4;a=wave(i)
    x=C+round(2*sin(a));y=C-32+round(3*cos(a))
    lift=round(2*sin(a));reach=round(2*cos(a));skew=0
    crown=round(1.6*cos(a+.75));turn=round(3*sin(a))
    if clip==1:
        k=i/7;lift=round(31*k);reach=round(12*k);skew=-round(2*k)
        y-=round(6*k);crown=-round(8*k);turn=-round(7*k)
    if clip==2:
        k=[0,0,.08,.43,.69,.96,1,.97][i]
        lift=round(31-36*k);reach=round(12-18*k);skew=round(6*sin(a))
        crown=round(-8+11*k);turn=round(-7+12*k)
        y+=round(-6+11*k)
    if clip==3:
        lift=10;reach=10;skew=round(19*sin(a));turn=round(-9*sin(a));crown=-4
    if clip==4:
        k=(7-i)/7;lift=-round(8*k);reach=-round(6*k)
        y+=round(5*k);turn=round(5*k);crown=-round(3*sin(a))
    if clip==5:
        lift=i*5;reach=i*2;skew=i;y+=i
        turn=-3*i;crown=-i
    active=clip in (1,2,3)
    A.robes(d,x,y,i)
    plate,p=surface(23,26);A.mantle(p,0,0)
    im.alpha_composite(plate.transpose(Image.Transpose.FLIP_LEFT_RIGHT),(x+6+lift//9,y+18-lift//5))
    A.mantle(d,x-27-lift//10,y+18-lift//5)
    d.ellipse((x-16,y+8,x+16,y+38),A.velvet[3],A.velvet[4])
    d.ellipse((x-13,y+9,x+14,y+37),A.velvet[1],A.velvet[2])
    def face(p):
        A.skull(p,13,13);A.eyes(p,13,13,t)
        if active:
            for s in (-1,1):
                spark(p,26+s*6,23,3,ROSE)
    part(im,48,(24,24),(x,y+28),turn,face)
    part(im,62,(31,31),(x,y+10+crown),turn*.54,lambda g:A.crown(g,15,22))
    for side in [-1,1]:
        xx=x+(29+reach)*side
        yy=y+40-lift+side*skew+round(2.6*sin(a+side*1.1))
        A.claw(d,xx-8,yy,(t+side+1)%4)
        px,py=xx,yy-6
        if clip==1:
            orb(d,px,py,4+i//2,ROSE)
            spark(d,px,py,4+i//2,ROSE)
            dust(d,px,py,i,6+i,ROSE)
        elif clip==2:
            if i<=2:
                orb(d,px,py,6,ROSE)
                lightning(d,(px,py),(x+side*(15+i),y+17),i,ROSE)
            for k in range(3):
                q=i-k
                if q<1:continue
                u=x+side*(36-q*3+k*5)
                v=C-21+q*10
                P=FIRE if k==0 else ROSE
                d.line((u,v-10,u+side*3,v),P[2],3)
                orb(d,u+side*3,v,3,P)
        elif clip==3:
            k=i*.46+(pi if side==1 else 0)
            q=arc(d,C,C,53,32,k,k+1.95,ROSE,3)
            spark(d,*q,4,SUN)
            lightning(d,(px,py),(C+side*50,C+round(17*sin(a))),i+side,ROSE)
        elif clip==4:
            dust(d,px,py,i,8-i,ROSE)
    if clip==1:
        spark(d,x,y+13+crown,3+i//2,ROSE)
    if clip==2 and i>=4:
        for j in range(i-3):
            xx=C+(j-1)*20;yy=C+46+int(3*sin(a+j))
            arc(d,xx,yy,6+j,4,0,5.4,FIRE,1)
    im=outline(im)
    if clip==5:
        im,d=break_apart(im,i,ROSE,3)
        if i>=2:
            yy=round(C-35+min(64,(i-1)**2*3))
            A.crown(d,C-15,yy)
            d.line((C,yy+5,C-2,yy+10,C+1,yy+11,C-1,yy+17),ink)
            spark(d,C+6,yy+12,9-i,ROSE)
    return im


def transition(fn,P,style,clip,i):
    im,d=surface(N)
    if clip==6:
        # The summoning iris travels from the ground to the crown.
        y=C+45-i*14
        actor=fn(0,i)
        for j in range(2):
            a=i*.35+j*pi
            q=arc(d,C,C+39,23+4*i,7+i,a,a+2.72,P,2)
            spark(d,*q,3,P)
        for j in range(12):
            a=j*2.4+i*.24
            x=C+round((37+i*2)*cos(a))
            h=round(10*sin(a))
            d.line((x,y+h,x,y+h+7),P[1])
            spark(d,x,y+h,1+j%3,P)
        pix=actor.load()
        for x in range(N):
            edge=max(0,y+round(4*sin(x*.36+i))+((x*7)%5))
            for v in range(edge):pix[x,v]=(0,0,0,0)
            for v in range(edge,edge+4):
                if pix[x,v][-1]:ImageDraw.Draw(actor).point((x,v),P[5-v+edge])
        im.alpha_composite(actor)
        for j in range(2):
            a=i*.52+j*pi
            q=arc(d,C,y,37+2*i,6,a,a+2.2,P,2)
            spark(d,*q,3,P)
        return im
    # Marks on the halo determine the boss, even at monochrome scale.
    r=round(26+30*taper(i))
    for k in range(8):
        a=wave(k)+i*.14
        q=arc(d,C,C,r,r,a,a+.66,P,2)
        x,y=q
        spark(d,x,y,3,P)
        ux,uy=cos(a+.66),sin(a+.66)
        if style==0:
            d.polygon([(x-round(uy*4),y+round(ux*4)), (x+round(ux*11),y+round(uy*11)), (x+round(uy*4),y-round(ux*4))],P[2])
            d.line((x,y,x+round(ux*11),y+round(uy*11)),P[5])
        elif style==1:
            d.ellipse((x-6,y-6,x+6,y+6),P[1],P[3])
            d.ellipse((x-3,y-5,x+5,y+3),ink)
            spark(d,x-2,y+3,3,SUN)
        elif style==2:
            lightning(d,(C+round(ux*24),C+round(uy*24)),q,k+i,P)
        else:
            d.polygon([(x-5,y),(x,y-8),(x+5,y),(x,y+8)],P[1],P[4])
            spark(d,x,y,3,SUN)
    im.alpha_composite(fn(1,i))
    for j in range(3):
        a=wave(i)+j*2*pi/3
        q=arc(d,C,C+17,36+3*i,18,a,a+1.12,P,2)
        spark(d,*q,4,P)
    return im

CAST=[
    ('Oathbreaker',oath,FIRE,'Sundering arc','Shield flare','A broad sword sweep cuts across the front rank.','The shield stores heat, then releases a circular blast.','A battered shield settles on the ground.'),
    ('Eclipse Moth',eclipse,PURPLE,'Starfall silk','Eclipse wheel','Twin curtains of scales spill from the wings.','A golden marker breaks the orbit of violet gems.','The wings scatter into bright scales.'),
    ('Thunder Wyrm',tempest,STORM,'Storm breath','Split current','The jaws open around a lightning beam.','Wingtip arcs split to strike both flanks.','The last spark hangs in the air.'),
    ('Ash King',monarch,ROSE,'Meteor rain','Crown orbit','A volley of fireballs falls between the claws.','Royal sparks race along two intersecting arcs.','The cracked crown falls into the ashes.')
]
MAP=[6,0,1,2,3,7,4,5]
MS=[
[120]*8,[80,80,80,90,90,100,120,150],[60,65,55,60,85,95,85,100],
[80,80,80,80,90,90,90,90],[65,75,85,90,90,100,110,120],[90,70,80,90,100,110,130,200],
[80,80,80,80,90,90,100,120],[100,90,85,80,80,85,90,125]
]
def slug(name):return name.lower().replace(' ','-')
def drawbook(w,h,heading,sub):
    canvas=Image.new('RGB',(w,h),'#0d1020')
    pen=ImageDraw.Draw(canvas)
    def label(x,y,t,s=23,shade='#fff3d6',mono=False):
        font=ImageFont.truetype('DejaVuSansMono-Bold.ttf' if mono else 'DejaVuSans-Bold.ttf',s)
        pen.text((x,y),t,font=font,fill=shade,anchor='lm')
    label(40,43,'SPELL FLOOD     /     ANIMATION LIBRARY     +     BOSSES',19,'#e4a973',True)
    label(38,105,heading,47)
    label(w-42-13*len(sub),105,sub,21,'#a0b6cf',True)
    pen.line((40,152,w-40,152),'#53506a',2)
    return canvas,pen,label

def card(book,pen,x,y,rgba,scale,P):
    s=N*scale
    pen.rectangle((x,y,x+s-1,y+s-1),'#1b2037')
    pen.ellipse((x+16,y+16,x+s-17,y+s-17),outline='#272d47',width=2)
    pen.line((x+8,y+8,x+17,y+8),P[3],2)
    sprite=rgba.resize((s,s),Image.Resampling.NEAREST)
    book.paste(sprite,(x,y),sprite)

def render():
    index=[]
    data={}
    def sheet(book,name,caption,note,tags):
        file='plates/'+name+'.png'
        book.save(OUT/file)
        index.append(dict(file=file,title=caption,note=note,tags=tags,kind='sheet'))
    overview,op,legend=drawbook(1640,1530,'Boss choreography','16 KEY POSES     /     04 ENCOUNTERS')
    for j,(name,fn,P,primary,secondary,n1,n2,n3) in enumerate(CAST):
        prefix=f'B{j+1:02d}-'+slug(name)
        labels=['Movement','Windup',primary,secondary,'Recovery','Defeat','Arrival','Phase change']
        notes=['Use this loop for pursuit and idle motion.','The charge builds to full power on the last frame.',n1,n2,'The attack fades as the boss returns to movement.',n3,'A rising band of light reveals the boss.','Eight rotating marks announce the next phase.']
        book,pen,label=drawbook(2760,2640,name,'64 POSES     /     144 × 144 PX     /     L → R')
        oy=180+332*j
        op.line((40,oy+310,1600,oy+310),'#353954',1)
        legend(40,oy+43,f'B{j+1:02d}     /     ENCOUNTER',17,P[3],True)
        legend(40,oy+97,name,34)
        for m,s in enumerate([primary,secondary,'Phase change']):
            legend(40,oy+159+m*33,'0'+str(m+1)+'   '+s,19,'#aec0df',True)
        for row,clip in enumerate(MAP):
            action=labels[clip]
            y=180+row*306
            label(40,y+88,f'{row+1:02d}     /     '+('LOOP' if clip==0 else 'ONCE'),18,P[3],True)
            label(40,y+136,action,33)
            label(40,y+184,f'08 FRAMES   ·   {sum(MS[clip])} MS',18,'#a0b6cf',True)
            pen.line((40,y+296,2720,y+296),'#333953',1)
            poses=[]
            strip=Image.new('RGBA',(N*8,N))
            for i in range(8):
                frame=fn(clip,i) if clip<6 else transition(fn,P,j,clip,i)
                x0,y0,x1,y1=frame.getbbox()
                if min(x0,y0,N-x1,N-y1)<1:print('BORDER',j,clip,i,frame.getbbox())
                strip.paste(frame,(i*N,0))
                poses.append(dict(x=i*N,y=0,w=N,h=N,ms=MS[clip][i]))
                card(book,pen,360+296*i,y,frame,2,P)
                selected=[(0,1),(2,[4,3,4,4][j]),(3,[5,4,5,6][j]),(7,4)]
                if (clip,i) in selected:card(overview,op,408+298*selected.index((clip,i)),oy,frame,2,P)
            file=f'strips/{prefix}-{row+1:02d}-{slug(action)}.png'
            strip.save(OUT/file)
            index.append(dict(file=file,title=name+' · '+action,note=notes[clip],tags=['boss',slug(name),slug(action)],kind='sprite',frames=8,columns=8))
            data[file]=dict(width=N,height=N,anchor=[C,C],alpha='straight',creature=name,clips={slug(action):list(range(8))},loop=clip==0,poses=poses)
        sheet(book,prefix,name+' · Pose sheet','Eight sequences run left to right in their own rows.',['boss',slug(name),'animation'])
        print('Rendered',name,flush=True)
    sheet(overview,'00-encounters','Boss choreography','Each guardian appears in motion, both attacks and a phase change.',['boss','overview'])
    index.sort(key=lambda r:r['file'])
    for file,items in [('catalog',index),('frames',data)]:
        (OUT/(file+'.json')).write_text(json.dumps(items,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
if __name__=='__main__':render()
