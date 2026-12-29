"""Author Spell Flood's pixel interface in game coordinates, with no source textures.
Run using Python 3.11+, Pillow 10+. All poses use straight alpha.
"""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
from math import sin, cos, pi, tau, exp
from functools import lru_cache
import json

OUT=Path(__file__).resolve().parents[2]/'atlas'/'ui'
OUT.mkdir(exist_ok=True,parents=True)
CAT=[]
LIB={}
def pal(s):return ['#'+x for x in s.split()]
BASE=pal('09091f 10122e 181d42 27305a 3b4a78 5b6b9e 939ed1 d1deff f4fbff')
JADE=pal('08112b 0e223f 104454 186871 13988c 24d8ae 8bf7db befff0 f7fff6')
BLUE=pal('080f33 111e43 143362 185482 2672d8 25c0ff 68eaff b6f8ff ffffff')
GOLD=pal('150e2d 301738 652a39 974438 ce7038 ef9d45 ffd26c fff09b fffbe1')
FIRE=pal('150b2c 3d1635 7c213b b83235 e6442c ff7034 ffb748 ffe598 fffdea')
ROSE=pal('1d0b2d 381133 71133d 9f2047 e13253 ff586a ff9288 ffd3b9 fffbf0')
PINK=pal('1e0c31 341337 5d2452 852861 c73986 eb60ac ff92c6 ffd5df ffede0')
GLOW=pal('0f0b2b 21153e 352061 56358f 7951c6 9d77fc c3a6ff e3d9ff fffcfe')
LIME=pal('0a1027 092c3f 104142 156641 2c9646 4bc675 64f7a9 b6ffb7 f5ffe2')
SLATE=pal('090a24 17152f 242143 37365d 525a80 8691b6 b2bee2 e2eaff f9f9ff')
def blend(a,b,t):
    return '#%02x%02x%02x'%tuple(min(255,max(0,round(i+(j-i)*t))) for i,j in zip(bytes.fromhex(a[1:]),bytes.fromhex(b[1:])))
def canvas(w,h,bg=None):
    global im,d
    im=Image.new('RGBA',(w,h),bg or (0,0,0,0));d=ImageDraw.Draw(im)
    return im
def pt(x,y,c):d.point((round(x),round(y)),c)
def ln(ps,c,w=1):d.line([(round(x),round(y)) for x,y in ps],fill=c,width=w,joint='curve')
def poly(ps,c,o=None):d.polygon([(round(x),round(y)) for x,y in ps],fill=c,outline=o)
def oval(x,y,r,c=None,o=None,h=None,w=1):
    if h is None:h=r
    d.ellipse((round(x-r),round(y-h),round(x+r),round(y+h)),fill=c,outline=o,width=w)
def box(x,y,u,v,c,o=None):
    if x<=u and y<=v:d.rectangle((round(x),round(y),round(u),round(v)),fill=c,outline=o)
def octa(x,y,u,v,k,c,o=None):
    poly([(x+k,y),(u-k,y),(u,y+k),(u,v-k),(u-k,v),(x+k,v),(x,v-k),(x,y+k)],c,o)
def diamond(x,y,w,h,c,o=None):
    poly([(x-w,y),(x,y-h),(x+w,y),(x,y+h)],c,o)
def gem(x,y,w,h,C=BLUE):
    diamond(x,y,w,h,C[3],C[0])
    diamond(x,y,w-1,h-1,C[4])
    poly([(x-w+1,y),(x,y-h+1),(x+w-1,y)],C[6])
    ln([(x-w+1,y),(x,y-h+1),(x,y+h-1)],C[5])
    ln([(x-w+2,y-1),(x,y-h+1)],C[7]);pt(x,y,C[8])
def spark(x,y,r,C=GOLD):
    if r<1:return
    ln([(x-r,y),(x+r,y)],C[6]);ln([(x,y-r),(x,y+r)],C[7])
    if r>2:diamond(x,y,1,2,C[7])
    pt(x,y,C[8])
def arc(x,y,r,start,end,c,w=1,ry=None):
    if ry is None:ry=r
    d.arc((round(x-r),round(y-ry),round(x+r),round(y+ry)),start,end,fill=c,width=w)
def star(x,y,r,C,n=4,rad=-pi/2):
    pts=[]
    for i in range(n*2):
        angle=rad+pi*i/n
        radius=r*(.42 if i%2 else 1)
        pts.append((x+radius*cos(angle),y+radius*sin(angle)))
    poly(pts,C[4],C[0])
    for i in range(n):
        a=pts[i*2]
        poly([a,pts[i*2-1],(x,y)],C[6])
        ln([a,(x,y)],C[7])
    diamond(x,y,2,2,C[8])
def path(ps,C,w=3):
    ln(ps,C[0],w+2);ln(ps,C[4],w)
    ln([(x,y-1) for x,y in ps],C[7],max(1,w-2))
def sym(cx,cy,ps,s=1):
    return [(cx+s*u,cy+v) for u,v in ps]
def shield(x,y,r,C=BLUE):
    for k,m in [(0,C[0]),(1,C[7]),(2,C[4]),(3,C[2])]:
        a=r-k
        p=[(x,y-a),(x+a,y-a*.63),(x+a-1,y+a*.27),(x+a*.55,y+a*.82),(x,y+a+2),(x-a*.55,y+a*.82),(x-a+1,y+a*.27),(x-a,y-a*.63)]
        poly(p,m)
    poly([p[0],(x,y+a+1),p[5],p[6],p[7]],C[4])
    ln([p[0],p[1],p[2]],C[5])
def spark_ring(x,y,r,step,C,amt=5):
    t=step/12
    for i in range(amt):
        angle=(i/amt+.03+.05*t)*tau
        rad=r+sin(pi*t)
        a,b=x+cos(angle)*rad,y+sin(angle)*rad
        q=(step+i*3)%12
        if q<5:spark(a,b,1+int(q==2),C)
        elif q<10:pt(a,b,C[6])
def bob(j):return (0,0,-1,0,1,2,2,1,0,-1,-1,0)[j]
def blink(j):return .4*exp(-((j-8)/1.6)**2)
def press_color(C,j):
    return [blend(col,C[8] if j in (7,8,9,10) else C[1],blink(j) if j>=7 else (.35 if j in (4,5,6) else 0)) for col in C]
def snap(j):return (0,1,2,3,4,5,4,3,2,1,0,0)[j]
def centered(g):return [(g%4)*2,g//4]
def ribbon(x,y,C,tall=False):
    poly([(x-10,y+2),(x-6,y+10),(x,y+5),(x+6,y+10),(x+10,y+2)],C[3],C[0])
    ln([(x-7,y+3),(x-6,y+7),(x,y+4),(x+6,y+7),(x+7,y+3)],C[6])
    gem(x,y,5,6,C)

# Hero and boss sigils. Keep the hero color keys used in the Armory.
CRESTS=[
 ('starfall','Orin • Starfall',GLOW),('thorn-rain','Briar • Thorn Rain',LIME),
 ('sunward','Valka • Sunward',GOLD),('foxfire','Yuzu • Foxfire',PINK),
 ('tempest','Raik • Tempest',BLUE),('nova','Sandbox Nova',GOLD),
 ('dash','Dash',BLUE),('silkstep','Silkstep',PINK),
 ('oathbreaker','Oathbreaker',FIRE),('eclipse-moth','Eclipse Moth',PINK),
 ('ash-king','Ash King',ROSE),('thunder-wyrm','Thunder Wyrm',BLUE)]
def crest(key,x,y,C):
    if key=='starfall':
        for j in [-1,1]:
            arc(x,y,11,8 if j==1 else 188,148 if j==1 else 328,C[4],2)
        star(x,y,11,C,4)
        for s in (-1,1):spark(x+s*8,y-s*8,2,GOLD)
    elif key=='thorn-rain':
        for s in [-1,1]:
            for off in [0,6,11]:
                p=sym(x,y,[(1,off-5),(10,off-11),(8,off-4),(2,off)],s)
                poly(p,C[3],C[1]);ln(p[:2],C[6]);ln([p[0],p[2]],C[5])
        path([(x,y-12),(x,y+9)],GOLD,3)
        poly([(x-5,y+3),(x,y+12),(x+5,y+3),(x,y+5)],C[7],C[4])
    elif key=='sunward':
        shield(x,y-1,10,C)
        star(x,y-2,8,C,7)
    elif key=='foxfire':
        for s in [-1,1]:
            p=sym(x,y,[(0,-5),(5,-4),(10,-11),(10,-4),(8,0),(10,3),(6,6),(0,10)],s)
            poly(p,C[5],C[0])
            poly(sym(x,y,[(0,-4),(5,-2),(7,-5),(6,0),(10,3),(6,4),(0,9)],s),C[7])
            ln(sym(x,y,[(2,3),(4,1),(6,1)],s),C[1],2)
            ln(sym(x,y,[(1,0),(2,-2),(4,-2)],s),C[4])
        gem(x,y-5,3,5,C);diamond(x,y+6,2,1,C[1])
    elif key=='tempest':
        for r in (9,12):
            for a in (-70,110):arc(x,y,r,a,a+104,C[5],2)
        p=sym(x,y,[(1,-12),(-9,2),(-1,1),(-5,12),(10,-4),(2,-3),(6,-12)])
        poly(p,C[6],C[2]);ln([(x+2,y-10),(x-5,y),(x+6,y-2),(x-3,y+9)],C[8])
    elif key=='nova':
        star(x,y,14,C,8);oval(x,y,5,C[3],C[1])
        star(x,y,7,ROSE,4);spark(x,y,3,C)
    elif key=='dash':
        for i in [-3,4]:
            p=sym(x+i,y,[(-5,-9),(4,0),(-5,9),(0,9),(9,0),(0,-9)])
            poly(p,C[5],C[2])
            ln(p[:3],C[7],2)
        for i in range(-1,2):ln([(x-12,y+4*i),(x-5-abs(i)*3,y+4*i)],C[6])
    elif key=='silkstep':
        for i in range(3):
            a=x-8+i*6;b=y+4-3*i
            oval(a,b,3,C[3+i],C[0],6)
            arc(a,b,3,160,310,C[6],1,6)
            ln([(a,b+5),(a+1,b+7)],C[7])
        spark(x+10,y-8,3,GOLD)
    elif key=='oathbreaker':
        for s in (-1,1):
            poly(sym(x,y,[(0,-8),(5,-5),(10,-11),(10,-5),(8,0),(7,8),(2,11),(0,3)],s),C[4],C[0])
            ln(sym(x,y,[(0,-6),(5,-2),(10,-9)],s),C[6],2)
            ln(sym(x,y,[(1,1),(8,-2),(5,8)],s),C[2],2)
            ln(sym(x,y,[(2,2),(6,0)],s),C[8])
        gem(x,y-4,3,7,C);ln([(x,y),(x,y+8)],C[6])
    elif key=='eclipse-moth':
        for s in (-1,1):
            p=sym(x,y,[(0,-2),(6,-8),(12,-10),(11,-3),(8,1),(10,6),(5,10),(0,2)],s)
            poly(p,C[3],GOLD[4]);ln(p[:3],GOLD[6])
            ln(sym(x,y,[(2,-1),(7,-6),(10,-6),(6,0),(2,1)],s),C[6])
            gem(x+6*s,y+5,2,3,GLOW)
            ln(sym(x,y,[(0,-2),(2,-8),(4,-10)],s),GOLD[6])
        gem(x,y+1,3,6,BLUE)
    elif key=='ash-king':
        p=sym(x,y,[(-11,-8),(-4,-2),(0,-11),(4,-2),(11,-8),(8,5),(5,9),(-5,9),(-8,5)])
        poly(p,C[3],C[0]);ln(p[:5],GOLD[6],2);ln([(x-7,y+5),(x,y+8),(x+7,y+5)],GOLD[5],2)
        for s in (-1,1):
            gem(x+s*7,y+1,2,3,C)
            spark(x+s*10,y-9,2,GOLD)
        gem(x,y+1,4,6,GOLD)
    elif key=='thunder-wyrm':
        for s in (-1,1):
            p=sym(x,y,[(0,-8),(4,-4),(11,-10),(11,-6),(8,-1),(12,1),(7,4),(6,7),(0,11)],s)
            poly(p,C[3],C[0]);ln(p[1:4],C[6],2)
            ln(sym(x,y,[(0,1),(7,-3),(10,-2)],s),C[5],2)
            ln(sym(x,y,[(2,3),(5,1)],s),GOLD[7],2)
            ln(sym(x,y,[(6,5),(5,7),(1,10)],s),C[6])
            pt(x+2*s,y+7,C[1])
        gem(x,y-5,3,6,BLUE)

def medallion(x,y,r,C,press=False):
    for off,col in [(0,BASE[0]),(1,C[3]),(2,C[5]),(3,BASE[1]),(4,C[2]),(5,BASE[1])]:
        oval(x,y,r-off,col)
    arc(x,y,r-2,-151,-32,C[7],1)
    arc(x,y,r-4,14,152,C[4],1)
    if press:oval(x,y,r-5,C[2])
def medallion_frame(key,C,j):
    x=26;y=25+bob(j)
    medallion(x,y,18,C,j in (4,5,6))
    crest(key,x,y,press_color(C,j))
    for i in range(4):
        a=i*pi*.5
        gem(x+18*cos(a),y+18*sin(a),2,2,GOLD if i%2 else C)
    if j>4:
        arc(x,y,18,-90,-90+(j-4)*50,C[7],1)
        spark_ring(x,y,20,j,C,7)
    elif j in [1,2,3]:
        arc(x,y,19,165+34*j,223+34*j,C[7],2)
def cooldown_frame(C,j):
    # Select an index by remaining cooldown. The center is transparent.
    x=y=26;r=20
    oval(x,y,r,None,BASE[0],w=5)
    oval(x,y,r-1,None,BASE[3],w=3)
    t=j/15
    if j:
        arc(x,y,r-1,-90,-90+360*t,C[4],3)
        arc(x,y,r-2,-90,-90+360*t,C[6],1)
        a=tau*t-pi/2
        spark(x+(r-2)*cos(a),y+(r-2)*sin(a),2,C)
    for i in range(12):
        a=tau*i/12-pi/2
        diamond(x+cos(a)*22,y+sin(a)*22,1,1,C[7] if (i+1)/12<=t else BASE[4])
    if j==15:oval(x,y,21,None,C[7])


TOOLS=[
 ('pause','Pause',SLATE),('resume','Resume',JADE),('zoom-in','Zoom in',BLUE),('zoom-out','Zoom out',BLUE),
 ('map','World map',JADE),('pin','Track shrine',PINK),('settings','Settings',SLATE),('graphics','Graphics',GLOW),
 ('sound','Audio',BLUE),('haptics','Haptics',PINK),('mirror','Mirror layout',JADE),('drag','Drag to resume',BLUE),
 ('practice','Practice attack',ROSE),('replay','Retry seed',GOLD),('slow','Slow time',GLOW),('camera','Photo mode',SLATE),
 ('preset','Presets',JADE),('edit','Edit build',GOLD),('book','Grimoire',GLOW),('report','Combat report',BLUE),
 ('unique','Unique surge',GOLD),('treasure','Treasure',JADE),('relic','Relic',PINK),('crown','Victory',GOLD),
 ('export','Export save',BLUE),('import','Import save',JADE),('offline','Offline ready',LIME),('ready','Confirm',JADE),
 ('less','Less motion',GOLD),('damage','Big hits only',FIRE),('visibility','Effect visibility',BLUE),('practice-boss','Boss practice',GLOW)]
def check(x,y,C):
    path([(x-7,y),(x-2,y+5),(x+8,y-6)],C,4)
def tool(key,x,y,C):
    def q(ps,s=1):return sym(x,y,ps,s)
    if key=='pause':
        for i in [-6,2]:
            octa(x+i,y-8,x+i+4,y+8,1,C[4],C[6]);ln(q([(i+1,-6),(i+1,5)]),C[8])
    elif key=='resume':
        poly(q([(-6,-10),(10,0),(-6,10)]),C[5],C[7])
        ln(q([(-4,-7),(-4,5)]),C[8])
    elif key.startswith('zoom'):
        path(q([(3,3),(9,9)]),C,4)
        oval(x-2,y-2,7,BASE[1],C[5],w=2)
        arc(x-2,y-2,7,165,290,C[8])
        ln(q([(-6,-2),(2,-2)]),C[7],2)
        if key.endswith('in'):ln(q([(-2,-6),(-2,2)]),C[7],2)
    elif key=='map':
        for i in range(3):
            a=-9+i*6;b=2 if i%2 else -1
            poly(q([(a,b-7),(a+6,-b-7),(a+6,7-b),(a,b+7)]),C[3+i%2],C[6])
        for i in range(5):pt(x-6+i*2,y+1-i%2*2,GOLD[7])
        star(x+5,y-4,4,GOLD)
    elif key=='pin':
        poly(q([(-7,-4),(7,-4),(0,10)]),C[5])
        oval(x,y-3,7,C[5],C[7]);oval(x,y-3,3,C[1],C[7])
        arc(x,y+8,8,-20,200,C[5],1,2)
    elif key=='settings':
        for i in range(8):
            a=tau*i/8
            ln([(x+cos(a)*4,y+sin(a)*4),(x+cos(a)*10,y+sin(a)*10)],C[5],4)
        oval(x,y,7,C[5],C[6]);oval(x,y,4,C[2],C[7])
        oval(x,y,2,BASE[1])
    elif key=='graphics':
        for i in [-1,1]:
            poly(q([(0,-9),(9,-4),(9,4),(0,9)],i),C[4-i],C[6])
        diamond(x,y-4,9,5,C[5],C[8])
        ln(q([(0,0),(0,8)]),C[7]);spark(x+8,y-8,3,GOLD)
    elif key=='sound':
        poly(q([(-10,-3),(-6,-3),(0,-8),(0,8),(-6,3),(-10,3)]),C[5],C[7])
        arc(x,y,5,-50,50,C[7],2);arc(x,y,9,-50,50,C[6],2)
    elif key=='haptics':
        octa(x-5,y-9,x+5,y+9,2,C[3],C[6])
        box(x-3,y-7,x+3,y+4,C[5])
        pt(x,y+6,C[7])
        for i in (-1,1):ln(q([(8,-5),(10,-2),(8,2),(10,5)],i),C[6],2)
    elif key=='mirror':
        ln(q([(0,-10),(0,10)]),C[6])
        for s in (-1,1):
            poly(q([(3,-7),(9,6),(3,6)],s),C[3 if s==1 else 6],C[7])
            pt(x+2*s,y-9,C[6])
    elif key=='drag':
        arc(x-1,y-4,6,170,375,C[4])
        poly(q([(-2,-6),(0,-6),(0,-1),(5,0),(8,3),(6,9),(-2,9),(-7,3),(-6,1),(-3,3)]),C[6],C[1])
        ln(q([(-2,-5),(-2,3),(-5,3)]),C[8])
        ln(q([(-8,-5),(-10,-3),(-8,-1)]),C[7]);ln(q([(7,-5),(9,-3),(7,-1)]),C[7])
    elif key in ('practice','practice-boss'):
        for i in range(3):oval(x,y,9-i*3,C[3],C[7] if i%2==0 else C[5],w=2)
        if key=='practice':
            path(q([(0,0),(8,-8)]),GOLD,2)
            poly(q([(6,-10),(6,-6),(10,-6),(6,-3),(3,-5)]),GOLD[7])
        else:
            oval(x,y-1,5,C[6],C[1]);box(x-3,y+1,x+3,y+5,C[6])
            for s in [-1,1]:
                oval(x+2*s,y-1,1,C[0]);pt(x+s,y+4,C[2])
    elif key=='replay':
        arc(x,y,8,142,445,C[5],3)
        poly(q([(-10,2),(-8,10),(-2,4)]),C[7])
        gem(x,y,3,5,LIME)
    elif key=='slow':
        for i in (-1,1):
            poly(q([(-7,8*i),(0,0),(7,8*i)]),C[4],C[7])
            ln(q([(-8,8*i),(8,8*i)]),GOLD[6],2)
        ln(q([(-3,-4),(3,-4)]),C[7]);diamond(x,y+5,3,2,C[7]);pt(x,y+2,C[7])
    elif key=='camera':
        octa(x-10,y-6,x+10,y+7,2,C[4],C[6])
        box(x-4,y-9,x+4,y-5,C[5])
        oval(x,y,5,C[1],C[7]);oval(x,y,3,BLUE[4]);pt(x-1,y-2,BLUE[7])
        box(x+6,y-4,x+8,y-3,GOLD[7])
    elif key=='preset':
        for i in (5,0,-5):diamond(x,y+i,10,5,C[5-i//5],C[1])
        ln(q([(-8,-5),(0,-9),(8,-5)]),C[7])
    elif key=='edit':
        poly(q([(-9,9),(-8,4),(5,-9),(9,-5),(-4,8)]),C[5],C[7])
        ln(q([(3,-6),(6,-3)]),C[2],2)
        ln(q([(-6,4),(-4,6)]),C[2]);pt(x-8,y+8,C[8])
        spark(x+6,y+6,3,BLUE)
    elif key=='book':
        for s in (-1,1):
            poly(q([(0,-6),(9,-8),(9,6),(0,9)],s),C[4],C[7])
            for j in [-4,-1,2]:ln(q([(3,j),(7,j-1)],s),C[7])
        ln(q([(0,-5),(0,7)]),GOLD[5],2)
        poly(q([(3,-6),(3,1),(5,-1),(7,0),(7,-7)]),GOLD[6])
    elif key=='report':
        for i,h in enumerate([5,10,7,16]):
            u=x-9+i*5
            box(u,y+7-h,u+2,y+7,C[4+i%2]);ln([(u,y+7-h),(u+2,y+7-h)],C[7])
        ln(q([(-10,9),(9,9)]),C[7])
    elif key=='unique':
        for i in [-1,1]:
            ln(q([(i*9,2),(i*4,6),(0,7)]),C[4],2)
            ln(q([(i*9,6),(i*4,9),(0,10)]),C[7])
        star(x,y-3,8,C,4)
    elif key=='treasure':
        octa(x-9,y-7,x+9,y+7,2,C[3],C[6])
        ln(q([(-9,-1),(9,-1)]),GOLD[5],2)
        for s in (-1,1):ln(q([(6,-6),(6,6)],s),GOLD[6])
        gem(x,y,3,4,GOLD)
    elif key=='relic':
        for j in range(8):
            a=tau*j/8
            ln([(x+cos(a)*8,y+sin(a)*8),(x+cos(a)*10,y+sin(a)*10)],C[5],2)
        oval(x,y,7,C[3],GOLD[7]);gem(x,y,5,7,C)
    elif key=='crown':
        p=q([(-9,-6),(-4,-1),(0,-9),(4,-1),(9,-6),(7,6),(-7,6)])
        poly(p,C[5],C[7]);ln(q([(-7,7),(7,7)]),C[4],2)
        gem(x,y+1,3,4,PINK)
    elif key in ('export','import'):
        ln(q([(-8,2),(-8,8),(8,8),(8,2)]),C[5],3)
        i=1 if key=='export' else -1
        ln(q([(0,-9),(0,3)]),C[7],3)
        ln(q([(-5,-3),(0,-3-i*6),(5,-3)]),C[6],3)
    elif key=='offline':
        for s in [-1,1]:oval(x+5*s,y,5,C[4],C[7])
        oval(x,y-3,6,C[4],C[7])
        box(x-6,y-3,x+6,y+4,C[4]);check(x+1,y+2,C)
    elif key=='ready':check(x,y,C)
    elif key=='less':
        for i in (-6,0,6):
            path(q([(-9,i+2),(-5,i-1),(-1,i-1),(4,i+2),(9,i)]),C,2)
        ln(q([(-7,9),(8,-9)]),BASE[0],4);ln(q([(-7,9),(8,-9)]),C[8],2)
    elif key=='damage':
        star(x,y,11,C,7,0)
        ln(q([(0,-6),(0,1)]),BASE[1],3);oval(x,y+4,1,BASE[1])
    elif key=='visibility':
        poly(q([(-11,0),(-6,-5),(0,-7),(6,-5),(11,0),(6,5),(0,7),(-6,5)]),C[2],C[7])
        oval(x,y,5,C[5]);oval(x,y,3,C[0]);pt(x+1,y-2,C[7])
    else:raise KeyError(key)
def tool_frame(key,C,j):
    x,y=20,19+bob(j)
    ac=press_color(C,j)
    if 1<=j<=10:
        c=ac[3 if j<8 else 2]
        for i in range(4):arc(x,y,15,45+i*90+4*j,81+i*90+4*j,c,1)
    tool(key,x,y,ac)
    if j in [7,8,9]:spark(x+11,y-9,2,C)


def heart(x,y,C=ROSE,size=1,off=0):
    # Small specular cut and diamond tip keep the heart distinct from player pickups.
    for j,t in enumerate((1,.87,.69)):
        scale=size*t
        p=[(0,-5),(-3,-8),(-7,-8),(-11,-4),(-11,0),(-9,3),(0,11),(9,3),(11,0),(11,-4),(7,-8),(3,-8)]
        poly([(x+u*scale,y+v*scale) for u,v in p],C[[0,3,4][j]+off])
    if not off:
        poly([(x-8*size,y-2),(x-5*size,y-6*size),(x,y-2*size),(x+5*size,y-6*size),(x+7*size,y-4*size),(x,y+4*size),(x-5*size,y+2*size)],C[5])
        ln([(x-size*7,y-size*3),(x-size*5,y-size*5),(x-size*3,y-size*5)],C[7],2 if size>=.8 else 1)
        pt(x+size*5,y-size*4,C[6])
        pt(x,y+size*7,C[6])
def cross(x,y,r,C):
    for k,c in [(5,C[2]),(3,C[6]),(1,C[7])]:
        ln([(x-r,y),(x+r,y)],c,k)
        ln([(x,y-r),(x,y+r)],c,k)
STATES=[
 ('heart','Health pulse',ROSE,'loop'),('hurt','Heart lost',ROSE,'once'),
 ('heal','Heart restored',LIME,'once'),('ward','Ward active',BLUE,'loop'),
 ('guard','Damage blocked',GOLD,'once'),('exhaust','Ward broken',BLUE,'once'),
 ('surge','Unique surge',GOLD,'loop'),('fading','Surge fading',GOLD,'once'),
 ('ready-flash','Skill ready',GLOW,'once'),('level-up','Level reached',JADE,'once'),
 ('revive','Phoenix Feather',FIRE,'once'),('perfect','Perfect dodge',BLUE,'once')]
def status_frame(key,C,j):
    x=y=20
    a=j*tau/12;t=j/11
    wave=sin(t*pi)
    if key=='heart':
        heart(x,y,ROSE,.94+.2*(exp(-((j-3)*.83)**2)+.6*exp(-((j-6)*.88)**2)))
        if j in [2,3,4]:spark(x+8,y-7,2,ROSE)
    elif key=='hurt':
        if j==0:heart(x,y)
        else:
            heart(x,y,BASE,.94)
            if j<9:
                for s in (-1,1):
                    shift=round(t*9)*s;u=x+shift
                    p=[(0,-4),(4,-8),(8,-7),(10,-3),(10,1),(1,9),(0,5),(2,1),(-1,-1)]
                    poly(sym(u,y+round(4*t),p,s),C[max(2,6-j//2)],C[1])
            if j<=6:ln(sym(x,y,[(0,-14),(-1,-3),(2,0),(-2,4),(0,13)]),GOLD[7],2)
            if j<11:spark_ring(x,y,10+5*t,j,C,8)
    elif key=='heal':
        heart(x,y,BASE if j<5 else ROSE,.94+wave*.17)
        u=x+3;v=y-8*t
        if 0<j<10:
            cross(u,v,4,C)
            for s in [-1,1]:spark(x+12*s,y+5-15*t,2,C)
        if j==10:spark(x+8,y-8,2,C)
    elif key in ('ward','guard','exhaust'):
        r=10
        if key=='guard':r+=round(3*wave)
        if key=='exhaust':r=max(2,11-round(9*t))
        if j<10 or key!='exhaust':
            shield(x,y-1,r,C)
            if r>=9:gem(x,y-1,4,7,GOLD if key=='guard' else JADE)
        if key=='exhaust':
            for s in [-1,1]:
                u,v=x+int(s*t*13),y-5+int(t*10)
                diamond(u,v,2,4,C[max(1,6-int(t*5))])
            if j<8:ln(sym(x,y,[(1,-11),(-2,-4),(2,0),(-1,4)]),BASE[0],2)
        elif key=='guard':
            for k in range(8):
                a=k*tau/8+j*pi/48
                rad=13+4*wave
                ln([(x+cos(a)*(rad-3*wave),y+sin(a)*(rad-3*wave)),(x+cos(a)*rad,y+sin(a)*rad)],C[7])
        else:spark(x+int(8*cos(a)),y+int(8*sin(a)),2,C)
    elif key in ('surge','fading'):
        c=C if key=='surge' else [blend(a,b,t) for a,b in zip(C,BASE)]
        tool('unique',x,y+round(1.5*sin(a)),c)
        for s in (-1,1):
            u=x+11*s
            ln([(u,y+7),(u,y+3-j%4)],c[5])
        if key=='surge':spark_ring(x,y,13,j,c,6)
    elif key=='ready-flash':
        if j:
            rad=round(4+12*t)
            for k in range(4):
                arc(x,y,rad,k*90+j*6,k*90+j*6+58,C[4+int(wave*3)],2)
            spark_ring(x,y,13,j,C,7)
        star(x,y,4+round(wave*10),C,4,.05*a)
    elif key=='level-up':
        for i in range(3):
            y0=round(y+8-11*t+i*4)
            if not 9<=y0<=31:continue
            path([(x-9,y0),(x,y0-6),(x+9,y0)],C,2)
        if 0<j<11:
            for s in [-1,1]:
                x0=x+s*13
                ln([(x0,y+6-5*t),(x0,y-10*t)],C[5])
        if j>6:star(x,y-12,3,GOLD)
    elif key=='revive':
        for side in [-1,1]:
            for k in range(3):
                u=side*(7+k*4);v=-2-k-wave*8
                p=[(0,3+k),(u*.83,v+7),(u,v),(u*.63,v+3),(0,-2)]
                poly(sym(x,y,p),C[3+k],C[1])
                ln(sym(x,y,p[1:4]),C[7])
        heart(x,y-2*wave,ROSE,.55+.22*t)
        if 3<=j<=9:spark(x,y-12,3,C)
    elif key=='perfect':
        for s in [-1,1]:
            u=x+round((1-t)*9*s)
            arc(u,y,9,105-90*s,255-90*s,C[4+int(3*wave)],2)
        star(x,y,6+8*wave,C,4,.1*a)
    else:raise KeyError(key)
def bar_frame(key,C,j):
    w=176;x=15;y=13
    if key in ('progress','boss','surge-gauge'):ratio=(1-j/15) if key!='progress' else j/15
    elif key=='gleam':ratio=1
    else:raise KeyError(key)
    octa(5,5,w-6,22,5,BASE[0],BASE[0])
    octa(7,5,w-8,21,4,BASE[2],C[4])
    ln([(11,6),(w-12,6)],C[6])
    octa(10,8,w-11,18,3,BASE[0],BASE[4])
    width=round((w-30)*ratio)
    if width:
        box(x,y-3,x+width-1,y+3,C[3])
        box(x,y-3,x+width-1,y+1,C[5])
        box(x,y-3,x+width-1,y-3,C[7])
        for i in range(3,width-4,10):
            ln([(x+i,y+2),(x+i+3,y-2)],C[4],2)
            ln([(x+i+2,y+2),(x+i+5,y-2)],C[6])
        if key=='gleam':
            sx=15+round((w-34)*j/15)
            for f in range(4):ln([(sx-f,y+3),(sx+3-f,y-3)],C[7])
            spark(sx,y-4,3,GOLD)
        else:
            ln([(x+width-1,y-3),(x+width-1,y+3)],C[7])
            if key=='progress' and j in [14,15]:spark(x+width-1,y,3,C)
    if key in ('boss','surge-gauge'):
        for i in range(1,5):
            u=int(x+(w-30)*i/5)
            ln([(u,y-4),(u,y+4)],BASE[1],2)
            diamond(u,y-6,2,2,C[6],C[2])
    for i in (-1,1):
        u=8 if i<0 else w-9
        gem(u,y,5,7,C)
        if key=='boss':
            ln([(u,y-6),(u+5*i,y-10),(u+3*i,y-4)],GOLD[5])
        elif key=='gleam':spark(u,y,1+(j+2*i)%3,C)
def rank_frame(C,j,cap):
    x0=8
    for i in range(cap):
        x=x0+i*10
        c=C if i<j else BASE
        octa(x-4,3,x+4,13,2,c[3],c[1])
        octa(x-3,4,x+3,11,1,c[5],c[4])
        ln([(x-2,4),(x+2,4)],c[7 if i<j else 5])
        if i<j:pt(x-1,6,c[7])
    if j==cap:spark(x,6,2,C)


TIERS=[
    ('normal','Normal',JADE),('rare','Rare',GLOW),('unique','Unique',GOLD),
    ('treasure','Treasure',BLUE),('relic','Boss Relic',PINK)]
def wing(x,y,s,C,n=3):
    for j in range(n):
        w=15-3*j;off=j*3
        p=sym(x,y,[(1,off+1),(w,off-4),(w-3,off),(1,off+4)],s)
        poly(p,C[4-j%2],C[1]);ln(p[:2],C[7]);pt(x+s*3,y+1+off,C[6])
def border(key,C,j,w,h,wide=False):
    # Text-safe decorative frames. Rank and icon information lives on separate layers.
    m=8;u=w-1-m;v=h-1-m;mid=(w-1)//2
    phase=j/12
    for k,c in [(0,BASE[0]),(1,C[2]),(2,C[5]),(3,C[3]),(4,BASE[1]),(5,C[2])]:
        octa(m+k,m+k,u-k,v-k,max(2,9-k),BASE[1],c)
    for r in range(m+6,v-5):
        yphase=(r-14)/(h-28)
        fill=blend(C[2],BASE[1],min(1,.16+.93*yphase))
        ln([(m+8,r),(u-8,r)],fill)
    for s in (-1,1):
        for t in (-1,1):
            cornerX=8 if s>0 else w-9
            cornerY=8 if t>0 else h-9
            def motif(coords):return [(cornerX+s*i,cornerY+t*k) for i,k in coords]
            ln(motif([(18,2),(8,2),(2,8),(2,18)]),C[6])
            ln(motif([(14,5),(9,5),(5,9),(5,14)]),C[4])
            if key=='normal':
                ln(motif([(10,1),(1,10)]),C[7])
            elif key=='rare':
                diamond(*motif([(5,5)])[0],4,5,C[5],C[1])
                gem(*motif([(5,5)])[0],3,4,C)
                ln(motif([(2,14),(5,17),(2,20)]),C[5])
            elif key=='unique':
                poly(motif([(-2,-3),(4,1),(13,1),(4,6),(0,11),(1,4)]),C[4],C[2])
                ln(motif([(-2,-3),(4,1),(13,1)]),C[6])
                gem(*motif([(5,5)])[0],4,5,C)
                diamond(*motif([(19,2)])[0],3,2,C[7],C[2])
            elif key=='treasure':
                ln(motif([(3,15),(3,4),(15,4)]),GOLD[5],3)
                gem(*motif([(4,4)])[0],3,4,JADE)
            elif key=='relic':
                for k in range(3):
                    ln(motif([(1+k*4,10-k*4),(-3+k*4,6-k*4),(3+k*4,8-k*4)]),C[6])
                gem(*motif([(6,6)])[0],4,5,C)
    # All categories have a distinct contour even without hue.
    if key in ('rare','unique','relic'):
        for s in [-1,1]:
            wing(mid+s*5,8,s,C,3 if key=='unique' else 2)
        gem(mid,10,6,8,C)
        if key=='unique':
            for s in [-1,1]:spark(mid+s*9,7,2,GOLD)
            for k in [-1,0,1]:gem(mid+k*8,v-2,3,4,C)
        elif key=='relic':gem(mid,v-3,6,5,GOLD)
        else:gem(mid,v-3,4,5,C)
    elif key=='treasure':
        for s in [-1,1]:gem(mid+s*5,10,3,4,GOLD)
        box(mid-2,v-5,mid+2,v,GOLD[5],GOLD[2])
    else:
        diamond(mid,10,5,3,C[6],C[3]);diamond(mid,v-2,4,2,C[5],C[3])
    n=round(phase*(w-41))+20
    for i in range(-5,6):
        col=C[7-int(abs(i)*.6)]
        pt(n+i,10,col);pt(w-n-1-i,v-2,col)
    if 1<=j<=10:
        spark(n,10,2+int(j==6),C)
        if key in ('unique','relic'):
            spark(w-11,19+round((h-38)*phase),2,C)
            spark(10,v-10-round((h-38)*phase),2,C)
def plate_button(C,j,w,h):
    down=round(3*exp(-((j-5)/1.8)**2))
    top=4+down;bottom=h-9+down;mid=h//2+down-1
    octa(4,8,w-5,h-4,6,BASE[0],BASE[0])
    octa(5,7,w-6,h-5,6,C[2],BASE[0])
    octa(5,top,w-6,bottom,6,C[3],C[4])
    octa(7,top+2,w-8,bottom-2,4,BASE[1],C[2])
    octa(8,top+3,w-9,bottom-3,4,C[2] if down else BASE[2])
    for r in range(top+8,bottom-6):
        t=(r-top)/(bottom-top)
        ln([(9,r),(w-10,r)],blend(C[2 if down else 3],BASE[1],min(1,t+.21)))
    ln([(11,top+1),(w-12,top+1)],C[7 if j in (7,8,9) else 5])
    ln([(10,top+2),(6,top+6),(6,bottom-6)],C[6])
    ln([(w-11,top+2),(w-7,top+6),(w-7,bottom-6)],C[5])
    ln([(10,bottom-1),(w-11,bottom-1)],C[4])
    for u in (7,w-8):gem(u,mid,3,4,C)
    if j in (6,7,8,9):
        spark(13+int((w-26)*(j-6)/3),top+1,2,C)
def joystick(key,C,j):
    x=y=48;t=j/12
    radius=round(20*sin(pi*j/11)) if key=='drag-resume' else (0 if j==0 else 20)
    angle=-.95 if key=='drag-resume' else tau*(j-1)/12
    for i in range(9):
        oval(x,y,40-i,None,(*bytes.fromhex(C[4][1:]),73-i*4))
    oval(x,y,33,(*bytes.fromhex(BASE[1][1:]),127),(*bytes.fromhex(C[6][1:]),128))
    for k in range(4):
        a=tau*k/4
        u,v=x+36*cos(a),y+36*sin(a)
        direction=lambda side,n:(x+n*cos(a)+side*sin(a),y+n*sin(a)-side*cos(a))
        poly([direction(0,40),direction(-4,34),direction(4,34)],C[6],C[3])
    u=x+round(cos(angle)*radius);v=y+round(sin(angle)*radius)
    ln([(x,y),(u,v)],C[3],4)
    oval(u,v,15,BASE[0]);oval(u,v,14,C[4],C[6]);oval(u,v,11,C[5],C[3])
    arc(u,v,10,189,297,C[7],2)
    diamond(u,v,5,5,C[4]);diamond(u,v,3,3,C[7])
    if key=='drag-resume':
        arc(x,y,43,249,249+round(j*26),C[5],2)
        pt(x+1,y-43,C[7])
def badge(key,C,j):
    x=y=22
    shield(x,y,13,C)
    for s in [-1,1]:wing(x+5*s,y-4,s,C,3)
    gem(x,y-13,4,5,C)
    if key in ('normal','rare','unique'):
        n=['normal','rare','unique'].index(key)+1
        for k in range(n):
            u=x+(k-(n-1)*.5)*6
            gem(u,y+1,3,5,C)
    elif key=='treasure':tool('treasure',x,y+1,C)
    else:tool('relic',x,y+1,C)
    if j in (6,7,8):spark(x+6*(j-7),y-11,2,C)
    elif j<5:spark(x-15+2*j,y+1-j,1,C)
    else:spark(x+11+j%3,y+1-j%4,1,C)

def publish(art,seq,title,note,kind,tags,**info):
    file=seq+'.png';target=OUT/file
    target.parent.mkdir(parents=True,exist_ok=True)
    art.save(target)
    CAT.append(dict(file=file,title=title,note=note,kind=kind,tags=tags,
                    width=art.width,height=art.height,**info))
def clip(name,title,size,n,fn,C,mode='tap',fps=24,extra=None):
    w,h=size
    frames=[]
    for i in range(n):
        f=canvas(w,h)
        fn(i)
        rect=f.getbbox()
        assert rect and rect[0]>=1 and rect[1]>=1 and rect[2]<w and rect[3]<h,(name,i,rect)
        frames.append(f)
    stripe=Image.new('RGBA',(w*n,h))
    for j,f in enumerate(frames):stripe.alpha_composite(f,(j*w,0))
    group=name.split('/')[0]
    note={
        'tap':'Hold the pressed pose under the finger, then play the release glint.',
        'loop':'Loop during the active state and hold the first pose for reduced motion.',
        'once':'Play once on the event. Use a static state for reduced motion.',
        'meter':'Choose the frame by value. Keep the live number readable.',
        'direction':'Use the first pose for rest and select the closest thumb direction.',
        'hint':'Demonstrate the drag gesture while combat stays paused.'
    }[mode]
    noteMap={'heart':'A gentle pulse for one active health pip.','hurt':'Replace the hit pip with a cracked heart and settle on empty.',
             'heal':'Fill a single health pip with a green healing cue.','boss':'Drive the segmented bar from full to empty with boss health.',
             'progress':'Choose a fill from empty to full as experience accumulates.',
             'surge-gauge':'Snap to frames 0, 3, 6, 9, 12 and 15 to count down the five-wave surge.',
             'ready-flash':'Play once when a cooldown reaches zero.'}
    if group=='ranks':note=f'Select the current rank from 0 to {n-1}.'
    elif name.endswith('/ring'):note='Select 0 when spent and 15 when fully charged.'
    elif group!='utility':note=noteMap.get(name.split('/')[-1],note)
    meta=dict(frames=n,columns=n,frameWidth=w,frameHeight=h,mode=mode,fps=fps)
    if extra:meta.update(extra)
    publish(stripe,name,title,note,'sprite',['HUD',group.capitalize()],**meta)
    LIB[name]=(title,frames,C)
def all_ui():
    for key,title,C in CRESTS:
        clip('sigils/'+key,title,(52,52),12,lambda j:medallion_frame(key,C,j),C,
             extra={'press':5,'release':7})
    for key,title,C in TOOLS:
        clip('utility/'+key,title,(40,40),12,lambda j:tool_frame(key,C,j),C,
             extra={'press':5,'release':7})
    for key,title,C,mode in STATES:
        clip('status/'+key,title,(40,40),12,lambda j:status_frame(key,C,j),C,mode,
             14 if mode=='loop' else 22)
    for key,title,C in [('progress','Experience',JADE),('boss','Boss health',ROSE),
                         ('surge-gauge','Surge meter',GOLD),('gleam','Experience full',JADE)]:
        clip('meters/'+key,title,(176,28),16,lambda j:bar_frame(key,C,j),C,
             'once' if key=='gleam' else 'meter',24)
    for key,title,C in TIERS:
        for shape,size in [('card',(104,144)),('row',(176,68))]:
            wide=shape=='row'
            clip('rewards/'+key+'-'+shape,title+' '+shape,size,12,
                 lambda j:border(key,C,j,*size,wide),C,'loop',15,
                 {'inset':[22,19,22,19]})
        clip('rewards/'+key+'-seal',title+' seal',(46,46),12,
             lambda j:badge(key,C,j),C,'loop',15)
        caps={'normal':[10,8,5],'rare':[5,3,1],'unique':[1]}.get(key,[])
        for i,cap in enumerate(caps):
            extension='' if i==0 else '-'+str(cap)
            clip('ranks/'+key+'/rank'+extension,title+' ranks • '+str(cap)+' max',(cap*10+8,18),cap+1,
                 lambda j:rank_frame(C,j,cap),C,'meter',15,{'rankCap':cap})
    for k,C in [('Aether',GLOW),('Sun',GOLD),('River',BLUE),('Forest',JADE),('Rose',PINK)]:
        clip('cooldown/'+k.lower()+'/ring',k+' cooldown',(52,52),16,lambda j:cooldown_frame(C,j),C,'meter',16)
        for shape,size in [('wide',(112,52)),('square',(56,56))]:
            clip('buttons/'+k.lower()+'-'+shape,k+' '+shape+' button',size,12,
                 lambda j:plate_button(C,j,*size),C,extra={'press':5,'release':7,'inset':[14,11,14,15]})
    clip('touch/stick','Movement pad',(96,96),13,lambda j:joystick('stick',BLUE,j),BLUE,
         'direction',15,{'neutral':0,'firstAngleDegrees':0,'angleStepDegrees':30})
    clip('touch/drag-resume','Drag to resume',(96,96),12,lambda j:joystick('drag-resume',JADE,j),JADE,'hint',12)


# Presentation plates draw in a separate coordinate space from the game sprites.
@lru_cache
def face(size,bold=False):
    try:return ImageFont.truetype('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf',size)
    except OSError:return ImageFont.load_default(size)
MILK='#f9efd8';SOFT='#b7c1dd';DARK='#0e1121';PANEL='#171c33';EDGE='#333959'
def txt(x,y,text,sz=18,col=MILK,anchor='mm',bold=True):
    d.text((round(x),round(y)),text,fill=col,font=face(sz,bold),anchor=anchor)
def fit(x,y,text,width,sz=18,col=MILK,bold=True):
    while sz>11 and d.textlength(text,font=face(sz,bold))>width:sz-=1
    txt(x,y,text,sz,col,'mm',bold)
def page(w,h,title,index,sub):
    art=canvas(w,h,DARK)
    txt(42,26,'SPELL FLOOD    /    INTERFACE ART',20,JADE[6],'la')
    txt(40,58,title,42,MILK,'la')
    txt(w-42,34,'UI    /    %02d'%index,16,JADE[6],'ra')
    txt(w-42,77,sub,19,SOFT,'ra',False)
    ln([(42,127),(w-42,127)],EDGE)
    return art
def boxcell(x,y,w,h,C=None):
    box(x,y,x+w-1,y+h-1,PANEL)
    if C:box(x,y,x+w-1,y+2,C[4])
def plate(key,title,note):
    publish(im,'sheets/'+key,title,note,'sheet',['HUD','Reference'])
def token(key,x,y,frame=0,s=2):
    art=LIB[key][1][frame]
    w=art.width*s;h=art.height*s
    im.alpha_composite(art.resize((w,h),0),(int(x-w/2),int(y-h/2)))
def icon_pages():
    for k,choices,cols,cw,ch,name,group,sub in [
        (1,CRESTS,4,302,229,'Skill and boss sigils','sigils','TAP    /    52 × 52    /    12 FRAMES'),
        (2,TOOLS,8,169,159,'Touch shortcuts','utility','TAP    /    40 × 40    /    12 FRAMES')]:
        w=cw*cols+76
        page(w,193+ch*(len(choices)//cols),name,k,sub)
        for i,(key,label,C) in enumerate(choices):
            x,y=42+(i%cols)*cw,151+i//cols*ch
            boxcell(x,y,cw-8,ch-8,C if k==1 else None)
            x+=(cw-8)//2
            token(group+'/'+key,x,y+(94 if k==1 else 61),0,3)
            fit(x,y+ch-40,label,cw-24,22 if k==1 else 16)
        plate(group,name,['','Medallions for the five hero skills, Nova, dodges and four bosses.',
                         'Game commands for the pause menu, accessibility, practice and local saves.'][k])
def state_page():
    w=1204
    page(w,1448,'Health and combat cues',3,'EVENTS    /    40 × 40    /    12 FRAMES')
    keys=[0,2,4,6,8,11]
    for j,ix in enumerate(keys):
        txt(351+144*j,167,'FRAME %02d'%ix,14,SOFT)
    txt(54,167,'STATE',14,SOFT,'lm')
    for i,(key,name,C,mode) in enumerate(STATES):
        y=190+i*101
        boxcell(42,y,w-84,96)
        box(42,y,46,y+95,C[4])
        txt(65,y+33,name,19,MILK,'lm')
        txt(65,y+61,'LOOP' if mode=='loop' else 'PLAY ONCE',14,C[6],'lm')
        ln([(268,y+11),(268,y+85)],EDGE)
        for j,ix in enumerate(keys):
            token('status/'+key,351+144*j,y+46,ix)
    plate('vitals','Health and combat cues','Read each row from left to right for the timing of one combat state.')
def rewards_page():
    w=1316
    page(w,864,'Level and wave rewards',4,'BORDERS    /    SEALS    /    RANKS')
    for i,(key,name,C) in enumerate(TIERS):
        x=42+248*i
        boxcell(x,152,240,666,C)
        x+=120
        txt(x,198,name,23,C[6])
        token('rewards/'+key+'-card',x,370,5)
        token('rewards/'+key+'-seal',x,350,7,3)
        txt(x,432,['STACKS','WIDER BLAST','SURGE','ONE USE','RELIC'][i],15,C[6])
        txt(x,456,['Power','Blast','Inferno','Hourglass','Glass Heart'][i],17)
        token('rewards/'+key+'-row',x,551,3,1)
        txt(x,551,['Power','Blast','Inferno','Hourglass','Glass Heart'][i],14)
        ln([(x-92,609),(x+92,609)],EDGE)
        token('rewards/'+key+'-seal',x,674,0,2)
        if i<2:
            txt(x,741,['RANK   4   /   10','RANK   3   /   5'][i],14,SOFT)
            token('ranks/'+key+'/rank',x,776,[4,3][i])
        elif i==2:
            txt(x,741,'SINGLE RANK',14,SOFT)
            token('ranks/unique/rank',x,776,1,2)
        else:
            txt(x,741,['NEXT WAVE','THIS RUN'][i-3],14,SOFT)
            token('utility/'+('treasure' if i==3 else 'relic'),x,776,0,1)
    plate('rewards','Level and wave rewards','Three modifier rarities and two separate wave rewards use distinct silhouettes.')
def gauges_page():
    w=1332
    page(w,961,'Gauges and cooldowns',5,'MANUAL FRAMES    /    VALUE DRIVEN')
    for i,(key,name,C) in enumerate([('progress','Experience',JADE),('boss','Boss health',ROSE),
                                     ('surge-gauge','Surge',GOLD),('gleam','Level flash',JADE)]):
        x=42;y=151+i*85
        boxcell(x,y,w-84,79)
        txt(x+19,y+38,name,18,C[6],'lm')
        for j in range(3):
            token('meters/'+key,389+j*355,y+38,[0,9,15][j])
    txt(42,532,'Cooldown rings',26,MILK,'lm')
    txt(w-42,532,'SPENT    /    20%    /    40%    /    60%    /    80%    /    READY',15,SOFT,'rm')
    for i,(C,name,key) in enumerate([(BLUE,'River','dash'),(GLOW,'Aether','starfall'),(GOLD,'Sun','sunward')]):
        y=570+i*116
        boxcell(42,y,w-84,110)
        txt(61,y+55,name,18,C[6],'lm')
        for j in range(6):
            x=302+j*174
            token('sigils/'+key,x,y+57,0)
            token('cooldown/'+name.lower()+'/ring',x,y+55,j*3)
    plate('gauges','Gauges and cooldowns','Use the rings over a matching skill sigil. The level flash sweeps after gaining a level.')
def touch_page():
    w=1320
    page(w,1168,'Buttons and movement',6,'TOUCH    /    PRESS AND RELEASE')
    for i,(label,C,icon) in enumerate([('Aether',GLOW,'book'),('River',BLUE,'map'),('Sun',GOLD,'ready'),
                                      ('Rose',PINK,'haptics'),('Forest',JADE,'resume')]):
        y=198+i*116
        if not i:
            for j,q in enumerate(['REST','PRESS','RELEASE']):
                txt(350+j*374,168,q,15,SOFT)
        boxcell(42,y,w-84,109)
        txt(62,y+54,label,18,C[6],'lm')
        for j,f in enumerate([0,5,8]):
            x=293+j*374
            token('buttons/'+label.lower()+'-wide',x,y+55,f)
            token('buttons/'+label.lower()+'-square',x+167,y+55,f)
            token('utility/'+icon,x+167,y+54,f,2)
            txt(x,y+51+int(f==5)*6,['Grimoire','Map','Choose','Haptics','Resume'][i],21,C[6])
    txt(42,825,'Movement pad',25,MILK,'lm')
    txt(664,825,'Drag to resume',25,MILK,'lm')
    for i in range(2):
        x=42+i*622
        boxcell(x,864,614,255)
        for j,f in enumerate(([0,11,2],[0,5,10])[i]):
            q=x+104+j*202
            token(['touch/stick','touch/drag-resume'][i],q,969,f)
            txt(q,1079,[['REST','UP RIGHT','DOWN RIGHT'],['PAUSED','DRAG','RESUME']][i][j],15,SOFT)
    plate('touch','Buttons and movement','Keep the press frame under the thumb until release. The drag hint plays only while paused.')


def field_art(n):
    """A newly drawn phone-format arena. No textures are needed for this mockup."""
    import sys
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'world'))
    import lands
    global im,d
    lands.region(n)
    sprites=[lands.build(j) for j in range(len(lands.OBJECTS))]
    lands.terrain(210,411,105,210)
    lands.dais(105,210,43)
    for i,x,y in [(4,12,78),(4,192,97),(0,36,133),(3,170,124),(6,115,145),(4,0,235),(6,189,243),
                  (3,30,301),(6,58,316),(4,209,341),(4,33,393),(4,155,458)]:
        lands.place(sprites,i,x,y,lit=i in (0,3))
    im=lands.img;d=ImageDraw.Draw(im)
    for i,(x,y) in enumerate([(98,115),(114,129),(122,123),(157,154),(88,153),(123,168),
                               (161,185),(178,200),(62,230),(146,268),(97,291),(41,175)]):
        c=ROSE if i%3 else FIRE
        oval(x,y+3,7,BASE[0],h=3)
        poly(sym(x,y,[(-6,-2),(-5,-6),(0,-9),(6,-6),(6,0),(0,4),(-5,1)]),c[4],c[1])
        ln(sym(x,y,[(-5,-4),(-6,-9),(-3,-7),(0,-8),(4,-6),(6,-9),(5,-3)]),c[6])
        ln(sym(x,y,[(-4,-3),(-1,-1),(5,-3)]),BASE[0],3)
        pt(x-3,y-3,GOLD[7]);pt(x+3,y-3,GOLD[7])
        for dx in (-3,3):ln([(x+dx,y+2),(x+dx,y+4)],c[2],2)
    for i in range(16):
        t=i*3.828;u=105+round((33+i*2)*cos(t));v=210+round((34+i)*sin(t))
        gem(u,v,2,3,JADE if i%3 else GOLD)
    for j,a in enumerate([-2.16,-1.48,-.81]):
        for t in range(18,52):
            x,y=105+t*cos(a),202+t*sin(a)
            if t%3==1:spark(x+(t%7-3)*2,y+t%5,1,GLOW)
            if t>32:
                ln([(x,y),(x+cos(a),y+sin(a))],GLOW[6] if j!=2 else BLUE[6],1+(t>47))
        lands.glow(im,x,y,14,GLOW[4],.52)
        star(x,y,5,GLOW if j!=2 else BLUE)
    x=105;y=207
    oval(x,y+7,10,BASE[0],h=3)
    for s in [-1,1]:box(x-1+s*4,y+5,x+1+s*4,y+7,GOLD[3])
    poly(sym(x,y,[(-4,-3),(-7,6),(6,6),(3,-3)]),GLOW[3],GLOW[6])
    oval(x,y-5,5,BASE[0],GOLD[4])
    for s in [-1,1]:pt(x+s*2,y-4,BLUE[8])
    poly(sym(x,y,[(-10,-6),(-6,-10),(-2,-19),(4,-16),(6,-13),(3,-14),(6,-8),(10,-6)]),GLOW[4],GLOW[6])
    ln([(x-7,y-8),(x+6,y-8)],GOLD[5])
    gem(x+2,y-9,2,2,GOLD)
    path([(x+6,y+5),(x+10,y-7)],GOLD,1)
    star(x+10,y-8,4,BLUE)
    return im.resize((420,822),0)

def phone(n):
    art=canvas(420,822)
    field=field_art([0,1,3][n])
    global im,d
    im=art;d=ImageDraw.Draw(art)
    art.alpha_composite(field)
    if n==0:
        octa(16,24,236,113,13,BASE[1],BASE[4])
        for i in range(5):
            token('status/'+('heart' if i<4 else 'hurt'),43+i*29,48,0 if i<4 else 11,1)
        token('status/ward',193,48,1,1)
        txt(27,86,'Lv 9',14,MILK,'lm')
        token('meters/progress',151,87,11,1)
        octa(246,24,337,87,9,BASE[1],BASE[4])
        txt(291,43,'WAVE 4',15,GOLD[6]);txt(291,65,'00:34',16)
        token('buttons/aether-square',374,53,0,1)
        token('utility/pause',374,53,0,1)
        token('touch/stick',105,689,11)
        token('sigils/starfall',337,630,0)
        token('cooldown/aether/ring',337,628,8)
        token('sigils/dash',290,718,0)
        token('cooldown/river/ring',290,716,15)
        token('buttons/aether-square',375,748,0,1)
        token('utility/preset',375,748,0,1)
    else:
        art.alpha_composite(Image.new('RGBA',art.size,(8,10,27,161)))
        if n==1:
            octa(25,72,395,730,24,BASE[1],BASE[5])
            txt(210,124,'Paused',32)
            txt(210,168,'GLIMMERFEN    /    WAVE  5',16,BLUE[6])
            for i,(key,heading,val) in enumerate([
                  ('mirror','Movement side','Left'),('haptics','Haptics','On'),('damage','Damage text','Big hits'),
                  ('visibility','Effects','Low'),('less','Less motion','Off')]):
                y=225+i*68
                octa(47,y-29,373,y+29,9,BASE[2])
                token('utility/'+key,77,y,0,1)
                txt(107,y,heading,17,MILK,'lm')
                txt(353,y,val,16,JADE[6],'rm')
            token('buttons/forest-wide',210,611)
            txt(210,606,'Resume',22,JADE[6])
            txt(210,685,'Or drag to move',17,SOFT)
        else:
            token('status/level-up',210,102,9,2)
            txt(210,154,'Choose an upgrade',30)
            txt(210,198,'LEVEL  10',18,JADE[6])
            for i,(tier,name,C,benefit) in enumerate([
                 ('normal','Fork',JADE,'Add one bolt'),
                 ('rare','Blast',GLOW,'Explode on hit'),
                 ('unique','Inferno',GOLD,'Spread fire to foes')]):
                y=300+135*i
                token('rewards/'+tier+'-row',210,y,3)
                token('rewards/'+tier+'-seal',108,y,0)
                txt(158,y-19,name,21,C[6],'lm')
                txt(158,y+13,benefit,16,MILK,'lm',False)
            token('buttons/sun-wide',210,701)
            txt(210,697,'Reroll  × 2',21,GOLD[6])
    return art
def mobile_page():
    samples=[phone(j) for j in range(3)]
    for j,art in enumerate(samples):
        publish(art,'mobile/'+['combat','pause','choices'][j],['Battle HUD','Pause options','Level choices'][j],
                ['Five hearts and the active ward sit together above the experience bar.',
                 'Quick access to the movement side, haptics, damage numbers and motion.',
                 'Large horizontal choices leave room for touch input and rerolls.'][j],
                'scene',['HUD','Mobile','Concept'])
    page(1376,1076,'Mobile layouts',7,'CONCEPTS    /    PORTRAIT')
    for j,art in enumerate(samples):
        x=42+j*436
        box(x-1,155,x+420,978,EDGE)
        im.alpha_composite(art,(x,156))
        txt(x+210,1022,['Combat','Pause and accessibility','Level rewards'][j],21)
    plate('mobile','Mobile layouts','Three interface studies with full-height arenas, separated touch zones and legible rewards.')
def run():
    CAT.clear();LIB.clear()
    all_ui()
    icon_pages();state_page();rewards_page();gauges_page();touch_page();mobile_page()
    (OUT/'catalog.json').write_text(json.dumps(CAT,ensure_ascii=False,indent=2)+'\n')
    print(len(CAT),'sheets and strips with',sum(len(frames) for name,frames,c in LIB.values()),'poses')
if __name__=='__main__':run()
