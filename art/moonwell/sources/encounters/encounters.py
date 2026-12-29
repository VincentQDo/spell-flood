"""Portrait encounter compositions for the Spell Flood art pack.
Run after generating world, mobs, heroes, bosses, hazards, bolts, effects and UI.
Python 3.11+, Pillow, NumPy and FreeType with WOFF2 support.
All encounter values are illustrations, independent of the game balance.
"""
from PIL import Image,ImageDraw,ImageFont
from functools import lru_cache
from pathlib import Path
import numpy as np
import json,sys,random
from math import sin,cos,atan2,hypot,degrees,pi
ROOT=Path(__file__).resolve().parents[2]
ATLAS=ROOT/'atlas'
OUT=ATLAS/'encounters'
OUT.mkdir(exist_ok=True,parents=True)
W=1080
H=2160
GOLD='#ffca65'
MINT='#64ebce'
ROSE='#ff8091'
IVORY='#fff4d8'
BLUE='#7deaff'
INK='#090919'
SOFT='#cec9ed'
NEAREST=Image.Resampling.NEAREST
REGIONS=json.loads((ATLAS/'world/catalog.json').read_text())
FACES=[
 dict(area='thornveil',hero='Briar',skin='#71ffc2',skill='Thorn Rain',direction='NW',act='Attack',frame=5,weapon='longbow',element=3,
      name='Oathbreaker',boss='B01',clip='03',pose=6,accent='#ff762f',x=215,y=789,zoom=5,
      hp=6,lv=8,wave=3,hurt=4,pack=[1,2,3,1,3,2,3,13],px=592,py=1240,
      hazard='H01',hx=585,hy=849,scale=5,tick=3,stick=2,
      title='Cross the charge',note='Briar fires Frostfire arrows across the charge lane while the thorn guards close in.'),
 dict(area='sunpetal',hero='Raik',skin='#6fefff',skill='Tempest',direction='N',act='Skill',frame=6,weapon='tonfa',element=6,
      name='Eclipse Moth',boss='B02',clip='03',pose=3,accent='#df7aff',x=540,y=611,zoom=4,
      hp=5,lv=13,wave=5,hurt=8,pack=[13,14,15,13,14,13,15,6],px=540,py=1330,
      hazard='H03',hx=540,hy=1095,scale=6,tick=3,stick=10,
      title='Between the wings',note='Raik holds the opening marked by gold wing tips as Stormglass shots fan out.'),
 dict(area='glimmerfen',hero='Yuzu',skin='#ffa1d9',skill='Foxfire',direction='NE',act='Skill',frame=8,weapon='fan',element=5,
      name='Thunder Wyrm',boss='B03',clip='05',pose=2,accent='#17dbff',x=512,y=657,zoom=4,
      hp=4,lv=16,wave=6,hurt=6,pack=[5,7,5,6,7,5,7,6,15],px=603,py=1337,
      hazard='H06',hx=520,hy=1104,scale=5,tick=4,stick=1,
      title='Split the storm',note='Yuzu answers a fork of lightning with a volley of orange Plasma fans.'),
 dict(area='cinder',hero='Orin',skin='#c0a1ff',skill='Starfall',direction='NW',act='Attack',frame=5,weapon='astrolabe',element=6,
      name='Ash King',boss='B04',clip='03',pose=5,accent='#ff3d91',x=470,y=805,zoom=4,
      hp=3,lv=21,wave=9,hurt=10,pack=[9,10,11,9,10,9,9,11,3],px=671,py=1280,
      hazard='H07',hx=481,hy=837,scale=5,tick=4,stick=3,
      title='Outside the fire',note='Orin casts Stormglass from just beyond the outer cinder ring.'),
 dict(area='moonwell',hero='Valka',skin='#ffda70',skill='Sunward',direction='NE',act='Skill',frame=2,weapon='glaive',element=13,
      name='Ash King',boss='B04',clip='04',pose=5,accent='#ff3d90',x=640,y=661,zoom=4,
      hp=2,lv=24,wave=9,hurt=13,pack=[1,2,3,5,6,7,9,10,11,13,14,15],px=551,py=1389,
      hazard='H08',hx=540,hy=1070,scale=5,tick=2,stick=4,
      title='Last light at Moonwell',note='Valka steps between three meteor marks as creatures from all four regions surround the well.'),
]
def slug(s):return s.lower().replace(' ','-')
def rgba(s,a=255):return tuple(bytes.fromhex(s[1:]))+(int(a),)
@lru_cache(None)
def path(pattern):
    return next(ATLAS.glob(pattern+'.png'))
@lru_cache(None)
def art(pattern):
    return Image.open(path(pattern)).convert('RGBA')
@lru_cache(None)
def face(size,bold=True):
    return ImageFont.truetype(str(next((ROOT/'fonts').glob('jersey*woff2' if bold else 'space*woff2'))),size)
def stamp(p,t=0,w=None):
    s=art(p)
    n=w or s.height
    return s.crop((n*t,0,n*t+n,s.height))
def scale(im,s):
    return im.resize((round(im.width*s),round(im.height*s)),NEAREST)
def alpha(im,a):
    im=im.copy()
    im.putalpha(im.getchannel('A').point(lambda v:round(v*a)))
    return im
def darken(im,t):
    if not t:return im
    new=Image.blend(im,Image.new('RGBA',im.size,'#070d22'),t)
    new.putalpha(im.getchannel('A'))
    return new
@lru_cache(180)
def spot(rx,ry,col,power):
    y,x=np.ogrid[-1:1:complex(ry*2+1),-1:1:complex(rx*2+1)]
    falloff=np.clip(1-x*x-y*y,0,1)**2.85
    im=Image.new('RGBA',(rx*2+1,ry*2+1),col)
    im.putalpha(Image.fromarray((falloff*power).astype(np.uint8)))
    return im
def place(im,x,y):
    frame.alpha_composite(im,(round(x-im.width/2),round(y-im.height/2)))
def halo(x,y,r,col,power=84,h=None):
    place(spot(r,h or r,col,power),x,y)
def drop(x,y,w,h,power=188):
    halo(x,y,w,'#01040d',power,h)
def text(x,y,s,size,color=IVORY,anchor='mm',heavy=True,outline=0):
    draw.text((x,y),str(s),fill=color,font=face(size,heavy),anchor=anchor,
              stroke_width=outline,stroke_fill=INK)
def rot(x,y,r,a):
    return (round(x+r*cos(a)),round(y+r*sin(a)))
def star(x,y,r,col=GOLD):
    draw.line((x-r,y,x+r,y),col,3)
    draw.line((x,y-r-3,x,y+r+3),col,3)
    draw.rectangle((x-2,y-2,x+2,y+2),'#fffff0')
def shard(x,y,r,col):
    draw.polygon([(x,y-r*2),(x+r,y),(x,y+r*2),(x-r,y)],fill=col,outline=INK,width=2)
    draw.polygon([(x,y-r),(x+r//2,y),(x-r//2,y)],IVORY)
def ellipse(x,y,w,h,c,border=3):
    draw.ellipse((x-w,y-h,x+w,y+h),None,c,border)
def prop(area,key):
    row=next(row for row in REGIONS if row['file']==f'{area}/{key}.png')
    return art(f'world/{area}/{key}'),row['anchor']
def setting(i,D):
    global frame,draw
    area=D['area']
    floor,road=[row['file'][:-4] for row in REGIONS if row['kind']=='tile' and row['file'].startswith(area)][:2]
    ground=art('world/'+floor)
    brick=art('world/'+road)
    base=Image.new('RGBA',(360,720))
    for x in range(-10,360,64):
        for y in range(-23,720,64):base.paste(ground,(x,y))
    # Laid stone branches between the hero and their nearest escape route.
    for v in range(14,45):
        z=round(10+4*sin(v*.18+i*1.4))+1
        for u in range(z-4,z+5):
            if abs(u-z)<3 or rng.random()<.53:
                part=brick.crop((u%4*16,v%4*16,u%4*16+16,v%4*16+16))
                base.alpha_composite(alpha(part,.42 if abs(u-z)<3 else .25),(u*16,v*16))
    scene=art('world/scenes/'+area).resize((448,256),NEAREST)
    x0=[-13,-81,-53,-74,-2][i]
    scene=scene.crop((-x0,0,-x0+360,256))
    shade=np.clip((220-np.arange(256))/69,0,1)
    scene.putalpha(Image.fromarray(np.tile((shade*255).astype(np.uint8)[:,None],(1,360))))
    base.alpha_composite(scene,(0,-26))
    tree,lamp,small,flag,cache,shrine=[
      ('oldwood','vine-lamp','glowcaps','forester-pennant','root-cache','antler-seal'),
      ('sunblush','rose-lantern','wild-flowers','bloom-pennant','silken-cache','silk-cradle'),
      ('blue-quartz','pulse-spire','tidecaps','sapphire-pennant','icebound-cache','storm-tines'),
      ('scorchwood','coal-brazier','cinder-buds','smith-pennant','molten-cache','vault-keystone'),
      ('dusk-pine','gilded-beacon','starsprout','lunar-pennant','moon-cache','crescent-sundial')][i]
    for x,y,k in sorted([(27,207,lamp),(341,203,flag),(-19,285,tree),(368,315,tree),(32,491,small),(351,487,lamp),
                         (9,352,small),(348,392,small),(11,567,lamp),(300,540,cache),(-10,630,tree),(357,610,tree),
                         (116,629,small),(181,662,shrine),(245,682,small),(22,706,tree),(305,739,tree),
                         (159,750,tree),(223,755,tree),(65,739,tree)],key=lambda q:q[1]):
        pic,(ax,ay)=prop(area,k)
        base.alpha_composite(pic,(x-ax,y-ay))
    # Preserve the bright edges of the landmarks and quiet the combat floor.
    y,x=np.ogrid[:720,:360]
    night=.82-.14*(abs(x-180)/180)**2-.16*np.exp(-((y-124)/64)**2)
    night-=.18*np.exp(-((y-350)/159)**2)
    scene=(np.array(base)[:,:,:3]*night[:,:,None]+np.array([1,2,12])).clip(0,255).astype(np.uint8)
    frame=Image.fromarray(scene).convert('RGBA').resize((W,H),NEAREST)
    draw=ImageDraw.Draw(frame)
    for x,y in [(77,481),(1029,1321),(44,1566)]:
        halo(x,y,124,['#12eb96','#ff5482','#17e6ff','#ff6009','#ffbd64'][i],58)
    for j in range(98):
        x,y=rng.randint(0,W),rng.randint(338,H-220)
        if abs(x-W/2)<162 and 640<y<1380:continue
        color=[MINT,'#ff86b8',BLUE,'#ff9542','#baa0f6'][i]
        if j%11==0:
            halo(x,y,32,color,97)
            star(x,y,5,color)
        elif j%7==0:
            draw.line((x,y,x+3,y-5),color,3)
        else:
            draw.rectangle((x,y,x+2,y+2),color)


PACKS=[
    # Three closing ranks leave a horizontal charge route open.
    [(x,y) for y,row in [(433,[7,138,294,456,821,983]),(560,[62,492,605,721,898,1012]),(678,[595,798,930,1059]),
           (1046,[15,139,861,1009]),(1152,[53,228,900,1055]),(1284,[113,282,809,1014]),(1426,[22,179,339,872,980]),
           (1522,[88,253,441,716,932,1075]),(1633,[26,170,368,585,813,967]),(1725,[243,472,690,870])] for x in row],
    # A crowd silhouettes the edges of the moth's fan.
    [(x,y) for y,row in [(444,[18,175,270,829,1001]),(566,[108,233,801,951,1060]),(714,[25,158,899,1060]),
           (844,[71,262,802,969]),(985,[19,151,906,1051]),(1128,[82,976]),(1253,[8,1065]),
           (1468,[47,168,891,1030]),(1576,[12,128,282,751,918,1065]),(1680,[82,246,419,637,851,1007]),
           (1769,[412,566,794])] for x in row],
    # Twin columns meet the fork at the lower corners.
    [(x,y) for y,row in [(451,[49,205,854,1022]),(571,[112,266,819,963]),(681,[31,168,933,1052]),
           (797,[114,251,846,992]),(921,[36,164,756,954,1055]),(1041,[59,263,863,1012]),(1175,[8,147,926,1057]),
           (1305,[71,982]),(1457,[16,344,819,1049]),(1589,[78,219,419,689,822,952]),
           (1690,[41,142,295,500,780,1072])] for x in row],
    # These flankers enter the boss's outer ring.
    [(x,y) for y,row in [(420,[9,887,1005]),(561,[42,980,1081]),(696,[929]),(831,[983,1061]),
           (966,[17,952]),(1095,[65,816,1001]),(1227,[25,176,335,895,1052]),(1353,[64,212,405,921,1064]),
           (1460,[17,172,331,494,833,997]),(1578,[77,217,403,734,909,1076]),
           (1697,[15,132,327,514,692,863,1009])] for x in row],
    # Mixed gauntlet at the crossroads.
    [(x,y) for y,row in [(442,[12,152,311,477,894,1046]),(578,[61,263,395,953]),(691,[28,142,306,872,1011]),
           (834,[81,205,315,871,1077]),(986,[19,140,321,800,956,1053]),(1146,[44,1013]),
           (1286,[37,1041]),(1429,[119,307,775,987]),(1542,[25,196,329,784,926,1078]),
           (1664,[106,242,401,616,810,998]),(1760,[299,567,733])] for x in row]]
def swarm(i,D):
    for j,(u,v) in enumerate(PACKS[i]):
        x,y=u+rng.randint(-19,19),v+rng.randint(-25,25)
        if y>1350:y+=round(44*sin((x-v*.39)*.008+i*1.7))-13
        elif y<668:y+=round(29*sin(x*.008+i*1.9))
        n=rng.choice(D['pack'])
        t=rng.choice([0,0,1,2,3,4,5,7])
        s=3 if y>1280 or (y>880 and j%3==0) else 2
        mob=stamp(f'mobs/strips/M{n:02d}-*-action',t)
        if x>D['px']:mob=mob.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        mob=scale(mob,s)
        drop(x,y+int(mob.height*.3),mob.width//2,25,218)
        place(darken(mob,.07 if s==3 else .17),x,y)
    for x,y in [(134,799),(231,1033),(787,1505),(326,1606),(950,1163)]:
        for q in range(rng.randint(2,4)):
            dx,dy=rng.randint(-41,41),rng.randint(-30,35)
            halo(x+dx,y+dy,29,MINT,88)
            shard(x+dx,y+dy,8 if q==1 else 6,MINT if q<2 else BLUE)
def mechanic(D):
    sprite=stamp('hazards/strips/'+D['hazard']+'-*',D['tick'])
    under=scale(sprite,D['scale'])
    x,y=D['hx'],D['hy']
    dark=Image.new('RGBA',under.size,INK)
    dark.putalpha(under.getchannel('A').point(lambda v:min(215,round(v*1.9))))
    place(dark,x+2,y+5)
    place(under,x,y)
def threat(i,D):
    x,y=D['x'],D['y']
    color=D['accent']
    drop(x,y+143,218,56,234)
    halo(x,y,295,color,104)
    body=stamp('bosses/strips/'+D['boss']+'-*-'+D['clip']+'-*',D['pose'])
    art=scale(body,D['zoom'])
    place(art,x,y)
    for j in range(19):
        a=j*2.4
        px,py=rot(x,y,rng.randrange(172,246),a)
        if j%4==0:
            halo(px,py,34,color,104)
            star(px,py,6,color)
        else:draw.rectangle((px,py,px+4,py+4),color)
def effect(n,t,x,y,s=2):
    place(scale(stamp(f'effects/strips/fx-{n}-*',t),s),x,y)
def shot(D,x,y,i,src=None,s=2):
    u,v=src or (D['px'],D['py'])
    angle=atan2(y-v,x-u)
    item=stamp('bolts/'+D['weapon']+f"/{D['element']:02d}-*",i%8,120)
    # The bolt head is 36 source pixels right of the frame center.
    center=rot(x,y,-36*s,angle)
    body=scale(item,s).rotate(-degrees(angle),expand=True,resample=NEAREST)
    halo(x,y,83,D['skin'],95)
    place(body,*center)
def numbers(x,y,value,critical=False):
    txt=str(value)+('!' if critical else '')
    color=GOLD if critical else '#fff6e8'
    text(x,y+6,txt,76 if critical else 55,INK,outline=6)
    text(x,y,txt,76 if critical else 55,color,outline=4)
def subjects(i,D):
    shots=[
        [(275,951),(480,976),(741,1000)],
        [(243,1191),(781,1167),(305,1474),(808,1447)],
        [(280,1238),(796,1067),(861,1281)],
        [(367,1017),(720,998),(296,1248)],
        [(240,1101),(478,975),(791,1010)]][i]
    for k,(x,y) in enumerate(shots):shot(D,x,y,i+k)
    x,y=D['px'],D['py']
    color=D['skin']
    drop(x,y+88,121,47,236)
    halo(x,y+62,181,color,159,100)
    ellipse(x,y+80,91,26,INK,13)
    ellipse(x,y+80,91,26,MINT,6)
    draw.arc((x-94,y+51,x+94,y+107),190,340,IVORY,width=6)
    if i==4:place(alpha(scale(stamp('effects/strips/skill-valka-sunward',7),2.4),.88),x,y)
    if i==1:place(alpha(scale(stamp('effects/strips/skill-raik-tempest',4),1.65),.84),x,y)
    sprite=stamp('heroes/'+D['hero']+'/'+D['act']+'-'+D['direction'],D['frame'])
    place(scale(sprite,3),x,y)
    for yy,col in [(0,INK),(-5,IVORY)]:
        draw.polygon([(x-20,y-125+yy),(x,y-107+yy),(x+20,y-125+yy),(x+9,y-125+yy),(x,y-118+yy),(x-9,y-125+yy)],fill=col)
    if i==2:
        for u,v,key,time in [(x-144,y+74,'frost',8),(x+141,y+45,'rose',3)]:
            halo(u,v,99,color,177)
            place(scale(stamp('effects/strips/skill-yuzu-'+key+'-familiar',time),1.65),u,v)
    hits=[(41,3,856,1092,168),(13,3,854,845,286),(14,3,927,1024,365),(12,2,172,1159,719),(16,3,905,818,926)]
    n,t,u,v,value=hits[i]
    halo(u,v,151,color,124)
    if i==0:place(scale(stamp('effects/strips/skill-briar-thorn-rain',12),2.4),u,v)
    elif i==3:place(scale(stamp('effects/strips/skill-orin-star-core',7),2.8),u,v)
    else:effect(n,t,u,v,2)
    numbers(u+20,v-84,value,True)
    numbers(*[(493,563,73),(145,943,83),(193,768,128),(884,1477,252),(237,719,324)][i])


def bezel(x,y,w,h,k,fill,edge,stroke=4):
    draw.polygon([(x+k,y),(x+w-k,y),(x+w,y+k),(x+w,y+h-k),
                  (x+w-k,y+h),(x+k,y+h),(x,y+h-k),(x,y+k)],fill,edge,stroke)
def ring(x,y,r,c,edge):
    draw.ellipse((x-r,y-r,x+r,y+r),c,edge,6)
def hud(i,D):
    y=np.arange(H)
    sky=(np.clip((410-y)/276,0,1)**1.25*227+np.clip((y-1608)/452,0,1)**1.5*219).astype(np.uint8)
    shade=Image.new('RGBA',frame.size,'#080919')
    shade.putalpha(Image.fromarray(np.tile(sky[:,None],(1,W))))
    frame.alpha_composite(shade)
    # The player identity, wave count and utility buttons occupy a single band.
    hero=D['hero']
    tone=D['skin']
    region=next(row['tags'][0] for row in REGIONS if row['file']=='scenes/'+D['area']+'.png')
    bezel(39,57,385,138,23,'#18152d','#3d4162')
    bezel(43,61,377,130,21,'#101126','#242642',3)
    ring(117,125,62,'#161d35','#595a82')
    portrait=stamp('heroes/'+hero+'/Idle-SE',2).crop((19,12,77,70))
    place(scale(portrait,2),117,124)
    text(199,93,hero,52,tone,'lm')
    text(399,94,'Lv '+str(D['lv']),42,IVORY,'rm')
    for j in range(6):
        heart=stamp('ui/status/heart',0)
        if j>=D['hp']:heart=darken(heart,.77)
        place(scale(heart,1.52),214+34*j,151)
    place(scale(stamp('ui/meters/progress',6+(i*2)%9,176),2),234,198)
    text(594,104,'Wave '+str(D['wave'])+' / 9',66,IVORY,outline=3)
    text(594,161,region,29,GOLD,heavy=False,outline=1)
    for n,k in enumerate(['book','pause']):
        x=836+n*144
        place(scale(stamp('ui/buttons/aether-square',0),2.6),x,128)
        place(scale(stamp('ui/utility/'+k,1),2.6),x,128)
    # A dedicated boss meter keeps the player and enemy health visually distinct.
    name=D['name']
    text(W//2,266,name,72,IVORY,outline=6)
    bar=stamp('ui/meters/boss',D['hurt'],176)
    place(bar.resize((803,75),NEAREST),526,339)
    emblem=stamp('ui/sigils/'+slug(name),0)
    place(scale(emblem,2.6),140,335)
    txt=str(round(100*(1-D['hurt']/15)))+'%'
    text(973,338,txt,49,IVORY,outline=5)
    # Leave a tall clear lane for the thumb and enough space for either ability.
    place(scale(stamp('ui/touch/stick',D['stick']),4),227,1872)
    for ax,ay,name,s in [(600,1940,'Dash',5),(879,1828,D['skill'],6)]:
        halo(ax,ay,195,BLUE if name=='Dash' else tone,89)
        sigil=stamp('ui/sigils/'+slug(name),1)
        place(scale(sigil,s),ax,ay)
        text(ax,ay+24*s+12,name,52,IVORY,outline=5)
def render(i):
    global rng
    rng=random.Random(17477+19*i)
    desc=FACES[i]
    setting(i,desc)
    swarm(i,desc)
    mechanic(desc)
    threat(i,desc)
    subjects(i,desc)
    hud(i,desc)
    file=f'E{i+1:02d}-'+slug(desc['title'])+'.png'
    frame.convert('RGB').save(OUT/file,compress_level=4)
    print(file,flush=True)
    return dict(file=file,title=desc['title'],kind='scene',note=desc['note'],
        tags=['Portrait',desc['hero'],desc['name'],desc['area'],'Combat'],width=W,height=H)

def comparison(scenes):
    global frame,draw
    w,h=2024,1254
    frame=Image.new('RGB',(w,h),'#0a0b1b')
    draw=ImageDraw.Draw(frame)
    draw.rectangle((0,0,w,5),GOLD)
    text(47,47,'SPELL FLOOD    /    MOONWELL ARCHIVE',21,MINT,'lm',False)
    text(w-46,47,'05    /    MOBILE ENCOUNTERS',21,GOLD,'rm',False)
    text(42,117,'Find the safe ground',84,IVORY,'lm')
    text(46,170,'Five heroes at phone width. Follow the bright lines around each attack to find a route through the crowd.',23,SOFT,'lm',False)
    notes=[
        ('Charge lane','Step below the arrows','to leave the charge path.'),
        ('Golden passage','Stay between the two gold','wing tips as the fan opens.'),
        ('Split current','Move into the space between','the two lightning branches.'),
        ('Cinder rings','Cross the outer edge before','the rings ignite.'),
        ('Meteor rain','Slip through the gap between','the two lower targets.')]
    for i,entry in enumerate(scenes):
        x=48+i*392
        color=FACES[i]['skin']
        draw.rectangle((x,212,x+359,265),'#191931')
        draw.rectangle((x,212,x+5,265),color)
        text(x+20,238,'0'+str(i+1),30,color,'lm')
        text(x+73,238,FACES[i]['hero'],40,IVORY,'lm')
        text(x+345,238,'360 PX',17,SOFT,'rm',False)
        with Image.open(OUT/entry['file']) as pic:
            frame.paste(pic.resize((360,720),Image.Resampling.LANCZOS),(x,267))
        title,a,b=notes[i]
        draw.rectangle((x,989,x+359,1160),'#16172e')
        text(x+18,1033,title,44,color,'lm')
        text(x+18,1084,a,22,IVORY,'lm',False)
        text(x+18,1118,b,22,IVORY,'lm',False)
    draw.line((48,1193,w-48,1193),'#3a3e59',2)
    text(48,1223,'Portrait studies    /    1080 × 2160 originals    /    One-third scale',19,SOFT,'lm',False)
    text(w-48,1223,'SPELL FLOOD',30,GOLD,'rm')
    file='00-escape-routes.png'
    frame.save(OUT/file)
    return dict(file=file,title='Find the safe ground',kind='sheet',note='Compare five portrait battles at phone width and follow the safe route through each attack.',tags=['Portrait','Readability','Comparison'],width=w,height=h)

if __name__=='__main__':
    if len(sys.argv)>1:
        for i in sys.argv[1:]:render(int(i)-1)
    else:
        catalog=[render(i) for i in range(len(FACES))]
        catalog.append(comparison(catalog))
        (OUT/'catalog.json').write_text(json.dumps(catalog,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
