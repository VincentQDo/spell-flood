// Produce a lightweight manifest just for the animated sprites. Do this after compile.mjs.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const source=read('library.json')
const clips={},cache=new Map()
for(const r of source.items.filter(item=>item.n>1)){
 const dir='atlas/'+r.group+'/'
 if(!cache.has(dir)){
  const details=existsSync(dir+'frames.json')?read(dir+'frames.json'):{}
  const entries=read(dir+'catalog.json').map(row=>[dir+row.file,{...row,...details[row.file]}])
  cache.set(dir,new Map(entries))
 }
 const item=cache.get(dir).get(r.path)
 const id=r.path.slice(6,-4)
 const {anchor,pivot,clips:segments,mode,releaseFrame,press,release,activeMs,skillPulsesMs}=item
 const p=pivot||anchor
 const origin=!p?[.5,.5]:p.some(n=>n>1)?[p[0]/r.w,p[1]/r.h]:p
 const loop=item.loop??(mode==='loop'||r.group==='world')
 const ms=r.times||Array(r.n).fill(1000/r.fps)
 if(ms.length!==r.n||ms.some(n=>!(n>0))||origin.some(n=>n<0||n>1))throw Error(id)
 clips[id]={url:r.path,w:r.w,h:r.h,n:r.n,origin,ms,loop,mode,segments,releaseFrame,press,release,activeMs,skillPulsesMs}
}
writeFileSync('runtime.json',JSON.stringify(clips))
console.log(Object.keys(clips).length+' clips ready')
