"""Spell Flood • Lands of the Moonwell
Original pixel art asset generator. Run with Python 3.11+, Pillow and numpy.
No input textures. All geometry is drawn in integer map pixels.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from math import sin, cos, atan2, pi, tau, hypot
import json, random
import numpy as np

OUT = Path(__file__).resolve().parents[2] / "atlas" / "world"
OUT.mkdir(parents=True,exist_ok=True)
CAT=[]
rng=random.Random(287)
pick,ri=rng.choice,rng.randint
def hexes(s):return ['#'+t for t in s.split()]
def rgb(col):return tuple(bytes.fromhex(col[1:]))
def mix(a,b,t):
    return '#%02x%02x%02x'%tuple(int(i+(j-i)*t) for i,j in zip(rgb(a),rgb(b)))
NAMES=['Thornveil Wood','Glimmerfen','Cinder Scar','Sunpetal Vale','Moonwell Crossroads']
IDS=['thornveil','glimmerfen','cinder','sunpetal','moonwell']
STONE=list(map(hexes,[
 '08131f 122237 1f3640 325454 56766b 87a98a c1d8a9 f8f3d9',
 '07122c 112542 143959 205476 377896 64aebe a0ebea f1ffff',
 '150e21 25132b 392039 552c42 7c4153 ad6270 e19280 ffdb98',
 '140d2c 211636 3d2548 573354 79496a a06982 d69a99 f0c4ab',
 '090e21 151933 232c4c 3b4468 5d678a 8292b8 babfdb e6efea'
]))
FOL=list(map(hexes,[
 '061721 0a2530 0e3c40 11544d 197754 41a755 94d95f e5f78b',
 '051936 0c2344 0b3952 155978 15808e 19bfb9 64e5dc b3ffef',
 '1b1023 2e122a 4a152b 7d242e c03b26 f35f21 ff9233 fbcd52',
 '1b0e2c 341532 571d43 81204e b32e5c e34976 fc7997 ffb49e',
 '0b142a 131f3e 1b3157 1d4a6d 217186 26949c 5cc5b0 b7ffda'
]))
MAG=list(map(hexes,[
 '081829 082637 0b4845 0b7664 00b674 23f598 7dffd4 e4ffd5',
 '08173e 10224c 12316b 174eae 1186e2 12d8ff 8dfcff edffff',
 '1e0a22 410c1d 83102d c12124 f92c12 ff7813 ffc949 fff4bd',
 '220c30 431650 8e2169 da2783 ff4b91 ff81bd ffbbd5 fff2d9',
 '171031 2a153e 493067 7a3882 ac52d4 ae8aff ebe1ff fffddd'
]))
GOLD=hexes('1d132b 3e1c32 6a3540 9d5443 d08447 f2ae56 ffd580 fff4c5')
BARK=hexes('0a1020 21152c 3b2439 5d3840 825247 ac7252 d29c6e ffda91')
GLASS=hexes('0b1037 1c1f6d 3a348e 595ee6 58a8ff 46e5eb 9dffff efffff')
def region(n):
    global z,S,F,M,B,A
    z=n;S,F,M,B=STONE[n],FOL[n],MAG[n],BARK
    A=GOLD
def canvas(w,h,bg=None):
    global img,d
    img=Image.new('RGBA',(w,h),bg or (0,0,0,0))
    d=ImageDraw.Draw(img)
    return img
def line(ps,c,w=1):
    d.line([(round(x),round(y)) for x,y in ps],c,w,joint='curve')
def poly(ps,c,o=None):
    d.polygon([(round(x),round(y)) for x,y in ps],fill=c,outline=o)
def pt(x,y,c): d.point((round(x),round(y)),fill=c)
def box(x,y,u,v,c,o=None): d.rectangle((round(x),round(y),round(u),round(v)),fill=c,outline=o)
def oval(x,y,w,h,c,o=None): d.ellipse((round(x-w),round(y-h),round(x+w),round(y+h)),fill=c,outline=o)
def rect(x,y,w,h,c,o=None): box(x,y,x+w-1,y+h-1,c,o)
def star(x,y,size=2,C=None):
    C=C or M
    line([(x-size,y),(x+size,y)],C[5])
    line([(x,y-size-1),(x,y+size+1)],C[6])
    if size>=4:oval(x,y,1,1,C[6])
    pt(x,y,C[7])
def shard(x,y,a,b,C=None,lean=0):
    C=C or M
    tip=(x+lean,y-b);base=(x-lean,y+b)
    p=[(x-a,y-1),tip,(x+a,y+1),base]
    poly(p,C[2])
    poly([p[0],tip,(x,y)],C[5]);poly([p[0],(x,y),base],C[3])
    poly([(x,y),tip,p[2]],C[4])
    line([p[0],tip,p[2]],C[6])
    line([tip,(x,y),base],C[5]);pt(*tip,C[7]);pt(x,y,C[7])
def jewel(x,y,a,b,C=None):
    C=C or M
    for t,co in [(3,S[0]),(2,A[4]),(1,S[0])]:
        poly([(x-a-t,y),(x,y-b-t),(x+a+t,y),(x,y+b+t)],co)
    shard(x,y,a,b,C)
def trace(ps,C=None,w=4):
    C=C or B
    line(ps,C[0],w+2)
    line(ps,C[2],w)
    if w>1:line([(x-1,y-1) for x,y in ps],C[4],max(1,w//2))
    for x,y in ps[1:-1]:
        line([(x-1,y-1),(x-1,y-2)],C[5])
def rock(x,y,w,h,C=None):
    C=C or S
    p=[(x-w,y-h*.45),(x-w*.53,y-h*.93),(x+w*.46,y-h),(x+w,y-h*.56),(x+w*.8,y-1),(x-w*.52,y)]
    poly(p,C[2],C[0]);poly([p[0],p[1],p[2],(x+w*.43,y-h*.65),(x-w*.21,y-h*.37)],C[4])
    poly([p[2],p[3],(x+w*.43,y-h*.65)],C[3]);line(p[:3],C[5])
    line([(x-w*.2,y-h*.39),(x-w*.5,y-2)],C[3])
    if h>8:line([(x-1,y-h),(x-3,y-h+4),(x-1,y-h+6)],C[2])
def drum(x,y,w,h,t,C=None,n=16,phase=0):
    C=C or S
    for k in range(t,-1,-1):oval(x,y-k,w,h,C[2] if k else C[1],C[0])
    top=y-t
    if t>2:
        for i in range(n//2):
            a=i*tau/n;b=(i+1)*tau/n
            p=(x+w*cos(a),top+h*sin(a));q=(x+w*cos(b),top+h*sin(b))
            poly([p,q,(q[0],q[1]+t-1),(p[0],p[1]+t-1)],C[[1,2,3,2][(i+phase)%4]])
            line([p,(p[0],p[1]+t-1)],C[1])
    oval(x,top,w,h,C[3],C[1])
    oval(x,top,w-1,h-1,None,C[5])
    for i in range(n):
        a=i*tau/n
        if w>14:line([(x+(w-2)*cos(a),top+(h-2)*sin(a)),(x+(w*.7)*cos(a),top+(h*.7)*sin(a))],C[1])
    if w>13:oval(x,top,w*.7,h*.7,C[2],C[4])
def block(x,y,r,t,C=None):
    C=C or S;h=y-t
    p=[(x-r-1,h+2),(x-r+1,h),(x+r-1,h),(x+r+1,h+2),(x+r+1,y-2),(x+r-1,y),(x-r+1,y),(x-r-1,y-2)]
    poly(p,C[3],C[0]);box(x-r,h+2,x-r+1,y-2,C[4])
    line([(x-r+1,h+1),(x+r-1,h+1)],C[5]);line([(x+r-2,h+2),(x+r-2,y-2)],C[2],2)
    if t>9:
        for i in range(t//4):
            j=ri(h+4,y-3);k=x+ri(-r+2,r-2)
            pt(k,j,C[2]);pt(k,j-1,C[4])
def pillar(x,y,w,h,C=None):
    C=C or S
    block(x,y,w+2,7,C)
    block(x,y-6,w,5,C)
    block(x,y-10,w-1,h-13,C)
    for u in range(-w+3,w-1,4):
        line([(x+u,y-h+5),(x+u,y-11)],C[2])
        line([(x+u+1,y-h+6),(x+u+1,y-12)],C[4])
    block(x,y-h+6,w+1,7,C)
    line([(x-w,y-h+3),(x+w,y-h+3)],A[5])
def twinkles(x,y,n,w,h,C=None):
    C=C or M
    for i in range(n):
        a,b=x+ri(-w,w),y+ri(-h,h)
        i%5==0 and star(a,b,ri(1,2),C) or pt(a,b,C[pick([5,6,7])])
def leaf(x,y,w,h,C=None):
    C=C or F
    l=hypot(w,h);m=(x+w*.5,y+h*.5)
    p=[(x,y),(m[0]+h*.25,m[1]-w*.25),(x+w,y+h),(m[0]-h*.21,m[1]+w*.21)]
    poly(p,C[2],C[1]);poly(p[:3],C[4])
    line([p[1],p[2]],C[6]);line([p[0],m,p[2]],C[3])
def bloom(x,y,r,C=None,ph=0):
    C=C or F
    for i in range(7):
        t=i*tau/7+ph
        u,v=cos(t),sin(t)
        e=(x+u*r,y+v*r)
        p=[(x,y),(x+(u*.42-v*.26)*r,y+(v*.42+u*.26)*r),e,(x+(u*.57+v*.29)*r,y+(v*.57-u*.29)*r)]
        poly(p,C[2+i%2]);poly([p[1],e,p[3]],C[4+i%2]);line([p[3],e],C[6])
    oval(x,y,r*.27,r*.27,A[4],A[2]);oval(x,y,r*.13,r*.13,A[7])
def bush(x,y,r,C=None):
    C=C or F
    for i in range(15):
        a=ri(-r,r);b=ri(-r*2//3,r//2);u=ri(3,max(4,r//2))
        oval(x+a*.79,y+b,u,u*.68,C[1],C[0])
    for i in range(35):
        a=ri(-r,r);b=ri(-r*2//3,r//2);u=ri(1,max(2,r//3))
        oval(x+a*.77,y+b,u,u*.63,C[2+int(b<0)+ri(0,1)])
    for i in range(r*2):
        u=x+ri(-r,r);v=y+ri(-r,r//4);c=pick([3,4,5,5,6,7])
        line([(u,v),(u+1,v-1),(u+2,v-1)],C[c])
def flare(x,y,s=1,C=None):
    C=C or M
    for j in range(4):
        w=(6-j)*s;h=(21-j*4)*s
        p=[(x,y),(x-w,y-4*s),(x-w,y-h*.72),(x-w*.4,y-h*.54),(x+1,y-h),(x+w*.5,y-h*.37),(x+w,y-h*.58),(x+w,y-5*s),(x+w*.5,y-1*s)]
        poly(p,C[3+j])
    star(x,y-6*s,2,C)
    twinkles(x,y-18*s,7,8,9,C)
def cluster(x,y,C=None,sz=1):
    C=C or F
    for i in range(10):
        u=x+ri(-7,7)*sz;h=ri(5,21)*sz;a=ri(-12,12)*sz
        leaf(u,y,a,-h,C)
def branches(x,y,sz=1,C=None):
    C=C or B
    for direction in [-1,1]:
        def tr(ps,w=6):
            trace([(x+direction*u*sz,y+t*sz) for u,t in ps],C,max(2,round(w*sz)))
        tr([(0,0),(10,-8),(20,-10),(29,-21),(32,-38),(40,-53),(39,-63)],7)
        tr([(28,-21),(29,-34),(22,-45),(23,-56)],4)
        tr([(34,-43),(44,-45),(49,-55)],3)
        tr([(23,-49),(16,-56),(12,-65)],2)
        for i in range(9):
            u=ri(26,32);v=ri(18,38)
            leaf(x+direction*u*sz,y-v*sz,direction*ri(3,9)*sz,-ri(4,11)*sz)
def base(x,y):
    drum(x,y,35,13,6)
    drum(x,y-7,26,9,4,A)
    drum(x,y-10,24,8,4)
    for dx in [-29,-23,23,29]:
        rock(x+dx,y+5,ri(3,6),ri(5,10))
    jewel(x,y,3,4)


def crescent(x,y,r,C=None):
    C=C or A
    # Radiating brass horns
    for side in [-1,1]:
        p=[(0,.78),(.44,.74),(.81,.44),(1,.03),(.95,-.44),(.57,-.89),(.67,-.51),(.65,-.09),(.39,.28),(0,.36)]
        q=[(x+u*r*side,y+t*r) for u,t in p]
        poly(q,C[3],C[0]);line(q[:6],C[6],2);line(q[5:],C[5],2)
        for k in range(5):
            t=(k+1)*.28
            dx,dy=cos(t)*r*.84*side,sin(t)*r*.63
            pt(x+dx,y+dy,C[7]);pt(x+dx,y+dy+1,C[2])
def flame_crystal(x,y,r,C=None):
    C=C or M
    oval(x,y,r+7,r+7,None,A[4])
    for j in range(8):
        t=tau*j/8
        shard(x+cos(t)*(r+7),y+sin(t)*(r+7),1,2,A)
    shard(x,y,r*.67,r,C)
    line([(x-r*.38,y-r*.15),(x,y-r*.68),(x+r*.27,y-r*.39)],C[7])
    star(x,y,3,C)
def shrine(x,y):
    base(x,y)
    if z==0:
        branches(x,y-9,.82)
        for sign in (1,-1):
            for a,b,r in [(29,54,8),(20,47,6),(35,38,5),(14,18,6)]:
                bush(x+sign*a,y-b,r)
            trace([(x+sign*22,y+2),(x+sign*6,y-13),(x-sign*4,y-25),(x-sign*13,y-30)],B,5)
            trace([(x+sign*10,y-24),(x+sign*24,y-41),(x+sign*24,y-56)],F,3)
        flame_crystal(x,y-46,13)
        for i in range(3):leaf(x+ri(-9,9),y-11,ri(-13,13),-ri(6,16))
    elif z==1:
        for k in (-1,1):
            for j in range(3):
                dx=k*(13+6*j)
                shard(x+dx,y-32,(7-j),25-4*j,GLASS,3*k)
                line([(x+dx,y-15),(x+dx-3*k,y-28)],M[6])
            shard(x+k*18,y-67,4,7,GLASS,2*k)
        for j in range(3):
            oval(x,y-22-12*j,20-j*3,4,None,M[4])
        shard(x,y-49,12,34)
        jewel(x,y-47,5,10,GLASS)
        star(x,y-80,3)
    elif z==2:
        for side in [-1,1]:
            u=x+side*21
            pillar(u,y-7,7,38)
            trace([(u,y-24),(u+9*side,y-42),(u+7*side,y-61),(u+3*side,y-66)],S,7)
            flare(u,y-49,.72)
            poly([(x,y-21),(u,y-37),(u-3*side,y-18),(x,y-12)],A[4],A[1])
            line([(u,y-35),(x,y-19)],A[7],2)
        block(x,y-11,11,15,S)
        flare(x,y-23,2.1)
        jewel(x,y-29,7,9)
        star(x,y-57,4)
    elif z==3:
        trace([(x,y-12),(x+4,y-27),(x-2,y-36),(x,y-52)],F,5)
        for side in [-1,1]:
            for k in range(3):
                leaf(x,y-16-k*4,side*(29-k*4),-8-7*k,FOL[0])
                trace([(x+12*side,y-10),(x+24*side,y-20),(x+26*side,y-37)],FOL[0],2)
                bloom(x+side*27,y-36,6,M)
            trace([(x+side*8,y-14),(x+side*20,y-27),(x+side*21,y-48),(x+side*13,y-64)],A,2)
        bloom(x,y-53,27,F)
        bloom(x,y-52,18,M,.32)
        jewel(x,y-52,5,6,A)
        star(x,y-53,3,A)
    else:
        for side in [-1,1]:
            pillar(x+side*22,y-7,6,25)
            jewel(x+side*22,y-37,3,6,MAG[1])
        for j in range(4):
            poly([(x-8+5*j,y-11),(x-8+5*j,y-35),(x-4+5*j,y-34),(x-4+5*j,y-10)],M[j+2])
        crescent(x,y-43,28,A)
        flame_crystal(x,y-55,12)
        for j in range(4):
            a=j*pi/2+pi/4
            jewel(x+cos(a)*30,y-45+sin(a)*30,2,4,MAG[j])
        star(x,y-73,3,A)
    twinkles(x,y-40,21,39,41)
def tile_roof(x,y,w,h):
    peak=y-h
    for sign in [-1,1]:
        for a,b in [(0,0),(3,-4)]:
            line([(x+sign*w,y-7),(x+sign*w,y+5)],A[4],2)
        for j in range(6):
            u=(j+1)/6
            k=w*u
            end=peak+u*h-u*u*7
            corner=(x+sign*k,end)
            p=[(x,peak),(x+sign*k*.65,end-1),(x+sign*k,end-6),(x+sign*k*.88,end),(x,end+4)]
            if j==5: poly(p,F[2],S[0])
        for j in range(15):
            u=j/14;k=u*w
            p=[(x,peak),(x+sign*k*.62,peak+h*.67),(x+sign*k,y-3-7*u*u)]
            line(p,F[2+int(j%2)],3);line(p,F[4],1)
        line([(x,peak),(x+sign*w*.62,peak+h*.67),(x+sign*w,y-11),(x+sign*(w+2),y-18)],A[5],2)
        line([(x,y-1),(x+sign*w*.6,y-5),(x+sign*w,y-11)],A[6],2)
        line([(x,y+1),(x+sign*w*.6,y-3),(x+sign*w,y-9)],A[2],2)
    shard(x,peak-1,2,6,A)
def giant(x,y):
    if z==0:
        # Great hollow tree with a living inner doorway
        for sign in [-1,1]:
            for j in range(9):
                h=ri(25,88); end=ri(25,55)
                trace([(x+sign*end,y+ri(-5,8)),(x+sign*22,y-18),(x+sign*ri(10,24),y-h//2),(x+sign*ri(2,23),y-h),(x+sign*ri(28,54),y-ri(83,98))],B,8)
        oval(x,y-29,19,30,B[1],B[0])
        for r in range(15):
            oval(x,y-20,15-r,23-r,mix(F[1],M[5],r/15))
        for sign in [-1,1]:
            for j in range(3):
                trace([(x+sign*ri(20,39),y+2),(x+sign*(15+j*4),y-23),(x+sign*(15+j*2),y-37),(x-sign*10,y-61)],B,4)
            for i in range(6):
                u=x+sign*ri(27,54);v=y-ri(66,85)
                n=ri(13,38)
                line([(u,v),(u,v+n)],F[3])
                shard(u,v+n,1,3,M)
        for j in range(19):
            u=ri(-45,45);v=y-100+int(u*u/100)+ri(-5,11)
            bush(x+u,v,ri(10,18))
        for j in range(5):
            bush(x+ri(-39,39),y-ri(95,109),13)
        trace([(x-8,y-70),(x,y-51),(x+5,y-70)],A,2)
        jewel(x,y-53,5,8,M)
        block(x,y+4,16,6);block(x,y+8,21,6)
    elif z==1:
        # Plunge pool beneath a floating glacier
        for i in range(18):
            u=ri(-46,46)
            shard(x+u,y-49,ri(8,16),ri(20,47)-abs(u)//4,GLASS,ri(-6,6))
        for i in range(8):rock(x+ri(-36,36),y-ri(44,62),ri(8,19),ri(14,23))
        for i in range(11):
            u=ri(-39,39);rock(x+u,y-ri(68,79),ri(9,15),ri(13,24))
        for j in range(20):
            u=x+ri(-27,27);oval(u,y,ri(6,15),ri(2,7),F[ri(1,3)],F[4])
        for i in range(5):
            a=ri(-32,33)
            for j in range(8):
                top=y-68-ri(0,4)
                line([(x+a+j,top),(x+a+j+1,y-10)],GLASS[ri(2,5)])
                u=ri(1,49)
                line([(x+a+j,top+u),(x+a+j,top+u+ri(6,20))],GLASS[ri(5,6)])
            oval(x+a+3,y-5,8,3,GLASS[5],GLASS[6])
        for sign in [-1,1]:
            for j in range(4):
                u=x+sign*ri(23,47);v=y-ri(6,27)
                shard(u,v,ri(4,11),ri(8,19),GLASS,sign*ri(0,4))
        for j in range(4):
            shard(x+(j-2)*9,y-95,5,ri(8,16),M,ri(-2,2))
        oval(x,y-6,36,12,None,F[6])
        twinkles(x,y-14,28,45,17)
    elif z==2:
        # Split furnace, a horned basalt mask over molten bellows
        for i in range(20):
            u=ri(-38,38);rock(x+u,y+ri(-10,5),ri(9,19),ri(21,74)-abs(u)//3)
        for sign in [-1,1]:
            u=x+sign*33
            pillar(u,y,10,57)
            flare(u,y-56,1.1)
        for j in range(3):flare(x+ri(-8,8),y-8,ri(2,3))
        for s in [-1,1]:
            def horn(points,c):poly([(x+s*u,y-t) for u,t in points],c,S[0])
            horn([(7,65),(28,85),(42,89),(51,112),(52,80),(32,54)],A[4])
            line([(x+26*s,y-80),(x+42*s,y-89),(x+51*s,y-109)],A[6],2)
            line([(x+41*s,y-82),(x+46*s,y-83),(x+48*s,y-93)],A[3],2)
            horn([(18,63),(37,80),(49,89),(42,63),(29,47)],S[2])
            horn([(0,29),(16,31),(30,60),(25,77),(10,85),(0,83)],S[3])
            horn([(6,51),(27,64),(20,48),(10,46)],M[5])
            line([(x+s*10,y-51),(x+s*21,y-57)],M[7],2)
            horn([(0,78),(28,69),(24,63),(3,55)],S[4])
            line([(x,y-71),(x+s*25,y-64)],A[5],2)
            for i in range(3):
                horn([(4+i*6,36+i*2),(9+i*6,38+i*2),(4+i*6,24+i*2)],A[5])
        jewel(x,y-74,6,12)
        shard(x,y-47,4,9,A)
        line([(x-6,y-1),(x+1,y-8),(x-4,y-14),(x,y-24)],M[4],6)
        line([(x-6,y-1),(x+1,y-8),(x-4,y-14),(x,y-24)],M[6],2)
        twinkles(x,y-32,36,33,30)
    elif z==3:
        # Lantern pavilion, double eaves
        block(x,y+3,41,9)
        block(x,y-5,36,7)
        for i in range(7):
            block(x+9*(i-3),y-12,4,37,B)
        for i in range(-2,3):
            u=x+11*i
            box(u-4,y-38,u+4,y-15,A[5],M[2])
            line([(u,y-37),(u,y-16)],M[2])
            for j in range(3):line([(u-4,y-22-5*j),(u+4,y-22-5*j)],M[3])
        for sign in [-1,1]:
            pillar(x+sign*30,y-11,4,41,B)
            pillar(x+sign*16,y-48,4,25,B)
            for j in range(4):bush(x+sign*ri(31,46),y-ri(0,27),ri(7,13))
        block(x,y-51,16,17,F)
        tile_roof(x,y-43,50,33)
        tile_roof(x,y-66,33,33)
        for s in [-1,1]:
            for k in range(3):
                u=x+s*(37+k*4);v=y-34-k*2
                line([(u,v-14),(u,v+8)],A[5])
                oval(u,v,3,5,M[4],M[1]);line([(u,v-3),(u,v+3)],A[6])
        jewel(x,y-45,4,6,M)
        block(x,y+3,14,5);block(x,y+7,17,5)
    else:
        # Lunar transit gate
        drum(x,y,47,11,7)
        for k in range(4):
            r=45-k*3
            oval(x,y-55,r,r,None,[S[0],S[4],A[4],S[4]][k])
        for i in range(24):
            u,v=cos(i*tau/24),sin(i*tau/24)
            line([(x+47*u,y-55+47*v),(x+38*u,y-55+38*v)],A[5],2)
            if i%3==0:jewel(x+42*u,y-55+42*v,3,4,MAG[i//3%5])
        for s in [-1,1]:
            pillar(x+35*s,y-6,7,45)
            shard(x+35*s,y-57,6,15)
        oval(x,y-55,29,29,None,M[4])
        oval(x,y-55,32,12,None,A[5])
        oval(x,y-55,12,32,None,A[5])
        for k in range(8):
            a=(k+.6)*tau/8;star(x+30*cos(a),y-55+30*sin(a),2)
        for i in range(12):
            a=tau*i/12
            line([(x+cos(a)*16,y-55+sin(a)*16),(x+cos(a)*25,y-55+sin(a)*25)],A[4])
        flame_crystal(x,y-55,13)
        star(x,y-55,6,A)
        jewel(x,y-102,5,9,M)
        twinkles(x,y-53,27,27,37)


def event(x,y):
    drum(x,y,21,8,5)
    if z==0:
        # breakable thorn pod
        for j in range(3):
            t=ri(-10,10);leaf(x+t,y-6,t*2,-ri(11,22))
        oval(x,y-25,13,17,F[3],A[2])
        shard(x,y-26,10,14)
        bloom(x,y-27,7,GOLD)
        for s in [-1,1]:
            trace([(x+s*12,y-3),(x-s*15,y-26),(x-s*9,y-42),(x-s*16,y-47)],B,4)
            trace([(x+s*21,y-4),(x+s*18,y-16),(x+s*8,y-22)],F,3)
            for k in range(3):leaf(x+s*14,y-20-k*6,s*8,-5)
    elif z==1:
        # twin induction tines
        for s in [-1,1]:
            pillar(x+s*13,y-6,4,27)
            shard(x+s*13,y-38,4,12,GLASS,2*s)
            jewel(x+s*13,y-39,3,4)
        for i in range(3):
            p=[(x-10,y-38),(x-3,y-44+i*6),(x+4,y-40+i*6),(x+11,y-38)]
            line(p,M[4],3);line(p,M[7])
        shard(x,y-17,3,8,GLASS)
    elif z==2:
        # meteor forge
        drum(x,y-6,16,6,6,A)
        block(x,y-9,9,13)
        poly([(x-23,y-26),(x+23,y-26),(x+14,y-19),(x+4,y-17),(x-9,y-17),(x-19,y-18)],S[2],S[0])
        line([(x-19,y-25),(x+21,y-25)],S[6],2)
        for s in [-1,1]:line([(x+s*8,y-25),(x+s*4,y-16),(x+s*4,y-11)],M[4],2)
        trace([(x-1,y-26),(x+8,y-48)],A,3)
        poly([(x-9,y-54),(x+2,y-54),(x+20,y-45),(x+21,y-39),(x+15,y-35),(x-6,y-46)],S[4],S[0])
        line([(x-5,y-53),(x+18,y-43)],A[6],2)
        jewel(x+6,y-45,3,4,M)
    elif z==3:
        # cocoon cradle suspended on silk
        for s in [-1,1]:
            trace([(x+10*s,y-5),(x+19*s,y-20),(x+12*s,y-37),(x+15*s,y-45)],A,4)
            bloom(x+16*s,y-42,7,M)
            line([(x+14*s,y-41),(x,y-34)],M[7])
            leaf(x+11*s,y-6,s*13,-8)
        oval(x,y-24,8,13,F[3],A[6])
        for i in range(5):line([(x-6,y-32+i*4),(x+6,y-34+i*4)],M[5])
        star(x,y-23,4,M)
    else:
        # rising celestial crown
        for yoff in [11,17]:oval(x,y-yoff,15,4,None,M[4])
        p=[(-18,-41),(-9,-33),(-6,-42),(0,-49),(6,-42),(9,-33),(18,-41),(12,-22),(0,-19),(-12,-22)]
        poly([(x+u,y+t) for u,t in p],A[4],A[1])
        line([(x-11,y-23),(x,y-20),(x+11,y-23)],A[6])
        line([(x-10,y-29),(x,y-26),(x+10,y-29)],A[2],2)
        jewel(x,y-31,4,7,M)
        for s in [-1,1]:shard(x+14*s,y-42,2,5,A,2*s)
    twinkles(x,y-26,11,25,22)
def beacon(x,y):
    if z==0:
        trace([(x-6,y),(x+6,y-13),(x-2,y-25),(x-2,y-40),(x+4,y-43)],B,6)
        trace([(x-4,y-29),(x+12,y-32),(x+15,y-27)],B,3)
        leaf(x-3,y-30,-12,-7);leaf(x-3,y-31,-7,-14)
        line([(x+14,y-28),(x+14,y-19)],A[4])
        jewel(x+14,y-14,3,6)
        cluster(x-3,y,F,.65)
    elif z==1:
        drum(x,y,12,5,4)
        block(x,y-3,4,16)
        for k in range(3):oval(x,y-13-4*k,8,3,None,A[4])
        shard(x,y-23,6,16,GLASS)
        star(x,y-35,3)
    elif z==2:
        pillar(x,y,6,26)
        drum(x,y-22,11,4,4,A)
        flare(x,y-26,1.1)
    elif z==3:
        trace([(x-4,y),(x-4,y-32),(x,y-38),(x+8,y-38)],B,3)
        line([(x+6,y-37),(x+6,y-10)],A[6])
        oval(x+6,y-23,7,10,F[4],A[0])
        oval(x+6,y-23,5,8,M[5]);oval(x+6,y-23,3,6,A[6])
        for j in (-1,1):
            line([(x+1,y-23+j*6),(x+11,y-23+j*6)],A[1])
            leaf(x-5,y-10,-6+j*6,-8)
        for j in range(3):line([(x+5+j,y-13),(x+5+j,y-6-j)],F[4])
    else:
        pillar(x,y,5,27)
        crescent(x,y-32,10)
        shard(x,y-35,3,6)
        star(x,y-36,2)
def canopy(x,y):
    if z==1:
        for k,h in enumerate((18,28,54,37,25)):
            l=(k-2)*2
            shard(x+l*4,y-h*.48,8,h*.52,GLASS,l)
        rock(x+9,y+2,9,7);rock(x-7,y,12,8)
        for j in range(5):
            u=x+ri(-11,11);shard(u,y-ri(3,7),2,ri(3,10),M,ri(-3,3))
    elif z==2:
        for k in [-1,1]:
            trace([(x+k*11,y),(x,y-11),(x-k*13,y-29),(x-k*12,y-46),(x-k*21,y-59)],S,6)
            trace([(x+k*13,y-30),(x+k*23,y-43),(x+k*19,y-48)],S,3)
            trace([(x,y-10),(x+k*3,y-21),(x+k*5,y-38),(x+k*3,y-47)],S,6)
            line([(x,y-10),(x-k*9,y-28),(x-k*7,y-36)],M[4])
            for j in range(3):rock(x+k*ri(3,14),y+ri(0,2),ri(6,13),ri(5,12))
        twinkles(x,y-39,11,21,15)
    elif z==4:
        trace([(x,y-1),(x,y-61)],B,6)
        for k in range(5):
            w=25-k*4;t=y-9-k*9
            for i in [-1,1]:
                p=[(x,t-25),(x+i*w*.5,t-11),(x+i*w,t-6),(x+i*w*.76,t-2),(x+i*w*.2,t+4),(x,t+5)]
                poly(p,F[2+int(i<0)],F[0])
                line(p[:3],F[5])
                for j in range(18):
                    u=ri(0,w);hh=t-14+u*.42+ri(-4,3)
                    line([(x+i*u*.7,hh-2),(x+i*u,hh+1)],F[ri(2,5)])
        star(x,y-66,1,F)
    else:
        trace([(x-14,y),(x,y-10),(x+3,y-29),(x-1,y-47)],B,8)
        trace([(x+16,y),(x,y-17),(x-9,y-26),(x-19,y-39)],B,5)
        trace([(x,y-18),(x+16,y-32),(x+20,y-44)],B,4)
        for u,v,r in [(-17,35,12),(15,33,12),(1,44,17),(20,49,10),(-14,47,13),(0,59,13)]:
            bush(x+u,y-v,r)
        if z==3:
            for j in range(9):bloom(x+ri(-21,21),y-ri(36,62),ri(2,5),M)
        else:
            for j in [-1,1]:leaf(x+j*5,y-12,11*j,-8)
        cluster(x,y,FOL[0],.52)
def cairn(x,y):
    if z==0:
        trace([(x-26,y-3),(x-17,y-7),(x-4,y-4),(x+17,y-12),(x+27,y-8)],B,6)
        for j in range(10):
            u=x-25+5*j
            poly([(u-4,y-8),(u+2,y-8),(u+3,y-17-ri(1,5))],F[3])
            line([(u-4,y-8),(u+3,y-17)],F[6])
        bush(x-18,y-8,7)
    elif z==1:
        for j in range(3):
            u=x+(j-1)*15
            oval(u,y-2,14,4,F[3],F[2])
            leaf(u,y-4,ri(-13,13),-ri(4,12),F)
            bloom(u,y-7,7,M)
    elif z==2:
        for j in range(4):
            u=x+ri(-15,15);rock(u,y,ri(5,12),ri(15,21))
        for j in range(2):
            u=x+ri(-10,8)
            line([(u-5,y-16),(u+3,y-10),(u-1,y-6),(u+6,y-1)],M[4],2)
            star(u-1,y-6)
        flare(x,y-14,.56)
    elif z==3:
        for j in range(9):
            u=x+ri(-20,20);h=ri(7,21)
            line([(u,y-2),(u+2,y-h)],FOL[0][5])
            leaf(u,y,pick([-9,7]),-10,FOL[0])
            bloom(u+2,y-h,ri(4,8),pick([M,F,A]))
    else:
        for k in range(4):
            block(x-20+k*12,y,6,ri(10,19))
        line([(x-25,y-2),(x+21,y-2)],A[5])
        for k in range(4):shard(x-20+k*12,y-8,2,4,MAG[k])
def sprig(x,y):
    if z in (0,1):
        for dx,h in [(-8,10),(4,18),(13,8)]:
            u=x+dx
            line([(u,y),(u,y-h)],F[5],2)
            oval(u,y-h,6,4,F[3],F[0])
            line([(u-5,y-h),(u-2,y-h-3),(u+3,y-h-3)],M[5])
            for k in range(3):pt(u+ri(-3,3),y-h+ri(-2,1),M[7])
        cluster(x-4,y,F,.53)
    elif z==2:
        for j in range(7):
            u=x+ri(-9,9)
            shard(u,y-6,3,ri(4,11),M,ri(-5,5))
        rock(x,y+1,7,5)
    elif z==3:
        cluster(x,y,FOL[0],.82)
        bloom(x,y-15,8,M)
        bloom(x+9,y-7,5,F)
    else:
        for j in (-1,1):leaf(x,y,j*13,-12,F)
        trace([(x,y),(x+1,y-12),(x-3,y-17)],F,2)
        star(x-3,y-17,4,M)
def chest(x,y):
    box(x-14,y-15,x+14,y,B[2],S[0])
    for j in range(3):line([(x-12,y-2-j*4),(x+12,y-2-j*4)],B[4],2)
    poly([(x-14,y-10),(x-14,y-18),(x-9,y-23),(x+9,y-23),(x+14,y-19),(x+14,y-10)],F[3],S[0])
    line([(x-13,y-18),(x-9,y-21),(x+10,y-21),(x+13,y-18)],F[5])
    for i in [-1,1]:
        u=x+10*i
        line([(u,y-1),(u,y-18),(u-2*i,y-21)],A[1],5)
        line([(u,y-1),(u,y-18),(u-2*i,y-21)],A[5],3)
    line([(x-13,y-10),(x+13,y-10)],A[2],3)
    line([(x-13,y-11),(x+13,y-11)],A[6])
    jewel(x,y-11,3,4,M)
    if z==0 or z==3:
        for s in [-1,1]:leaf(x+13*s,y-1,s*7,-11,FOL[0])
        if z==3:bloom(x+13,y-18,6,M)
    if z==4:crescent(x,y-24,6)
    if z==1:
        for s in [-1,1]:shard(x+s*15,y-8,3,9,M,s*3)
    if z==2:
        for s in [-1,1]:flare(x+s*15,y-4,.5)
def sentinel(x,y):
    if z==0:
        branches(x,y-2,.49)
        block(x,y,7,24,B)
        leaf(x,y-13,-14,-13)
        leaf(x,y-13,11,-18)
        jewel(x,y-12,3,4)
    elif z==1:
        for j in range(3):
            u=x+(j-1)*10;t=y-10-12*(j==1)
            block(u,y-1,4,y-t,S)
            shard(u,t-5,5,10,GLASS)
        for r in (15,12):oval(x,y-18,r,4,None,M[6])
    elif z==2:
        pillar(x,y,7,29)
        for j in (-1,1):
            trace([(x+10*j,y-12),(x+12*j,y-25),(x+17*j,y-35)],A,3)
        jewel(x,y-29,5,7,M)
    elif z==3:
        trace([(x,y),(x,y-42)],A,3)
        for j in range(8):
            u,v=cos(j*pi/4),sin(j*pi/4)
            leaf(x,y-30,u*18,v*18,F)
        jewel(x,y-30,5,5)
    else:
        drum(x,y,16,6,4)
        block(x,y-6,8,26)
        crescent(x,y-37,13)
        shard(x,y-38,3,6)
        jewel(x,y-19,2,4,A)
def flag(x,y):
    trace([(x-2,y),(x-2,y-48)],A,3)
    trace([(x-9,y-40),(x+15,y-40)],A,2)
    p=[(x,y-39),(x+15,y-39),(x+15,y-13),(x+8,y-7),(x,y-14)]
    poly(p,F[3],A[4])
    line([(x+2,y-38),(x+2,y-16),(x+8,y-10),(x+13,y-15),(x+13,y-38)],F[6])
    jewel(x+8,y-26,2,4,M)
    shard(x-2,y-48,2,5,A)
    rock(x-4,y+1,5,4)
    cluster(x+4,y,F,.43)

# width, height, anchor below baseline and illustrator
OBJECTS=[
 (96,112,15,shrine),(144,160,23,giant),(80,80,14,event),(48,80,10,beacon),
 (80,96,10,canopy),(72,64,9,cairn),(48,48,9,sprig),(56,56,8,chest),
 (72,72,11,sentinel),(56,72,9,flag)]
NATIVE=[
 ('Verdant oath','Hollowheart','Thorn pod','Vine lamp','Oldwood','Briar line','Glowcaps','Root cache','Antler seal','Forester pennant'),
 ('Prism spring','Skyfall glacier','Storm tines','Pulse spire','Blue quartz','Floating lotuses','Tidecaps','Icebound cache','Flood gauge','Sapphire pennant'),
 ('Caldera altar','Furnace maw','Meteor forge','Coal brazier','Scorchwood','Hot fissure','Cinder buds','Molten cache','Vault keystone','Smith pennant'),
 ('Petal throne','Silk pavilion','Silk cradle','Rose lantern','Sunblush','Wild flowers','Twilight bud','Silken cache','Petal wheel','Bloom pennant'),
 ('Vesper well','Lunar transit','Fallen crown','Gilded beacon','Dusk pine','Four seals','Starsprout','Moon cache','Crescent sundial','Lunar pennant')]
NOTES=['Anchor the shrine at its base and keep the approach lane clear.',
    'Place this large landmark along the far edge of a shrine clearing.',
    'A world event focal point with space for a floating interaction cue.',
    'Pair these lights to signal a route into the clearing.',
    'Group along the boundary to frame the terrain.',
    'Use low silhouettes to break up open spaces without covering the hero.',
    'Scatter this small plant in quiet spaces around the field.',
    'A proposed optional encounter reward container.',
    'This marker can identify an approaching guardian patrol.',
    'Show the local faction at a crossing or on the map.']
ROLES=['Shrine','Landmark','World event','Lamp','Boundary','Ground prop','Flora','Cache','Guardian','Banner']
def build(i):
    w,h,bot,paint=OBJECTS[i]
    cx,cy=w//2,h-bot
    rng.seed(412+z*750+i*5000)
    obj=canvas(w,h)
    paint(cx,cy)
    l,t,r,b=obj.getbbox()
    assert 0<l<r<w and 0<t<b<h, (NATIVE[z][i],obj.getbbox())
    return obj,cx,cy


# All tiles are periodic at exactly 64 map pixels. Trigonometric height,
# moisture and grain fields have an integer number of cycles per tile.
TAU=tau
def field(x,y,j,phase):
    return (np.sin(TAU*(x*2+y)/j+phase)*.27+np.cos(TAU*(x-y*2)/j)*.24+
            np.sin(TAU*(x*5-y)/j+.4)*.18+np.cos(TAU*(x*2+y*6)/j-phase)*.12+
            np.cos(TAU*(x*11+y*3)/j)*.09+np.sin(TAU*(x*2-y*17)/j)*.08)
def material(n,x,y,kind=0,j=64):
    st,fl,ma=STONE[n],FOL[n],MAG[n]
    base=['#153332','#103449','#351a2b','#3d2237','#1d2944'][n]
    x=x%j;y=y%j
    f=field(x,y,j,2+n)
    a=np.sin((x*123+y*73+x*y*17+3)*4.7)*.09
    if kind==0:
        g=(1+(f+a)*1.5)*.5
        palette=[mix(base,fl[k],m) for k,m in [(1,.45),(1,.2),(2,.25),(2,.5),(3,.4),(3,.58),(4,.38)]]
        off=((y%6==2)&(f>.2)&(x%7<3))
        return np.asarray(list(map(rgb,palette)))[np.clip((g*6+off).astype(int),0,6)]
    if kind==1:
        w=16;h=8
        row=(y//h)
        col=((x+row%2*w//2)//w)
        u=(x+row%2*w//2)%w;v=y%h
        ht=(col*7+row*13+row*col)%3
        cl=(u==0)|(v==0)|((u==1)&(v==1))
        rim=((v==1)|(u==1))&~cl
        pal=[mix(base,st[k],m) for k,m in [(1,.8),(2,.52),(3,.46),(3,.67),(3,.98),(4,.62),(4,.85)]]
        layer=np.clip(2+ht+rim*2+(f>.53)-(f<-.48).astype(int),0,6)
        return np.asarray(list(map(rgb,pal)))[np.where(cl,0,layer)]
    g=field(x,y*2,j,n+1.8)
    k=n if n in [1,2] else 1
    pal=[mix(st[0],MAG[k][a],b) for a,b in [(1,.7),(2,.4),(2,.62),(2,.9),(3,.57),(3,.83),(4,.74),(5,.87),(6,.83)]]
    if n==2:pal=ma+[A[7]]
    ripples=((g>.33)&(y%6==1)&(x%12<8))
    layer=np.clip(np.floor(2.2+2*f+2*g+1*ripples).astype(int),0,7)
    if n==2:layer=np.where(layer>1,layer+1,layer)
    return np.asarray(list(map(rgb,pal)))[layer]
def rgb_canvas(a):
    global img,d
    img=Image.fromarray(np.asarray(np.clip(a,0,255),dtype=np.uint8)).convert('RGBA')
    d=ImageDraw.Draw(img)
    return img
def glow(img,x,y,r,col,amp=.4,yr=None):
    yr=yr or r
    w,h=img.size
    col=np.array(rgb(col))
    u=max(0,int(x-r));v=max(0,int(y-yr))
    right=min(w,int(x+r+1));bottom=min(h,int(y+yr+1))
    if right<=u or bottom<=v:return
    # An additive radial falloff gives a bright center without fogging the scene.
    Y,X=np.ogrid[v:bottom,u:right]
    alpha=np.maximum(0,1-np.sqrt(((X-x)/r)**2+((Y-y)/yr)**2))**2
    a=np.array(img,dtype=np.float32)[v:bottom,u:right,:3]
    block=np.minimum(255,a+alpha[:,:,None]*amp*col).astype('uint8')
    img.paste(Image.fromarray(block),(u,v))
def pathdist(x,y,ps):
    dist=None
    for (ax,ay),(bx,by) in zip(ps,ps[1:]):
        dx,dy=bx-ax,by-ay
        proj=np.clip(((x-ax)*dx+(y-ay)*dy)/max(.01,dx*dx+dy*dy),0,1)
        d=(x-(ax+proj*dx))**2+(y-(ay+proj*dy))**2
        dist=np.minimum(dist,d) if dist is not None else d
    return np.sqrt(dist)
def terrain(w,h,cx,cy):
    y,x=np.mgrid[:h,:w]
    n=field(x,y,183,2*z)*12+field(x,y,45,2*z)*3
    detail=field(x,y,37,3+z)
    s=material(z,x,y,0,j=192)
    stone=material(z,x,y,1,j=192)
    water=material(z,x,y,2,j=128)
    px,py=[(82,133),(72,114),(358,123),(353,121),(220,124)][z]
    paths=[[(cx,cy),(px,py-7)],[(cx,cy),(cx+[-10,-64,46,85,-16][z],cy+49),(cx+[-26,-96,41,125,-16][z],h+6)]]
    meanders=[
       [(-10,176),(79,179),(142,238),(151,277)],
       [(72,91),(111,140),(152,184),(198,197),(302,255)],
       [(350,97),(399,158),(318,212),(282,262)],
       [(106,-23),(123,64),(86,121),(61,183),(7,266)],
       [(-43,142),(48,183),(102,198),(172,187),(219,157)]][z]
    pool=[(343,135),(386,85),(34,115),(330,143),(380,157)][z]
    paths.append([(cx,cy),(pool[0],pool[1]+18)])
    dist=np.hypot(x-cx,(y-cy)*1.12)
    path=np.minimum.reduce([pathdist(x,y,path) for path in paths]+[dist-31])
    s=np.where(((path+n*.72<16)&(detail<.63))[:,:,None],stone,s)
    f=np.minimum(pathdist(x,y,meanders)-[14,19,8,14,10][z],
        np.hypot(x-pool[0],(y-pool[1])*1.5)-[38,64,30,41,68][z])+n
    f=np.maximum(f,58-dist)
    if z==4:f=np.minimum(f,np.hypot(x-59,(y-117)*1.15)-48+n)
    for threshold,drop,color in [(6,3,S[4]),(4,3,S[2]),(3,2,S[1]),(2,0,S[0]),(1,0,M[3])]:
        bank=(np.roll(f,drop,axis=0)<threshold)&(f>0)
        s[bank]=rgb(color)
    s=np.where((f<=0)[:,:,None],water,s)
    rim=np.minimum(1,np.maximum(0,(np.hypot((x-cx)/w,(y-cy)/h)-.2)*1.9))
    l=np.clip((n+detail)*.008+1.08-rim*.36,.53,1.2)
    rgb_canvas(s*l[:,:,None])
    for j in range(1470):
        u,v=ri(0,w-1),ri(0,h-1)
        kind=pick([F[2],F[3],S[3],S[2]])
        if -4<f[v,u]<1:
            if j%2:line([(u,v),(u+ri(1,4),v)],M[6] if z==2 else GLASS[5])
        elif f[v,u]<-4:
            if j%6==0:line([(u,v),(u+ri(1,6),v)],M[5] if z==2 else FOL[1][4])
        elif path[v,u]<13:
            if j%4==0:pt(u,v,S[4])
        elif j%6==0:
            line([(u,v),(u-2,v-3)],F[3])
            line([(u+1,v),(u+3,v-2)],F[4])
        else:
            line([(u,v),(u+ri(1,3),v)],kind)
            if j%9==0:pt(u+1,v-1,pick([F[4],F[6],M[5],A[5]]))
    for j in range(76):
        u,v=ri(0,w-1),ri(0,h-1)
        if f[v,u]>0 and path[v,u]>22:
            if j%4==0:rock(u,v,ri(4,8),ri(3,6))
            elif z==3:bloom(u,v,ri(1,3))
            else:cluster(u,v,F,.35)
    if z==2:
        for u,v in meanders[1:-1]:glow(img,u,v,42,M[4],.4)
    return px,py
def dais(x,y,r=46):
    for j,(a,f) in enumerate([(r+7,1),(r+6,3),(r+5,4),(r+4,2),(r-1,1),(r-4,3)]):
        oval(x,y,a,a,None,S[f])
    for i in range(32):
        t=tau*i/32
        co,si=cos(t),sin(t)
        def pos(a):return (x+co*a,y+si*a)
        line([pos(r-1),pos(r+5)],S[1])
        if i%4==0:
            u,v=pos(r+1)
            jewel(u,v,1,2,MAG[i//4%4] if z==4 else M)
        elif i%2==0:
            u,v=pos(r+2);pt(u,v,M[6])
        for j in range(6):
            a=t+(j+1)*tau/192
            if i%4!=2:pt(x+r*cos(a),y+r*sin(a),M[4])
    oval(x,y,r-13,r-13,None,A[3])
    if z in (1,4):
        for i in range(8):
            a=tau*i/8
            line([(x+r*.69*cos(a),y+r*.69*sin(a)),(x+r*.69*cos(a+pi*.75),y+r*.69*sin(a+pi*.75))],S[3])
def shade(obj,x,y,w,h):
    oval(x,y+3,w,h,'#0a0b1a' if z in (2,3) else '#071427')
    oval(x,y+2,max(2,w-3),max(2,h-1),S[0])
def place(sprites,i,x,y,lit=True):
    art,ax,ay=sprites[i]
    shade(art,x,y,*[(38,11),(47,12),(19,8),(9,4),(20,6),(21,4),(12,3),(13,4),(14,4),(10,4)][i])
    img.alpha_composite(art,(x-ax,y-ay))
    if lit:
        dims=[(46,59,.45),(45,64,.22),(32,34,.43),(27,26,.46),(25,31,.09),(12,27,.11),(9,12,.21),(12,16,.12),(21,21,.25),(28,18,.08)]
        v,r,k=dims[i]
        glow(img,x,y-v,r,M[5],k)
def scene(sprites):
    rng.seed(880+z)
    w,h=448,256
    cx,cy=[(232,143),(252,129),(202,141),(207,130),(218,148)][z]
    px,py=terrain(w,h,cx,cy)
    coords=[
      [(2,356,200),(3,165,157),(3,267,201),(5,72,228),(7,349,85),(8,158,90),(9,301,95)],
      [(2,360,168),(3,186,136),(3,306,181),(5,113,158),(7,91,211),(8,371,99),(9,323,95)],
      [(2,92,165),(3,146,193),(3,249,86),(5,356,196),(7,312,194),(8,126,90),(9,299,150)],
      [(2,102,195),(3,153,118),(3,268,158),(5,275,207),(7,343,194),(8,60,104),(9,268,93)],
      [(2,107,160),(3,159,172),(3,277,172),(5,278,217),(7,366,195),(8,329,111),(9,122,102)]][z]
    coords+=[(0,cx,cy+11),(1,px,py)]
    if z==4:
        # Push the tall center gate north to keep the shrine visible.
        coords[-1]=(1,219,124)
        coords[7]=(0,cx,cy+48)
        cy+=35
        for j in (-1,1):
            pillar(cx+j*70,107,8,54)
            pillar(cx+j*67,227,8,42)
    dais(cx,cy)
    for i in range(15):
        x=i*34+ri(-7,9);y=ri(9,39)
        if abs(x-px)>54:coords.append((4,x,y))
    for side in (1,-1):
        for i in range(8):
            ex=ri(-19,29)
            coords.append((4,ex if side==1 else w-ex,ri(32,241)))
    gap=[196,160,257,325,212][z]
    for i in range(17):
        u=4+i*27
        if abs(u-gap)>64:coords.append((4,u,ri(273,313)))
    for i in range(22 if z!=2 else 12):
        u=ri(25,423);v=ri(12,267)
        if min(hypot(u-a,v-b) for _,a,b in coords)>36 and hypot(u-cx,v-cy)>77 and abs(u-px)>53:
            coords.append((6,u,v))
    # Background crops vary in size and value. The hero lane stays quiet.
    fringe=[]
    for j in range(4):
        w0,h0,_,fn=OBJECTS[4]
        seed=ri(12,99999)
        global img,d
        master,dmaster=img,d
        obj=canvas(w0,h0)
        fn(w0//2,h0-10)
        img,d=master,dmaster
        scale=[.62,.85,1.2,1.43][j]
        a=round(w0*scale);b=round(h0*scale)
        fringe.append((obj.resize((a,b),0),a//2,b-round(10*scale)))
    for i,u,v in sorted(coords,key=lambda c:c[2]):
        if i==4:
            tree,ax,ay=pick(fringe)
            oval(u,v+1,ax*.46,5,S[0])
            img.alpha_composite(tree,(u-ax,v-ay))
        else:
            place(sprites,i,u,v,lit=i in [0,1,2,3,8])
    Y,X=np.mgrid[:h,:w]
    depth=np.maximum(0,1-np.minimum(np.minimum(X,w-X)*.80,np.minimum(Y,h-Y)*1.1)/56)
    light=np.clip(1.01-depth*.41+.07*np.sin((X+Y*.35)*.029),.45,1.15)
    rgb_canvas(np.asarray(img)[:,:,:3]*light[:,:,None])
    glow(img,px,py-40,110,M[5],.12)
    glow(img,cx,cy,95,M[4],.2)
    for j in range(128):
        u=ri(8,w-8);v=ri(5,h-9)
        if z==3 and j%3==0:
            line([(u,v),(u+1,v-1),(u+2,v-1)],M[pick([4,5,6])])
        elif z==2 and j%4==0:line([(u,v),(u+1,v-2)],M[5])
        elif j%11==0:
            star(u,v,1,M);glow(img,u,v,12,M[5],.46)
        else:pt(u,v,pick([M[3],M[4],M[5],M[6]]))
    return img


def pulse(obj,n,ix):
    """An overlay for the shrine or the focal prop. Use ordinary alpha."""
    art,ax,ay=obj
    w,h=art.size
    strip=Image.new('RGBA',(w*8,h))
    yoff=([46,48,33,52,51] if ix==0 else [24,35,36,25,34])[n]
    for j in range(8):
        a=tau*j/8
        layer=canvas(w,h)
        t=ay-yoff
        for k in range(12):
            ph=k*2.399963+a
            r=(19+4*sin(a+k)) if ix==0 else (13+3*sin(a+2*k))
            u=ax+cos(ph)*r
            v=t+sin(ph)*r*.74
            if z==3:
                line([(u,v),(u+1,v+1),(u+3,v+1)],M[4+k%3])
            elif z==2:
                h0=(j+k*3)%8
                line([(u,t+8-3*h0),(u+1,t+6-3*h0)],M[5+int(h0<4)])
            elif z==1:
                shard(u,v,1,2,k%2 and M or GLASS)
            elif z==0:
                line([(u,v),(u+1,v-1)],M[5+k%3])
            elif k%3==0:
                star(u,v,2,M)
            else:pt(u,v,M[5+k%3])
        star(ax,t,round(3+2*sin(a)),A if z in (2,4) else M)
        y,x=np.ogrid[:h,:w]
        alpha=(np.clip(1-np.hypot(x-ax,y-t)/(19+5*sin(a)),0,1)**2*(115+42*cos(a))).astype('uint8')
        arr=np.empty((h,w,4),dtype='uint8')
        arr[:,:,:3]=rgb(M[5]);arr[:,:,3]=alpha
        glowmap=Image.fromarray(arr)
        glowmap.alpha_composite(layer)
        strip.alpha_composite(glowmap,(w*j,0))
    return strip
def emit(art,key,title,note,kind,tags,**meta):
    file=key+'.png';path=OUT/file
    path.parent.mkdir(exist_ok=True,parents=True)
    art.save(path)
    CAT.append(dict(file=file,title=title,note=note,kind=kind,tags=tags,width=art.width,height=art.height,**meta))
def name_font(size,bold=False):
    file='DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf'
    try:return ImageFont.truetype(file,size)
    except OSError:return ImageFont.load_default(size)
def txt(x,y,text,sz,col='#f9efd8',anchor='la',bold=False):
    d.text((x,y),text,fill=col,font=name_font(sz,bold),anchor=anchor)
def title(w,title,sub,col):
    txt(42,26,'SPELL FLOOD    /    ENVIRONMENT ART',20,col,bold=True)
    txt(40,58,title,42,bold=True)
    txt(w-42,77,sub,19,'#bfc7df','ra')
    line([(42,127),(w-42,127)],'#393958')
def ledger(all_sprites):
    plate=canvas(1580,1180,'#0e1121')
    title(1580,'Shrines and landmarks','WORLD    /    01','#85e9d7')
    for k,sprites in enumerate(all_sprites):
        region(k);x=42+300*k
        rect(x,154,292,956,'#171c33')
        rect(x,154,292,4,M[5])
        txt(x+146,193,NAMES[k],23,M[6],'mm',True)
        for ix,y,f,sz in [(0,231,580,3),(1,660,1030,3)]:
            art,ax,ay=sprites[ix]
            art=art.getbbox()
            w,h=art[2]-art[0],art[3]-art[1]
            size=min(sz,263/w,330/h)
            im=sprites[ix][0]
            px,py=int(x+146-(art[0]+w*.5)*size),int(y+151-(art[1]+h*.5)*size)
            glow(img,x+146,y+162,142,M[3],.31,166)
            plate.alpha_composite(im.resize((round(im.width*size),round(im.height*size)),0),(px,py))
            txt(x+146,f-20,ROLES[ix].upper(),15,'#9caccb','mm',True)
            txt(x+146,f+10,NATIVE[k][ix],20,'#fff3dd','mm',True)
        line([(x+30,629),(x+262,629)],'#454964')
    txt(42,1134,'01 – 05     •     Shrines mark the safe route. Landmarks frame the approach.',18,'#a5b6d2')
    return plate
def sheet(sprites,tiles):
    w,h=1480,1040
    page=canvas(w,h,'#0e1121')
    title(w,NAMES[z],f'WORLD    /    {z+2:02d}',M[6])
    for j,(im,ax,ay) in enumerate(sprites):
        x=42+282*(j%5);y=153+(j//5)*326
        rect(x,y,268,310,'#181d36')
        rect(x,y,268,3,M[4])
        l,t,r,b=im.getbbox()
        f=min(4,234/(r-l),197/(b-t))
        glow(img,x+134,y+121,127,M[3],.24)
        px,py=int(x+134-(l+r)*.5*f),int(y+114-(t+b)*.5*f)
        page.alpha_composite(im.resize((round(im.width*f),round(im.height*f)),0),(px,py))
        txt(x+134,y+230,ROLES[j].upper(),15,M[6],'mm',True)
        txt(x+134,y+258,NATIVE[z][j],21,'#fff3dc','mm',True)
        txt(x+134,y+287,f'{im.width} × {im.height}  px',16,'#adc0db','mm')
    for k,art in enumerate(tiles):
        x=42+472*k;y=812
        rect(x,y,456,185,'#181d36')
        page.alpha_composite(art.resize((140,140),0),(x+22,y+22))
        txt(x+188,y+49,'REPEATING TILE',15,M[6],bold=True)
        txt(x+188,y+79,TILES[z][k],22,bold=True)
        txt(x+188,y+113,'64 × 64  px',17,'#a2b2d0')
    return page
TILES=[('Forest floor','Moss paving','Forest pool'),('Tide silt','Glacial stone','Glacial water'),
       ('Ash soil','Fired brick','Magma'),('Petal mulch','Rose brick','Lotus pond'),('Lunar grass','Royal paving','Night pool')]
def composition(views):
    w,h=1496,1494
    p=canvas(w,h,'#0e1121')
    title(w,'The five regions','WORLD    /    07','#ffcf72')
    for j,im in enumerate(views):
        x=42+(j%2)*716 if j<4 else 399
        y=152+(j//2)*440
        # Whole native scenes are shown at matching sizes.
        WW=698 if j<4 else 698
        HH=369
        rect(x,y,WW,HH,'#171930')
        fitted=im.resize((round(HH*1.75),HH),0)
        p.alpha_composite(fitted,(x+(WW-fitted.width)//2,y))
        txt(x+WW//2,y+398,NAMES[j],23,MAG[j][6],'mm',True)
    return p

def run():
    CAT.clear()
    all_sprites=[];views=[]
    for n in range(5):
        region(n)
        code=IDS[z];label=NAMES[z]
        sprites=[build(i) for i in range(len(OBJECTS))]
        all_sprites.append(sprites)
        for ix,(art,ax,ay) in enumerate(sprites):
            name=NATIVE[z][ix]
            tags=[label,ROLES[ix]]
            path=code+'/'+name.replace(' ','-').lower()
            emit(art,path,name,NOTES[ix],'sprite',tags,anchor=[ax,ay],frames=1,columns=1)
            if ix in (0,2):
                overlay=pulse((art,ax,ay),z,ix)
                emit(overlay,path+'-aura',name+' aura','Loop over the matching base using the same anchor and normal alpha.',
                     'sprite',tags+['Aura'],anchor=[ax,ay],frames=8,columns=8,fps=10,overlayFor=path+'.png')
        tiles=[]
        for k,key in enumerate(TILES[n]):
            y,x=np.mgrid[:64,:64]
            a=material(n,x,y,k)
            assert np.array_equal(a,material(n,x+64,y+64,k))
            art=rgb_canvas(a)
            tiles.append(art)
            emit(art,code+'/'+key.replace(' ','-').lower(),key,'Repeat on both axes at four world units per pixel.',
                 'tile',[label,'Terrain'],repeat='xy')
        scene_art=scene(sprites)
        views.append(scene_art)
        emit(scene_art.resize((1344,768),0),'scenes/'+code,label+' clearing',
             'A proposed clearing with shrine, landmark and encounter props at three times native scale.',
             'scene',[label,'Map'],nativeScale=3)
        emit(sheet(sprites,tiles),'sheets/'+code,label+' assets','Ten props and three terrain materials.',
             'sheet',[label,'Reference'])
    emit(ledger(all_sprites),'sheets/landmarks','Shrines and landmarks',
         'Five shrine designs paired with regional landmarks.','sheet',['Map','Overview'])
    emit(composition(views),'sheets/regions','The five regions','The central Moonwell links the four outlying regions.',
         'sheet',['Map','Overview'])
    for with_labels in (False,True):
        emit(world_view(all_sprites,with_labels),'scenes/world-map'+('-labels' if with_labels else ''),
             'The Moonwell Road'+(' • labels' if with_labels else ''),
             'An illustrated atlas at the original shrine positions. The routes and rivers are proposals.',
             'scene',['World map','Overview'])
    (OUT/'catalog.json').write_text(json.dumps(CAT,indent=2,ensure_ascii=False)+'\n')
    print(len(CAT),'images')


def world_view(objects,labels):
    # Overview illustration. Its shrine centers follow the game's coordinates.
    global img,d
    rng.seed(610847)
    w,h=768,576
    yy,xx=np.mgrid[:h,:w]
    X=xx-w*.5;Y=yy-h*.5
    n=field(xx,yy,253,3)*35+field(xx,yy,61,1.4)*8
    dist=np.hypot(X,Y*1.18)+n*.51
    biomes=(X+n>0).astype(int)+2*(Y+n*.73>0).astype(int)
    biomes[dist<128]=4
    zone=np.minimum(365-abs(X),268-abs(Y))
    shore=np.minimum(zone,375-np.hypot(X,Y*1.25))+n
    shore=np.minimum(shore,42+np.minimum(abs(X),abs(Y))-n*.85)
    ground=np.zeros((h,w,3))
    for b in range(5):
        mask=biomes==b
        ground[mask]=material(b,xx[mask],yy[mask],0,j=192)
    layer=material(4,xx,yy,2,j=164)*.44
    layer[shore>-6]=[32,49,85]
    layer[shore>-2]=[45,74,102]
    layer[shore>0]=[16,24,48]
    layer[(shore>3)&(shore<5)]=[70,72,93]
    grad=np.clip(.98+n*.009,.58,1.4)
    layer[shore>5]=(ground*grad[:,:,None])[shore>5]
    rgb_canvas(layer)
    sites=[(192,144),(576,144),(192,432),(576,432),(384,288)]
    for k in range(6200):
        x=ri(0,w-1);y=ri(0,h-1);r=biomes[y,x]
        if shore[y,x]>6:
            c=FOL[r]
            line([(x,y),(x+ri(1,3),y-1)],c[ri(2,4)])
        if shore[y,x]<0 and k%4==0:pt(x,y,STONE[4][ri(1,3)])
    paths=[
       [(192,144),(266,178),(295,244),(384,288)],
       [(576,144),(493,170),(487,217),(384,288)],
       [(192,432),(225,376),(301,360),(384,288)],
       [(576,432),(515,414),(458,325),(384,288)],
       [(192,144),(241,98),(344,108),(445,88),(576,144)],
       [(576,144),(613,212),(626,284),(610,355),(576,432)],
       [(576,432),(474,486),(367,466),(286,492),(192,432)],
       [(192,432),(151,386),(133,323),(145,249),(192,144)]]
    # A thin river delineates regional boundaries.
    for i in range(4):
        x=ri(0,260);y=ri(0,180)
        if i//2==0:
            p=[(u+int(12*sin((u+x)*.04)),int(h*.5+11*sin((u+y)*.057))) for u in range((0 if not i else 506),(268 if not i else w+30),6)]
        else:
            p=[(int(w*.5+11*sin((u+y)*.057)),u) for u in range((0 if i==2 else 402),(191 if i==2 else h+16),6)]
        for col,width in [('#0f162d',12),('#162649',9),('#114460',6),('#195768',3)]:line(p,col,width)
    for i,p in enumerate(paths):
        for col,width in [('#19162c',8),('#3f3646',6),('#72605a',4)]:line(p,col,width)
        for a,b in zip(p,p[1:]):
            dx,dy=b[0]-a[0],b[1]-a[1]
            for j in range(0,int(hypot(dx,dy)),9):
                u=j/hypot(dx,dy)
                oval(a[0]+dx*u,a[1]+dy*u,1,1, A[6] if i<4 else A[4])
    routes=np.minimum.reduce([pathdist(xx,yy,p) for p in paths])
    art=[]
    for j in range(850):
        u=ri(24,w-25);v=ri(37,h-26)
        area=biomes[v,u]
        if shore[v,u]<15 or routes[v,u]<16:continue
        if min(hypot(x-u,y-v) for x,y in sites)<78:continue
        if min([hypot(x-u,(y-v)*1.3) for x,y,_,_,_,_ in art]+[888])<15:continue
        idx=pick([4,4,4,4,4,4,4,6,5,6,9,8])
        art.append((u,v,area,idx,ri(25,55)*.01,False))
    for area,(u,v) in enumerate(sites):
        region(area)
        for r,col in [(51,A[2]),(49,S[1]),(46,S[5]),(45,S[1])]:
            oval(u,v,r,r,None,col)
        for j in range(16):
            a=j*tau/16
            shard(u+48*cos(a),v+48*sin(a),1,2,A)
        oval(u,v,41,41,S[1],S[0])
        art.append((u,v+22,area,0,.83,True))
        art.append((u,v-34,area,1,.72,True))
        for k in [-1,1]:art.append((u+k*43,v+12,area,3,.66,True))
    for u,v,area,idx,f,lit in sorted(art,key=lambda q:(q[5],q[1])):
        region(area)
        im,ax,ay=objects[area][idx]
        oval(u,v,round(ax*.64*f),max(1,round(ax*.2*f)),S[0])
        img.alpha_composite(im.resize((round(im.width*f),round(im.height*f)),0),(round(u-ax*f),round(v-ay*f)))
    for j,(x,y) in enumerate(sites):
        glow(img,x,y-13,79,MAG[j][5],.34)
        glow(img,x,y-54,59,MAG[j][4],.15)
    for k in range(250):
        u=ri(10,w-10);v=ri(10,h-10)
        if shore[v,u]<20:star(u,v,1,GLASS) if k%9==0 else pt(u,v,GLASS[5])
    for s in (4,7):
        d.rectangle((s,s,w-1-s,h-1-s),outline=A[4 if s==4 else 2])
        for u in [11,w-12]:
            for v in [11,h-12]:jewel(u,v,3,4,A)
    native=img.resize((w*2,h*2),0)
    if not labels:return native
    img=native;d=ImageDraw.Draw(img)
    for k,(u,v) in enumerate(sites):
        u*=2;v=v*2+102
        title=NAMES[k]
        span=int(d.textlength(title,font=name_font(21,True))*.5)+27
        poly([(u-span,v),(u-span+13,v-19),(u+span-13,v-19),(u+span,v),(u+span-13,v+19),(u-span+13,v+19)],S[0],A[5])
        txt(u,v-1,title,21,MAG[k][6],'mm',True)
        for sign in [-1,1]:shard(u+(span-11)*sign,v,2,4,MAG[k])
    poly([(539,58),(563,32),(973,32),(997,58),(973,84),(563,84)],'#0b1025',A[5])
    poly([(544,1098),(558,1079),(978,1079),(992,1098),(978,1117),(558,1117)],'#0b1025',A[3])
    txt(768,58,'THE MOONWELL ROAD',32,A[7],'mm',True)
    for sign in [-1,1]:
        u=768+235*sign
        line([(u,58),(u+sign*101,58)],A[5],2)
        star(u,58,5,A)
    txt(768,1098,'SPELL FLOOD      /      OVERWORLD STUDY',17,'#f3dbba','mm',True)
    return img


if __name__=='__main__':run()
