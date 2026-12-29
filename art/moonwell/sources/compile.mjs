// Build both the unzipped library and a single-file portable sprite player.
// Requires Node 22+. The largest static paintings stay in the library.
import {readdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const items=[],counts={}
const shelves={heroes:'Heroes',loadouts:'Loadouts',bolts:'Projectiles',effects:'Effects',particles:'Particles',mobs:'Enemies',bosses:'Bosses',hazards:'Warnings',world:'World',ui:'Interface',icons:'Icons',encounters:'Encounters',sheets:'Boards',concepts:'Concepts'}
const byCategory=Object.keys(shelves)
for(const group of byCategory){
 const folder='atlas/'+group+'/'
 if(!existsSync(folder+'catalog.json'))continue
 const meta=existsSync(folder+'frames.json')?read(folder+'frames.json'):{}
 const rows=read(folder+'catalog.json')
 const stats=counts[group]={images:0,clips:0,frames:0,boards:0}
 for(const row of rows){
  const path=folder+row.file,details=meta[row.file]||{}
  const png=readFileSync(path)
  const n=row.frames??1,x=row.columns||n,y=Math.ceil(n/x)
  const w=png.readUInt32BE(16)/x,h=png.readUInt32BE(20)/y
  if(!Number.isInteger(w)||!Number.isInteger(h)||n>1&&(row.frameWidth&&row.frameWidth!==w||row.frameHeight&&row.frameHeight!==h))throw Error(path+' grid')
  const times=Array.isArray(details.poses)?details.poses.map(p=>p.ms):row.frameDurationsMs
  const states=Array.isArray(details.poses)&&details.poses[0]?.state?details.poses.map(p=>p.state):null
  const fps=row.fps||(!times&&n>1?12:null)
  const shelf=row.kind==='particle'?'particles':row.kind==='sheet'?'sheets':group
  const {title,note,tags,actor,action,direction,weapon,recipe,placement,overlayFor,previewFrame}=row
  items.push({shelf,group,path,title,note,tags,actor,action,direction,weapon,recipe,placement,overlayFor:overlayFor?folder+overlayFor:null,previewFrame:previewFrame??Math.floor(n*.38),kind:row.kind,n,x,y,w,h,times,states,fps})
  stats.images++
  if(n>1){stats.clips++;stats.frames+=n}
  if(row.kind==='sheet')stats.boards++
 }
 const extra=readdirSync(folder,{recursive:true}).filter(f=>f.endsWith('.png')&&!rows.some(r=>r.file===f))
 if(extra.length)console.log('Not indexed',group,extra.length,extra.slice(0,3))
}
const themes=['Elemental reactions','Bolt families','Particle vocabulary','Regional bestiary','Shrine champions','Boss portraits','Thornveil Wood','Glimmerfen','Cinder Scar','Sunpetal Vale','Moonwell Crossroads','Orin','Briar','Valka','Yuzu','Raik','Combat HUD','Upgrade frames','Relics','Touch flow']
for(const [i,name] of readdirSync('concepts').filter(f=>f.endsWith('.png')).sort().entries()){
 const path='concepts/'+name,b=readFileSync(path)
 items.push({shelf:'concepts',group:'concepts',path,title:themes[i],note:'Concept art for visual direction. Use the atlas entries for animation and exact alignment.',tags:['Concept art'],n:1,x:1,y:1,w:b.readUInt32BE(16),h:b.readUInt32BE(20),previewFrame:0,kind:'concept'})
}
console.table(counts)
const total=items.reduce((s,r)=>s+(r.n>1?r.n:0),0)
const clips=items.filter(r=>r.n>1).length
console.log(items.length,'images /',clips,'strips /',total,'frames')
writeFileSync('library.json',JSON.stringify({counts,images:items.length,clips,frames:total,items},null,2))
const raw=readFileSync('sources/studio.html','utf8')
const asUri=(f,type)=>'data:'+type+';base64,'+readFileSync(f).toString('base64')
const html=raw.replace('JERSEY_FILE',asUri('fonts/jersey-10-latin-400-normal.woff2','font/woff2')).replace('GROTESK_FILE',asUri('fonts/space-grotesk-latin-500-normal.woff2','font/woff2'))
for(const portable of [false,true]){
 const list=items.filter(t=>!portable||!['sheets','concepts'].includes(t.shelf)).map(t=>({...t,src:portable?asUri(t.path,'image/png'):t.path}))
 const payload=JSON.stringify({shelves,portable,list,total}).replaceAll('<','\\u003c')
 writeFileSync(portable?'../Spell-Flood-Frame-Viewer.html':'index.html',html.replace('LIBRARY_DATA',()=>payload))
}
