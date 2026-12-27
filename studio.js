;(()=>{
const panel=$('panel'),dialog=$('studio'),pages=['Redare','Bibliotecă','Urmează','Sunet','Aspect','Backup'],views={}
const styles=['Classic','VU','Mătase','Oglindă','Orbită','Undă','Contur','Puncte','Minimal','LED','Curcubeu','Cascadă','Pulsație','Particule','Stereo']
const themes={Champagne:'#efd09e',Smarald:'#92dfc6',Lavandă:'#cab8ff',Argint:'#dde5ed',Ocean:'#8cc8ee',Midnight:'#a9b4d6'}
const limits={speed:[.5,2],balance:[-100,100],width:[0,150],bass:[0,6],amp:[-12,3],overlap:[0,12],fade:[0,5],sensitivity:[.5,2],decay:[.3,3],glow:[0,1.5],virtualBass:[0,100]}
const cfg={theme:'Champagne',style:'Classic',speed:1,auto:true,balance:0,width:100,bass:0,amp:0,eq:Array(10).fill(0),saved:[],overlap:0,continuous:true,fade:0,ambient:true,oled:false,night:false,private:false,sensitivity:1,decay:1,glow:1,remaining:false,restore:false,tuning:'',tunings:[],home:null,player:null,smart:false,smartPower:'Echilibrat',virtualBass:0,crossfeed:false,full:false,quiet:'auto',awake:matchMedia('(hover:hover) and (pointer:fine)').matches}
const validEq=v=>Array.isArray(v)&&v.length===10&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=12)
const inRange=(k,v)=>Number.isFinite(v)&&v>=limits[k][0]&&v<=limits[k][1]
// Accepts only known, valid settings. Used for stored data and for backups.
function adopt(source){
 if(!source||typeof source!=='object')return
 for(const k of Object.keys(cfg)){
  const v=source[k]
  if(k==='theme'?Object.hasOwn(themes,v):k==='smartPower'?['Discret','Echilibrat','Pronunțat'].includes(v):k==='quiet'?['auto','low','lower'].includes(v):k==='style'?styles.includes(v):k==='eq'?validEq(v):limits[k]?inRange(k,v):typeof cfg[k]==='boolean'&&typeof v==='boolean')cfg[k]=v
 }
 for(const [k,most] of [['home',5],['player',3]])if(Array.isArray(source[k])&&source[k].every(v=>typeof v==='string'&&v.length<60))cfg[k]=[...new Set(source[k])].slice(0,most)
 if(Array.isArray(source.tunings))cfg.tunings=source.tunings.filter(t=>typeof t?.name==='string'&&[t.bass,t.treble].every(v=>Number.isFinite(v)&&Math.abs(v)<=9)&&['warm','voice','air','balance'].every(k=>t[k]===undefined||Number.isFinite(t[k])&&Math.abs(t[k])<=6)).slice(0,30)
 if(cfg.tunings.some(t=>t.name===source.tuning))cfg.tuning=source.tuning
 if(Array.isArray(source.saved))cfg.saved=source.saved.filter(p=>typeof p?.name==='string'&&validEq(p.eq)&&['amp','bass','balance','width'].every(k=>inRange(k,p[k]))&&(p.tone===undefined||Array.isArray(p.tone)&&p.tone.length===5&&p.tone.every(n=>Number.isFinite(n)&&Math.abs(n)<=12)))
}
try{
 const old=JSON.parse(localStorage.undaStudio||'{}');adopt(old)
 // Rebuilt highs are not in the file, so a new installation starts without them since
 // 1.30.0. Who already used Unda keeps what was heard until now.
 // Nothing else is written here: a restored backup looks for settings that were chosen.
 localStorage.undaPure??=window.undaBefore?'old':'new'
 if(old.restore===undefined&&localStorage.undaPure==='old')cfg.restore=true
 // Songs follow each other without a pause since 1.29.0. Once, for older settings too,
 // unless all processing was switched off.
 if(!localStorage.undaJoined){if(old.auto!==false)cfg.continuous=true;localStorage.undaJoined='1';if(localStorage.undaStudio)localStorage.undaStudio=JSON.stringify(cfg)}
}catch{}
const persist=()=>{try{localStorage.undaStudio=JSON.stringify(cfg)}catch{notify('Spațiu insuficient.')}window.drawActive?.()}
function notify(s){$('feedback').textContent=s}
function el(tag,text,parent=panel,cls=''){
 const e=document.createElement(tag);e.className=cls;e.textContent=text;parent.append(e);return e
}
function act(name,cb,parent=panel){const b=button(parent,name,cb);return b}
function title(s){el('h3',s)}
function note(s){el('p',s)}
function field(name,text=''){
 const l=el('label',name),i=el('input','',l)
 i.value=text;i.maxLength=180;return i
}
function choice(name,values,value,change){
 const l=el('label',name),s=el('select','',l)
 for(const v of values)s.add(new Option(String(v),String(v)))
 s.value=String(value);s.onchange=()=>change(s.value);return s
}
function check(name,key,cb=()=>{}){
 const l=el('label',name),i=el('input','',l);i.type='checkbox';i.checked=cfg[key]
 i.onchange=()=>{cfg[key]=i.checked;persist();cb()}
}
function range(name,min,max,value,change,unit='',step=1){
 const l=el('label',name,panel,'adjust'),i=el('input','',l),o=el('output',value+unit,l)
 Object.assign(i,{type:'range',min,max,step,value});i.ariaLabel=name;fillSlider(i)
 i.oninput=()=>{o.textContent=i.value+unit;change(+i.value)}
}
const close=()=>dialog.close()
$('closeStudio').onclick=close
// A page drawn again keeps the keyboard and the screen reader where they were; a new one
// starts from its heading.
const nameOf=e=>e.tagName+'|'+(e.ariaLabel||e.textContent)
function placeFocus(was){
 const now=document.activeElement;if(was===null||!dialog.contains(now)||now===dialog||!now.offsetParent){const again=was&&[...panel.querySelectorAll('button,summary,select')].find(e=>nameOf(e)===was&&e.offsetParent&&!e.disabled);(again||$('studioHeading')).focus({preventScroll:true})}
}
$('studioHeading').tabIndex=-1
// From the menu, a page shows only what was asked for; „only” holds which parts stay.
let only=null
function narrow(){
 panel.classList.remove('solo')
 if(!only)return
 const keep=new Set(only.pick([...panel.children]));if(!keep.size)return
 for(const e of panel.children)e.hidden=!keep.has(e)
 const first=[...panel.children].find(e=>!e.hidden);if(first?.tagName==='DETAILS'&&keep.size===1)first.open=true;panel.classList.toggle('solo',first?.tagName==='DETAILS'&&keep.size===1)
 $('studioHeading').textContent=only.name;$('studioTabs').hidden=true;if(first?.tagName==='H3'&&first.textContent===only.name)first.hidden=true
 if(only.about){const p=el('p',only.about,panel,'about');panel.prepend(p)}
}
function show(name='Redare',part){
 only=part?{...part,page:name}:dialog.open&&only?.page===name?only:null
 const held=document.activeElement,was=!dialog.open?null:window.studioPage===name&&panel.contains(held)?nameOf(held):''
 if(!dialog.open)dialog.showModal()
 $('studioTabs').replaceChildren();panel.replaceChildren();notify('')
 for(const page of pages)act(page,()=>show(page),$('studioTabs')).classList.toggle('on',name===page)
 window.studioPage=name;$('studioHeading').textContent=name;$('studioBack').hidden=name==='Meniu';$('studioTabs').hidden=!pages.includes(name)||window.undaLevel.simple
 views[name]();foldSections();narrow()
 $('studioTabs').querySelector('.on')?.scrollIntoView({block:'nearest',inline:'center'})
 dialog.scrollTop=0;placeFocus(was)
}
window.showStudio=show
// Less used sections start folded and remember their state while the app runs.
const folded=new Map(['Tranziții locale','Taste rapide','Istoric recent'].map(t=>[t,true]))
function foldSections(){
 for(const h of [...panel.querySelectorAll(':scope>h3')]){
  const name=h.textContent;if(!folded.has(name))continue
  const box=document.createElement('details'),head=document.createElement('summary');head.textContent=name
  const rest=[];for(let n=h.nextElementSibling;n&&n.tagName!=='H3';n=n.nextElementSibling)rest.push(n)
  h.replaceWith(box);box.append(head,...rest);box.open=!folded.get(name)
  box.ontoggle=()=>folded.set(name,!box.open)
 }
}
for(const b of document.querySelectorAll('.studioOpen'))b.onclick=()=>show(b.closest('section')?window.undaLevel.simple?'Ordonare':'Bibliotecă':'Redare')
$('advanced').onclick=()=>{$('settings').close();show('Sunet')}
$('quality').onclick=()=>show('Sunet')
const order=new Intl.Collator('ro',{numeric:true}).compare
const finite=n=>Number.isFinite(n)?n:0
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
function meta(t){
 const {name,artist,album,genre,year}=trackInfo(t)
 return {name,artist,album,genre,year,folder:t.file?.webkitRelativePath?.split('/').slice(0,-1).join('/')||t.source,duration:finite(albumInfo.get(t)?.duration)||finite(t.duration)}
}
const stat=t=>getData('stats_'+keyOf(t))||{}
let sort='Ordinea implicită',filter='Toate',group='',groupValue='',lastPlay
const filters=['Toate','Disponibile offline','Linkuri','De reconectat','Duplicate posibile','Top 25','Neascultate','Ultimele 30 de zile','Lossless','Mixuri peste 30 min','Redescoperă','Din cloud']
function rows(q){
 let list=viewTracks().filter(t=>tab!==1||t.like)
 if(q){
  const words=fold(q).split(/\s+/).filter(Boolean)
  list=list.filter(t=>{
   const m=meta(t),text=fold([m.name,m.artist,m.album,m.genre,m.year,m.folder,t.name,t.source].join(' '))
   return words.every(w=>text.includes(w))
  })
 }
 if(tab!==0)return list
 list=window.onShelf?.(list)??list
 if(group)list=list.filter(t=>(meta(t)[group]||'Necunoscut')===groupValue)
 const dup=t=>fold(meta(t).name.trim()),seen=new Set(),dups=new Set()
 if(filter===filters[4])for(const t of tracks){if(seen.has(dup(t)))dups.add(dup(t));seen.add(dup(t))}
 const local=t=>!!fileOf(t)||t.id.startsWith('demo')
 const rule=[()=>true,local,t=>!!t.src&&!t.cloud&&!local(t),missing,t=>dups.has(dup(t)),t=>!!stat(t).plays,t=>!stat(t).plays,t=>Date.now()-t.date<=2592e6,t=>albumInfo.get(t)?.lossless||/\.(flac|wav|aiff)$/i.test(t.file?.name||t.src),t=>meta(t).duration>1800,t=>Date.now()-stat(t).last>2592e6,t=>!!t.cloud][filters.indexOf(filter)]
 list=list.filter(rule)
 if(filter==='Top 25')return list.sort((a,b)=>stat(b).plays-stat(a).plays).slice(0,25)
 const compare={'Energie':(a,b)=>(window.soundOf(b)?.energy??-99)-(window.soundOf(a)?.energy??-99),'Ritm':(a,b)=>(window.soundOf(b)?.tempo??-1)-(window.soundOf(a)?.tempo??-1),'Titlu':(a,b)=>order(meta(a).name,meta(b).name),'Artist':(a,b)=>order(meta(a).artist,meta(b).artist),'Durată':(a,b)=>meta(b).duration-meta(a).duration,'Adăugate recent':(a,b)=>(b.date||0)-(a.date||0),'Frecvență':(a,b)=>(albumInfo.get(b)?.rate||0)-(albumInfo.get(a)?.rate||0)}[sort]
 return compare?list.sort(compare):list
}
window.collection=rows
window.resetCollection=()=>{sort='Ordinea implicită';filter='Toate';group='';groupValue=''}
window.collectionLabel=()=>[group&&groupValue,filter!=='Toate'&&filter,sort!=='Ordinea implicită'&&filter!=='Top 25'&&'Sortare: '+sort].filter(Boolean).join(' · ')
const applySort=()=>{close();if($('goLibrary').offsetWidth)$('goLibrary').click();else{$('query').value='';tabs[0].click()}}
// The short version, for the simple view.
function ordering(){
 const box=el('div','',panel,'bigChoices')
 for(const v of ['Ordinea implicită','Titlu','Artist','Adăugate recent'])act(v,()=>{sort=v;applySort()},box).setAttribute('aria-pressed',String(sort===v))
 act('Mai multe: albume, genuri, filtre',()=>show('Bibliotecă')).className='accent'
}
// In the simple view, what was switched on elsewhere stays visible, with its own off switch.
window.drawActive=()=>{
 const box=$('activeNow');box.replaceChildren()
 const add=(text,off)=>{const b=act(text,()=>{off();persist();message(text+' · oprit')},box);b.append(' · Oprește');b.ariaLabel='Oprește: '+text}
 if(cfg.speed!==1)add('Viteză '+String(cfg.speed).replace('.',',')+'×',()=>{a.playbackRate=cfg.speed=1})
 if(cfg.private)add('Ascultare privată',()=>{window.privateMode=cfg.private=false})
 if(startA!=null)add(endB==null?'Punctul A':'Buclă A–B',()=>{startA=endB=null})
}
dialog.addEventListener('close',()=>window.drawActive())
eachPlayer(p=>p.addEventListener('playing',()=>window.drawActive()))
function library(){
 title('Colecții inteligente')
 choice('Afișează',filters.filter(f=>f!=='Din cloud'||window.cloudOffered?.()),filter,v=>filter=v)
 choice('Sortează',['Ordinea implicită','Titlu','Artist','Durată','Adăugate recent','Frecvență','Energie','Ritm'],sort,v=>sort=v)
 const apply=applySort
 act('Afișează piesele',()=>{group='';if(['Energie','Ritm'].includes(sort)&&!tracks.some(window.soundOf))return show('Mixul meu');apply()}).className='accent'
 act('Resetează filtrele',()=>{resetCollection();apply()})
 act('Selectează mai multe piese',()=>{apply();window.startSelection()})
 title('Explorează după')
 const groups={'Artiști':'artist','Albume':'album','Genuri':'genre','Ani':'year','Foldere':'folder'}
 function draw(v){
  const k=groups[v];box.replaceChildren()
  const counts=new Map()
  for(const t of tracks){const n=meta(t)[k]||'Necunoscut';counts.set(n,(counts.get(n)||0)+1)}
  for(const [n,c] of [...counts].sort((a,b)=>order(a[0],b[0])))act(n+' · '+c,()=>{filter='Toate';group=k;groupValue=n;apply()},box)
 }
 choice('Categorie',Object.keys(groups),'Artiști',draw)
 const box=el('div','',panel,'groupBox');draw('Artiști')
 act('Duplicate',()=>show('Duplicate'))
 if(tracks.length&&!window.castPlayer)act('Golește biblioteca',()=>window.clearLibrary()).className='danger'
}
async function squareCover(file,size){
 const bmp=await createImageBitmap(file),c=document.createElement('canvas'),s=Math.min(bmp.width,bmp.height)
 c.width=c.height=size;c.getContext('2d').drawImage(bmp,(bmp.width-s)/2,(bmp.height-s)/2,s,s,0,0,size,size);bmp.close()
 return c.toDataURL('image/jpeg',.86)
}
window.editTags=t=>{
 show('Bibliotecă');panel.replaceChildren();title('Detalii locale')
 const m=meta(t),fields=['name','artist','album','genre','year'].map((k,i)=>field(['Titlu','Artist','Album','Gen','An'][i],m[k]));fields[4].inputMode='numeric';fields[4].maxLength=4
 let cover=t.meta?.cover
 const image=el('input','');image.type='file';image.accept='image/jpeg,image/png,image/webp';image.ariaLabel='Copertă'
 image.onchange=async()=>{
  try{
   cover=await squareCover(image.files[0],512);notify('Copertă pregătită.')
  }catch{notify('Imagine indisponibilă.')}
 }
 act('Salvează local',async()=>{
  const [name,artist,album,genre,year]=fields.map(i=>i.value.trim());if(year&&!/^[12]\d{3}$/.test(year))return notify('Anul are patru cifre.')
  const updated={...t,meta:{name,artist,album,genre,year,cover}}
  try{await write(t.id,updated);t.meta=updated.meta;render();close()}catch{notify('Nu s-au putut salva detaliile.')}
 })
 note('Fișierul original rămâne intact. Redări înregistrate: '+(stat(t).plays||0))
}
function newList(name,items){if(name.trim()&&items.length)put('p_'+crypto.randomUUID(),{name:name.trim(),keys:items.map(keyOf)})}
// What plays next: touch a song to play it, drag it by its handle to move it. A touch on the
// handle, or the arrow keys, move it without dragging.
let lineShown=60,lineOpen=null
function lineup(){
 if(window.castPlayer){note('Oprește Google Cast pentru a schimba lista.');return}
 const from=queue.indexOf(current)+1,rest=queue.slice(from),length=rest.reduce((s,t)=>s+meta(t).duration,0),timeText=n=>n<3600?fmt(n):Math.floor(n/3600)+' h '+Math.floor(n%3600/60)+' min'
 function changed(focus){const top=dialog.scrollTop;resetShuffle();remember(false);render();show('Urmează');dialog.scrollTop=top;if(focus)[...panel.querySelectorAll('.lineGrip')].find(b=>b.track===focus)?.focus({preventScroll:true})}
 function shift(i,j,t){j=Math.max(from,Math.min(queue.length-1,j));if(i===j)return;queue.splice(j,0,...queue.splice(i,1));changed(t)}
 const fill=(t,row,cb)=>{const b=button(row,'',cb,'pick');b.innerHTML='<img alt=""><span class=title><b></b><small></small></span><time hidden></time>';paintTrack(t,b);const m=meta(t);b.querySelector('small').textContent=[missing(t)?'Reconectează':m.artist,m.duration&&fmt(m.duration)].filter(Boolean).join(' · ');return b}
 if(current){title('Acum');fill(current,el('div','',panel,'lineRow lineNow'),()=>a.paused?resume():a.pause())}
 title(rest.length?'Urmează · '+rest.length:'Nu urmează nicio piesă')
 if(rest.length&&length)note('Durată: '+timeText(length))
 const list=el('div','',panel,'lineList')
 for(const t of rest.slice(0,lineShown)){
  const i=queue.indexOf(t),row=el('div','',list,'lineRow'),name=meta(t).name
  fill(t,row,()=>{if(missing(t))return reconnect(t);select(t);show('Urmează')})
  const off=act('×',()=>{queue.splice(i,1);changed()},row);off.className='lineOff';off.ariaLabel='Elimină din listă: '+name
  const grip=act('',()=>{lineOpen=lineOpen===t?null:t;const top=dialog.scrollTop;show('Urmează');dialog.scrollTop=top},row);grip.className='lineGrip';grip.track=t;grip.ariaLabel='Mută: '+name;grip.setAttribute('aria-expanded',String(lineOpen===t));grip.innerHTML='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 9h14M5 15h14"/></svg>'
  grip.onkeydown=e=>{const n={ArrowUp:-1,ArrowDown:1}[e.key];if(n){e.preventDefault();shift(i,i+n,t)}}
  if(lineOpen===t){const more=el('div','',list,'lineMore');act('Redă următoarea',()=>{lineOpen=null;shift(i,from,t)},more).disabled=i===from;act('Mută sus',()=>shift(i,i-1,t),more).disabled=i===from;act('Mută jos',()=>shift(i,i+1,t),more).disabled=i===queue.length-1}
  grip.onpointerdown=e=>{
   if(e.button||!e.isPrimary)return
   const rows=[...list.querySelectorAll('.lineRow')],at=rows.indexOf(row),high=row.offsetHeight,y=e.clientY,scroll=dialog.scrollTop;let to=at,going=false,last=y,frame=0
   grip.setPointerCapture(e.pointerId)
   const place=()=>{const d=last-y+dialog.scrollTop-scroll;to=Math.max(0,Math.min(rows.length-1,at+Math.round(d/high)));row.style.transform='translateY('+d+'px)';rows.forEach((r,k)=>{if(r!==row)r.style.transform=k>at&&k<=to?'translateY(-'+high+'px)':k<at&&k>=to?'translateY('+high+'px)':''})}
   // Near an edge the list moves by itself.
   const roll=()=>{const r=dialog.getBoundingClientRect(),n=last<r.top+90?-7:last>r.bottom-70?7:0;if(n){dialog.scrollTop+=n;place()}frame=requestAnimationFrame(roll)}
   const move=e=>{last=e.clientY;if(!going){if(Math.abs(last-y)<6)return;going=true;lineOpen=null;list.querySelector('.lineMore')?.remove();list.classList.add('moving');row.classList.add('held');roll()}place()}
   const end=e=>{
    grip.onpointermove=grip.onpointerup=grip.onpointercancel=null;cancelAnimationFrame(frame);if(!going)return
    grip.addEventListener('click',e=>{e.stopImmediatePropagation();e.preventDefault()},{once:true,capture:true})
    list.classList.remove('moving');row.classList.remove('held');for(const r of rows)r.style.transform='';if(e.type==='pointerup'&&to!==at)shift(i,i+to-at)
   }
   grip.onpointermove=move;grip.onpointerup=grip.onpointercancel=end
  }
 }
 if(rest.length>lineShown)act('Afișează mai multe · '+(rest.length-lineShown),()=>{lineShown+=200;const top=dialog.scrollTop;show('Urmează');dialog.scrollTop=top}).className='accent'
 if(!queue.length)return
 title('Salvează ca listă')
 const name=field('Numele listei','Lista mea')
 act('Salvează în listele mele',()=>{if(!name.value.trim()||!queue.length)return;newList(name.value,queue);render();notify('Lista a fost salvată.')})
 act('Exportă M3U',()=>download('Unda.m3u','#EXTM3U\n'+queue.map(t=>'#EXTINF:'+Math.round(meta(t).duration)+','+meta(t).name.replace(/[\r\n]/g,' ')+'\n'+(t.file?.name||t.src||t.name)).join('\n')))
 note('M3U conține nume de fișiere și linkuri complete. Păstrează-l privat.')
 if(rest.length)act('Golește lista',()=>{queue=queue.slice(0,from);changed()}).className='danger'
}
let startA,endB,sleep=0,sleepEnd=false,timer
function cancelTimer(){clearTimeout(timer);sleep=0;sleepEnd=false;window.sleepChanged?.()}
let fading=null
// Fade over six seconds, then pause. Phones ignore element volume, so tracks in
// the processing path fade through their gain instead.
function stopTimer(fade=false){
 cancelTimer()
 if(window.castPlayer){window.castPlayer.pause();return message('Temporizator încheiat.')}
 if(fading)return
 const player=a,volume=a.volume,gain=a===processed?inputs.get(a):null;let step=0
 const finish=()=>{
  clearInterval(fading);fading=null
  a.pause();player.pause();player.volume=volume;if(gain)restoreGain(player)
  message('Temporizator încheiat.')
 }
 if(!fade||a.paused)return finish()
 unstage()
 if(gain){const now=graph.ctx.currentTime;gain.cancelScheduledValues(now);gain.setValueAtTime(1,now);gain.linearRampToValueAtTime(0,now+5.8)}
 const end=Date.now()+6000
 fading=setInterval(()=>{
  if(player!==a||a.paused||Date.now()>=end)return finish()
  if(!gain)player.volume=volume*Math.max(0,(end-Date.now())/6000)
 },250)
}
function startSleep(ms){
 cancelTimer();sleep=Date.now()+ms;timer=setTimeout(()=>stopTimer(true),ms);window.sleepChanged?.()
}
window.sleepTimer={
 start:startSleep,cancel:()=>cancelTimer(),
 atEnd(){cancelTimer();sleepEnd=true;repeatMode='off';updateRepeat();window.sleepChanged?.()},
 get until(){return sleep},get end(){return sleepEnd}
}
window.stopAtEnd=()=>{
 // B can sit closer to the end than one timeupdate interval.
 if(endB!=null){a.currentTime=startA;resume();return true}
 if(!sleepEnd)return false
 stopTimer();return true
}
window.logProgress=(t,played,seconds)=>{
 const old=stat(t),now=Date.now()
 // Cast playback has no local timeupdate, so it counts at start.
 const add=played&&window.castPlayer&&lastPlay!==t
 if(played)lastPlay=t
 put('stats_'+keyOf(t),{...old,last:now,plays:(old.plays||0)+(add?1:0),seconds,duration:meta(t).duration||finite(old.duration)},false)
}
// A play counts once per listen, after 30 s or half of a shorter track.
let heard=0,heardAt=0,counted=false
function restartCount(){heard=0;heardAt=0;counted=false}
function countPlay(){
 const step=a.currentTime-heardAt
 if(a.currentTime<1&&step<-1)restartCount()
 else if(step>0&&step<5){heard+=step;if(!window.privateMode)window.logTime?.(step/a.playbackRate)}
 heardAt=a.currentTime
 if(counted||!current||window.privateMode||heard<Math.min(30,(finite(a.duration)||60)/2))return
 counted=true
 window.logListen?.(current);window.logYear?.(current)
 const old=stat(current)
 put('stats_'+keyOf(current),{...old,last:Date.now(),plays:(old.plays||0)+1,seconds:a.currentTime,duration:meta(current).duration},false)
}
window.resumeAt=t=>{const s=stat(t);return s.duration>=1800&&s.seconds<s.duration-5?s.seconds:0}
function playTools(){
 title(current?meta(current).name:'Redare')
 if(current&&!window.castPlayer){
  const t=current,key='marks_'+keyOf(t),marks=getData(key)||[]
  const jumps=el('div','',panel,'jumps')
  for(const n of [-30,-15,-10,10,15,30])act((n>0?'+':'')+n+' s',()=>seekTo(a.currentTime+n),jumps)
  choice('Viteză',[.5,.75,1,1.25,1.5,2],cfg.speed,v=>{a.playbackRate=cfg.speed=+v;persist()})
  note('Timp rămas · '+fmt(a.duration-a.currentTime))
  title('Marcaje')
  const name=field('Denumire','')
  act('Adaugă marcaj',()=>{if(t!==current)return;put(key,[...marks,{at:a.currentTime,name:name.value.trim()||'Marcaj'}].sort((a,b)=>a.at-b.at));show('Redare')})
  marks.forEach((m,i)=>{
   const row=el('div','',panel,'qrow markRow')
   act(fmt(m.at)+' · '+m.name,()=>{if(t===current)seekTo(m.at);close()},row)
   act('×',()=>{put(key,marks.filter((_,k)=>k!==i));show('Redare')},row).ariaLabel='Șterge marcaj'
  })
  act(startA==null?'Setează începutul A':endB==null?'Setează finalul B · A la '+fmt(startA):'Oprește bucla A–B',()=>{
   if(startA==null)startA=a.currentTime
   else if(endB==null){if(a.currentTime<startA+.5)return notify('Alege finalul după început.');endB=a.currentTime;seekTo(startA)}
   else startA=endB=null
   show('Redare')
  })
  if(startA!=null&&!endB)act('Anulează punctul A',()=>{startA=null;show('Redare')})
 }
 window.playExtras?.()
 if(matchMedia('(hover:hover)').matches){
  title('Taste rapide')
  note('Spațiu redare · ← → 10 secunde · Shift + ← → piesa · M fără sunet · L favorite · F ecran complet · / căutare')
 }
 title('Confidențialitate')
 check('Ascultare privată', 'private',()=>window.privateMode=cfg.private)
 title('Istoric recent')
 note('Redări totale pe dispozitiv · '+tracks.reduce((s,t)=>s+(stat(t).plays||0),0))
 for(const t of tracks.filter(t=>stat(t).last).sort((a,b)=>stat(b).last-stat(a).last).slice(0,15))note(meta(t).name+' · '+new Date(stat(t).last).toLocaleString(undaLang.locale))
}
const bands=[31,62,125,250,500,1000,2000,4000,8000,16000],inputs=new Map(),levels=new Map()
let fx,readyTrack,readyURL,mixing=false
const local=t=>playsHere(t)&&(!t.cloud||window.cloudSource?.(t)!=='whole')
window.inputMixer=ctx=>{
 const mix=ctx.createGain();inputs.clear();levels.clear()
 for(const player of [processed,spare]){
  const gain=ctx.createGain(),level=ctx.createGain()
  ctx.createMediaElementSource(player).connect(level).connect(gain).connect(mix)
  inputs.set(player,gain.gain);levels.set(player,level.gain)
 }
 return mix
}
window.extraAudio=(ctx,tail)=>{
 const mixed=ctx.createGain();tail.connect(mixed)
 const highs=highBand(ctx,tail,mixed),deep=virtualBass(ctx,tail,mixed);tail=mixed
 const filters=bands.map(hz=>{
  const n=ctx.createBiquadFilter();n.frequency.value=Math.min(hz,ctx.sampleRate*.45);n.type='peaking';n.Q.value=1.35
  tail=tail.connect(n);return n
 })
 const shelf=ctx.createBiquadFilter();shelf.type='lowshelf';shelf.frequency.value=95
 const treble=ctx.createBiquadFilter();treble.type='highshelf';treble.frequency.value=2800
 const own=OWN.map(({type,frequency,Q})=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=Math.min(frequency,ctx.sampleRate*.45);if(Q)n.Q.value=Q;n.gain.value=0;return n})
 const full=(window.fullBands?.()||[]).map(({type,frequency})=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=Math.min(frequency,ctx.sampleRate*.45);n.gain.value=0;return n})
 const gain=ctx.createGain(),pan=ctx.createStereoPanner(),guard=ctx.createGain(),out=ctx.createGain()
 const split=ctx.createChannelSplitter(2),join=ctx.createChannelMerger(2)
 const stereo=ctx.createGain();stereo.channelCount=2;stereo.channelCountMode='explicit'
 ;[...own,...full].reduce((x,y)=>x.connect(y),tail.connect(shelf).connect(treble)).connect(gain).connect(stereo).connect(split)
 const matrix=[]
 for(let i=0;i<2;i++)for(let j=0;j<2;j++){
  const n=ctx.createGain();split.connect(n,i);n.connect(join,0,j);matrix.push(n)
 }
 const cross=crossfeed(ctx,pan,guard)
 join.connect(pan);guard.connect(out)
 // Transparent below -1 dBTP. Without worklet support, reserved headroom protects alone.
 ctx.audioWorklet?.addModule('limiter.js').then(()=>{
  const node=new AudioWorkletNode(ctx,'unda-limiter',{outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'})
  node.port.onmessage=e=>window.limiterReport?.(e.data)
  guard.disconnect(out);guard.connect(node).connect(out);chain.limited=true;if(fx===chain)window.tuneStudio()
 }).catch(()=>{})
 const chain=fx={filters,shelf,treble,own,full,gain,pan,matrix,ctx,highs,deep,cross,limited:false}
 return out
}
// Rebuilds a little of the band removed by strong lossy coding: harmonics of the
// octave below the limit, added only above it.
function highBand(ctx,input,sum){
 const db=q=>20*Math.log10(q),nodes=[],level=ctx.createGain();level.gain.value=.15
 const add=(type,q)=>{const n=ctx.createBiquadFilter();n.type=type;n.Q.value=db(q);nodes.push(n);return n}
 const low=[add('highpass',.5412),add('highpass',1.3066)],top=[add('lowpass',.5412),add('lowpass',1.3066)]
 const shape=ctx.createWaveShaper();shape.curve=Float32Array.from({length:2049},(_,i)=>Math.abs(i/1024-1));shape.oversample='4x'
 const pass=[.5098,.6013,.9,2.5629].map(q=>add('highpass',q))
 ;[...low,...top,shape,...pass,level].reduce((x,y)=>(x.connect(y),y));level.connect(sum)
 let on=0
 return cutoff=>{
  cutoff=cutoff&&cutoff<ctx.sampleRate*.45?cutoff:0
  if(cutoff===on)return
  if(cutoff){for(const n of low)n.frequency.value=cutoff*.475;for(const n of top)n.frequency.value=cutoff*.98;for(const n of pass)n.frequency.value=cutoff}
  if(cutoff&&!on)input.connect(low[0]);if(!cutoff&&on)input.disconnect(low[0])
  on=cutoff
 }
}
// Small speakers cannot move enough air below 100 Hz. The ear still hears the low
// note when its harmonics are present, so they are added in the audible range.
function virtualBass(ctx,input,sum){
 const add=(type,f,q)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=20*Math.log10(q);return n}
 const low=[add('highpass',32,.707),add('lowpass',105,.5412),add('lowpass',105,1.3066)],pass=[add('highpass',95,.5412),add('highpass',95,1.3066),add('lowpass',420,.707)]
 const shape=ctx.createWaveShaper();shape.curve=Float32Array.from({length:2049},(_,i)=>{const x=i/1024-1;return Math.abs(x)+.35*x*Math.abs(x)});shape.oversample='2x'
 const level=ctx.createGain();level.gain.value=0
 ;[...low,shape,...pass,level].reduce((x,y)=>(x.connect(y),y));level.connect(sum)
 let on=false
 return amount=>{
  if(!!amount!==on){on?input.disconnect(low[0]):input.connect(low[0]);on=!!amount}
  level.gain.setTargetAtTime(amount/100*2.6,ctx.currentTime,.03)
 }
}
// Headphones isolate the channels completely. A little low-passed, slightly late
// sound from the other side is closer to listening to speakers. The same part is
// taken from the direct side, so the tone and the centre stay in place.
function crossfeed(ctx,input,output){
 const split=ctx.createChannelSplitter(2),join=ctx.createChannelMerger(2),parts=[]
 input.connect(split)
 for(let i=0;i<2;i++){
  const low=ctx.createBiquadFilter(),late=ctx.createDelay(.01),there=ctx.createGain(),here=ctx.createGain()
  low.type='lowpass';low.frequency.value=700;low.Q.value=-6;late.delayTime.value=.00028;there.gain.value=here.gain.value=0
  split.connect(join,i,i);split.connect(low,i);low.connect(late).connect(there).connect(join,0,1-i);low.connect(here).connect(join,0,i)
  parts.push(there,here)
 }
 join.connect(output)
 return on=>parts.forEach((n,i)=>n.gain.setTargetAtTime(on?(i%2?-.3:.3):0,ctx.currentTime,.03))
}
// Zones of a personal calibration, besides the bass shelf.
const OWN=[{key:'warm',type:'peaking',frequency:240,Q:.7},{key:'voice',type:'peaking',frequency:3000,Q:.8},{key:'air',type:'highshelf',frequency:8000}]
window.toneBands=()=>{
 const tuning=window.tuningNow?.(),own=window.smartTone?.(current)
 return [...exactGains(toneValues(),true).map((gain,i)=>({type:i===0?'lowshelf':i===4?'highshelf':'peaking',frequency:hz[i],Q:.85,gain})),
  ...exactGains(cfg.eq.map((v,i)=>v+(own?.[i]||0)),false).map((gain,i)=>({type:'peaking',frequency:bands[i],Q:1.35,gain})),
  {type:'lowshelf',frequency:95,gain:cfg.bass+(tuning?.bass||0)},{type:'highshelf',frequency:2800,gain:tuning?.treble||0},...OWN.map(({key,...b})=>({...b,gain:tuning?.[key]||0}))]
}
window.extraEnabled=()=>!!(window.smartTone?.(current)||(cfg.smart&&(current?.file||current?.cloud))||cfg.virtualBass||cfg.crossfeed||cfg.full||(cfg.auto&&(current?.file||current?.cloud))||window.missingHighs?.(current)||cfg.bass||cfg.amp||cfg.balance||cfg.width!==100||cfg.eq.some(Boolean)||cfg.continuous||cfg.overlap||cfg.fade||window.tuningNow?.())
window.tuneStudio=slow=>{
 if(!fx)return
 const {filters,shelf,treble,own:zones,full,gain,pan,matrix,highs,deep,cross,ctx,limited}=fx,plain=window.isComparing?.()
 const set=(p,v)=>glide(p,v,ctx.currentTime,.02)
 const tuning=window.tuningNow?.(),bass=cfg.bass+(tuning?.bass||0),high=tuning?.treble||0,own=window.smartTone?.(current)
 const ten=exactGains(cfg.eq.map((v,i)=>v+(own?.[i]||0)),false,ctx.sampleRate)
 filters.forEach((f,i)=>set(f.gain,plain?0:ten[i]))
 set(shelf.gain,plain?0:bass);set(treble.gain,plain?0:high);OWN.forEach(({key},i)=>set(zones[i].gain,plain?0:tuning?.[key]||0));const extra=window.fullBands?.()||[];full.forEach((n,i)=>set(n.gain,plain?0:extra[i].gain));set(pan.pan,plain?0:cfg.balance/100)
 const w=plain?1:cfg.width/100
 // Balance of a calibration: the louder side is lowered, nothing moves to the other one.
 const lean=plain?0:tuning?.balance||0,side=[10**(-Math.max(0,lean)/20),10**(Math.min(0,lean)/20)]
 matrix.forEach((n,i)=>set(n.gain,(1+(i===0||i===3?w:-w))/2*side[i%2]))
 highs(plain?0:window.missingHighs?.(current)||0);deep(plain?0:cfg.virtualBass);cross(!plain&&cfg.crossfeed)
 set(gain.gain,10**(cfg.amp/20)/Math.max(1,cfg.width/100))
 const response=wholeResponse(ctx)
 setLevel(processed,current,response,slow);if(readyTrack)setLevel(spare,readyTrack,response)
}
// One gain per track: its own level, and what the tone changes for this very track.
// The limiter catches the shortest peaks, up to 1.5 dB; above that the whole track is
// lowered. Measured on music: with 3 dB it worked about twice as much, for at most 0.9 dB of level.
const SOFT=1.5
function toneMakeup(response,t){
 const tuning=window.tuningNow?.(),{level,peak}=responseLevel(response,t)
 let makeup=tuning?.reserve?-level-tuning.reserve:-Math.max(level,peak-(fx.limited?SOFT+headroomOf(t):0))
 if(window.isComparing?.())makeup+=level
 return makeup
}
// What the level must make room for.
const wholeResponse=ctx=>toneResponse(ctx,window.fullNeedsRoom?.()?[...window.toneBands(),...window.fullBands()]:window.toneBands())
function setLevel(player,t,response=wholeResponse(fx.ctx),slow){
 const p=levels.get(player);if(!p||!t)return
 const v=10**(((window.levelOf?.(t)||0)+toneMakeup(response,t))/20),now=fx.ctx.currentTime,last=p.unda
 if(last&&last.t===t&&last.v===v)return
 const same=last?.t===t&&!player.paused
 p.unda={t,v}
 p.cancelScheduledValues(now)
 if(same)glide(p,v,now,slow?1.2:.02);else p.setValueAtTime(v,now)
}
// A gain that is measured while the track plays is approached slowly.
window.applyLevels=slow=>{
 if(fx&&a===processed)window.tuneStudio(slow)
}
window.refreshSound=full=>{if(current&&!window.castPlayer&&!window.airRouting){if(full)applyMode(suspendedMode||mode);else if(a===processed&&graph){tune(graph,toneValues(),true);window.tuneStudio()}else applyMode(mode)}}
function restoreGain(player,value=1){
 const g=inputs.get(player)
 if(g){g.cancelScheduledValues(0);g.value=value}
}
function unstage(){
 if(!readyTrack)return
 stopJoin();readyTrack=null;mixing=false;spare.pause();spare.removeAttribute('src');spare.load()
 if(readyURL)URL.revokeObjectURL(readyURL)
 readyURL=null;restoreGain(processed);restoreGain(spare)
}
window.unstage=unstage
window.trackChange=()=>{unstage();startA=endB=null;restartCount()}
function upcoming(){
 if(window.singleTrack||sleepEnd||repeatMode==='one'||endB!=null)return
 return queue.slice(queue.indexOf(current)+1).find(t=>!missing(t))||(repeatMode==='all'?queue.find(t=>!missing(t)):null)
}
// Two songs together keep the same loudness only if their powers add up to one.
const RISE=Float32Array.from({length:65},(_,i)=>Math.sin(i/64*Math.PI/2)),FALL=RISE.slice().reverse()
// Without a crossfade the next song starts exactly when this one ends. The clocks of the
// player and of the sound engine advance in small jumps, so both are read many times in the
// last moments and the middle value counts. A player also needs a few milliseconds to
// start; how many is learned here. The two songs share a hundredth of a second, so that
// the joint does not click.
const SEAM=.01,SPARE_TIME=.003,middle=l=>l.slice().sort((x,y)=>x-y)[l.length>>1]
let joining=0,joinOf=null,lead=.015
function stopJoin(){clearInterval(joining);clearTimeout(joining);joining=0;joinOf=null}
function join(player,next){
 if(joinOf===next)return
 stopJoin();joinOf=next
 const song=[],engine=[],ctx=graph.ctx
 const fits=()=>a===player&&player===processed&&graph?.ctx===ctx&&!player.paused&&!player.seeking&&!player.loop&&readyTrack===next&&!mixing&&!cfg.overlap&&spare.readyState>2&&next===upcoming()
 const read=()=>{
  if(!fits())return stopJoin()
  const now=performance.now()/1000;song.push(player.currentTime/player.playbackRate-now);engine.push(ctx.currentTime-now)
  const end=player.duration/player.playbackRate-middle(song),left=end-now
  if(left>.13)return
  clearInterval(joining)
  if(song.length<4||left<lead+SEAM+.02)return stopJoin()
  mixing=true
  const from=end+middle(engine)-SEAM-SPARE_TIME
  for(const [p,curve] of [[player,FALL],[spare,RISE]]){const g=inputs.get(p);g.cancelScheduledValues(0);g.setValueAtTime(curve[0],ctx.currentTime);g.setValueCurveAtTime(curve,from,SEAM)}
  const s=spare,at=s.currentTime,speed=s.playbackRate=player.playbackRate,due=(end-lead-SEAM-SPARE_TIME)*1000
  // The timer is a little early; the last moment is waited for exactly.
  joining=setTimeout(()=>{
   if(a!==player||player.paused||readyTrack!==next||spare!==s)return stopJoin()
   while(performance.now()<due);
   const asked=performance.now();joining=0
   s.play().then(()=>{
    const late=[];let n=0;const look=setInterval(()=>{
     if(s.paused||s.seeking||s.playbackRate!==speed)return clearInterval(look)
     if(++n>3)late.push((performance.now()-asked)/1000-(s.currentTime-at)/speed)
     if(n>12){clearInterval(look);const v=middle(late);if(v>=0&&v<.12)lead+=(v-lead)*.5}
    },23)
   }).catch(()=>{if(readyTrack===next)unstage()})
  },Math.max(0,due-performance.now()-6))
 }
 joining=setInterval(read,19);read()
}
function transition(){
 if(fading||a!==processed||a.paused||!inputs.has(a)||!isFinite(a.duration)||window.castPlayer)return
 const left=(a.duration-a.currentTime)/a.playbackRate,next=upcoming()
 // A locked iPhone keeps one player going from song to song, see holdSession.
 const follows=cfg.overlap||cfg.continuous&&!a.loop
 if(!follows||!local(next)||next===current||next!==readyTrack&&readyTrack)unstage()
 if(!follows||!local(next)||next===current||left>cfg.overlap+6)return
 if(!readyTrack){
  readyTrack=next
  spare.preload='auto';spare.muted=a.muted;spare.volume=a.volume;sharing(spare,next);spare.src=fileOf(next)?(readyURL=URL.createObjectURL(fileOf(next))):next.src
  spare.load()
  setLevel(spare,next)
  const at=window.resumeAt(next)
  if(at)spare.currentTime=at
 }
 if(!cfg.overlap){if(left<.9&&left>.2)join(a,next);return}
 if(mixing||left>cfg.overlap||left<.08||spare.readyState<2||spare.duration/2<left*a.playbackRate)return
 mixing=true
 const now=graph.ctx.currentTime
 spare.playbackRate=a.playbackRate
 restoreGain(spare,0)
 for(const player of [processed,spare]){
  const g=inputs.get(player)
  g.setValueCurveAtTime(player===processed?FALL:RISE,now,left)
 }
 spare.play().catch(()=>{if(readyTrack===next)unstage()})
}
window.promote=t=>{
 if(t!==readyTrack||spare.readyState<2||spare.ended||a!==processed)return false
 if(blob)URL.revokeObjectURL(blob)
 stopJoin();blob=readyURL;readyURL=readyTrack=null;mixing=false
 const old=processed;processed=spare;spare=old;a=processed
 spare.removeAttribute('src');spare.load()
 restoreGain(a);restoreGain(spare)
 select(t,true,0,true)
 return true
}
eachPlayer(player=>{
 player.addEventListener('timeupdate',()=>{
  if(a!==player||a.paused||window.castPlayer)return
  countPlay()
  if(endB!=null&&a.currentTime>=endB)seekTo(startA)
  if(sleep&&Date.now()>=sleep)stopTimer(true)
  transition()
 })
 player.addEventListener('pause',()=>{if(player===a&&!player.ended)unstage()})
 player.addEventListener('seeking',()=>{if(player===a)unstage()})
 player.addEventListener('volumechange',()=>{if(player===a&&readyTrack){spare.volume=a.volume;spare.muted=a.muted}})
 player.addEventListener('playing',()=>{
  if(player!==a)return
  a.playbackRate=cfg.speed
  if(cfg.fade&&a===processed&&!mixing&&a.currentTime<.2&&inputs.has(a)){
   restoreGain(a,0);inputs.get(a).setTargetAtTime(1,graph.ctx.currentTime,cfg.fade/4)
  }
 })
})
function reconfigure(){
 persist();unstage()
 if(current&&!window.castPlayer&&!window.airRouting)applyMode(mode)
}
function sound(){
 title('Traseu audio')
 const processing=a===processed&&graph&&!window.castPlayer&&!window.airRouting
 const effects=processing?[cfg.auto&&fileOf(current)&&window.levelOf?.(current)&&'Volum '+(levelOf(current)>0?'+':'−')+Math.abs(levelOf(current)).toFixed(1).replace('.',',')+' dB',window.missingHighs?.(current)&&'Înalte reconstruite',cfg.tuning&&'Calibrare '+cfg.tuning,window.smartTone?.(current)&&'Sunet inteligent',cfg.amp&&'Preamplificare',cfg.bass&&'Bas',cfg.eq.some(Boolean)&&'10 benzi',cfg.virtualBass&&'Bas virtual',cfg.crossfeed&&'Spațiu natural',cfg.full&&'Loudness',cfg.width!==100&&'Stereo '+cfg.width+'%',cfg.balance&&'Balans'].filter(Boolean):[]
 const path=el('ol','',panel,'path')
 for(const [name,value] of [
  ['Fișier original',$('quality').textContent],
  processing&&['Procesare audio',(r=>r+(sourceRateLabel===r?' · identic cu fișierul':' · frecvența ieșirii audio'))(String(graph.ctx.sampleRate/1000).replace('.',',')+' kHz')],
  processing&&mode!=='Original'&&['Egalizator',mode+(eqAmount!==1&&mode!=='Manual'?' · '+Math.round(eqAmount*100)+'%':'')],
  effects.length&&['Efecte',effects.join(' · ')],
  ['Ieșire audio',window.castPlayer?window.castPlayer.name:window.airRouting?'AirPlay':window.undaSinkId?'Ieșirea aleasă':window.outputName||'Ieșirea sistemului']
 ].filter(Boolean)){const step=el('li','',path);el('small',name,step);el('span',value,step)}
 if(processing)note('Fișierul este citit la calitatea lui completă. kbps arată câtă informație conține pe secundă, iar kHz, de câte ori pe secundă este descris sunetul.')
 if(!processing&&!window.castPlayer&&!window.airRouting)note('Redare directă, fără procesare în Unda.')
 if(window.castPlayer||window.airRouting||!local(current)){note('Procesarea se aplică pieselor locale, pe acest dispozitiv.');return}
 check('Uniformizare automată','auto',reconfigure)
 note('Pentru fișiere importate. Unda măsoară fiecare piesă și aplică un singur nivel fix, fără compresie. Dinamica originală se păstrează.')
 const knob=(label,key,min,max,unit)=>range(label,min,max,cfg[key],v=>{cfg[key]=v;reconfigure()},unit)
 knob('Preamplificare','amp',-12,3,' dB');knob('Bas','bass',0,6,' dB')
 knob('Balans','balance',-100,100,'%');knob('Stereo','width',0,150,'%')
 act('Deschide egalizatorul',()=>{close();$('sound').click()})
 title('Tranziții locale')
 check('Fără pauză între piese','continuous',reconfigure)
 knob('Crossfade','overlap',0,12,' s');knob('Pornire lină','fade',0,5,' s')
 note('„Fără pauză” leagă piesele exact, ca pe album. Crossfade le suprapune.')
 note('Tranzițiile depind de format și de permisiunile browserului. Pe telefon, redarea în fundal poate limita suprapunerea.')
 act('Oprește toate efectele',()=>{
  Object.assign(cfg,{amp:0,bass:0,balance:0,width:100,eq:Array(10).fill(0),auto:false,overlap:0,fade:0,continuous:false,restore:false,tuning:'',smart:false,virtualBass:0,crossfeed:false,full:false})
  if(current&&getData('tone_'+keyOf(current))?.on)put('tone_'+keyOf(current),{on:false},false)
  persist();unstage();applyMode('Original');show('Sunet')
 })
}
const dim=(hex,k)=>'#'+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join('')
function paint(){
 const root=document.documentElement
 root.style.setProperty('--gold',cfg.night?dim(themes[cfg.theme],.78):themes[cfg.theme])
 for(const k of ['oled','night','ambient'])root.classList.toggle(k,cfg[k])
 document.querySelector('meta[name=theme-color]').content=cfg.oled?'#000000':'#101113'
 window.repaintSpectrum?.()
}
// Ambient light follows the dominant tone of the current cover.
const sampler=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
sampler.canvas.width=sampler.canvas.height=16
function ambient(){
 try{
  sampler.drawImage($('cover'),0,0,16,16)
  const d=sampler.getImageData(0,0,16,16).data,sum=[0,0,0];let total=0
  for(let i=0;i<d.length;i+=4){
   const max=Math.max(d[i],d[i+1],d[i+2]),w=1+max-Math.min(d[i],d[i+1],d[i+2])
   for(let j=0;j<3;j++)sum[j]+=d[i+j]*w
   total+=w
  }
  document.documentElement.style.setProperty('--ambient','rgb('+sum.map(v=>Math.round(v/total)).join(' ')+')')
 }catch{document.documentElement.style.removeProperty('--ambient')}
}
$('cover').addEventListener('load',ambient)
if($('cover').complete&&$('cover').naturalWidth)ambient()
window.undaStyle=cfg;window.spectrumStyles=styles
window.setSpectrumStyle=v=>{if(!styles.includes(v))return;cfg.style=v;persist();window.dispatchEvent(new Event('spectrumstyle'));window.repaintSpectrum?.()}
window.privateMode=cfg.private
function appearance(){
 const refresh=()=>{persist();paint()}
 const l=el('label','Limba aplicației'),pick=el('select','',l);for(const [v,name] of [['en','English'],['ro','Română']])pick.add(new Option(name,v));pick.value=undaLang.now;pick.onchange=()=>undaLang.set(pick.value)
 choice('Paletă',Object.keys(themes),cfg.theme,v=>{cfg.theme=v;refresh()})
 check('Lumină ambientală','ambient',paint)
 check('Negru OLED','oled',paint)
 check('Mod nocturn','night',paint)
 title('Spectru')
 choice('Stil',styles,cfg.style,v=>{window.setSpectrumStyle(v);refresh()})
 act('Vezi toate modelele',()=>{window.openStyles();close()})
 range('Sensibilitate',.5,2,cfg.sensitivity,v=>{cfg.sensitivity=v;refresh()},'×',.1)
 range('Viteză de revenire',.3,3,cfg.decay,v=>{cfg.decay=v;refresh()},'×',.1)
 range('Intensitatea luminii',0,1.5,cfg.glow,v=>{cfg.glow=v;refresh()},'×',.1)
 act('Vezi spectrul',()=>{close();if($('goPlayer').offsetWidth)$('goPlayer').click();if($('spectrum').hidden)$('switchView').click()})
}
function download(name,data){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data]))
 link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
function backup(){
 title('Copie locală')
 note('Include liste, favorite, marcaje, capitole, versuri, progres, setări și detalii editate. Linkurile private se reconectează separat. Păstrează copia într-un loc sigur.')
 const l=el('label','Include fișierele audio'),include=el('input','',l)
 include.type='checkbox';include.checked=true
 act('Descarcă backup',async()=>{
  checkpoint();const words=await window.allLyrics()
  const parts=[],items=tracks.map(t=>{
   const key=keyOf(t),f=include.checked&&t.file
   if(f)parts.push(f)
   return {key,name:t.name,meta:t.meta,like:t.like,art:t.art,link:!!t.link||t.id.startsWith('url:'),cloud:t.cloud,open:t.open,shelf:t.shelf,dir:t.dir,size:f?.size||0,filename:f?.name,type:f?.type,date:f?.lastModified,marks:getData('marks_'+key),chapters:getData('chapters_'+key),tone:getData('tone_'+key),lyrics:words.get(key),stats:stat(t)}
  })
  const lists=playlists().map(id=>({id,...getData(id)}))
  const header=new Blob([JSON.stringify({unda:1,items,lists,activity:{history:getData('history')||[],days:getData('days')||{},years:window.yearsToSave?.()},playback:getData('playback'),settings:{...window.undaLevel.record(),studio:cfg,sound:{mode:suspendedMode||mode,manual:presets.Manual,amount:eqAmount}}})])
  download('Biblioteca.unda',new Blob([header,...parts,String(header.size).padStart(12,'0')]))
 })
 title('Restaurare')
 note('Adaugă piesele și listele lipsă. Progresul existent are prioritate.')
 const input=el('input','');input.type='file';input.hidden=true;input.ariaLabel='Restaurare';input.accept='.unda';act('Alege fișierul de backup',()=>input.click())
 input.onchange=async()=>{
  const file=input.files[0];if(!file)return
  let started=false
  try{
   const n=Number(await file.slice(-12).text())
   if(!Number.isSafeInteger(n)||n<1||n>file.size-12)throw Error()
   const {unda,items,lists,playback,settings,activity}=JSON.parse(await file.slice(0,n).text())
   const valid=k=>typeof k==='string'&&/^(demo[0-3]|[a-f0-9-]{36})$/.test(k)
   if(unda!==1||!Array.isArray(items)||!Array.isArray(lists))throw Error()
   let pos=n
   const pending=items.map(x=>{
    const {key,size,filename,type,date,marks,stats}=x,chapters=window.checkChapters(x.chapters),lyrics=window.checkLyrics(x.lyrics),tone=typeof x.tone?.on==='boolean'?{on:x.tone.on}:undefined
    if(!valid(key)||typeof x.name!=='string'||!Number.isSafeInteger(size)||size<0||pos+size>file.size-12)throw Error()
    if(marks&&(!Array.isArray(marks)||marks.some(m=>!Number.isFinite(m.at)||typeof m.name!=='string')))throw Error()
    const progress=stats&&typeof stats==='object'?Object.fromEntries(['last','plays','seconds','duration'].filter(k=>Number.isFinite(stats[k])).map(k=>[k,stats[k]])):null
    const meta={}
    for(const k of ['name','artist','album','genre','year'])if(typeof x.meta?.[k]==='string')meta[k]=x.meta[k]
    if(typeof x.meta?.cover==='string'&&x.meta.cover.startsWith('data:image/jpeg;base64,'))meta.cover=x.meta.cover
    const f=size?new File([file.slice(pos,pos+size)],filename,{type,lastModified:date}):undefined
    pos+=size
    return {key,f,marks,chapters,lyrics,tone,cloud:window.cloudOf?.(x.cloud)||undefined,open:window.openOf?.(x.open)||undefined,...(window.shelfKit.clean(x.shelf)&&{shelf:window.shelfKit.clean(x.shelf)}),...(typeof x.dir==='string'&&x.dir&&{dir:x.dir.slice(0,300)}),stats:progress,meta,name:x.name,like:!!x.like,link:!!x.link,art:[0,1,2,3].includes(x.art)?x.art:0}
   })
   if(pos!==file.size-12||lists.some(p=>!/^p_[a-f0-9-]{36}$/.test(p.id)||typeof p.name!=='string'||!Array.isArray(p.keys)||!p.keys.every(valid)))throw Error()
   if(playback&&(![playback.queue,playback.recent].every(v=>Array.isArray(v)&&v.every(valid))||!Number.isFinite(playback.seconds)||(playback.track&&!valid(playback.track))))throw Error()
   started=true;const moved=new Map(),at=k=>moved.get(k)||k
   for(const {key,f,marks,chapters,lyrics,tone,stats,...data} of pending){
    let t=findTrack(key)
    if(!t&&key.startsWith('demo'))continue
    const twin=!t&&f&&await window.twinOf(f);if(twin){moved.set(key,keyOf(twin));if(data.like&&!twin.like){twin.like=true;await write(twin.id,twin);publishTrack(twin)}continue}
    comeBack(key)
    const next=t?{...t,like:t.like||data.like,meta:t.meta||data.meta}:{...data,id:'remote:'+key,key,date:Date.now(),source:'De reconectat'}
    if(f&&missing(next)){next.file=f;next.source='Import local'}
    if(next.cloud&&missing(next))await window.placeCloud?.(next)
    if(next.open&&missing(next))window.placeOpen(next,next.open)
    await write(next.id,next)
    if(t)Object.assign(t,next);else tracks.push(next)
    if(marks&&!getData('marks_'+key))put('marks_'+key,marks,false)
    if(chapters&&!getData('chapters_'+key))put('chapters_'+key,chapters,false)
    if(tone&&!getData('tone_'+key))put('tone_'+key,tone,false)
    if(lyrics)await window.keepLyrics(key,lyrics)
    if(stats&&!getData('stats_'+key))put('stats_'+key,stats,false)
   }
   // Settings already chosen on this device have priority.
   if(settings?.studio&&!localStorage.undaStudio){const {awake}=cfg;adopt(settings.studio);cfg.awake=awake;persist();window.refreshAwake?.();paint();window.privateMode=cfg.private}
   if(!window.undaLevel.chosen)window.undaLevel.adopt(settings?.view)
   const eq=settings?.sound
   if(eq&&!localStorage.undaSound&&Object.hasOwn(presets,eq.mode)){
    if(eq.manual?.length===5&&eq.manual.every(v=>Number.isFinite(v)&&Math.abs(v)<=12))presets.Manual=eq.manual
    if(Number.isFinite(eq.amount)&&eq.amount>=0&&eq.amount<=1.5)eqAmount=eq.amount
    applyMode(eq.mode)
   }
   for(const p of lists)if(!getData(p.id))put(p.id,{keys:[...new Set(p.keys.map(at))],name:p.name,...(typeof p.cover==='string'&&p.cover.startsWith('data:image/jpeg;base64,')?{cover:p.cover}:{})})
   window.restoreActivity?.(activity)
   if(playback&&!getData('playback')&&a.paused){put('playback',{...playback,track:at(playback.track),queue:[...new Set(playback.queue.map(at))],recent:[...new Set(playback.recent.map(at))]});restore()}else render()
   notify('Restaurare finalizată.')
  }catch{notify(started?'Restaurare incompletă. Verifică spațiul disponibil.':'Copie invalidă.')}
  input.value=''
 }
 const files=tracks.filter(t=>t.file)
 note('Fișiere audio: '+files.length+' · '+Math.round(files.reduce((s,t)=>s+t.file.size,0)/1048576)+' MB')
 if(navigator.storage?.estimate){
  const usage=el('p','')
  navigator.storage.estimate().then(s=>usage.textContent=Math.round(s.usage/1048576)+' MB utilizați local').catch(()=>{})
 }
 if(navigator.storage?.persist)act('Solicită stocare persistentă',async()=>notify(await navigator.storage.persist().catch(()=>false)?'Stocare persistentă activă.':'Browserul nu a acordat permisiunea.'))
}
window.metadataReady=t=>{if(t===current)window.tuneStudio?.()}
Object.assign(views,{'Ordonare':ordering,'Redare':playTools,'Bibliotecă':library,'Urmează':lineup,'Sunet':sound,'Aspect':appearance,'Backup':backup})
window.drawActive()
window.studioKit={range,adopt,bands,reconfigure,cfg,pages,views,panel,persist,show,close,notify,el,act,title,note,field,check,choice,meta,stat,finite,download,newList,squareCover}
paint()
})()
