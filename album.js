const albumInfo=new WeakMap(),reading=new WeakSet(),jobs=[]
let running=0
// Single source for the title and artist shown in rows, collections, search and
// on the lock screen. Priority: local edits, file tags, then "Artist - Title".
function trackInfo(t){
 const info=albumInfo.get(t)||t.open||{},edit=t.meta||{}
 const parts=t.name.split(/\s+[-–—]\s+/)
 const byFile=(t.file||t.cloud)&&parts.length>1&&parts[0].length<48
 return {
  name:edit.name||info.name||info.title||(byFile?parts.slice(1).join(' – '):t.name),
  artist:edit.artist||info.artist||(byFile&&!/^\d+$/.test(parts[0])?parts[0]:''),
  album:edit.album||info.album||'',
  genre:edit.genre||info.genre||'',
  year:edit.year||(info.year?String(info.year):''),
  art:edit.cover||(!lostArt.has(info.art)&&info.art)||t.art+'.jpg'
 }
}
// A cover from the network may be out of reach: the picture of Unda takes its place.
const lostArt=new Set()
document.addEventListener('error',e=>{const i=e.target,src=i.getAttribute?.('src');if(i.tagName!=='IMG'||!/^https:/.test(src)||!tracks.concat(queue).some(t=>t.open?.art===src))return;lostArt.add(src);i.src='0.jpg'},true)
window.addEventListener('online',()=>{lostArt.clear();if(current)paintTrack(current)})
function paintTrack(t,row){
 const info=albumInfo.get(t)
 const {name,artist:known,art}=trackInfo(t),artist=known||t.source
 if(row){
  const title=row.querySelector('b')
  title.textContent=name;title.title=t.name
  row.querySelector('small').textContent=missing(t)?'Reconectează':artist+(t.cloud&&!fileOf(t)?artist===t.source?'':' · '+t.source:t.open?' · Audius':!t.file&&!t.cloud&&!t.id.startsWith('demo')?' · Online':'')
  const image=row.querySelector('img')
  if(image.getAttribute('src')!==art)image.src=art
  const long=info?.duration||t.open?.duration;if(long)row.querySelector('time').textContent=fmt(long)
 }
 if(current===t){
  $('song').textContent=name;$('song').title=t.name;$('artist').textContent=artist
  if($('cover').getAttribute('src')!==art)$('cover').src=art
  announceTrack(t)
 }
}
function loadAlbum(t,row){
 if(!fileOf(t)||albumInfo.has(t))return
 if(row)tRows.set(t,row)
 if(reading.has(t))return
 reading.add(t)
 jobs.push(t);pump()
}
const tRows=new WeakMap()
// Every imported file is scanned, not only the visible rows: search, groups and
// filters need the tags of the whole library.
function scanTags(){for(const t of tracks)if(fileOf(t)&&!reading.has(t))loadAlbum(t)}
// Tags and reduced covers are cached apart from the library, so that a start
// does not parse every file again. The cache can be lost without consequences.
let tagStore
function tagCache(mode,run){
 tagStore??=new Promise((ok,no)=>{
  const op=indexedDB.open('unda-cache',1)
  op.onupgradeneeded=()=>op.result.createObjectStore('tags')
  op.onsuccess=()=>ok(op.result);op.onerror=()=>no(op.error)
 })
 return tagStore.then(base=>request(run(base.transaction('tags',mode).objectStore('tags'))))
}
const stamp=f=>f.name+':'+f.size+':'+f.lastModified
async function smallCover(url){
 const image=await createImageBitmap(await (await fetch(url)).blob()),side=Math.min(512,Math.max(image.width,image.height))
 const c=document.createElement('canvas'),k=side/Math.max(image.width,image.height)
 c.width=Math.max(1,Math.round(image.width*k));c.height=Math.max(1,Math.round(image.height*k))
 c.getContext('2d').drawImage(image,0,0,c.width,c.height);image.close()
 const blob=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.86))
 return blob.arrayBuffer()
}
const coverURL=bytes=>URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}))
async function readTags(t){
 const file=fileOf(t),id=stamp(file)
 try{
  const saved=await tagCache('readonly',s=>s.get(keyOf(t)))
  if(saved?.id===id&&saved.v===3)return {...saved.info,art:saved.cover?coverURL(saved.cover):null}
 }catch{}
 const info=await readAlbum(file)
 try{
  let cover=null
  if(info.art){cover=await smallCover(info.art);URL.revokeObjectURL(info.art);info.art=coverURL(cover)}
  const {art,...rest}=info
  await tagCache('readwrite',s=>s.put({id,v:3,info:rest,cover},keyOf(t)))
 }catch{}
 return info
}
let viewsTimer
function tagsChanged(){
 clearTimeout(viewsTimer)
 viewsTimer=setTimeout(()=>{if(!running&&window.collectionLabel?.())render();else window.updateViews?.()},250)
}
function pump(){
 while(jobs.length&&running<2){
  const t=jobs.shift();running++
  readTags(t).then(info=>{
   if(!tracks.includes(t)){if(info.art)URL.revokeObjectURL(info.art);return}
   albumInfo.set(t,info);paintTrack(t,tRows.get(t));tagsChanged();window.metadataReady?.(t)
  }).catch(()=>albumInfo.set(t,{})).finally(()=>{running--;pump()})
 }
}
function releaseArt(t){
 const art=albumInfo.get(t)?.art
 if(art)URL.revokeObjectURL(art)
 albumInfo.delete(t);tRows.delete(t);reading.delete(t)
 tagCache('readwrite',s=>s.delete(keyOf(t))).catch(()=>{})
 window.forgetQuality?.(t)
}
document.addEventListener('input',e=>{if(e.target.type==='range')fillSlider(e.target)})
function fillSlider(slider){
 const min=+slider.min||0,max=Number(slider.max||100)
 slider.style.setProperty('--pos',(Number(slider.value)-min)/(max-min||1)*100+'%')
}
document.addEventListener('DOMContentLoaded',()=>{
 document.querySelectorAll('input[type=range]').forEach(fillSlider)
 const draw=()=>fillSlider($('seek'))
 eachPlayer(player=>{
  for(const name of ['timeupdate','loadedmetadata','emptied'])player.addEventListener(name,draw)
 })
 for(const button of document.querySelectorAll('button[aria-label]'))button.title=button.title||button.ariaLabel
})
