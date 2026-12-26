// One song, once. Files are recognised by what they contain, not by name or place, so the same
// song is not added again. What is already doubled can be put in order, keeping the better copy
// with everything gathered around it. Also: emptying the library in one step.
;(()=>{
const {panel,views,show,close,notify,el,act,title,note,meta,stat}=window.studioKit
const PAGE='Duplicate',plain=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim(),songs=n=>n+(n===1?' piesă':n%100>0&&n%100<20||n===0?' piese':' de piese')
const prints=new WeakMap(),PART=65536
// The size is compared first; then the beginning, the middle and the end.
const print=f=>{
 if(!prints.has(f))prints.set(f,(async()=>{const n=f.size,cut=n<=PART*3?[f]:[f.slice(0,PART),f.slice((n-PART)>>1,((n-PART)>>1)+PART),f.slice(n-PART)],h=await crypto.subtle.digest('SHA-256',await new Blob(cut).arrayBuffer());return n+':'+String.fromCharCode(...new Uint8Array(h))})().catch(e=>{prints.delete(f);throw e}))
 return prints.get(f)
}
const same=async(x,y)=>x===y||x.size===y.size&&await print(x)===await print(y)
const cloudTwin=(c,name,size)=>!!c&&c.size===size&&plain(c.name)===plain(name)
window.twinOf=async(file,list=tracks)=>{
 for(const t of list){const f=fileOf(t);if(f?.size===file.size)try{if(await same(f,file))return t}catch{}}
 return list.find(t=>!t.file&&cloudTwin(t.cloud,file.name,file.size))
}
window.twinOfCloud=c=>tracks.find(t=>t.cloud?cloudTwin(t.cloud,c.name,c.size):t.file&&cloudTwin(c,t.file.name,t.file.size))
// The song is known from the cloud and the file is here now: it becomes a downloaded song.
window.giveFile=async(t,file)=>{if(!t.cloud||t.file)return;await write(t.id,{...t,file});t.file=file;delete t.copy;undaNet.drop(userId||'guest',keyOf(t)).catch(()=>{});loadAlbum(t)}

async function groups(){
 const up=new Map(tracks.map(t=>[t,t])),top=t=>{while(up.get(t)!==t)t=up.get(t);return t},join=(x,y)=>up.set(top(y),top(x)),exact=new Set(),sizes=new Map(),names=new Map()
 for(const t of tracks){const n=fileOf(t)?.size??t.cloud?.size;if(n)sizes.set(n,[...(sizes.get(n)||[]),t]);const m=meta(t),k=plain(m.artist)&&plain(m.name)&&m.duration>0?plain(m.artist)+'|'+plain(m.name):'';if(k)names.set(k,[...(names.get(k)||[]),t])}
 for(const l of sizes.values())for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){
  const x=l[i],y=l[j],fx=fileOf(x),fy=fileOf(y);if(top(x)===top(y))continue
  try{if(fx&&fy?await same(fx,fy):cloudTwin(x.cloud||{name:fx?.name,size:fx?.size},y.cloud?.name||fy?.name,y.cloud?.size||fy?.size)){join(x,y);exact.add(x).add(y)}}catch{}
 }
 for(const l of names.values())for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++)if(Math.abs(meta(l[i]).duration-meta(l[j]).duration)<=2&&top(l[i])!==top(l[j]))join(l[i],l[j])
 const out=new Map();for(const t of tracks){const k=top(t);out.set(k,[...(out.get(k)||[]),t])}
 const rate=t=>(fileOf(t)?.size||t.cloud?.size||0)/(meta(t).duration||1),lossless=t=>!!albumInfo.get(t)?.lossless||/\.(flac|wav|aiff?)$/i.test(fileOf(t)?.name||t.cloud?.name||'')
 return [...out.values()].filter(l=>l.length>1).map(l=>{
  const best=(x,y)=>(y===current)-(x===current)||!missing(y)-!missing(x)||lossless(y)-lossless(x)||(Math.abs(rate(y)-rate(x))>500?rate(y)-rate(x):0)||!!y.file-!!x.file||!!y.like-!!x.like||(x.date||0)-(y.date||0)
  const [keep,...rest]=[...l].sort(best);return {keep,rest,exact:l.every(t=>exact.has(t)),on:true}
 }).sort((x,y)=>y.exact-x.exact)
}
// Everything gathered around the copy that leaves goes to the one that stays.
async function merge({keep,rest}){
 const to=keyOf(keep);let like=keep.like,own=keep.meta
 for(const t of rest){
  const k=keyOf(t);like||=t.like;own||=t.meta
  for(const id of playlists()){const l=getData(id);if(l.keys.includes(k))put(id,{...l,keys:[...new Set(l.keys.map(x=>x===k?to:x))]})}
  const s=getData('stats_'+k),mine=getData('stats_'+to);if(s)put('stats_'+to,mine?{...mine,plays:(mine.plays||0)+(s.plays||0),last:Math.max(mine.last||0,s.last||0)}:s,false)
  for(const kind of ['marks_','chapters_','tone_'])if(getData(kind+k)&&!getData(kind+to))put(kind+to,getData(kind+k),false)
  for(const id of Object.keys(state).filter(x=>/^year_\d{4}$/.test(x)&&getData(x)?.[k])){const y={...getData(id)};y[to]=(y[to]||0)+y[k];delete y[k];put(id,y,false)}
  try{const read=x=>request(db.transaction('data').objectStore('data').get('lyrics_'+x)),words=await read(k);if(words&&!await read(to))await write('lyrics_'+to,words)}catch{}
  if(queue.includes(t))queue=queue.includes(keep)?queue.filter(x=>x!==t):queue.map(x=>x===t?keep:x)
 }
 if(!!like!==!!keep.like||own!==keep.meta){keep.like=!!like;if(own)keep.meta=own;await write(keep.id,keep);publishTrack(keep)}
}
let found=null,searching=null,count=0
async function search(){found=await(searching||=groups().finally(()=>searching=null));count=found.reduce((s,g)=>s+g.rest.length,0)}
const open=()=>$('studio').open&&window.studioPage===PAGE
async function clean(){
 const list=(found||[]).filter(g=>g.on).map(g=>({...g,rest:g.rest.filter(t=>tracks.includes(t))})).filter(g=>tracks.includes(g.keep)&&g.rest.length);if(!list.length)return
 await flushRemoval();for(const g of list)await merge(g)
 found=null;count=0;close();await removeTracks(list.flatMap(g=>g.rest))
}
views[PAGE]=()=>{
 if(!found){note('Se compară piesele…');search().then(()=>{if(open())show(PAGE)});return}
 const now=found;found=null
 if(!now.length)return note('Nu există duplicate. O piesă aflată deja în bibliotecă nu se adaugă a doua oară.')
 found=now;queueMicrotask(()=>{if(found===now)$('studio').addEventListener('close',()=>{if(found===now)found=null},{once:true})})
 const total=()=>now.filter(g=>g.on).reduce((s,g)=>s+g.rest.length,0),label=()=>'Elimină duplicatele · '+total()
 note('Rămâne varianta cu sunetul mai bun, împreună cu favoritele, listele și statisticile. Atinge o piesă pentru a păstra toate variantele ei.')
 const go=act(label(),clean);go.className='primary'
 const about=t=>[(t.file?.name||t.cloud?.name||'').split('.').pop().toUpperCase(),fmt(meta(t).duration),((fileOf(t)?.size||t.cloud?.size||0)/1048576).toFixed(1).replace('.',',')+' MB'].filter(Boolean).join(' · ')
 for(const [head,l] of [['Fișiere identice',now.filter(g=>g.exact)],['Aceeași piesă, fișiere diferite',now.filter(g=>!g.exact)]])if(l.length){
  title(head);for(const g of l.slice(0,300)){const b=button(panel,'',()=>{g.on=!g.on;b.setAttribute('aria-pressed',String(g.on));go.textContent=label();go.disabled=!total()},'pick twin');b.setAttribute('aria-pressed',String(g.on));b.innerHTML='<img alt=""><span class=title><b></b><small></small></span><time hidden></time><em></em>';paintTrack(g.keep,b);b.querySelector('small').textContent=meta(g.keep).artist+(meta(g.keep).artist?' · ':'')+about(g.keep);b.querySelector('em').textContent='−'+g.rest.length}
 }
}
// A quiet reminder in the library, only when there is something to put in order.
let looked='',timer
window.twinsButton=box=>{
 const n=tracks.length+':'+!jobs.length;if(n!==looked){looked=n;clearTimeout(timer);timer=setTimeout(async()=>{if(open()||document.hidden)return void(looked='');const was=count;await search().catch(()=>{});found=null;if(count!==was)drawTools()},1500)}
 if(count)button(box,'Duplicate · '+count,()=>show(PAGE),'accent')
}
window.clearLibrary=()=>{
 if(!tracks.length)return message('Biblioteca este deja goală.')
 const all=window.onShelf(tracks),one=all.length<tracks.length?' „'+window.shelfKit.label(window.shelfKit.now())+'”':''
 window.askRemoval(all,'Golești biblioteca'+one+': '+songs(all.length)+'?\n\nFișierele originale nu sunt afectate, iar listele tale rămân, fără piese.'+' Poți anula imediat după ștergere.').then(how=>{if(!how)return;count=0;close();removeTracks([...all],how==='here')})
}
$('clearAll').onclick=()=>window.clearLibrary()
window.tidyKit={groups,print}
})()
