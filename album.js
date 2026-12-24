const albumInfo=new WeakMap(),reading=new WeakSet(),jobs=[]
let running=0
function paintTrack(t,row){
 const info=albumInfo.get(t)
 const parts=t.name.split(/\s+[-–—]\s+/)
 const byFile=t.file&&parts.length>1&&parts[0].length<48
 const name=info?.name||(byFile?parts.slice(1).join(' – '):t.name)
 const artist=info?.artist||(byFile?parts[0]:t.source)
 const art=info?.art||t.art+'.jpg'
 if(row){
  const title=row.querySelector('b')
  title.textContent=name;title.title=t.name
  row.querySelector('small').textContent=missing(t)?'Reconectează':artist
  const image=row.querySelector('img')
  if(image.getAttribute('src')!==art)image.src=art
  if(info?.duration)row.querySelector('time').textContent=fmt(info.duration)
 }
 if(current===t){
  $('song').textContent=name;$('song').title=t.name;$('artist').textContent=artist
  if($('cover').getAttribute('src')!==art)$('cover').src=art
 }
}
function loadAlbum(t,row){
 if(!t.file||albumInfo.has(t))return
 tRows.set(t,row)
 if(reading.has(t))return
 reading.add(t)
 jobs.push(t);pump()
}
const tRows=new WeakMap()
function pump(){
 while(jobs.length&&running<2){
  const t=jobs.shift();running++
  readAlbum(t.file).then(info=>{
   if(!tracks.includes(t)){if(info.art)URL.revokeObjectURL(info.art);return}
   albumInfo.set(t,info);paintTrack(t,tRows.get(t));window.updateViews?.()
  }).catch(()=>albumInfo.set(t,{})).finally(()=>{running--;pump()})
 }
}
function releaseArt(t){
 const art=albumInfo.get(t)?.art
 if(art)URL.revokeObjectURL(art)
 albumInfo.delete(t);tRows.delete(t)
}
document.addEventListener('input',e=>{if(e.target.type==='range')fillSlider(e.target)})
function fillSlider(slider){
 const min=+slider.min||0,max=Number(slider.max||100)
 slider.style.setProperty('--pos',(Number(slider.value)-min)/(max-min||1)*100+'%')
}
document.addEventListener('DOMContentLoaded',()=>{
 document.querySelectorAll('input[type=range]').forEach(fillSlider)
 const draw=()=>fillSlider($('seek'))
 for(const player of [direct,processed]){
  for(const name of ['timeupdate','loadedmetadata','emptied'])player.addEventListener(name,draw)
 }
 for(const button of document.querySelectorAll('button[aria-label]'))button.title=button.title||button.ariaLabel
})
