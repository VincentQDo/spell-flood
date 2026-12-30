// Spell Flood pose studies. Draws each pose from a small joint model in world space.
// One horizontal strip per action and direction. No sprite deformation or image inputs.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {tile,ramp,ink,light,sin,cos,PI,tau,abs,round,pow,clamp,min,max,saveStrip} from '../pixels.mjs'
const home=new URL('../../atlas/heroes/',import.meta.url)
const gold=ramp('592137 af492a ef8326 ffb531 ffe979 ffffd9')
const red=ramp('490e39 941437 d11a3f fe393f ff7955 fff099')
const ice=ramp('241767 2155c3 0387ff 18e9ef 82ffff f5ffff')
const leather=ramp('372036 5a2436 874035 b55b35 ee9654 fbd99a')
const roster=[
 ['Orin','Starfall',15,20,'2f164e 502281 7430c6 9549ec bf8fff ffe9ff','d4a7ff'],
 ['Briar','Thorn Rain',16,20,'0b2432 074044 077154 19a55f 73da66 ddff96','8dffab'],
 ['Valka','Sunward',16,16,'24213f 383161 585687 8490ba c5dffa f9fffa','ffd565'],
 ['Yuzu','Foxfire',16,16,'571338 a02151 d62c68 fa5488 ff9ac4 fff0d8','ff85c5'],
 ['Raik','Tempest',20,20,'12204d 12398b 1863d9 0ba4ff 44ebff d2ffff','68eaff']
]
const hair=ramp('541941 a04469 de8593 ffb9b0 fff0cf fffff1')
const directions=['S','SE','E','NE','N','NW','W','SW']
const notes=['Quiet breath, blink and secondary cloth motion.','Deliberate stepping with alternating heel contacts.','Longer stride with two airborne phases.','Drop, push off, glide and catch the ground.','Draw back, extend the main hand, then settle.','Signature skill performance with timed accents.','Brace, recoil and plant the feet again.','Raise the weapon and hold a victory pose.','Fall to one knee and lower the weapon.']
const actions=[['Idle',12,10],['Walk',12,14],['Run',16,24],['Dash',10,30],['Attack',12,24],['Skill',0,0],['Hurt',8,24],['Victory',16,16],['Kneel',12,16]]
const smooth=v=>clamp(v)**2*(3-2*clamp(v))
const arc=(t,a,b,c)=>smooth((t-a)/(b-a))*(1-smooth((t-b)/(c-b)))
// The motion study supplies an optional articulated rig. Omitting it keeps
// the original pose sheets byte-identical for the Moonwell source library.
function pose(h,dir,act,index,n,loadout=null,motion=null){
 const d=tile(96,96)
 const {oval,line,path,poly,diamond,dot,shine}=d
 const [who,skill,,,colors,accent]=roster[h]
 const pal=ramp(colors),spark=parseInt(accent,16),sash=h===1?gold:h===4?ice:red
 const t=index/n, end=index/(n-1), a=dir*PI/4
 const F=sin(a),D=cos(a),front=dir<=2||dir>=6
 const side=dir===2||dir===6, back=!front
 const flip=dir>4?-1:1
 const R=[1,.71,.19,-.71,-1,-.71,.19,.71][dir]
 const beat=t*tau
 const walk=act===1,run=act===2,travel=walk||run,skillPose=act===5
 const leap=act===3?arc(end,.07,.45,.9):0
 const crouch=act===3?arc(end,-.1,.14,.32)+arc(end,.68,.85,1.03):0
 const jolt=act===6?arc(end,-.1,.23,.87):0
 const cheer=act===7?smooth((end-.10)*2.3):0
 const fallen=act===8?smooth((end-.02)*1.4):0
 const inhale=act===0?cos(beat):0
 const wave=motion?.wave??(travel?sin(beat):0)
 const acceleration=run?1:walk?.42:leap*1.5
 const plant=travel?cos(beat):0
 const step=travel?(walk?6:10):0
 let swing=act===4?arc(end,.25,.47,.94):0,prep=act===4?arc(end,-.05,.23,.42):0
 let raise=cheer, blast=0,hover=0
 if(skillPose){
  const p=h===0?(index%5)/5:h===4?(index%7)/7:t
  blast=h===1?arc(end,.52,.74,1.04):h===0||h===4?(1-p)**2:arc(t,-.18,0,.44)+.16*(1+cos(beat))
  swing=h===1?arc(end,.12,.66,1.02):h===4?.25+.72*blast:h===2?.74:h===3?.34*(1+sin(beat)):.4*blast
  prep=h===1?arc(end,0,.53,.74):h===4?.5-blast*.5:0
  raise=h===2?.54+.16*sin(beat):h===1?arc(end,0,.53,1.02):h===4?.2:.71+.22*cos(beat)
  hover=h===0?5+1.8*cos(beat*3):h===3?3+2*cos(beat):h===4?2*blast:0
 }
 if(loadout){
  const {release,mode}=loadout
  const u=release/(n-1)
  const drive=arc(end,u-.22,u,.98)
  prep=arc(end,-.02,u-.17,u)
  swing=(mode===1?.45:mode===2?.72:.96)*drive
  raise=(mode===1?.78:mode===2?.54:.24)*prep+.12*drive
  blast=arc(end,u-.05,u,u+.24)
  hover=mode===1?arc(end,.03,u-.12,.91)*3:0
  if(loadout.id==='drum'||loadout.id==='tonfa'){
   swing=.86*(arc(end,.04,.29,.48)+arc(end,.43,u,.9))
   blast=Math.max(blast,arc(end,.22,.29,.42))
  }
 }
 if(motion) ({raise,swing,blast,prep,hover}=motion)
 const wobble=motion?.wobble??(travel?1.5*wave:act===6?jolt*-3:0)
 const lift=motion?.lift??((run?3.6:walk?1.6:0)*abs(wave)+2.2*leap-5*crouch+hover-8*fallen)
 const lean=motion?.lean??(acceleration*4-5*jolt+4*swing-2*prep+2*fallen)
 const cx=round(48+F*lean+R*wobble), cy=round(53-lift+.38*D*lean+inhale*1.25+2*prep)
 const hx=round(cx+F*(.44*lean+fallen*4)+R*wave+(motion?.headX??0)),hy=round(cy-13+3*crouch+4*fallen+2*leap-1.2*cheer+(motion?.headY??0))
 const alt=abs(F)>.1?F:flip*.35
 const footY=75
 const armOrder=F<-.1?[1,-1]:[-1,1]
 const point=(x,y,dx,dy,c)=>line(x,y,x+dx,y+dy,c)
 const trimmed=(x,y,rx,ry,p,bright=4)=>{
  oval(x,y,rx,ry,ink);oval(x,y-1,rx-1,ry-1,p[1]);oval(x,y-1,rx-2,ry-2,p[2])
  oval(x-1,y-2,rx-3,ry-3,p[3]);line(x-rx+2,y-ry+4,x-1,y-ry+1,p[bright]);dot(x-2,y-ry+2,p[5])
 }
 function cape(){
  const x=cx-4*F,y=cy-1-4*D
  const stretch=10+12*acceleration+4*swing, tail=x-alt*stretch+(motion?.furl??0), endY=y+13+sin(beat)*1.6-7*acceleration+(motion?.hem??0)
  const color=h===2?red:pal
  if(h===3){
   // Tails fan apart and tuck behind the shoulders in profile.
   for(const i of [-1,1,0]){
    const angle=i*(.87-.27*acceleration)+.13*sin(beat+i)+(motion?.tail(i)??0)
    const off=round(sin(angle)*17-12*F-4*alt*acceleration)
    const x2=x+off,y2=y+7-i*i*3-5*leap-2*raise
    const x3=clamp(x+off*1.22-2*F,9,86),y3=y2-12+sin(beat+i)*3
    const x4=clamp(x3+6*(i||-alt),5,90),y4=y3-6-cos(beat+i)*2
    line(x,y+10,x2,y2,ink,6);line(x2,y2,x3,y3,ink,6)
    line(x,y+10,x2,y2,pal[1],5);line(x2,y2,x3,y3,hair[2],5)
    line(x2-1,y2-2,x3-1,y3,hair[4],4)
    poly([x3-5,y3,x3-3,y3-6,x4,y4-3,x3+4,y3-4,x3+5,y3+3],pal[3])
    line(x3-2,y3-2,x4,y4,pal[4],1)
   }
   return
  }
  if(h===4)return
  if(motion)return motion.cloak(d,x,y,tail,endY,color,gold,back)
  poly([x-7,y-1,x+7,y-1,tail+11,endY,tail+1,endY+4,tail-11,endY],color[0])
  poly([x-6,y-1,x+6,y-1,tail+9,endY-2,tail,endY+2,tail-9,endY-2],color[2])
  for(const i of [-1,0,1])line(x+i*3,y,tail+i*7,endY-(i?3:1),color[i===-1?4:1],1)
  path([tail-8,endY-1,tail,endY+2,tail+9,endY-1],gold[3])
  if(back)diamond(x,y+5,2,3,gold[4])
 }
 function leg(i){
  if(motion&&travel)return motion.leg(d,i,cx,cy,F,D,R,pal,h===2?pal:leather,gold)
  const base=48+i*5*R,flight=max(0,-i*plant)
  const f=step*i*wave+leap*(i>0?8:-13)+fallen*(i>0?4:-4)
  const x=round(base+f*F + i*R*1.7*prep)
  const y=round(footY+f*D*.5-i*F*2-flight*(run?8:4)-leap*(i>0?1:8)-hover*.72)
  const kneeX=round((base+x)/2+F*(4+flight*4)+R*i*fallen*2)
  const kneeY=round((cy+7+y)/2-4*flight)
  const p=h===2?pal:leather
  path([cx+R*4*i,cy+4,kneeX,kneeY,x,y-3],ink,4)
  path([cx+R*4*i,cy+4,kneeX,kneeY,x,y-3],pal[1],3)
  line(kneeX-1,kneeY-2,x-1,y-4,pal[3],1)
  line(x,y-5,x+2*F,y-1,p[0],3)
  line(x,y-4,x+F*3,y-2,p[2],2)
  line(x-2,y-5,x+2,y-5,gold[2])
  line(x-1,y-3,x+F*3,y-3,p[4])
  line(x-2,y+1,x+2+F*2,y+1,ink)
  dot(x+F*3-1,y-4,p[5])
 }
 function scarf(){
  if(h===3)return
  const ribbon=h===1?pal:sash
  for(let k=0;k<2;k++){
   const len=round(19+acceleration*6+2*raise-k*6)
   for(let i=len;i>=0;i--){
    const u=i/len,z=cos(beat-u*5+k)*2.4*u+(motion?.cloth(u,k)??0)
    const x=cx-(F*.74+flip*.35)*i+sin(u*4+beat)*u*2
    const y=cy-1-D*u*8+z+u*(5-11*acceleration)+k*4*u
    const thick=1.5+u
    line(x,y-thick,x,y+thick,ribbon[0],1)
    line(x,y-thick,x,y+thick-1,ribbon[2+k],1)
    dot(x,y-thick-1,ribbon[4])
   }
  }
 }
 function torso(){
  const x=cx,y=cy
  poly([x-7,y-4,x+7,y-4,x+9,y+5,x+11,y+11,x+2,y+14,x-10,y+11,x-8,y+5],pal[0])
  poly([x-6,y-4,x+6,y-4,x+7,y+6,x+9,y+10,x+3,y+12,x-8,y+10],pal[2])
  poly([x-5,y-3,x+4,y-3,x+2,y+7,x-3,y+10,x-7,y+8],pal[3])
  const z=x+F*4
  if(h===2){
   path([x-7,y+1,x,y+5,x+7,y+1],pal[4],2)
   path([x-7,y,x,y+4,x+7,y],light)
  }else{
   path([x-6,y,z+2,y+7,z,y+11],pal[0],1)
   line(x+5,y-2,z-4,y+8,h===3?hair[4]:gold[3],1)
  }
  line(x-7,y+7,x+7,y+7,leather[0],1);line(x-7,y+6,x+7,y+6,gold[2])
  diamond(z,y+7,2,2,gold[4]);dot(z,y+7,pal[0])
  path([x-8,y+10,x+1,y+13,x+9,y+10],gold[4])
  line(x-7,y-1,x+7,y-1,sash[1],3);line(x-6,y-2,x+6,y-2,sash[3],2)
  line(x-4,y,x+1,y,sash[4])
 }


 function head(){
  const x=hx,y=hy,base=h===3?hair:pal,sg=flip
  const tilt=round(F*2+wave)
  const b=round(5*F), eyeX=x+b, ey=y+4+round(D*1.6+fallen*2)
  const glint=h===0?ice[4]:h===1?pal[5]:h===2?gold[4]:h===3?pal[4]:ice[4]
  if(h===2){
   // A riveted helm with a loose, weight-bearing horsehair plume.
   const a=x-16*alt+(motion?.crest??0),z=y-17+sin(beat)*2-2*acceleration+(motion?.crestY??0)
   path([x,y-10,x-6*alt,y-20,a,z,a-alt*6,z+5],red[0],4)
   path([x,y-10,x-6*alt,y-21,a,z-1,a-alt*7,z+4],red[2],3)
   path([x,y-12,x-6*alt,y-23,a,z-3,a-alt*6,z+1],red[4],1)
   line(x,y-11,x,y-17,gold[3],2)
  }
  trimmed(x,y,14,13,base)
  if(!back){
   const width=side?7:10
   oval(eyeX,ey-1,width+1,7,base[1])
   oval(eyeX,ey-1,width,6,ink)
   line(eyeX-width+2,ey-5,eyeX+width-2,ey-5,0x08071e,1)
   for(const i of [-1,1]){
    if(side&&i===sg)continue
    const xx=eyeX+(side?2*sg:i*4)
    const high=(act===0&&(motion?.blink??(index===9)))||jolt>.65||fallen>.82
    if(high)line(xx-1,ey,xx+1,ey,glint)
    else{
     line(xx,ey-2,xx,ey+2,base[1],2)
     line(xx,ey-2,xx,ey+1,glint,1);line(xx,ey-2,xx,ey,light)
     dot(xx-1,ey+2,base[4])
     if(swing>.45)line(xx,ey-2,xx+i*2,ey-3,light)
    }
   }
  }else{
   oval(x-1,y-3,10,8,base[3]);path([x-10,y+3,x-5,y+8,x+6,y+8,x+10,y+3],base[1])
   path([x-10,y+4,x-6,y+6,x,y+7],base[4])
  }
  if(h===0){
   // Creased, top-heavy hat. The fold and charm lag the change of stride.
   const z=y-4+round(2*fallen), tip=x-sg*(19+2*acceleration)+(motion?.crest??0)
   const top=z-18+round(sin(beat-.45)*1.6)+(motion?.crestY??0)
   const brim=(c,dy,r)=>poly([x-20,z+dy+1-tilt,x-9,z+dy-4,x+12,z+dy-4,x+20,z+dy+1+tilt,x+8,z+dy+r,x-6,z+dy+r],c)
   brim(ink,1,5);brim(pal[2],0,4)
   path([x-19,z+1-tilt,x-6,z+3,x+7,z+3,x+19,z+1+tilt],pal[4])
   poly([x-sg*14,z+1,x-sg*9,z-9,x-sg*9,top+5,tip,top+4,tip-sg,top+10,tip-sg*2,top,x-sg*6,top-1,x+sg*3,top+2,x+sg*10,z-9,x+sg*15,z+1],pal[0])
   poly([x-sg*12,z,x-sg*8,z-7,x-sg*9,top+4,tip,top+2,tip-sg,top+6,tip-sg,top+1,x-sg*6,top,x+sg*2,top+3,x+sg*9,z-8,x+sg*12,z],pal[2])
   poly([x-10,z-2,x-5,z-14,x+2,z-12,x+3,z-6,x-1,z-3],pal[3])
   path([tip-sg,top, x-sg*6,top,x+2*sg,top+3,x+5*sg,top+7],pal[4])
   path([x-12,z-4-tilt,x,z-1,x+12,z-4+tilt],gold[1],1)
   path([x-12,z-5-tilt,x,z-2,x+12,z-5+tilt],gold[4])
   if(front){diamond(x+b,z-2,4,4,gold[1]); diamond(x+b,z-2,3,3,gold[3]);diamond(x+b,z-3,2,2,ice[3]);dot(x+b,z-4,light)}
   shine(x-3,z-9,2,light)
   dot(x+5,z-7,pal[5]);dot(x-1,z-12,pal[4]);dot(tip,z-10,gold[4])
  }
  if(h===1){
   for(const i of [-1,1]){
    if(side&&i===sg) continue
    const z=x+11*i
    poly([z,y-3,z+9*i,y-6,z+5*i,y+2,z,y+5],leather[1])
    poly([z,y-2,z+8*i,y-5,z+i*4,y+1,z,y+3],leather[5])
    line(z,y+2,z+5*i,y-3,leather[3])
    dot(z+3*i,y+4,gold[5])
   }
   const v=x+sg*3
   poly([x-12,y-3,x-8,y-10,v-6,y-14,x+10,y-9,x+13,y-1,v,y+1],pal[2])
   path([x-12,y-2,eyeX,y+1,x+12,y-2],gold[4])
   path([x-11,y-6,x-4,y-12,v-5,y-13],pal[4])
   for(const k of [0,1,2]){
    const sx=x-sg*9,sy=y-5-k*2,tx=sx-sg*(11-k*3),ty=sy-5-k*3+round(sin(beat+k))+(motion?.crestY??0)
    poly([sx,sy,tx,ty,tx+sg*6,ty+1,sx+sg*4,sy],pal[1])
    poly([sx,sy-2,tx,ty,tx+sg*6,ty,sx+sg*4,sy-3],k===2?gold[3]:pal[4])
    line(sx,sy-2,tx,ty,k===2?gold[5]:pal[5])
   }
   diamond(eyeX,y,2,3,front?gold[3]:pal[4]);dot(eyeX,y-1,light)
  }
  if(h===2){
   const z=x+b
   if(front){
    poly([x-11,y-2,z,y,x+11,y-2,x+10,y+1,z,y+3,x-11,y+1],pal[4])
    line(z,y-10,z,y+1,gold[2],1);line(z-1,y-9,z-1,y+1,gold[4])
    diamond(z,y,3,4,gold[4]);diamond(z,y,1,2,red[3])
    for(const i of [-1,1]){
     if(side&&i===sg)continue
     poly([z+3*i,y+8,x+12*i,y+3,x+10*i,y+10,z+i,y+13],pal[2])
     line(x+i*11,y+5,z+i*3,y+9,pal[5]);dot(z+5*i,y+10,gold[3])
    }
   }else path([x-13,y-4,x,y-7,x+13,y-4],gold[3],1)
   for(const i of [-1,1]){
    if(side&&i===sg)continue
    const z=x+11*i
    poly([z,y+4,z+5*i,y-2,z+9*i,y-13,z+2*i,y-7,z-1*i,y-7],gold[1])
    poly([z,y+2,z+4*i,y-2,z+8*i,y-12,z+2*i,y-6,z,y-6],gold[3])
    line(z,y,z+7*i,y-11,light)
    diamond(z,y+2,2,2,pal[5])
   }
  }
  if(h===3){
   for(const i of [-1,1]){
    const ex=x+9*i,ey=y-7,u=round(sin(beat+i)*1.5)+round(acceleration*3)+(motion?.ear(i)??0)
    poly([ex-7*i,ey,ex+i*6-u*sg,ey-14+u,ex+5*i,ey+7],hair[0])
    poly([ex-6*i,ey,ex+i*5-u*sg,ey-13+u,ex+4*i,ey+5],hair[4])
    poly([ex-3*i,ey,ex+i*4-u*sg,ey-9+u,ex+3*i,ey+3],pal[3])
    poly([ex+i,ey+9,ex+i*7,ey+7,ex+i*4,ey+12,ex+i*6,ey+13,ex-2*i,ey+17],hair[4])
    line(ex,ey+11,ex+3*i,ey+10,pal[3])
   }
   poly([x-11,y-5,x-8,y-12,x+1,y-15,x+10,y-10,x+12,y-4,x+6,y-5,x+b,y+1,x-4,y-5],hair[4])
   path([x-9,y-7,x-4,y-11,x+3,y-12],light)
   diamond(x+b,y-5,2,3,red[3]);dot(x+b,y-6,light)
   const tx=x-sg*12,ty=y-2
   for(let k=0;k<5;k++)oval(tx+3*sin(k*1.257),ty+3*cos(k*1.257),2,2,pal[k%2?4:3])
   diamond(tx,ty,1,2,gold[4]);line(tx,ty+4,tx+sg,ty+8,gold[4]);dot(tx+sg,ty+9,red[4])
  }
  if(h===4){
   for(let k=-3;k<=3;k++){
    const z=x+sg*k*4,v=y-6+abs(k)*2,dx=z-sg*(9-k*2+3*acceleration)
    const dy=v-14+abs(k)*2+round(sin(beat+k)*1.8)+(motion?.crestY??0)
    poly([z-sg*6,v+3,dx,dy,z+sg*4,v-7,z+sg*4,v],pal[1])
    poly([z-sg*5,v,dx,dy,z+sg*3,v-6,z+sg*3,v],pal[3])
    path([dx,dy,z+sg,v-7,z-sg,v-4],pal[4],1)
    line(dx,dy,z,v-7,pal[5])
   }
   path([x-13,y-2,x+b,y-1,x+13,y-3],ink,2)
   path([x-12,y-2,x+b,y-1,x+12,y-3],gold[4])
   diamond(x+b,y-1,3,3,ice[2]);diamond(x+b,y-2,1,2,light)
   if(back)line(x-10,y+2,x+9,y+2,ice[3],1)
  }
 }


 function arm(i){
  const main=i===1,sign=Math.sign(R)*i, outward=side?flip:sign
  const left=h===4||h===3||h===1,up=main||left?raise:.1*raise
  const reach=(main?10:3)+swing*(main?11:3)-i*wave*step*.68-leap*4-prep*6+(motion?.reach(i)??0)
  const x=round(clamp(cx+R*i*(14+up*4)+F*reach+(side?2*flip:0),21,74))
  const y=round(clamp(cy+6-F*i*3+D*(2+4*swing)-up*14-swing*5-wave*i*2+5*fallen+3*jolt+(motion?.wrist(i)??0),29,71))
  const sx=cx+R*i*8,sy=cy-F*i*3
  const ex=(x+sx)/2+R*i*3-F*2,ey=(y+sy)/2+5-up*2
  path([sx,sy,ex,ey,x,y],ink,4);path([sx,sy,ex,ey,x,y],pal[2],3)
  path([sx-1,sy,ex-1,ey-2,x-1,y-1],pal[4])
  if(h===2)trimmed(sx,sy,6,5,pal)
  line(ex,ey,x,y,gold[1],2);line(ex-1,ey-1,x-1,y-1,gold[4])
  const grip=()=>{oval(x,y,4,4,ink);oval(x,y,3,3,leather[2]);line(x-2,y-1,x+2,y-1,gold[4],1);dot(x-1,y-2,light)}
  if(main&&motion)motion.hand=[x,y]
  if(!main&&h===2){
   const u=x+R*i*3
   trimmed(u,y,10,12,gold)
   oval(u,y,7,9,red[1]);oval(u,y,6,8,red[3])
   diamond(u,y,5,7,gold[4]);diamond(u,y,3,5,pal[1]);shine(u,y,3,light)
   return
  }
  if(!main&&h!==4){grip();if(blast>.2)shine(x+outward*4,y-4,round(4*blast),spark);return}
  // The weapon moves around the hand, keeping the handle fixed to the grip.
  const k=outward, thrust=swing+.3*leap
  const angle=.11+.13*wave+.24*acceleration+1.08*thrust-.5*prep+1.17*fallen+(motion?.sweep??0)
  const dx=k*sin(angle),dy=-cos(angle)
  const inset=loadout?.id==="maul"?9:4
  const pt=(l,w=0)=>[clamp(x+dx*l+dy*w,inset,95-inset),clamp(y+dy*l-dx*w,inset,95-inset)]
  const stroke=(a,b,c,r=0)=>line(...a,...b,c,r)
  if(loadout){
   const {id,color}=loadout, tint=parseInt(color.slice(1),16), k=outward
   const X=clamp(x+k*(5+3*swing),15,80),Y=clamp(y-12+3*sin(beat)+(motion?.sweep??0)*4,15,80)
   const highlight=0xfff8c4
   const circle=(u,v,a,b,p,q)=>{oval(u,v,a+1,b+1,ink);oval(u,v,a,b,p);oval(u,v,a-2,b-2,q)}
   const spoke=(a,b,t,r=0)=>line(...a,...b,t,r)
   const point=(r,angle)=>[X+sin(angle)*r,Y+cos(angle)*r]
   const pole=(u,v)=>{line(x,y,u,v,ink,2);line(x,y,u,v,leather[2],1);line(x-1,y,u-1,v,gold[4])}
   const glow=(u,v)=>shine(clamp(u,8,87),clamp(v,8,87),2+5*blast,tint)
   if(id==='sundial'){
    pole(X,Y);circle(X,Y,9,9,gold[3],gold[1])
    for(let j=0;j<8;j++){
     const a=j*PI/4+beat
     spoke(point(6,a),point(11,a),gold[3],1)
     dot(...point(10,a),light)
    }
    diamond(X,Y,6,6,gold[3]);shine(X,Y,4,highlight)
   }else if(id==='rift'){
    pole(X,Y)
    const tip=[X+k*8,Y-9]
    poly([x,y,X-5*k,Y-3,...tip,X+4*k,Y+5],pal[1])
    poly([x,y-2,X-3*k,Y-3,...tip,X+3*k,Y+3],tint)
    for(let i=0;i<3;i++)line(X-k*(3-i*2),Y-1-i*3,X+k*(4+i),Y-3-i*3,pal[3])
    line(x,y,...tip,light);glow(...tip)
   }else if(id==='briartrap'){
    pole(X,Y);circle(X,Y,8,8,pal[3],pal[0])
    for(let i=0;i<6;i++){
     const a=i*PI/3+beat
     poly([...point(8,a-.32),...point(11,a+.6),...point(7,a+.3)],tint)
     dot(...point(10,a+.6),light)
    }
    diamond(X,Y,4,5,pal[3]);glow(X,Y)
   }else if(id==='hawk'){
    for(let i=0;i<3;i++){
     const z=X+k*(2+i*3),v=Y-9+i*4
     poly([x,y,z-4*k,v+2,z+k*2,v-2,z+k*2,v+4,x+3*k,y],gold[2])
     path([x,y,z-4*k,v+3,z+2*k,v-2],tint,1)
    }
    glow(X+k*4,Y-7)
   }else if(id==='maul'){
    const top=pt(17)
    stroke(pt(-6),top,ink,3);stroke(pt(-6),top,leather[3],2);stroke(pt(3),top,gold[4])
    stroke(pt(17,7),pt(17,-7),ink,6)
    stroke(pt(17,7),pt(17,-7),gold[3],5)
    stroke(pt(17,6),pt(17,-6),gold[1],3)
    for(let i of [-1,1])stroke(pt(12,7*i),pt(22,7*i),gold[4],1)
    diamond(...top,4,5,red[3]);glow(...top)
   }else if(id==='bulwark'){
    const u=x,v=y-3
    poly([u-11,v-6,u,v-12,u+11,v-6,u+10,v+6,u,v+14,u-10,v+6],gold[0])
    poly([u-10,v-6,u,v-11,u+10,v-6,u+9,v+6,u,v+13,u-9,v+6],gold[4])
    poly([u-8,v-5,u,v-9,u+8,v-5,u+7,v+6,u,v+11,u-7,v+6],red[2])
    path([u-7,v-4,u,v+4,u+7,v-4],tint,2);diamond(u,v-3,3,5,gold[3]);glow(u,v-3)
    return
   }else if(id==='glaive'){
    pole(X,Y)
    for(let j=0;j<3;j++){
     const a=beat+j*tau/3
     poly([X,Y,...point(12,a),...point(10,a+1),...point(6,a+.5)],gold[2])
     path([...point(12,a),...point(10,a+1),...point(5,a+1.6)],tint,1)
     dot(...point(11,a),light)
    }
    diamond(X,Y,4,4,gold[4]);glow(X,Y)
   }else if(id==='lantern'){
    const u=X+sin(beat)*3,v=y-3
    pole(X,Y-6);line(X,Y-6,u,v-5,gold[4])
    circle(u,v,7,8,ice[1],tint)
    for(const z of [-1,1])line(u-6,v+z*7,u+6,v+z*7,gold[3],1)
    line(u,v+8,u+2*k,v+13,red[3],1);glow(u,v)
   }else if(id==='bell'){
    pole(X,Y)
    circle(X,Y,6,7,gold[2],tint)
    poly([X-5,Y,X+5,Y,X+9,Y+6,X-9,Y+6],gold[3])
    line(X-7,Y+4,X+7,Y+4,light)
    diamond(X+3*sin(beat),Y+8,2,3,pal[4]);glow(X,Y-3)
   }else if(id==='drum'){
    if(!main){line(x,y,x+F*9,y-10,leather[4],1);diamond(x+F*9,y-10,3,3,light)}
    else{
     const u=x+3*k,v=y-5
     circle(u,v,11,11,gold[3],ice[1])
     circle(u,v,8,8,ice[3],tint)
     for(let i=0;i<6;i++)diamond(u+sin(i*PI/3)*9,v+cos(i*PI/3)*9,1,1,gold[4])
     poly([u-5,v+1,u+2,v-7,u+1,v-1,u+5,v-1,u-1,v+6,u,v+1],ice[1])
     glow(u+4,v-4);return
    }
   }else if(id==='needle'){
    stroke(pt(-8),pt(21),ink,2);stroke(pt(-8),pt(21),ice[3],1);stroke(pt(2),pt(21),light)
    poly([...pt(9),...pt(16,-4),...pt(25),...pt(16,4)],ice[4])
    stroke(pt(11),pt(24),light,1);glow(...pt(16))
   }else{
    return baseArm()
   }
   grip();return
  }
  return baseArm()
  function baseArm(){

  if(h===0){
   const X=clamp(x+k*(4+8*thrust-5*prep+wave*2),12,83),Y=clamp(y-22+thrust*7+fallen*9+(motion?.sweep??0)*5,11,78)
   const ax=x-(X-x)*.58,ay=y+(y-Y)*.63
   line(ax,ay,X,Y,ink,2);line(ax,ay,X,Y,leather[3],1);line(ax-1,ay,X-1,Y,gold[4])
   diamond(ax,ay,2,3,gold[3])
   for(const z of [1,-1]){
    path([X,Y+5,X+6*z,Y+2,X+8*z,Y-5],gold[0],2)
    path([X,Y+4,X+6*z,Y+1,X+8*z,Y-5],gold[3],1)
    line(X+z*5,Y+1,X+z*7,Y-4,gold[5])
   }
   diamond(X,Y-2,5,7,pal[0]);diamond(X,Y-2,4,6,ice[2]);diamond(X,Y-2,3,5,ice[4]);shine(X,Y-3,3,light)
   if((motion?.twinkle??((index%4)===0))||blast>.2)shine(X+k*4,Y-7,3,spark)
  }
  if(h===1){
   const z=side?flip:sign
   const w=x-z*(7+4*prep),q=w-z*(4+5*prep-3*swing)
   const bow=[w,y-18,x+2*z,y-10,x+4*z,y,x+2*z,y+10,w,y+18]
   path([w,y-18,q,y,w,y+18],0xb9fff0)
   path(bow,ink,2);path(bow,gold[2],1);path(bow.map((v,j)=>j%2===0?v+z:v),gold[4])
   for(const f of [-1,1]){
    poly([x+z,y+f*9,x-z,y+f*15,x+6*z,y+f*14],pal[4])
    line(x,y+f*13,x+5*z,y+f*14,light);diamond(w,y+f*18,2,2,pal[4])
   }
   const tip=x+z*(11+2*swing)
   line(q,y,tip,y,leather[1],1);line(q,y-1,tip,y-1,pal[5])
   diamond(tip,y,4,3,pal[4]);line(tip-z*2,y,tip+z*4,y,light)
  }
  if(h===2){
   const length=min(29,(89-x)/max(.001,dx),(x-6)/max(.001,-dx),y-4)
   stroke(pt(-6),pt(6),leather[1],2)
   poly([...pt(3,-3),...pt(length*.62,-4),...pt(length),...pt(length*.62,4),...pt(3,3)],pal[0])
   poly([...pt(4,-2),...pt(length*.62,-3),...pt(length-1),...pt(length*.62,3),...pt(4,2)],pal[4])
   stroke(pt(4),pt(length-1),light,1)
   stroke(pt(4,-6),pt(4,6),gold[1],2);stroke(pt(5,-6),pt(5,6),gold[4],1)
   diamond(...pt(5),2,2,red[3]);diamond(...pt(-5),2,2,gold[4])
   if(swing>.4)shine(...pt(length-1),3,light)
  }
  if(h===3){
   const spread=.56+.36*raise+.32*swing-.25*prep+.05*sin(beat)
   let prev
   for(let r=0;r<9;r++){
    const a=(r-4)*spread/4+.31+.53*thrust-.25*prep
    const ray=l=>[x+k*sin(a)*l,y-cos(a)*l]
    const end=ray(17)
    if(prev){
     poly([x,y,...prev,...end],r%2?pal[3]:pal[4])
     stroke(prev,end,gold[4],1)
    }
    stroke([x,y],end,r%2?hair[4]:red[1]);diamond(...ray(13),1,1,light)
    prev=end
   }
  }
  if(h===4){
   const u=k*(i>0?1:-1),tx=clamp(x+u*(9+5*swing),5,90),ty=y-10+4*wave*i-raise*4
   line(x-u*6,y+5,tx,ty,ink,3);line(x-u*6,y+5,tx,ty,ice[2],2)
   line(x-u*6,y+4,tx,ty-1,ice[5]);line(x,y,tx,ty,ice[4])
   diamond(tx,ty,3,4,ice[4]);shine(tx,ty,2,light)
   if(blast>.1||swing>.55)path([tx,ty,tx-u*6,ty-5,tx-u*2,ty-7,tx-u*6,ty-12],light,1)
  }
  grip()
  }
 }
 if(front){cape();scarf()}
 leg(armOrder[1]);leg(armOrder[0])
 const far=side?-1:armOrder[0]
 arm(far);torso()
 if(back){cape();scarf()}
 if(back&&h===1){
  path([cx-6,cy+12,cx+8,cy-5],ink,4)
  line(cx-6,cy+12,cx+8,cy-5,leather[3],3)
  for(let i=0;i<3;i++)line(cx+6+i,cy-3+i,cx+11+i,cy-10+i,gold[4])
 }
 head()
 arm(-far)
 d.edge()
 if(!motion&&loadout&&blast>0){
  const tint=parseInt(loadout.color.slice(1),16)
  for(let k=0;k<7;k++){
   const a=k*tau/7+beat,amp=12+blast*7
   const x=cx+F*12+R*8,y=cy+2+D*8
   const u=clamp(x+amp*cos(a),5,90),v=clamp(y+amp*sin(a),5,90)
   if(k%2)shine(u,v,2+2*blast,tint,round(blast*255))
   else line(u,v,u-cos(a)*4,v-sin(a)*4,tint,1,round(blast*200))
  }
 }
 if(!motion&&leap>.1){
  for(let i=0;i<5;i++){
   const x=48-F*(21+7*cos(beat+i))+R*13*sin(i*4.2), y=55-D*16+i*3
   line(x,y,x-F*leap*13,y-D*leap*9,spark,i%2,140)
  }
 }
 if(act===7||skillPose){
  for(let i=0;i<(skillPose?7:4);i++){
   const p=(t+i*.381)%1,u=beat+i*7.4
   const xx=48+cos(u)*(30+6*p),yy=76-p*55+sin(u)*5
   const strength=sin(PI*p)
   if(strength>.14)shine(xx,yy,round(1+strength*3),spark,round(210*strength))
  }
 }
 if(!motion&&act===6&&index<4)for(let k=0;k<4;k++){
  const a=PI*(.1+.26*k),l=12+index*4
  line(hx+cos(a)*l,hy-sin(a)*l,hx+cos(a)*(l+4),hy-sin(a)*(l+4),red[4],1)
 }
 if(motion)motion.accents(d,cx,cy,hx,hy,F,D,R,spark,gold,pal)
 return d
}

const {weapons}=JSON.parse(readFileSync(new URL('../bolts/looks.json',import.meta.url)))
// Each entry defines the zero-based release frame, motion family and pose cue.
const beats=[
 [8,1,'Lift the rod and cast a star.'],[10,2,'Wind the disk back, then release a ring.'],[7,0,'Write a gate in the air with a quick flick.'],
 [7,0,'Draw and loose a straight shot.'],[9,2,'Place a slowing snare.'],[6,0,'Slash across the opposite flank.'],
 [10,0,'Hold the maul overhead and drive down.'],[9,2,'Brace behind twin shields, then shove.'],[7,0,'Sweep the glaive across the lane.'],
 [6,0,'Open the fan on a petal flick.'],[9,1,'Lift the spirit light and let it swing.'],[8,2,'Sound the chime in a rising arc.'],
 [9,0,'Two punches with the first on frame 5.'],[10,2,'Tap the drum twice, with the first beat on frame 5.'],[6,0,'Drive the needle straight ahead.']
]
export {pose,roster,actions,directions,weapons,beats}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
 publishHeroes()
}
function publishHeroes(){
const catalog=[]
if(!process.argv.includes("--loadouts-only")){
for(const [h,[actor,skill,n,rate]] of roster.entries()){
 mkdirSync(new URL(actor+'/',home),{recursive:true})
 for(const [i,[action,count,fps]] of actions.entries()){
  const frames=count||n
  for(const [dir,direction] of directions.entries()){
   const file=actor+'/'+action+'-'+direction+'.png'
   const cells=Array.from({length:frames},(_,j)=>pose(h,dir,i,j,frames))
   const hits=saveStrip(new URL(file,home),cells)
   if(hits||cells.some(c=>c.clipped()))console.log('Check borders',file,hits,cells.map((c,j)=>c.clipped()?j:'').join(' '))
   const text=i===5?skill:action
   const extras=['Three star pulses on frames 1, 6 and 11.','Release at frame 12.','Hold for three cycles.','Hold for four cycles.','Three discharges on frames 1, 8 and 15.']
   catalog.push({file,title:[actor,text,direction].join(' · '),note:notes[i]+(i===5?' '+extras[h]:''),kind:'sprite',tags:[actor,text,direction,action],actor,action,direction,pivot:[48,75],frames,columns:frames,frameWidth:96,frameHeight:96,fps:fps||rate,loop:i<3||i===5&&(h===2||h===3)})
  }
 }
}
writeFileSync(new URL('catalog.json',home),JSON.stringify(catalog,null,2))
console.log(catalog.length+' strips, '+catalog.reduce((s,c)=>s+c.frames,0)+' frames')

}
const specials=[]
const folder=new URL('../../atlas/loadouts/',import.meta.url)
for(const [i,w] of weapons.entries()){
 const actor=w.hero, h=roster.findIndex(r=>r[0]===actor)
 const [release,mode,note]=beats[i]
 mkdirSync(new URL(w.id+'/',folder),{recursive:true})
 for(const [j,direction] of directions.entries()){
  const file=w.id+'/'+direction+'.png'
  const frames=16,fps=[24,22,28,30,24,30,20,22,27,30,22,24,30,26,30][i]
  const cells=Array.from({length:frames},(_,k)=>pose(h,j,4,k,frames,{...w,release,mode}))
  const edges=saveStrip(new URL(file,folder),cells)
  if(edges||cells.some(c=>c.clipped()))console.log('Border',file,edges,cells.map((c,k)=>c.clipped()?k:'').join(' '))
  specials.push({file,actor,direction,weapon:w.name,weaponId:w.id,action:'Technique',title:[actor,w.name,direction].join(' · '),kind:'sprite',tags:[actor,w.name,direction],note:note+' Main release on frame '+(release+1)+'.',releaseFrame:release,pivot:[48,75],frames,columns:frames,frameWidth:96,frameHeight:96,loop:false,fps})
 }
}
writeFileSync(new URL('catalog.json',folder),JSON.stringify(specials,null,2))
console.log(specials.length+' techniques')
}
