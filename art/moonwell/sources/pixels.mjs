// Standalone integer pixel painter and RGBA PNG writer. Requires Node 22.15+.
import {deflateSync,crc32} from 'node:zlib'
import {writeFileSync} from 'node:fs'
export const ramp = s => s.split(' ').map(x=>Number.parseInt(x,16))
export const ink = 0x100d29, light=0xfffee0
export const {PI,sin,cos,round,abs,pow,min,max,hypot}=Math, tau=2*PI
export const clamp=(v,a=0,b=1)=>min(b,max(a,v))
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b}
function chunk(tag,b){
 const data=Buffer.concat([Buffer.from(tag),b])
 return Buffer.concat([u32(b.length),data,u32(crc32(data))])
}
export function png(w,h,rgba){
 const scan=Buffer.alloc(h*(4*w+1))
 for(let y=0;y<h;y++)scan.set(rgba.subarray(4*w*y,4*w*(y+1)),1+(w*4+1)*y)
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([u32(w),u32(h),Buffer.from([8,6,0,0,0])])),
 chunk('IDAT',deflateSync(scan)),chunk('IEND',Buffer.alloc(0))])
}
export function tile(w,h){
 const px=new Uint8Array(w*h*4)
 let out=false
 function dot(x,y,c,a=255){
  x=round(x);y=round(y)
  if(x<0||x>=w||y<0||y>=h){if(a>80)out=true;return}
  const i=(w*y+x)*4
  if(a>=255||px[i+3]===0){px[i]=c>>16;px[i+1]=c>>8;px[i+2]=c;px[i+3]=a;return}
  const b=px[i+3]*(1-a/255),t=a+b
  px[i]=round(((c>>16)*a+b*px[i])/t)
  px[i+1]=round((((c>>8)&255)*a+b*px[i+1])/t)
  px[i+2]=round(((c&255)*a+b*px[i+2])/t)
  px[i+3]=round(t)
 }
 function oval(x,y,rx,ry,c,a=255){
  x=round(x);y=round(y);rx=max(0,round(rx));ry=max(0,round(ry))
  for(let j=-ry;j<=ry;j++){
   const r=round(rx*Math.sqrt(1-j*j/((ry+.14)**2)))
   for(let k=-r;k<=r;k++)dot(x+k,y+j,c,a)
  }
 }
 function line(x,y,x1,y1,c,r=0,a=255){
  const n=max(1,Math.ceil(max(abs(x-x1),abs(y-y1))))
  for(let i=0;i<=n;i++){
   const u=x+(x1-x)*i/n,v=y+(y1-y)*i/n
   if(r>0)oval(u,v,r,r,c,a);else dot(u,v,c,a)
  }
 }
 function path(points,c,r=0,a=255){
  for(let i=2;i<points.length;i+=2)line(points[i-2],points[i-1],points[i],points[i+1],c,r,a)
 }
 function poly(p,c,a=255){
  const ys=p.filter((v,i)=>i%2)
  for(let y=Math.ceil(min(...ys));y<=max(...ys);y++){
   const cuts=[]
   for(let j=p.length-2,i=0;i<p.length;j=i,i+=2){
    if((p[i+1]>y)!=(p[j+1]>y))cuts.push(p[i]+(p[j]-p[i])*(y-p[i+1])/(p[j+1]-p[i+1]))
   }
   cuts.sort((a,b)=>a-b)
   for(let j=0;j<cuts.length-1;j+=2)
    for(let x=round(cuts[j]);x<=round(cuts[j+1]);x++)dot(x,y,c,a)
  }
  path(p.concat(p.slice(0,2)),c,0,a)
 }
 function diamond(x,y,rx,ry,c,a=255){poly([x-rx,y,x,y-ry,x+rx,y,x,y+ry],c,a)}
 function shine(x,y,r,c,a=255){
  line(x-r*.75,y,x+r*.75,y,c,0,a);line(x,y-r,x,y+r,c,0,a)
  if(r>3)diamond(x,y,1,1,c,a)
  dot(x,y,light,a)
 }
 function mist(x,y,r,c,opacity=.5){
  for(let j=max(-r,-y);j<=min(r,h-1-y);j++)for(let k=max(-r,-x);k<=min(r,w-1-x);k++){
   const d=(j*j+k*k)/(r*r)
   if(d<1)dot(x+k,y+j,c,round(255*opacity*(1-Math.sqrt(d))**2))
  }
 }
 function edge(col=ink){
  const cp=px.slice()
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(y*w+x)*4+3
   if(cp[i]<32&&((x&&cp[i-4]>=240)||(x<w-1&&cp[i+4]>=240)||cp[i+4*w]>=240||cp[i-4*w]>=240))dot(x,y,col)
  }
 }
 return {dot,oval,line,path,poly,diamond,shine,mist,edge,px,w,h,clipped:()=>out}
}
export function saveStrip(file,cells){
 const {w,h}=cells[0],W=w*cells.length,buf=new Uint8Array(W*h*4)
 let edgeHits=0
 for(const [j,cell] of cells.entries()){
  for(let y=0;y<h;y++){
   const row=cell.px.subarray(y*w*4,(y+1)*w*4)
   buf.set(row,(y*W+j*w)*4)
   for(let x=0;x<w;x++)if((x===0||y===0||x===w-1||y===h-1)&&row[x*4+3]>75)edgeHits++
  }
 }
 writeFileSync(file,png(W,h,buf))
 return edgeHits
}
