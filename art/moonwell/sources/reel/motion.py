"""Spell Flood • portrait motion sampler. Run python3 -B motion.py [output.mp4]."""
from pathlib import Path
from functools import lru_cache
import json,sys,subprocess
from math import cos,sin,pi,exp
from PIL import Image,ImageFont,ImageDraw
import numpy as np

ROOT=Path(__file__).resolve().parents[2]
ATLAS=ROOT/'atlas'
META={g+'/'+a['file'][:-4]:a for g in ['heroes','effects','ui','world','bolts','bosses']
      for a in json.loads((ATLAS/g/'catalog.json').read_text())}
W,H,FPS=720,1280,30
DARK='#0b0c1e';GOLD='#ffe098';MILK='#fff6df';MUTED='#b4c2dd'
# Each tuple refers to original game poses and their synchronized timeline.
CAST=[
 ('Orin','Starfall','moonwell','#c4a5ff','astrolabe','aether'),
 ('Briar','Thorn Rain','thornveil','#7bffbe','longbow','forest'),
 ('Valka','Sunward','cinder','#ffcb6a','maul','sun'),
 ('Yuzu','Foxfire','sunpetal','#ff9bca','fan','rose'),
 ('Raik','Tempest','glimmerfen','#69eaff','tonfa','river'),
 ('Oathbreaker','Sundering Arc','thornveil','#ff985c','B01',''),
 ('Eclipse Moth','Starfall Silk','sunpetal','#ff9bde','B02',''),
 ('Thunder Wyrm','Storm Breath','glimmerfen','#6cebff','B03',''),
 ('Ash King','Meteor Rain','cinder','#ff8f62','B04','')]
def slug(s):return s.lower().replace(' ','-')
def clamp(x):return min(1,max(0,x))
def duration(i):return 80 if i<5 else 60
@lru_cache(None)
def font(size,serif=False):
    f='DejaVuSerif-Bold.ttf' if serif else 'DejaVuSans-Bold.ttf'
    return ImageFont.truetype(f,size)
@lru_cache(160)
def atlas(k):
    return Image.open(ATLAS/(k+'.png')).convert('RGBA')
@lru_cache(90)
def sprite(k,j,s):
    src=atlas(k)
    w,h=src.width//META[k].get('columns',1),src.height
    a=src.crop((w*j,0,w*(j+1),h))
    return a.resize((round(w*s),round(h*s)),0)
def place(out,k,j,x,y,s,opacity=1):
    a=sprite(k,j,s)
    if opacity<1:
        a=a.copy();a.putalpha(a.getchannel('A').point(lambda i:round(i*clamp(opacity))))
    xx=round(x-a.width/2);yy=round(y-a.height/2)
    out.paste(a,(xx,yy),a)
def txt(out,x,y,s,size,c=MILK,anchor='mm',serif=False):
    d=ImageDraw.Draw(out);f=font(size,serif)
    d.text((x,y),s,fill=c,font=f,anchor=anchor)
def diamond(out,x,y,w,h,c):
    ImageDraw.Draw(out).polygon([(x-w,y),(x,y-h),(x+w,y),(x,y+h)],fill=c)
def resource(region,tag):
    return next(k for k,m in META.items() if k.startswith('world/'+region+'/') and m['tags'][1]==tag)
@lru_cache(None)
def stage(i):
    name,move,region,color,weapon,cool=CAST[i]
    floor=next(k for k,m in META.items() if k.startswith('world/'+region+'/') and m['kind']=='tile')
    ground=atlas(floor).resize((256,256),0)
    p=Image.new('RGB',(W,H),DARK)
    for x in range(0,W,256):
        for y in range(0,H,256):p.paste(ground,(x,y))
    for x,y,s,t in [(70,298,4,'Boundary'),(669,290,4,'Boundary'),(16,461,4,'Boundary'),
            (730,461,4,'Boundary'),(86,449,3,'Lamp'),(631,449,3,'Lamp'),
            (0,877,4,'Boundary'),(720,877,4,'Boundary'),(95,819,3,'Flora'),(651,819,3,'Flora')]:
        place(p,resource(region,t),0,x,y,s)
    Y,X=np.mgrid[0:H,0:W]
    opacity=np.clip((440-np.abs(Y-593))/225,0,1)*(.48+np.abs(X-360)*.0005)
    tint=np.array(list(bytes.fromhex(color[1:])))
    navy=np.array(list(bytes.fromhex(DARK[1:])))
    a=np.asarray(p)*opacity[:,:,None]+navy*(1-opacity[:,:,None])
    a+=np.exp(-((X-360)/302)**2-((Y-589)/357)**2)[:,:,None]*tint*.137
    p=Image.fromarray(np.clip(a,0,255).astype('uint8'))
    d=ImageDraw.Draw(p,'RGBA')
    for w,r in [(291,74),(273,104),(262,60),(204,48)]:
        d.ellipse((360-w,726-w*.34,360+w,726+w*.34),outline=(*tint.tolist(),r),width=2)
    d.ellipse((223,696,497,767),fill=(5,7,25,98))
    # Masthead and two bottom readouts line up across every cut.
    diamond(p,62,65,12,18,GOLD);diamond(p,62,65,5,10,DARK)
    txt(p,94,65,'SPELL FLOOD',28,GOLD,'lm',True)
    txt(p,663,65,('HERO   ' if i<5 else 'BOSS   ')+('0%d'%((i if i<5 else i-5)+1)),21,MUTED,'rm')
    txt(p,360,181,name,75 if len(name)<10 else 64,MILK,'mm',True)
    regionName=META[resource(region,'Lamp')]['tags'][0]
    txt(p,360,259,regionName.upper(),22,color)
    half=int(font(22).getlength(regionName.upper())/2)+28
    for sign in (-1,1):
        d.line((360+sign*half,259,360+sign*(half+55),259),fill=color,width=2)
        diamond(p,360+sign*(half+60),259,4,6,color)
    d.line((56,1034,664,1034),fill='#363656',width=2)
    txt(p,214,907,'SIGNATURE SKILL' if i<5 else 'BOSS ATTACK',21,color,'lm')
    txt(p,212,961,move,40,MILK,'lm')
    if i<5:
        bolt=META['bolts/'+weapon+'/00-signature']['weapon']
        txt(p,61,1092,'WEAPON',20,color,'lm')
        txt(p,60,1142,bolt,31,MILK,'lm')
    else:
        txt(p,61,1092,'BOSS HEALTH',20,color,'lm')
    return p

def hero(p,i,f):
    name,move,region,color,weapon,cool=CAST[i]
    sig=slug(move)
    key='heroes/'+name+'/'
    skill=key+'Skill-S'
    n=META[skill]['frames'];fps=META[skill]['fps']
    t=f-(12 if f<46 else 46)
    pose=(max(t,0)*fps)//FPS
    active=0<=t and pose<n
    x=360;y=600
    if f<12:
        x-=round(116*(1-f/12)**2);y-=round(48*(1-f/12)**2)
        place(p,key+'Run-SE',f*24//FPS,x,y,5)
    elif active:
        def impact(fx,xx,yy,s,opacity=1):
            k='effects/strips/skill-'+name.lower()+'-'+fx
            assert META[k]['frames']==n and META[k]['fps']==fps
            place(p,k,pose,xx,yy,s,opacity)
        if i==1:
            for dx,dy in [(-215,-107),(216,-107),(0,-148),(-184,122),(185,122)]:
                impact('thorn-rain',360+dx,y+dy,3,.82)
            impact('thorn-bow',360,y-86,5)
        else:
            impact(sig,360,y-10,5.3)
        place(p,skill,pose,x,y,5)
        if i==0:
            impact('star-core',535,700,2.6)
            impact('star-core',150,541,2)
        if i==2:impact('sun-deflection',528,671,3)
        if i==4:
            impact('storm-contact',146,710,2.5)
            impact('storm-contact',561,445,2.5)
    else:place(p,key+'Idle-S',max(0,(pose-n)*10//fps)%12,x,y,5)
    place(p,'ui/sigils/'+sig,t if 0<=t<12 else 0,125,942,3)
    if t<0:ring=15
    else:ring=min(15,int(t*15/31))
    place(p,'ui/cooldown/'+cool+'/ring',ring,125,939,3)
    if t>=27 and t<39:place(p,'ui/status/ready-flash',t-27,607,946,3,.88)
    place(p,'bolts/'+weapon+'/00-signature',f*20//FPS%8,514+32*sin((f-6)*pi/17),1126,2.5)
def boss(p,i,f):
    name,move,region,color,weapon,cool=CAST[i]
    key='bosses/strips/'+weapon+'-'+slug(name)+'-'
    typeId,ix=(('01-arrival',f*8//12) if f<12 else ('03-windup',(f-12)*8//12) if f<24 else
              ('04-'+slug(move),(f-24)*8//24) if f<48 else ('06-phase-change',(f-48)*8//12))
    # Pull back while the wide phase rings are visible.
    zoom=min(clamp((f-12)/8),clamp((48-f)/8))
    scale=4.48+zoom*(.94 if i==5 else .34 if i==6 else .06)
    place(p,key+typeId,ix,360,586,scale)
    place(p,'ui/sigils/'+slug(name),f-24 if 24<=f<36 else 0,125,942,3)
    place(p,'ui/meters/boss',min(8,int(f*8/48)),360,1151,3.6)
    txt(p,659,1092,'PHASE  01' if f<48 else 'PHASE  02',20,MILK,'rm')
@lru_cache(8)
def light(i,step):
    y,x=np.mgrid[0:192,0:192].astype(np.float32)
    dist=np.hypot(x-96,y-96)/95
    a=(np.maximum(0,1-dist)**1.7*step*15).astype(np.uint8)
    spot=Image.new('RGBA',(192,192),CAST[i][3])
    spot.putalpha(Image.fromarray(a))
    return spot.resize((720,720),2)
def place_light(p,i,step):
    spot=light(i,step)
    p.paste(spot,(0,230),spot)

def sample(i,f):
    p=stage(i).copy()
    # A subtle synchronized light keeps the midpoint of the attack readable.
    pulse=((f-12)%34/34 if f>=12 else 0) if i<5 else clamp((f-21)/32)
    opacity=round(7*sin(pi*pulse)) if 0<pulse<1 else 0
    if opacity:place_light(p,i,opacity)
    if i<5:hero(p,i,f)
    else:boss(p,i,f)
    # Time markers are keyed to each shot.
    d=ImageDraw.Draw(p)
    for j in range(9):
        x=57+j*68
        d.rectangle((x,1224,x+59,1229),fill='#464463' if j>=i else '#c8bfd5')
        if j==i:d.rectangle((x,1224,x+round(59*f/duration(i)),1229),fill=CAST[i][3])
    return p
@lru_cache(6)
def wipe(f):
    y,x=np.mgrid[0:H,0:W].astype(np.float32)
    k=((f+1)/7*1120-x-.21*y)/122
    return Image.fromarray(np.clip(k*255,0,255).astype(np.uint8))
def render(path):
    proc=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}',
        '-r',str(FPS),'-i','-','-an','-c:v','libx264','-threads','3','-preset','veryfast','-crf','17',
        '-pix_fmt','yuv420p','-movflags','+faststart',str(path)],stdin=subprocess.PIPE)
    for i in range(len(CAST)):
        for f in range(duration(i)):
            p=sample(i,f)
            if i and f<6:p=Image.composite(p,last,wipe(f))
            if f==duration(i)-1:last=p
            if i==8 and f>=54:p=Image.blend(p,Image.new('RGB',p.size,DARK),(f-53)/6)
            proc.stdin.write(p.tobytes())
    proc.stdin.close()
    assert proc.wait()==0
if __name__=='__main__':
    render(sys.argv[1] if len(sys.argv)>1 else ROOT.parent/'Spell-Flood-Motion.mp4')
