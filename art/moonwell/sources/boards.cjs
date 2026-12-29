// Re-render printable reference plates. Install Playwright and Chromium first.
const { chromium } = require('playwright'),fs=require('node:fs')
process.chdir(__dirname+'/..')
const font=(p)=>'data:font/woff2;base64,'+fs.readFileSync('fonts/'+p).toString('base64')
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
;(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM})
const page=await browser.newPage()
await page.setContent(`<style>@font-face{font-family:Jersey;src:url(${font('jersey-10-latin-400-normal.woff2')})}
@font-face{font-family:Text;src:url(${font('space-grotesk-latin-500-normal.woff2')})}</style>`)
await page.evaluate(()=>Promise.all(['Jersey','Text'].map(n=>document.fonts.load('24px '+n))))
for(const folder of process.argv.slice(2)){
const root='atlas/'+folder+'/',hero=folder==='heroes'||folder==='loadouts'
fs.mkdirSync(root+'plates',{recursive:true})
const data=read(root+'catalog.json').filter(t=>t.kind!=='sheet')
const boards=[]
const uniq=key=>[...new Set(data.map(r=>r[key]))]
const names=uniq('actor'),actions=uniq('action'),directions=uniq('direction')
const only=values=>data.find(r=>Object.keys(values).every(k=>r[k]===values[k]))
async function emit(file,title,note,labels,rows,cellWidth,cellHeight){
 const grid=rows.map(row=>({...row,cells:row.cells.map(([s,n])=>({src:'data:image/png;base64,'+fs.readFileSync(root+s.file).toString('base64'),i:n,w:s.frameWidth,h:s.frameHeight}))}))
 const png=await page.evaluate(async({title,note,labels,grid,cellWidth,cellHeight,hero})=>{
 const canvas=document.createElement('canvas')
 const W=canvas.width=labels.length*cellWidth+314,H=canvas.height=grid.length*cellHeight+268
 const c=canvas.getContext('2d');c.imageSmoothingEnabled=false
 const text=(t,x,y,s,color='#fff2d5',font='Jersey',align='left')=>{c.font=s+'px '+font;c.textAlign=align;c.fillStyle=color;c.fillText(t,x,y)}
 const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
 const gold='#ffcb65',teal='#67ebd3',dim='#acaacf'
 box(0,0,W,H,'#0a0b1b')
 box(0,0,W,6,gold)
 text('SPELL FLOOD    /    MOONWELL ARCHIVE',46,49,21,teal,'Text')
 text(hero?'01    /    HERO MOTION':'02    /    PROJECTILE STUDIES',W-44,49,20,gold,'Text','right')
 text(title,43,120,76)
 text(note,46,154,21,dim,'Text')
 for(let i=0;i<labels.length;i++)text(labels[i],270+cellWidth*(i+.5),201,24,gold,'Jersey','center')
 for(const [j,row] of grid.entries()){
  const y=216+cellHeight*j
  box(40,y,226,cellHeight-4,'#191931')
  box(40,y,5,cellHeight-4,['#ae87ff','#7ae6ac','#ffc95d','#ff96b8','#6adfff'][j%5])
  text(row.title,63,y+cellHeight/2-1,36)
  text(row.sub,64,y+cellHeight/2+26,17,teal,'Text')
  await Promise.all(row.cells.map(async({src,i,w,h},k)=>{
   const x=270+cellWidth*k
   box(x,y,cellWidth-4,cellHeight-4,(k+j)%2?'#171a34':'#14152c')
   const im=new Image();im.src=src;await im.decode()
   const s=Math.min(cellWidth/w,cellHeight/h)
   const X=Math.floor(x+(cellWidth-w*s)/2),Y=Math.floor(y+(cellHeight-h*s)/2)
   if(hero){c.fillStyle='#080a1e';c.beginPath();c.ellipse(X+48*s,Y+75*s,17*s,4*s,0,0,Math.PI*2);c.fill()}
   c.drawImage(im,w*i,0,w,h,X,Y,w*s,h*s)
  }))
 }
 text(hero?'96 × 96   /   Foot pivot 48, 75    •    Contact shadows for preview only':'120 × 48   /   Head pivot 96, 24    •    Travel to the right',44,H-18,17,dim,'Text')
 text('SPELL FLOOD     ✦',W-44,H-18,21,gold,'Jersey','right')
 return canvas.toDataURL().split(',')[1]
 },{title,note,labels,grid,cellWidth,cellHeight,hero})
 fs.writeFileSync(root+'plates/'+file+'.png',Buffer.from(png,'base64'))
 boards.push({file:'plates/'+file+'.png',title,note,kind:'sheet',tags:[folder,'Reference board']})
}
if(folder==='loadouts'){
 const weapons=uniq('weapon')
 await emit('00-release','Signature techniques','Five moments of each attack facing southeast. Release refers to the highlighted event in the original strip.',['Rest','Prepare','Release','Follow-through','Settle'],weapons.map(weapon=>{
  const s=only({weapon,direction:'SE'})
  return {title:weapon,sub:s.actor+'   /   '+s.fps+' fps',cells:[0,s.releaseFrame-3,s.releaseFrame,s.releaseFrame+2,15].map(f=>[s,f])}
 }),192,192)
 for(const [i,actor] of names.entries()){
  await emit('0'+(i+1)+'-'+actor,actor+'   /   Weapon techniques','The main release pose in all eight directions. Compare the handle, forward silhouette and off hand.',directions,weapons.filter(w=>only({weapon:w}).actor===actor).map(weapon=>({title:weapon,sub:'Release   /   '+(only({weapon}).releaseFrame+1),cells:directions.map(direction=>{const s=only({weapon,direction});return [s,s.releaseFrame]})})),192,192)
 }
}else if(hero){
 await emit('00-turnarounds','Eight ways to face the flood','Five hero silhouettes in a relaxed stance. Follow each row from south through east and back around.',directions,names.map(actor=>({title:actor,sub:only({actor,action:'Skill'}).tags[1],cells:directions.map(direction=>[only({actor,direction,action:'Idle'}),1])})),192,192)
 for(const [i,actor] of names.entries()){
  await emit('0'+(i+1)+'-'+actor,actor+'   /   '+only({actor,action:'Skill'}).tags[1],'Eight samples per action, facing southeast. The playback rate belongs to the complete strip.',Array.from({length:8},(_,i)=>Math.round(i/7*100)+'%'),actions.map(action=>{
  const s=only({actor,action,direction:'SE'})
  return {title:action==='Skill'?s.tags[1]:action,sub:s.frames+' frames   /   '+s.fps+' fps',cells:Array.from({length:8},(_,j)=>[s,Math.round((s.frames-1)*j/7)])}
  }),192,192)
 }
 for(const [i,action] of actions.entries()){
  await emit('1'+i+'-'+action,action+'   /   Direction study','Compare how the weapon and silhouette change at the same point in each direction.',directions,names.map(actor=>({title:actor,sub:only({actor,action}).tags[1],cells:directions.map(direction=>{
    const s=only({actor,direction,action})
    return [s,Math.round((s.frames-1)*[0,.22,.22,.45,.47,.70,.25,.80,.94][i])]
  })})),192,192)
 }
}else{
 const masks=uniq('mask'),weapons=uniq('weapon')
 const recipe=mask=>only({mask}).recipe
 for(let i=0;i<5;i++){
  const actor=names[i],w=weapons.slice(i*3,i*3+3)
  await emit('0'+(i+1)+'-'+actor,actor+'   /   Fusion wakes','Read each weapon across time. One row combines all the elements named at left.',w.flatMap(k=>[k,'Midflight','Afterglow']),masks.map(mask=>({title:recipe(mask),sub:mask?'Fusion  '+mask.toString(2).padStart(4,'0'):'Base shot',cells:w.flatMap(weapon=>[0,3,6].map(f=>[only({weapon,mask}),f]))})),180,86)
 }
 await emit('00-fusions','Fifteen weapons, one spell','Five key recipes for each weapon. All sixteen combinations are available in the frame viewer.',[0,3,6,12,15].map(recipe),weapons.map(weapon=>({title:weapon,sub:only({weapon}).actor,cells:[0,3,6,12,15].map(mask=>[only({weapon,mask}),3])})),240,96)
}
fs.writeFileSync(root+'catalog.json',JSON.stringify([...data,...boards],null,2))
console.log(folder,boards.length+' plates')
}
await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
