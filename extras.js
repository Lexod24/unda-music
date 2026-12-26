;(()=>{
const {cfg,pages,views,panel,persist,show,close,notify,el,act,title,note,meta,stat,finite,download,newList,squareCover}=window.studioKit
const minutes=s=>s<3600?Math.round(s/60)+' min':(s/3600).toFixed(1).replace('.',',')+' ore'

// --- Removal with undo. Data is erased only after the undo window closes.
const toast=$('toast');let pending=null,edited=null
// Any other change that can be taken back uses the same line, once the removal is over.
window.offerUndo=async(text,undo)=>{
 await flushRemoval();clearTimeout(edited?.timer)
 toast.querySelector('span').textContent=text;toast.hidden=false;edited={undo,timer:setTimeout(()=>{edited=null;toast.hidden=true},15000)}
}
window.flushRemoval=async()=>{
 if(!pending)return
 const {items,timer}=pending;pending=null;clearTimeout(timer);toast.hidden=true
 const list=items.map(i=>i.t);for(const t of list)releaseArt(t)
 if(await erase(list))message('O piesă nu a putut fi eliminată din stocare.')
}
window.removeTracks=async(list,here=false)=>{
 await flushRemoval();clearTimeout(edited?.timer);edited=null
 if(here&&!setAway(x=>{for(const t of list)x[keyOf(t)]=t.name}))return
 const gone=new Set(list),wasQueue=queue.slice(),wasCurrent=current,at=a.currentTime
 pending={items:list.map(t=>({t,index:tracks.indexOf(t)})).sort((x,y)=>x.index-y.index),wasQueue,wasCurrent,at}
 tracks=tracks.filter(t=>!gone.has(t));queue=queue.filter(t=>!gone.has(t))
 if(!queue.length)queue=tracks.slice()
 if(gone.has(current))select(queue[0],false);else render()
 toast.querySelector('span').textContent=list.length===1?'Piesă eliminată':list.length+' piese eliminate'
 toast.hidden=false
 try{localStorage.setItem(goneMark(),JSON.stringify(list.map(keyOf)))}catch{}
 pending.timer=setTimeout(flushRemoval,list.length>20?15000:8000)
}
toast.querySelector('button').onclick=()=>{
 if(edited){const {undo,timer}=edited;edited=null;clearTimeout(timer);toast.hidden=true;return undo()}
 if(!pending)return
 const {items,timer,wasQueue,wasCurrent,at}=pending;pending=null;clearTimeout(timer);toast.hidden=true;try{localStorage.removeItem(goneMark())}catch{}
 comeBack(...items.map(i=>keyOf(i.t)))
 for(const {t,index} of items)tracks.splice(index,0,t)
 const added=queue.filter(t=>!wasQueue.includes(t))
 queue=wasQueue.concat(added)
 if(items.some(i=>i.t===wasCurrent)&&a.paused)select(wasCurrent,false,at);else render()
}

// --- Multiple selection
let picked=null
const selected=()=>tracks.filter(t=>picked.has(t))
function endSelection(){picked=null;document.body.classList.remove('selecting');render()}
window.startSelection=()=>{picked=new Set();document.body.classList.add('selecting');render()}
window.selectionTools=box=>{
 if(!picked)return false
 const b=document.createElement('b');b.textContent=picked.size+' selectate';box.append(b)
 const run=(text,cb)=>button(box,text,()=>{if(picked.size)cb(selected())},'accent')
 button(box,'Toate',()=>{const all=visible();if(all.every(t=>picked.has(t)))picked.clear();else all.forEach(t=>picked.add(t));render();mark()})
 if(!window.castPlayer)run('Redă la urmă',list=>{const rest=list.filter(t=>t!==current&&!missing(t));queue=queue.filter(t=>!rest.includes(t)).concat(rest);resetShuffle();remember(false);endSelection();message('Adăugate la urmă: '+rest.length)})
 run('În listele mele',list=>toPlaylist(list))
 if(window.cloudLacks?.().length)run('Descarcă',list=>{endSelection();window.downloadSongs(list)})
 run('Editează',list=>window.editSongs(list))
 run('Favorite',list=>{for(const t of list)if(!t.like){t.like=true;save(t);publishTrack(t)}endSelection()})
 if(!window.castPlayer)run('Elimină',list=>window.askRemoval(list,'Elimini '+(list.length===1?'o piesă':list.length+' piese')+' din bibliotecă?').then(how=>{if(how){endSelection();removeTracks(list,how==='here')}}))
 button(box,'Gata',endSelection)
 queueMicrotask(mark)
 return true
}
window.markSelection=mark
window.leaveSelection=()=>{if(picked)endSelection()}
function mark(){if(picked)for(const r of $('rows').children)if(r.track){r.classList.toggle('chosen',picked.has(r.track));r.querySelector('.pick').setAttribute('aria-pressed',String(picked.has(r.track)))}}
$('rows').addEventListener('click',e=>{
 if(!picked)return
 const t=e.target.closest('.row')?.track
 if(!t)return
 e.stopPropagation();e.preventDefault()
 picked.has(t)?picked.delete(t):picked.add(t);drawTools()
},true)
function toPlaylist(list){
 show('Bibliotecă');panel.replaceChildren();title('Adaugă '+(list.length===1?'o piesă':list.length+' piese')+' în listele mele')
 for(const id of playlists())act(getData(id).name,()=>{const l=getData(id);put(id,{...l,keys:[...new Set([...l.keys,...list.map(keyOf)])]});close();endSelection()})
 const name=window.studioKit.field('Listă nouă')
 act('Creează lista',()=>{if(name.value.trim()){newList(name.value,list);close();endSelection()}})
}

// --- Playlist duration, cover and export
window.listTools=(box,id,l)=>{
 const items=resolveKeys(l.keys),total=items.reduce((s,t)=>s+meta(t).duration,0)
 const info=document.createElement('small');info.textContent=items.length+' piese · '+fmt(total);box.append(info)
 if(items.length)button(box,'Exportă M3U',()=>download(l.name.replace(/[\\/:*?"<>|]/g,' ')+'.m3u','#EXTM3U\n'+items.map(t=>'#EXTINF:'+Math.round(meta(t).duration)+','+meta(t).name.replace(/[\r\n]/g,' ')+'\n'+(t.file?.name||t.src||t.name)).join('\n')))
 button(box,'Copertă',()=>{
  const i=document.createElement('input');i.type='file';i.accept='image/jpeg,image/png,image/webp'
  i.onchange=async()=>{try{put(id,{...getData(id),cover:await squareCover(i.files[0],192)});message('Coperta listei a fost salvată.')}catch{message('Imagine indisponibilă.')}}
  i.click()
 })
}

// --- Technical details of a file
window.audioDetails=async t=>{
 show('Bibliotecă');panel.replaceChildren();title(meta(t).name)
 const row=(k,v)=>v&&note(k+' · '+v)
 if(t.open){row('Sursă','Audius');row('Artist',meta(t).artist);row('Durată',fmt(meta(t).duration));act('Vezi pe Audius',()=>window.openPage(t));return}
 if(t.cloud)row('Sursă',t.source+(t.file?' · păstrată offline':''))
 if(!fileOf(t)){if(t.cloud){row('Fișier',t.cloud.name);row('Mărime',(t.cloud.size/1048576).toFixed(1).replace('.',',')+' MB');return row('Durată',fmt(meta(t).duration))}row('Sursă',t.id.startsWith('demo')?'Demo · FLAC 16 biți, 48 kHz':missing(t)?'De reconectat':'Link online, necesită internet');return row('Durată',fmt(meta(t).duration))}
 row('Fișier',fileOf(t).name);row('Mărime',(fileOf(t).size/1048576).toFixed(1).replace('.',',')+' MB'+(t.file?' · disponibil offline':''))
 try{
  const f=await readFormat(fileOf(t))
  if(panel.firstChild?.textContent!==meta(t).name)return
  row('Format',[f.container,f.codec].filter(Boolean).join(' · '));row('Calitate',f.lossless?'Lossless':'Comprimat')
  row('Eșantionare',f.sampleRate&&String(f.sampleRate/1000).replace('.',',')+' kHz');row('Rezoluție',f.bitsPerSample&&f.bitsPerSample+' biți')
  row('Rată de biți',f.bitrate&&Math.round(f.bitrate/1000)+' kbps');row('Canale',f.numberOfChannels);row('Durată',fmt(f.duration??meta(t).duration))
 }catch{note('Formatul nu a putut fi citit.')}
 const gain=albumInfo.get(t)?.gain
 if(Number.isFinite(gain))row('ReplayGain',gain.toFixed(2).replace('.',',')+' dB')
}

// --- Listening history and statistics, kept only on this device
const dayKey=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')
let unsaved=0
function saveTime(){
 if(unsaved<1)return
 const days={...getData('days')},k=dayKey();days[k]=Math.round((days[k]||0)+unsaved);unsaved=0
 for(const old of Object.keys(days).sort().slice(0,-400))delete days[old]
 put('days',days,false)
}
window.logTime=s=>{unsaved+=s;if(unsaved>=15)saveTime()}
window.logListen=t=>put('history',[{k:keyOf(t),at:Date.now()},...(getData('history')||[])].slice(0,500),false)
const yearly=()=>Object.keys(state).filter(k=>/^year_\d{4}$/.test(k)&&getData(k))
window.yearsToSave=()=>Object.fromEntries(yearly().map(k=>[k.slice(5),getData(k)]))
window.addEventListener('pagehide',saveTime)
window.restoreActivity=x=>{
 if(!x)return
 if(!getData('history')&&Array.isArray(x.history))put('history',x.history.filter(h=>typeof h?.k==='string'&&Number.isFinite(h.at)).slice(0,500),false)
 if(!getData('days')&&x.days&&typeof x.days==='object')put('days',Object.fromEntries(Object.entries(x.days).filter(([k,v])=>/^\d{4}-\d\d-\d\d$/.test(k)&&Number.isFinite(v)&&v>=0)),false)
 for(const [y,l] of Object.entries(x.years&&typeof x.years==='object'?x.years:{}))if(/^\d{4}$/.test(y)&&l&&typeof l==='object'&&!getData('year_'+y))put('year_'+y,Object.fromEntries(Object.entries(l).filter(([k,n])=>k.length<200&&Number.isInteger(n)&&n>0).slice(0,20000)),false)
}
views['Statistici']=()=>{
 saveTime()
 const days=getData('days')||{},week=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return d})
 const total=Object.values(days).reduce((s,v)=>s+v,0),max=Math.max(60,...week.map(d=>days[dayKey(d)]||0))
 title('Timp ascultat');note('Total · '+minutes(total)+' · Ultimele 7 zile · '+minutes(week.reduce((s,d)=>s+(days[dayKey(d)]||0),0)))
 const chart=el('div','',panel,'week')
 for(const d of week){const v=days[dayKey(d)]||0,c=el('div','',chart);c.title=minutes(v);el('i','',c).style.height=Math.round(v/max*90)+'px';el('small',d.toLocaleDateString(undaLang.locale,{weekday:'short'}),c)}
 const played=tracks.filter(t=>stat(t).plays)
 if(played.length){
  const artists=new Map();for(const t of played){const n=meta(t).artist;if(n)artists.set(n,(artists.get(n)||0)+stat(t).plays)}
  const top=[...artists].sort((x,y)=>y[1]-x[1]).slice(0,5)
  if(top.length){title('Artiști preferați');for(const [n,c] of top)note(n+' · '+c+(c===1?' redare':' redări'))}
  title('Piese preferate');for(const t of played.sort((x,y)=>stat(y).plays-stat(x).plays).slice(0,5))note(meta(t).name+' · '+stat(t).plays)
 }
 title('Istoric')
 const today=dayKey(),y=new Date();y.setDate(y.getDate()-1);let last=''
 const history=(getData('history')||[]).map(h=>({...h,t:findTrack(h.k)})).filter(h=>h.t).slice(0,100)
 if(!history.length)note('O piesă apare aici după 30 de secunde de ascultare sau jumătate din durată.')
 for(const h of history){
  const d=new Date(h.at),k=dayKey(d)
  if(k!==last){last=k;el('small',k===today?'Azi':k===dayKey(y)?'Ieri':d.toLocaleDateString(undaLang.locale,{weekday:'long',day:'numeric',month:'long'}))}
  note(d.toLocaleTimeString(undaLang.locale,{hour:'2-digit',minute:'2-digit'})+' · '+meta(h.t).name)
 }
 if(history.length||total)act('Șterge istoricul',()=>{
  if(!confirm('Ștergi istoricul și statisticile? Biblioteca rămâne neschimbată.'))return
  unsaved=0;put('history',[],false);put('days',{},false);for(const k of yearly())put(k,null,false)
  for(const t of tracks)if(getData('stats_'+keyOf(t)))put('stats_'+keyOf(t),{...stat(t),plays:0},false)
  show('Statistici')
 })
}
pages.splice(5,0,'Statistici')

// --- Remaining time
const clock=$('duration')
clock.tabIndex=0;clock.setAttribute('role','button');clock.title='Durată. Apasă pentru timpul rămas'
function remaining(){if(cfg.remaining&&!window.castPlayer&&isFinite(a.duration))clock.textContent='−'+fmt(Math.max(0,a.duration-a.currentTime))}
clock.onclick=()=>{cfg.remaining=!cfg.remaining;persist();if(isFinite(a.duration))clock.textContent=fmt(a.duration);remaining()}
clock.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();clock.click()}}
eachPlayer(p=>{for(const n of ['timeupdate','loadedmetadata','seeked'])p.addEventListener(n,()=>{if(p===a)remaining()})})

// --- Touch gestures: cover and mini player
function swipe(target,up){
 let x,y,at
 target.addEventListener('touchstart',e=>{const t=e.touches[0];x=e.touches.length===1&&t.clientX>24&&t.clientX<innerWidth-24?t.clientX:null;y=t.clientY;at=Date.now()},{passive:true})
 target.addEventListener('touchend',e=>{
  if(x==null||Date.now()-at>800)return
  const t=e.changedTouches[0],dx=t.clientX-x,dy=t.clientY-y;x=null
  if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.8)$(dx<0?'next':'prev').click()
  else if(up&&dy<-65&&-dy>Math.abs(dx)*1.8)show('Urmează')
 },{passive:true})
}
swipe($('artwork'),true);swipe($('openPlayer'),false)
let shown
$('cover').addEventListener('load',()=>{
 if(shown===current)return
 shown=current;$('cover').classList.remove('swap');void $('cover').offsetWidth;$('cover').classList.add('swap')
})

// --- Waveform of the whole recording.
// Short files are decoded in full at a low rate. Long mixes are sampled:
// decoding a multi-hour file at once would need gigabytes of memory.
const BARS=160
async function peaksOf(t,alive){
 const bytes=fileOf(t)||await (await fetch(t.src)).blob()
 const length=finite(albumInfo.get(t)?.duration)||finite(a.duration)
 const decode=buffer=>new OfflineAudioContext(1,1,8000).decodeAudioData(buffer)
 const peak=(d,from,to)=>{let sum=0;for(let i=from;i<to;i++)sum+=d[i]*d[i];return Math.sqrt(sum/Math.max(1,to-from))}
 let bars=[]
 if(length&&length<=900&&bytes.size<=8e7){
  const d=(await decode(await bytes.arrayBuffer())).getChannelData(0)
  for(let i=0;i<BARS;i++)bars.push(peak(d,Math.floor(i*d.length/BARS),Math.floor((i+1)*d.length/BARS)))
 }else{
  const cut=await window.openPieces(bytes,{seconds:1.5,length:length||0}).catch(()=>null);if(!cut)return null
  for(let i=0;i<BARS;i++){
   if(!alive())return null
   try{const x=await cut.get(Math.floor(cut.count*(i+.5)/BARS)),d=(await decode(x.buffer)).getChannelData(0);bars.push(peak(d,0,d.length))}catch{bars.push(bars.at(-1)||0)}
   await new Promise(r=>setTimeout(r,8))
  }
 }
 const max=Math.max(...bars)
 return max>0?bars.map(v=>Math.round((v/max)**.7*100)):null
}
function drawWave(bars){
 const c=document.createElement('canvas');c.width=BARS*4;c.height=64
 const g=c.getContext('2d');g.fillStyle='#fff'
 bars.forEach((v,i)=>{const h=Math.max(5,v/100*62);g.beginPath();g.roundRect(i*4+.6,(64-h)/2,2.8,h,1.4);g.fill()})
 $('seek').style.setProperty('--wave','url('+c.toDataURL()+')');$('seek').classList.add('wave')
 window.songLine?.(bars)
}
let waveTrack
async function wave(){
 const t=current
 if(waveTrack===t)return
 waveTrack=t;$('seek').classList.remove('wave');window.songLine?.(null)
 if(!t||missing(t)||!(fileOf(t)||t.id.startsWith('demo'))||window.castPlayer)return
 const alive=()=>waveTrack===t
 try{
  const key='wave_'+keyOf(t)
  let bars=db&&(await request(db.transaction('data').objectStore('data').get(key)))?.wave
  if(!Array.isArray(bars)){
   // Let playback start first.
   await new Promise(r=>setTimeout(r,1200));if(!alive())return
   // Decoding waits for the screen: it needs memory, and nobody sees the drawing.
   if(document.hidden){waveTrack=null;return}
   bars=await peaksOf(t,alive)
   if(bars&&db&&tracks.includes(t))await write(key,{wave:bars})
  }
  if(bars&&alive())drawWave(bars)
 }catch{}
}
window.redoWave=()=>{waveTrack=null;wave()}
eachPlayer(p=>{p.addEventListener('loadedmetadata',()=>{if(p===a)wave()})})
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&current&&waveTrack!==current)wave()})
new MutationObserver(()=>{if(waveTrack!==current){waveTrack=null;wave()}}).observe($('song'),{childList:true})

// --- Sleep timer: one tap in the player opens it, one more starts it
const box=$('sleepBox'),timerOf=window.sleepTimer
const clockOf=at=>new Date(at).toLocaleTimeString(undaLang.locale,{hour:'2-digit',minute:'2-digit'})
const leftOf=()=>Math.max(1,Math.ceil((timerOf.until-Date.now())/60000))
let ticking
function paintSleep(){
 const on=!!(timerOf.until||timerOf.end),left=timerOf.until?leftOf():0
 $('sleep').classList.toggle('on',on)
 $('sleepLabel').textContent=timerOf.until?(left<60?left+' min':Math.floor(left/60)+' h '+String(left%60).padStart(2,'0')):timerOf.end?'La final':'Timer'
 $('sleep').setAttribute('aria-label',$('sleepLabel').textContent+' · '+(on?'Temporizator de somn activ, '+(left?'mai sunt '+left+' minute':'la finalul piesei'):'Temporizator de somn'))
 $('sleepActive').hidden=!on;$('sleepLess').hidden=$('sleepMore').hidden=!timerOf.until;$('sleepLess').disabled=left<=15
 $('sleepInfo').textContent=timerOf.until?'Muzica se oprește la '+clockOf(timerOf.until)+' · mai sunt '+left+' min':timerOf.end?'Muzica se oprește la finalul piesei':'Când se oprește muzica?'
 $('sleepTrack').hidden=!!window.castPlayer
 clearInterval(ticking);if(timerOf.until)ticking=setInterval(paintSleep,5000)
}
window.sleepChanged=paintSleep
window.openSleep=()=>{paintSleep();box.showModal()}
$('sleep').onclick=window.openSleep
const startIn=min=>{timerOf.start(min*60000);box.close();message('Muzica se oprește la '+clockOf(timerOf.until)+'.')}
for(const min of [15,30,45,60,90,120])button($('sleepTimes'),min<60?min+' min':min%60?'1 h 30':min/60+(min===60?' oră':' ore'),()=>startIn(min))
$('sleepTrack').onclick=()=>{timerOf.atEnd();box.close();message('Muzica se oprește la finalul piesei.')}
$('sleepMore').onclick=()=>timerOf.start(timerOf.until-Date.now()+900000)
$('sleepLess').onclick=()=>timerOf.start(timerOf.until-Date.now()-900000)
$('sleepOff').onclick=()=>{timerOf.cancel();box.close();message('Temporizator oprit.')}
$('sleepAt').onsubmit=e=>{
 e.preventDefault()
 const [h,m]=$('sleepClock').value.split(':').map(Number);if(!Number.isFinite(h)||!Number.isFinite(m))return
 const at=new Date();at.setHours(h,m,0,0);if(at<=Date.now())at.setDate(at.getDate()+1)
 startIn((at-Date.now())/60000)
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)paintSleep()})
paintSleep()

// --- Car mode: large controls and, where possible, the screen stays on
const car=$('car');let lock
$('carPrev').innerHTML=I.SkipBack;$('carNext').innerHTML=I.SkipForward
function paintCar(){
 $('carSong').textContent=$('song').textContent;$('carArtist').textContent=$('artist').textContent;$('carCover').src=$('cover').src
 $('carPlay').innerHTML=$('play').innerHTML;$('carPlay').ariaLabel=$('play').ariaLabel||'Redă'
}
async function keepAwake(){try{lock=await navigator.wakeLock?.request('screen')}catch{}}
window.openCar=()=>{close();paintCar();car.showModal();keepAwake()}
for(const [id,to] of [['carPrev','prev'],['carPlay','play'],['carNext','next']])$(id).onclick=()=>$(to).click()
for(const [id,n] of [['carBack',-30],['carForward',30]])$(id).onclick=()=>seekTo((window.castPlayer?.time()??a.currentTime)+n)
$('carClose').onclick=()=>car.close()
car.onclose=()=>{lock?.release().catch(()=>{});lock=null}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&car.open)keepAwake()})
const watcher=new MutationObserver(()=>{if(car.open)paintCar()})
for(const id of ['song','artist','cover','play'])watcher.observe($(id),{childList:true,attributes:true,attributeFilter:['src','aria-label']})
window.playExtras=()=>{
 act('Mod auto',window.openCar)
 title('Ecran și repaus')
 if(!navigator.wakeLock)return note('Acest browser nu poate menține ecranul activ. Folosește o versiune recentă de Chrome, Edge, Safari sau Firefox.')
 window.studioKit.check('Menține ecranul activ în timpul redării','awake',refreshAwake)
 const state=el('p',awakeText());state.id='awakeState';state.setAttribute('role','status')
 note('Funcționează cât timp Unda este vizibilă. La pauză, dispozitivul poate intra din nou în repaus.')
}

// --- No sleep while music plays on screen. The browser drops the lock when the
// page is hidden, so it is requested again on return.
let awakeLock=null,asking=false,refused=false
const wantsAwake=()=>cfg.awake&&!document.hidden&&!a.paused&&!a.ended&&!window.castPlayer
const awakeText=()=>awakeLock?'Ecranul rămâne activ':refused&&wantsAwake()?'Sistemul nu a permis menținerea ecranului activ. Verifică modul de economisire a energiei.':cfg.awake?'Se activează la redare':'Oprit'
async function refreshAwake(){
 if(!navigator.wakeLock||asking)return
 if(wantsAwake()&&!awakeLock){
  asking=true
  try{
   const got=await navigator.wakeLock.request('screen');refused=false;awakeLock=got
   got.addEventListener('release',()=>{if(awakeLock===got)awakeLock=null;refreshAwake()})
  }catch{refused=true}
  asking=false
  // Playback may have stopped while the request was pending.
  if(awakeLock&&!wantsAwake())refreshAwake()
 }else if(!wantsAwake()&&awakeLock){const old=awakeLock;awakeLock=null;old.release().catch(()=>{})}
 const o=$('awakeState');if(o)o.textContent=awakeText()
}
window.refreshAwake=refreshAwake
eachPlayer(p=>{for(const n of ['playing','pause','ended','emptied'])p.addEventListener(n,refreshAwake)})
document.addEventListener('visibilitychange',refreshAwake)
})()
