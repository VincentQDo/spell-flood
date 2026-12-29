"""Spell Flood · eight encounter telegraphs, drawn at native pixel density.

python signals.py [output-folder]
Requires Python 3.10+, Pillow and DejaVu Sans fonts for the guide.
Every path and shape in frames.json is in local sprite space.
"""
from pathlib import Path
import json,sys
from math import sin,cos,pi,hypot,atan2
from PIL import Image,ImageDraw,ImageFont

OUT=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[2]/'atlas/hazards'
for name in ('strips','plates'): (OUT/name).mkdir(exist_ok=True,parents=True)
N=192;C=N//2
TURN=2*pi
DARK='#110d24';LIGHT='#ffffea'
def colors(s):return ['#'+p for p in s.split()]
FIRE=colors('7a1738 c53135 f85d34 ff9949 ffd982 fffddc')
WING=colors('452271 7637ac b656ed de86fc f8c8ff fff5ff')
GOLD=colors('744729 b37532 e89729 ffd74a fff496 ffffe0')
STORM=colors('20377b 2868ad 07b5df 51e5ff b6fdff eeffff')
ROSE=colors('741754 b42067 f5437d ff8299 ffccbf fff1e5')
ASH=colors('46263b 643346 8a4958 a96874 cea7a8 f9dbc9')
def tint(c,opacity):return c+'%02x'%opacity
def polar(x,y,r,a):return (x+round(r*cos(a)),y+round(r*sin(a)))
def jewel(d,x,y,r,P):
    for j,k in enumerate((1,3,4)):
        size=r-j
        if size<1:break
        d.polygon([(x-size,y),(x,y-size-1),(x+size,y),(x,y+size+1)],P[k])
    d.point((x,y),P[5])
def sparkle(d,x,y,k,P):
    d.line((x-k,y,x+k,y),P[3])
    d.line((x,y-k-1,x,y+k+1),P[3])
    d.line((x,y-k//2,x,y+k//2),P[5])
    if k>=5:d.line((x-2,y,x+2,y),P[5])
def flame(d,x,y,k,t,P):
    s=(-1 if (x+t)%2==0 else 1)*k//3
    d.polygon([(x-k,y),(x-k,y-k),(x-k//2,y-k//2),(x+s,y-k*2),(x+k//2,y-k),(x+k,y-3*k//2),(x+k-1,y)],P[1])
    d.polygon([(x-k+1,y),(x+s,y-k-2),(x+1,y-2),(x+k-1,y-k),(x+k-1,y)],P[3])
    d.polygon([(x-1,y),(x,y-k+1),(x+2,y)],P[5])
    d.point((x+s,y-k*2-3),P[3])
def bend(x,y,r,start,end):
    steps=max(3,round(r*(end-start)*1.6))
    return [polar(x,y,r,start+(end-start)*i/steps) for i in range(steps+1)]
def ray(d,a,b,P,t,noise=4,detail=8):
    x,y=a;u,v=b
    length=max(1,hypot(u-x,v-y))
    points=[a]
    for j in range(1,detail):
        jitter=noise*(.55+.45*sin(j*2+t))*(-1)**j
        points.append((round(x+(u-x)*j/detail-jitter*(v-y)/length),round(y+(v-y)*j/detail+jitter*(u-x)/length)))
    points.append(b)
    d.line(points,P[1],6);d.line(points,P[3],3);d.line(points,P[5])
    for j in range(2,detail,3):
        ax,ay=points[j]
        p=polar(ax,ay,9,atan2(v-y,u-x)+(-1)**j*1.05)
        q=polar(*p,5,atan2(v-y,u-x)-(-1)**j*.2)
        d.line([(ax,ay),p,q],P[2])
        sparkle(d,*q,1,P)

def lane(d,t):
    P=FIRE
    if t>=6:
        for j in range(16 if t==6 else 9):
            x=16+(j*29+3*t)%160;y=C+(19+j%6)*(-1)**j
            d.line((x,y,x+8-t,y),ASH[1+j%3])
            d.point((x+3,y-3),P[2])
        return
    d.rectangle((12,C-21,180,C+21),tint(P[1],34+t*16))
    for s in [-1,1]:
        y=C+s*21
        d.line((12,y,180,y),P[0],4)
        d.line((12,y,180,y),P[2 if t<4 else 4],2)
        for j in range(8):
            x=12+j*21
            d.line((x,y,x+5+t*3,y),P[4 if t<4 else 5])
        for x in [12,180]:
            jewel(d,x,y,4,P)
    if t<4:
        for j in range(5):
            x=17+29*j+t*6
            h=8+t
            a=[(x,C-h),(x+13,C),(x,C+h)]
            d.line(a,P[0],8);d.line(a,P[1+t],5);d.line(a,P[4],1)
        d.line((13,C-22,13+round(41.5*(t+1)),C-22),P[5],2)
    else:
        x=69 if t==4 else 141
        for j in range(9):
            y=C-16+4*j
            d.line((x-54+j%4*8,y,x+30-j%3*4,y),P[2+j%2],3)
            d.line((x-28+j%2*10,y,x+28-j%3*4,y),P[4+j%2])
        for j in range(7):
            arc=bend(x-10,C,39-j,-1.13,1.13)
            d.line(arc,P[5-j//2] if j<5 else P[2])
        sparkle(d,x+29,C,9,P)
        for j in range(17):
            u=18+(j*63+t*21)%153;v=C+(-1)**j*(24+j%9)
            d.line((u,v,u+5,v-2),P[2+j%3])

def target(d,t,x,y,r,P,meteor=False):
    n=12 if r>35 else 8
    if t>=6:
        for j in range(n):
            a=TURN*j/n+t*.2
            d.line(bend(x,y,r+t-6,a,a+(.23 if t==6 else .09)),ASH[2 if t==6 else 1])
            px,py=polar(x,y,r-5,a+.15)
            d.point((px,py),P[3])
        return
    d.ellipse((x-r,y-r,x+r,y+r),tint(P[1],42+14*t))
    for j in range(n):
        a=j*TURN/n
        path=bend(x,y,r,a,a+TURN/n-.05)
        d.line(path,P[0],5);d.line(path,P[3] if t<4 else P[5],2)
        q=path[0]
        if t<4:
            if j%2==0:
                d.polygon([polar(x,y,r+6,a),polar(x,y,r-3,a-.11),polar(x,y,r-3,a+.11)],P[4])
            p=bend(x,y,round((t+1)*r/4),a,a+TURN/n-.03)
            d.line(p,P[1+t],2)
            d.point(p[-1],P[5])
        else:
            flame(d,*q,4+(j+t)%4,t,FIRE)
            d.line((polar(x,y,r-10,a),polar(x,y,r-5,a)),P[4],2)
            sparkle(d,*polar(x,y,r+4,a+.12),2,FIRE)
    if t<4:
        for k in range(4):
            a=k*pi/2
            d.line((polar(x,y,r//4,a),polar(x,y,r//2,a)),P[3],2)
        jewel(d,x,y,3+t,P)
        if meteor and t>=2:
            xx=x+11-t;yy=y-39+t*5
            d.line((xx+7,yy-18,xx,yy),FIRE[2],5)
            d.line((xx+4,yy-15,xx,yy),FIRE[4],2)
            jewel(d,xx,yy,5,FIRE)
    else:
        for j in range(10):
            a=j*pi/5+.29*t
            d.polygon([polar(x,y,r-5,a),polar(x,y,r//3,a-.28),polar(x,y,r//3,a+.12)],P[2+j%2])
        u=r//3+(2 if t==4 else 0)
        d.ellipse((x-u,y-u,x+u,y+u),FIRE[4],FIRE[3],3)
        sparkle(d,x,y,u+5,FIRE)

def shield(d,t):target(d,t,C,C,60,FIRE)
sites=[(96,60),(50,132),(142,132)]
def rain(d,t):
    for x,y in sites:target(d,t,x,y,30,ROSE,True)


def fan(d,t,wheel=False):
    # A gold pair of wing tips brackets the safe sector.
    x,y,r,n,omit=(C,C,81,16,4) if wheel else (C,22,136,12,2)
    start,span=(0,TURN) if wheel else (pi/2-.64,1.28)
    a0=pi/2
    step=span/n
    for j in range(n):
        a=start+(j+.5)*step
        if abs(a-a0)<step*omit/2:continue
        b,c=a-step*.48,a+step*.48
        lo=24 if wheel else 37
        if t>=6:
            u,v=polar(x,y,r-10+(t-6)*5,a)
            d.line((u,v,*polar(u,v,4-(t-6)*2,a)),WING[6-t+1])
            if (j+t)%2==0:sparkle(d,*polar(x,y,r-16,a),1,WING)
            continue
        d.polygon([polar(x,y,lo,b),polar(x,y,r,b),polar(x,y,r,c),polar(x,y,lo,c)],tint(WING[1],40+t*14))
        d.line((polar(x,y,lo,b),polar(x,y,r,b)),WING[1])
        d.line(bend(x,y,r,b,c),WING[3] if t<4 else WING[5],2)
        reach=lo+round((r-lo)*(t+1)/4) if t<4 else r
        d.line((polar(x,y,lo,a),polar(x,y,reach-5,a)),WING[3 if t<4 else 4],1 if t<4 else 3)
        if t<4:jewel(d,*polar(x,y,reach-4,a),3,WING)
        else:
            length=(r-lo)*(.49 if t==4 else .75)
            p=polar(x,y,lo+length,a)
            for side in [-1,1]:
                u=polar(*p,8,a+side*.6*pi)
                d.polygon([polar(*p,15,a),u,polar(*p,16,a+pi)],WING[2 if side==1 else 4])
            d.line((polar(*p,12,a+pi),polar(*p,14,a)),WING[5],2)
            sparkle(d,*polar(x,y,r-3,a),3,WING)
    if t>=6:return
    for side in [-1,1]:
        a=a0+side*step*omit/2
        d.line((polar(x,y,lo-4,a),polar(x,y,r+3,a)),GOLD[0],4)
        d.line((polar(x,y,lo-4,a),polar(x,y,r+3,a)),GOLD[4],2)
        q=polar(x,y,r+3,a)
        jewel(d,*q,5,GOLD);sparkle(d,*q,5,GOLD)
        for j in range(3):
            u=polar(x,y,r-8-j*6,a)
            v=polar(*u,14-j*2,a+side*.6*pi)
            d.polygon([u,v,polar(*u,5,a+pi)],GOLD[2+j])
    jewel(d,x,y,9,WING)
    sparkle(d,x,y,6,GOLD)
def wheel(d,t):fan(d,t,True)
BEAM=[((16,C),(176,C))]
FORK=[((C,20),(C,69)),((C,69),(24,158)),((C,69),(168,158))]
def coil(d,t,spans=BEAM):
    for p,q in spans:
        x,y=p;u,v=q
        a=atan2(v-y,u-x)
        def at(n,r):
            return polar(round(x+n*(u-x)),round(y+n*(v-y)),r,a+pi/2)
        if t>=6:
            for j in range(10 if t==6 else 4):
                z=at(.05+.095*j,(-1)**j*(7+j%4))
                d.line((z,polar(*z,9-t,a+.4)),STORM[7-t])
                if (j+t)%2:sparkle(d,*z,1,STORM)
            continue
        d.polygon([at(0,-9),at(1,-9),at(1,9),at(0,9)],tint(STORM[1],40+13*t))
        for side in [-1,1]:
            d.line((at(0,9*side),at(1,9*side)),STORM[1],2)
            for j in range(5):
                z=at(.1+.2*j,9*side)
                d.line((z,polar(*z,4,a+pi/2*side)),STORM[3])
            d.line((at(0,9*side),at(min(1,.25*(t+1)),9*side)),STORM[4 if t<4 else 5],2)
        if t<4:
            for j in range(5):
                d.line((at(.065+j*.2,0),at(.14+j*.2,0)),STORM[1+t],1+t//2)
            if t>0:ray(d,at(0,0),at(t*.21,0),STORM,t,2,4)
        else:
            ray(d,p,q,STORM,t,6,12)
            ray(d,p,q,STORM,t+4,4,8)
        for z in p,q:
            jewel(d,*z,7,STORM)
            sparkle(d,*z,4+t,STORM)
def fork(d,t):coil(d,t,FORK)

def rings(d,t):
    for k,r in enumerate([37,76]):
        n=12 if k==0 else 24
        for j in range(n):
            a=j*TURN/n
            b=a+TURN/n
            if t>=6:
                d.line(bend(C,C,r,a,a+(.15 if t==6 else .075)),ASH[7-t+1],2)
                px,py=polar(C,C,r+5,a+.1)
                if j%2==0:d.point((px,py-t+6),FIRE[2])
                continue
            d.line(bend(C,C,r,a,b),tint(ROSE[1],60+t*17),15)
            for s in [-1,1]:
                d.line(bend(C,C,r+s*7,a,b-.025),ROSE[2 if t<4 else 4],2)
            path=bend(C,C,r,a,b)
            if t<4:
                d.line(path[:round(len(path)*(t+1)/4)],ROSE[4],2)
                if j%2==0:jewel(d,*path[0],3+t//2,FIRE)
            else:
                d.line(path,FIRE[2],7)
                d.line(path,FIRE[4],3)
                flame(d,*path[0],3+(j+2*t)%4,t,FIRE)
                sparkle(d,*path[len(path)//2],3,FIRE)


def sector(origin,r0,r1,a,b):
    return dict(shape='sector',center=origin,near=r0,far=r1,startRad=a,endRad=b)
def beams(rows):
    return [dict(shape='segment',start=p,end=q,halfWidth=9) for p,q in rows]
def disk(x,y,r):
    return dict(shape='circle',center=[x,y],radius=r)
CASES=[
    ('Oathbreaker','Charge lane',lane,FIRE,'Step across a rail before the sword passes.',[dict(shape='rect',x=12,y=75,w=168,h=42)]),
    ('Oathbreaker','Shield flare',shield,FIRE,'Leave the marked disk before the shield erupts.',[disk(C,C,60)]),
    ('Eclipse Moth','Golden passage',fan,WING,'Pass between the two golden wing tips.',[sector([C,22],37,136,pi/2-.64,pi/2-1.28/12),sector([C,22],37,136,pi/2+1.28/12,pi/2+.64)]),
    ('Eclipse Moth','Eclipse wheel',wheel,WING,'Cross the violet wheel at the golden opening.',[sector([C,C],24,81,3*pi/4,TURN+pi/4)]),
    ('Thunder Wyrm','Storm breath',coil,STORM,'Clear the line between the charged points.',beams(BEAM)),
    ('Thunder Wyrm','Split current',fork,STORM,'Take cover between the two branches.',beams(FORK)),
    ('Ash King','Cinder rings',rings,ROSE,'Stand inside the central eye or between the two rings.',[dict(shape='ring',center=[C,C],inner=r-7,outer=r+7) for r in [37,76]]),
    ('Ash King','Meteor rain',rain,ROSE,'Leave all three marked impact zones.',[disk(x,y,30) for x,y in sites])
]
DURATION=[180,180,180,180,90,90,100,140]
def slug(text):return text.lower().replace(' ','-')
def render():
    gallery=[]
    manifest={}
    canvas=Image.new('RGB',(1994,1954),'#0d1020')
    d=ImageDraw.Draw(canvas)
    def text(x,y,t,size,color='#fff2d5',mono=False):
        family='DejaVuSansMono' if mono else 'DejaVuSans'
        font=ImageFont.truetype(family+'-Bold.ttf',size)
        d.text((x,y),t,color,font=font,anchor='lm')
    text(38,38,'SPELL FLOOD     /     ENCOUNTER SIGNALS',19,'#ffc176',True)
    text(36,94,'Reading the battlefield',44)
    text(1254,94,'192 × 192 PX    /    08 FRAMES    /    1.14 S',24,'#a0b6cf',True)
    for j,(start,end,title,col) in enumerate([(0,4,'WARNING     720 MS','#ffd994'),(4,6,'ACTIVE   180 MS','#ff8e9a'),(6,8,'SAFE    240 MS','#99e4d3')]):
        d.line((356+start*201,144,347+end*201,144),col,3)
        text(356+start*201,172,title,20,col,True)
    for j,(boss,name,fn,P,note,shapes) in enumerate(CASES):
        code=f'H{j+1:02d}'
        y=205+j*215
        text(38,y+50,code+'    /    '+boss.upper(),18,P[3],True)
        text(37,y+96,name,29)
        text(38,y+144,('LINE','DISK','FAN','SECTOR','LINE','FORK','RINGS','DISKS')[j],17,'#a6adcc',True)
        d.line((38,y+203,1958,y+203),'#303854',1)
        sheet=Image.new('RGBA',(N*8,N))
        poses=[]
        seen=set()
        for t,ms in enumerate(DURATION):
            frame=Image.new('RGBA',(N,N))
            fn(ImageDraw.Draw(frame),t)
            left,top,right,bottom=frame.getbbox()
            assert min(left,top,N-right,N-bottom)>=1,(name,t,frame.getbbox())
            seen.add(frame.tobytes())
            sheet.paste(frame,(t*N,0))
            x=356+201*t
            d.rectangle((x,y,x+N-1,y+N-1),['#1d2038','#201f38','#1d2038','#201f38','#2a1e35','#281f36','#142834','#142634'][t])
            canvas.paste(frame,(x,y),frame)
            poses.append(dict(x=t*N,y=0,w=N,h=N,ms=ms,state='warning' if t<4 else ('active' if t<6 else 'safe')))
        assert len(seen)==8,name
        file='strips/'+code+'-'+slug(name)+'.png'
        sheet.save(OUT/file)
        gallery.append(dict(file=file,title=boss+' · '+name,note=note,kind='sprite',frames=8,columns=8,tags=['telegraph',boss,name]))
        manifest[file]=dict(width=N,height=N,anchor=[C,C],alpha='straight',creature=boss,poses=poses,
            clips=dict(warning=[0,1,2,3],active=[4,5],safe=[6,7]),loop=False,hitAreas=shapes,
            axes='Local pixels from top left. Positive x points right. Positive y points down. Angles run clockwise from the positive x axis.',
            activeMs=[720,900],interval='start inclusive, end exclusive')
    file='plates/00-telegraphs.png'
    canvas.save(OUT/file)
    gallery.insert(0,dict(file=file,title='Reading the battlefield',note='Eight encounters progress from warning to impact and safe passage.',kind='sheet',tags=['telegraph','overview']))
    for data,file in [(gallery,'catalog'),(manifest,'frames')]:
        (OUT/(file+'.json')).write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
if __name__=='__main__':render()
