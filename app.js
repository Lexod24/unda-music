const $=id=>document.getElementById(id),ms=navigator.mediaSession
let a=$('audio')
document.querySelectorAll('[data-i]').forEach(e=>e.tagName==='I'?e.outerHTML=I[e.dataset.i]:e.innerHTML=I[e.dataset.i])
let tracks=[],queue=[],current,tab=0,blob,db,folderHandle,installEvent
const demos=['Ultima lumină','Maree','Flori de mai','Dune'].map((name,i)=>({id:'demo'+i,name,src:i+'.flac',art:i,source:'Unda • Demo',duration:24}))
const fmt=n=>isFinite(n)?(n>=3600?Math.floor(n/3600)+':'+String(Math.floor(n/60)%60).padStart(2,'0'):Math.floor(n/60))+':'+String(Math.floor(n%60)).padStart(2,'0'):'–:––'
function message(t){$('msg').textContent=t}
const request=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
// Some WebKit storage modes reject structured cloning of a File. Keep the
// normal path for other browsers and only convert on this specific failure.
let binaryFiles=false
function restoreFile(item){
 if(item?.audioBytes instanceof ArrayBuffer){
  item.file=new File([item.audioBytes],item.audioName,{type:item.audioMime,lastModified:item.audioModified})
  delete item.audioBytes;delete item.audioName;delete item.audioMime;delete item.audioModified
  binaryFiles=true
 }
 return item
}
async function readLibrary(database){
 const items=await request(database.transaction('data').objectStore('data').getAll())
 return items.map(restoreFile)
}
async function write(key,value){
 if(!value?.file)return putRecord(key,value)
 if(!binaryFiles){
  try{return await putRecord(key,value)}
  catch(e){
   if(e?.name!=='DataCloneError'&&!(e?.name==='UnknownError'&&/blob|file/i.test(e.message)))throw e
   binaryFiles=true
  }
 }
 const {file,...meta}=value
 return putRecord(key,{...meta,audioBytes:await file.arrayBuffer(),audioName:file.name,audioMime:file.type,audioModified:file.lastModified})
}
function putRecord(key,value){
 let tx=db.transaction('data','readwrite'),s=tx.objectStore('data')
 if(value===undefined)s.delete(key);else s.put(value,key)
 return new Promise((ok,no)=>{tx.oncomplete=ok;tx.onabort=()=>no(tx.error)})
}
const save=t=>write(t.id,t).catch(()=>message('Nu am putut salva modificările local.'))
async function init(){
 let op=indexedDB.open(userId?'unda-'+userId:'unda',1)
 op.onupgradeneeded=()=>op.result.createObjectStore('data')
 try{
 db=await request(op)
 let data=await readLibrary(db)
 folderHandle=data.find(x=>x.kind==='directory')
 tracks=data.filter(x=>x.id).sort((x,y)=>y.date-x.date)
 for(let t of demos)if(!tracks.some(x=>x.id===t.id))tracks.push(t)
 tracks=tracks.filter(t=>!t.deleted)
 for(let t of tracks)if(t.id.startsWith('demo'))t.src=t.art+'.flac'
 }catch{tracks=demos;message('Stocarea locală nu este disponibilă.')}
 updateFolder();await startLibrary()
}
function visible(){
 let q=$('query').value.toLowerCase()
 if(window.collection)return window.collection(q)
 return viewTracks().filter(t=>(tab!==1||t.like)&&(t.name+' '+t.source+' '+(albumInfo.get(t)?.name||'')+' '+(albumInfo.get(t)?.artist||'')).toLowerCase().includes(q))
}
let announced=''
function announceTrack(t){
 if(!ms||!window.MediaMetadata||missing(t))return
 const {name,artist,album,art}=trackInfo(t),key=JSON.stringify([keyOf(t),name,artist,album,art])
 if(key===announced&&ms.metadata)return
 announced=key
 ms.metadata=new MediaMetadata({title:name,artist:artist||t.source,album:album||'Unda',artwork:[{src:new URL(art,location.href).href,sizes:'512x512'}]})
}
function favorite(t){t.like=!t.like;save(t);publishTrack(t);render()}
function render(){
 $('count').textContent=tracks.length+(tracks.length===1?' piesă':' piese')
 $('like').classList.toggle('liked',!!current?.like)
 drawTools();const list=visible()
 scanTags()
 $('rows').innerHTML=list.length?'':'<p>'+(!tracks.length?'Adaugă muzică pentru a începe.':$('query').value?'Niciun rezultat.':tab===1?'Apasă pe inimă pentru a salva o piesă.':tab===3?'Piesele ascultate vor apărea aici.':tab===4?'Deschide meniul ••• al unei piese pentru a o adăuga în playlist.':tab===0?'Nicio piesă nu corespunde filtrului.':'Nu urmează nicio piesă.')+'</p>'
 // Rows are added in pages. The page count survives a refresh of the same view.
 const view=[tab,chosen,$('query').value,window.collectionLabel?.()].join('|')
 if(view!==shownView){shownView=view;shownRows=PAGE}
 let at=0
 const more=document.createElement('div');more.className='moreRows'
 function fill(){
  const end=Math.min(list.length,shownRows)
  more.remove()
  for(;at<end;at++)addRow(list[at],list)
  if(at<list.length){$('rows').append(more);rowWatcher.observe(more)}
  window.markSelection?.()
 }
 rowWatcher.disconnect();nextRows=()=>{shownRows=at+PAGE;fill()}
 fill()
 window.updateViews?.()
}
const PAGE=60
let shownView='',shownRows=PAGE,nextRows=()=>{}
const rowWatcher=new IntersectionObserver(entries=>{
 if(!entries.some(e=>e.isIntersecting))return
 rowWatcher.disconnect();nextRows()
})
function addRow(t,list){
 let r=document.createElement('div')
 r.className='row'+(t===current?' current':'')
 r.innerHTML='<button class=pick><img alt="" src="'+t.art+'.jpg"><div class=title><b></b><small></small></div></button><time>'+fmt(t.duration)+'</time><button aria-label="Favorite" class="'+(t.like?'liked':'')+'">'+I.Heart+'</button><button class="more" aria-label="Opțiuni piesă" aria-haspopup="dialog">•••</button>'
 paintTrack(t,r);loadAlbum(t,r)
 let [pick,heart,remove]=r.querySelectorAll('button')
 decorateRow(r,t,pick,remove)
 pick.onclick=()=>{if(window.castPlayer)return window.castPlayer.jump(t);if(missing(t))return reconnect(t);if(tab!==2){queue=list.slice();resetShuffle()}select(t)}
 heart.onclick=()=>favorite(t)
 remove.onclick=()=>trackMenu(t,pick,()=>{
 if(window.castPlayer)return $('devices').click()
 if(tab===4&&activeList())return changeList(activeList(),t)
 if(!confirm('Elimini „'+t.name+'” din bibliotecă și playlisturi?'))return
 removeTracks([t])
 })
 for(const b of r.querySelectorAll('button:not(.pick)'))b.title=b.ariaLabel
 $('rows').append(r)
}
function select(t,start=true,offset=0,prepared=false){
 if(start&&!prepared)restoreEffects()
 window.trackChange?.(t)
 if(start&&!prepared&&!offset&&t&&t!==current)offset=window.resumeAt?.(t)||0
 if(!prepared){a.pause();if(blob)URL.revokeObjectURL(blob)}
 current=t;route();describe(t);$('song').textContent=t?.name||'Nicio piesă';$('artist').textContent=t?.source||''
 $('cover').src=(t?.art||0)+'.jpg';if(t)paintTrack(t)
 if(!t||missing(t)){$('play').innerHTML=I.Play;$('play').ariaLabel='Redă';if(t)message('Apasă Redă pentru a reconecta piesa.');$('duration').textContent='–:––';$('elapsed').textContent='0:00';a.removeAttribute('src');a.load();if(ms)ms.metadata=null;render();return}
 message('');if(!prepared)a.src=t.file?(blob=URL.createObjectURL(t.file)):t.src
 $('duration').textContent=fmt(t.duration);$('seek').value=0;render()
 if(offset>0)a.currentTime=offset; if(start)resume()
 if(prepared){a.onloadedmetadata();a.onplay()}
}
function resume(){if(window.audioInterrupted?.())return;if(a.paused&&!window.castPlayer&&suspendedMode&&!document.hidden)applyMode(suspendedMode);if(window.castPlayer)return window.castPlayer.play();if(current&&missing(current))return reconnect(current);if(a===processed)graph.ctx.resume().catch(fallbackAudio);if(current)a.play().catch(e=>{if(e.name!=='AbortError')message('Redare indisponibilă. Verifică formatul, linkul sau conexiunea.')})}
function move(n){if(window.castPlayer)return window.castPlayer.step(n);for(let i=1;i<=queue.length;i++){let t=queue[(queue.indexOf(current)+i*n+queue.length)%queue.length];if(!missing(t))return select(t)}}
$('next').onclick=()=>move(1);$('prev').onclick=()=>move(-1)
$('play').onclick=()=>window.castPlayer?window.castPlayer.toggle():a.paused?resume():a.pause()
$('like').onclick=()=>current&&favorite(current)
let repeatMode='off',orderedQueue=null
function indicate(id,enabled,label){
 const el=$(id)
 el.classList.toggle('on',enabled)
 el.setAttribute('aria-pressed',String(enabled))
 el.setAttribute('aria-label',label)
 el.title=label
}
function updateRepeat(){
 const effective=window.singleTrack?'off':repeatMode
 a.loop=effective==='one'
 window.castPlayer?.repeat()
 $('repeat').dataset.mode=effective
 const label={off:'Repetare oprită',all:'Repetă toată lista',one:'Repetă piesa curentă'}[effective]
 indicate('repeat',effective!=='off',label)
}
function resetShuffle(){
 orderedQueue=null
 indicate('random',false,'Redare aleatorie oprită')
}
$('repeat').onclick=()=>{
 repeatMode={off:'all',all:'one',one:'off'}[repeatMode]
 updateRepeat()
}
$('random').onclick=()=>{
 if(!current)return
 if(!orderedQueue){
  orderedQueue=queue.slice()
  const rest=queue.filter(t=>t!==current)
  for(let i=rest.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[rest[i],rest[j]]=[rest[j],rest[i]]}
  queue=[current,...rest]
  indicate('random',true,'Redare aleatorie activă')
 }else{
  const available=new Set(queue),before=new Set(orderedQueue)
  queue=orderedQueue.filter(t=>available.has(t)).concat(queue.filter(t=>!before.has(t)))
  resetShuffle()
 }
 render()
}
resetShuffle();updateRepeat()
$('vol').oninput=e=>a.volume=e.target.value
$('seek').oninput=e=>seekTo(+e.target.value)
function seekTo(t){if(window.castPlayer)return window.castPlayer.seek(t);if(isFinite(a.duration)){a.currentTime=Math.max(0,Math.min(t,a.duration));remember(false)}}
function position(){
 if(ms?.setPositionState&&isFinite(a.duration)&&a.duration>0)ms.setPositionState({duration:a.duration,position:Math.min(a.currentTime,a.duration),playbackRate:a.playbackRate})
}
function bindPlayer(player){
player.onplay=player.onpause=()=>{
 if(player!==a||window.castPlayer)return
 $('play').innerHTML=a.paused?I.Play:I.Pause;$('play').ariaLabel=a.paused?'Redă':'Pauză'
 if(!a.paused)remember(true);else if(!a.ended&&a.currentTime>0)remember(false)
 document.body.classList.toggle('playing',!a.paused)
 if(ms)ms.playbackState=a.paused?'paused':'playing'
 position()
}
player.onseeked=()=>{position();if(!window.castPlayer&&player===a&&!restoring&&!a.paused)remember(false)}
player.ontimeupdate=()=>{if(player!==a||window.castPlayer)return;$('elapsed').textContent=fmt(a.currentTime);$('seek').value=a.currentTime}
player.onloadedmetadata=()=>{
 if(player!==a||window.castPlayer)return
 if(!current)return
 current.duration=a.duration;$('duration').textContent=fmt(a.duration);$('seek').max=isFinite(a.duration)?a.duration:0
 position();render()
}
player.onended=()=>{
 if(player!==a||window.castPlayer)return
 if(window.stopAtEnd?.())return
 if(window.singleTrack){remember(false,0);return}
 if(repeatMode==='one'){a.currentTime=0;resume();return}
 const playable=t=>!missing(t)
 const next=queue.slice(queue.indexOf(current)+1).find(playable)
 if(next&&window.promote?.(next))return
 if(next)select(next)
 else if(repeatMode==='all'&&queue.some(playable))select(queue.find(playable))
 else remember(false,0)
}
player.onerror=()=>player===a&&current&&message('Fișier inaccesibil sau format incompatibil.')
}
if(ms)for(let [action,handler] of Object.entries({play:resume,pause:()=>window.castPlayer?window.castPlayer.pause():a.pause(),nexttrack:()=>move(1),previoustrack:()=>move(-1),seekto:e=>seekTo(e.seekTime),stop:()=>{if(window.castPlayer)return window.castPlayer.stop();a.pause();seekTo(0)}})){
 try{ms.setActionHandler(action,handler)}catch{}
}
// iOS shows ±10 s instead of previous/next when these two have handlers.
// Seeking stays available on the progress bar, through seekto.
if(ms)for(const action of ['seekforward','seekbackward'])try{ms.setActionHandler(action,null)}catch{}
$('query').oninput=render
const tabs=[...document.querySelectorAll('nav button')]
tabs.forEach((b,i)=>b.onclick=()=>{tab=i;tabs.forEach(x=>x.classList.toggle('on',x===b));render()})
$('add').onclick=()=>{$('error').textContent='';$('modal').showModal()}
$('choose').onclick=()=>$('files').click()
function updateFolder(){if(folderHandle){$('refresh').hidden=false;$('refresh').style.display='flex';$('refresh').textContent='Actualizează • '+folderHandle.name}}
async function importMusic(files,links='',handle){
 let items=[],bad=0,lists=[]
 function parse(text){
 let title=''
 for(let s of text.split(/\r?\n/).map(x=>x.trim())){
 if(s.startsWith('#EXTINF'))title=s.slice(s.indexOf(',')+1)
 if(!s||s.startsWith('#'))continue
 try{let u=new URL(s);if(u.protocol!=='https:')throw Error()
 items.push({name:title||decodeURIComponent(u.pathname.split('/').pop())||u.hostname,src:u.href,source:u.hostname,id:'url:'+u.href})}catch{bad++}
 title=''
 }}
 try{
 $('error').textContent='Se importă…'
 await flushRemoval()
 parse(links)
 for(let f of files){
 if(/\.m3u8?$/i.test(f.name)){const text=await f.text()
 lists.push({name:f.name.replace(/\.m3u8?$/i,''),lines:text.split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!x.startsWith('#'))})
 parse(lists.at(-1).lines.filter(x=>/^https:/i.test(x)).join('\n'));continue}
 if(!/\.(mp3|wav|m4a|aac|flac|ogg|opus|webm|aiff)$/i.test(f.name)&&!f.type.startsWith('audio/'))continue
 items.push({file:f,name:f.name.replace(/\.[^.]+$/,''),source:handle?.name||'Import local',id:'file:'+ (f.webkitRelativePath||f.name)+':'+f.size+':'+f.lastModified})
 }
 if(!items.length&&!lists.length)throw Error('Alege fișiere audio sau linkuri HTTPS valide.')
 let added=[],date=Date.now()
 for(let item of items){
 if(tracks.some(t=>t.id===item.id))continue
 Object.assign(item,{art:tracks.length%4,date:date--})
 item.key=crypto.randomUUID();await write(item.id,item);tracks.push(item);publishTrack(item);added.push(item)
 }
 tracks=[...added,...tracks.filter(t=>!added.includes(t))]
 for(const list of lists){
  const keys=[]
  for(const path of list.lines){
   const matches=tracks.filter(t=>t.src===path||t.file?.name===path.split(/[\\/]/).pop())
   if(matches.length===1)keys.push(keyOf(matches[0]));else bad++
  }
  if(keys.length)put('p_'+crypto.randomUUID(),{name:list.name,keys})
 }
 if(handle){await write('folder',handle);folderHandle=handle;updateFolder()}
 $('urls').value='';$('modal').close();$('query').value='';window.resetCollection?.();tabs[0].click()
 if(a.paused&&added.length&&!getData('playback')){queue=tracks.slice();select(added[0],false)}else queue.push(...added)
 if(added.length)navigator.storage?.persist?.().catch(()=>{})
 message('Piese noi: '+added.length+(bad?' • Intrări omise: '+bad:''))
 }catch(e){$('error').textContent=e.message+' Verifică și spațiul local disponibil.';render()}
}
$('stream').onclick=()=>importMusic([],$('urls').value)
for(let id of ['files','directory'])$(id).onchange=e=>{let files=[...e.target.files];e.target.value='';importMusic(files)}
async function scan(h){
 try{
 if(!h)h=await showDirectoryPicker()
 if(await h.requestPermission({mode:'read'})!=='granted')throw Error()
 let files=[]
 async function walk(d){for await(let entry of d.values())if(entry.kind==='directory')await walk(entry);else files.push(await entry.getFile())}
 await walk(h);await importMusic(files,'',h)
 }catch(e){if(e.name!=='AbortError')$('error').textContent='Nu am acces la folder. Alege fișierele individual.'}
}
$('folder').onclick=()=>window.showDirectoryPicker?scan():$('directory').click()
$('refresh').onclick=()=>scan(folderHandle)
const displayModes=['standalone','window-controls-overlay','minimal-ui','fullscreen'].map(mode=>matchMedia('(display-mode: '+mode+')'))
function installationUI(){
 const canInstall=!!installEvent&&!navigator.standalone&&!displayModes.some(m=>m.matches)
 $('install').hidden=!canInstall
 $('versionButton').hidden=false
}
for(const modeQuery of displayModes)modeQuery.addEventListener?.('change',installationUI)
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installEvent=event;installationUI()})
window.addEventListener('appinstalled',()=>{installEvent=null;installationUI()})
window.addEventListener('pageshow',installationUI)
$('install').onclick=async()=>{
 const prompt=installEvent
 if(!prompt)return
 installEvent=null;installationUI()
 try{await prompt.prompt()}catch{$('help').showModal()}
}
installationUI()
let processed=new Audio(),spare=new Audio()
const direct=a, presets={
 'Original':null,'Echilibrat':[1,0,0,1,1],'Bas cald':[4,2,0,-1,0],
 'Voce':[-2,-1,1,3,1],'Acustic':[0,-1,1,2,2],'Clasică':[1,0,0,0,1],'Rock':[3,1,-1,2,1],'Electronic':[3,1,-1,1,3],
 'Căști':[2,0,-1,0,1],'Telefon':[-4,1,1,2,0],'Mașină':[-1,-2,0,2,1],'Manual':[0,0,0,0,0]}
let mode='Original',graph,visual=false,forceDirect=false,suspendedMode=''
try{
 const saved=JSON.parse(localStorage.undaSound||'{}')
 if(Object.hasOwn(presets,saved.mode))mode=saved.mode
 if(saved.manual?.length===5&&saved.manual.every(v=>Number.isFinite(v)&&Math.abs(v)<=6))presets.Manual=saved.manual
}catch{}
const eqBands=[[60,'Bas'],[250,'Medii joase'],[1000,'Medii'],[4000,'Medii înalte'],[12000,'Înalte']]
const hz=eqBands.map(([frequency])=>frequency)
for(let name of Object.keys(presets)){
 let b=document.createElement('button');b.textContent=name;b.onclick=()=>applyMode(name)
 $('modes').append(b)
}
eqBands.forEach(([,name],i)=>{
 let label=document.createElement('label')
 label.innerHTML='<span>'+name+'</span><input type=range min=-6 max=6 step=1><output></output>'
 let slider=label.querySelector('input')
 slider.setAttribute('aria-label',name)
 slider.oninput=()=>{
 presets.Manual=[...(presets[mode]||[0,0,0,0,0])]
 presets.Manual[i]=Number(slider.value);applyMode('Manual')
 }
 $('bands').append(label)
})
function graphFor(ctx,source){
 const trim=ctx.createGain(),filters=[]
 let tail=source.connect(trim)
 hz.forEach((f,i)=>{
 const node=ctx.createBiquadFilter()
 node.type=i===0?'lowshelf':i===4?'highshelf':'peaking'
 node.frequency.value=Math.min(f,ctx.sampleRate*.45);node.Q.value=.85
 tail=tail.connect(node);filters.push(node)
 })
 if(window.extraAudio)tail=window.extraAudio(ctx,tail)
 tail.connect(ctx.destination)
 return {ctx,trim,filters,source,tail}
}
function tune(g,values,smooth){
 const now=g.ctx.currentTime
 const adjust=(param,v)=>smooth?param.setTargetAtTime(v,now,.018):param.setValueAtTime(v,now)
 // Reserve headroom for overlapping boosts, including between band centres.
 const margin=values.reduce((sum,v)=>sum+Math.max(0,v),0)+1
 adjust(g.trim.gain,10**(-margin/20))
 g.filters.forEach((node,i)=>adjust(node.gain,window.isComparing?.()?0:values[i]))
}
function route(){
 let target=direct
 const local=!!(current&&(current.file||current.id.startsWith('demo')))
 if(!forceDirect&&(mode!=='Original'||window.extraEnabled?.()||!direct.captureStream)&&local){
 try{
 if(!graph){
 let ctx=new AudioContext({latencyHint:'playback',...(window.undaSinkId?{sinkId:window.undaSinkId}:{})})
 graph=graphFor(ctx,window.inputMixer?inputMixer(ctx):ctx.createMediaElementSource(processed))
 window.watchAudioContext?.(ctx)
 }
 // Keep a single audible output. Original bypasses all EQ and trim.
 const output=mode==='Original'&&!window.extraEnabled?.()?graph.source:graph.tail
 if(output!==graph.output){
  if(graph.output)graph.output.disconnect(graph.ctx.destination)
  else graph.tail.disconnect(graph.ctx.destination)
  output.connect(graph.ctx.destination)
  graph.output=output
 }
 if(output===graph.tail)tune(graph,presets[mode]||[0,0,0,0,0],a===processed&&graph.lastMode!=='Original')
 window.tuneStudio?.()
 graph.lastMode=mode
 target=processed
 }catch{mode='Original';visual=false;message('Procesare audio indisponibilă. Redare originală.')}
 }
 if(target!==a){
 const old=a
 old.pause();old.removeAttribute('src');old.load()
 a=target;a.volume=old.volume;a.loop=old.loop
 }
 showMode()
 window.syncSpectrum?.(local&&!window.airRouting)
}
function drawEqCurve(){
 const g=$('eqGraph'),filters=graph?.filters||[]
 const freqs=Float32Array.from({length:181},(_,i)=>30*600**(i/180))
 const response=new Float32Array(freqs.length),phase=new Float32Array(freqs.length)
 const sum=new Float32Array(freqs.length)
 if(mode!=='Original'&&graph)for(let i=0;i<filters.length;i++){
  const n=graph.ctx.createBiquadFilter()
  n.type=filters[i].type;n.frequency.value=filters[i].frequency.value;n.Q.value=.85
  n.gain.value=presets[mode][i]
  n.getFrequencyResponse(freqs,response,phase)
  for(let j=0;j<sum.length;j++)if(response[j]>0)sum[j]+=20*Math.log10(response[j])
 }
 const line=Array.from(sum,(v,i)=>(i?'L':'M')+i*2+' '+(36-Math.max(-8,Math.min(8,v))*4).toFixed(2)).join('')
 $('eqLine').setAttribute('d',line)
 $('eqShade').setAttribute('d',line+' L360 76 L0 76 Z')
 g.toggleAttribute('hidden',mode!=='Original'&&!graph)
}
function showMode(){
 drawEqCurve()
 const external=current&&!current.file&&!current.id.startsWith('demo')
 $('profile').textContent=external?'Original':mode
 $('advice').textContent=external?'Link extern • Redare directă. Reglajele se aplică pieselor importate.':mode==='Original'?'Recomandat pentru fidelitate și redare în fundal. Semnalul ocolește egalizatorul.':'Volumul se reduce automat pentru a limita distorsiunile. Dacă redarea se oprește în fundal, alege Original.'
 ;[...$('modes').children].forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===mode)))
 ;[...$('bands').children].forEach((label,i)=>{
 let v=presets[mode]?.[i]||0
 label.querySelector('input').setAttribute('aria-valuetext',v+' dB');label.querySelector('input').value=v;fillSlider(label.querySelector('input'));label.querySelector('output').value=(v>0?'+':'')+v+' dB'
 })
}
// Temporary direct playback. The chosen profile stays saved.
function bypassEffects(text,recoverable=false){
 const chosen=mode
 forceDirect=true;visual=false;applyMode('Original',true)
 suspendedMode=recoverable?chosen:''
 message(text)
}
// Called only from a user-visible start, never while the page is hidden.
function restoreEffects(){
 if(!suspendedMode||document.hidden)return
 mode=suspendedMode;suspendedMode='';forceDirect=false
}
function fallbackAudio(){
 if(window.audioInterrupted?.())return
 bypassEffects('Procesarea audio s-a oprit. Redare directă.')
}
function applyMode(name,temporary=false){
 if(!temporary){forceDirect=false;suspendedMode=''}
 const old=a,playing=!a.paused,t=a.currentTime,src=a.src
 mode=name;route()
 if(old!==a&&src){a.src=src;a.currentTime=t;if(playing)resume()}
 if(graph&&a===processed)graph.ctx.resume().catch(fallbackAudio)
 if(!temporary)try{localStorage.undaSound=JSON.stringify({mode,manual:presets.Manual})}catch{}
}
$('sound').onclick=()=>$('settings').showModal()
$('reset').onclick=()=>{presets.Manual=[0,0,0,0,0];applyMode('Original')}
let sourceRateLabel='',descriptionId=0
function describe(t){
 const id=++descriptionId
 const set=(s,hz)=>{
  if(id!==descriptionId||t!==current)return
  sourceRateLabel=Number.isFinite(hz)&&hz>0?String(hz/1000).replace('.',',')+' kHz':''
  $('quality').textContent=s
 }
 if(!t)return set('Fără sursă')
 if(t.id.startsWith('demo'))return set('FLAC · 16 biți · 48 kHz · Stereo',48000)
 if(missing(t))return set('Sursă de reconectat')
 if(!t.file)return set('Link extern')
 set('Analiză audio…')
 readFormat(t.file).then(f=>set([f.codec||f.container,f.lossless&&f.bitsPerSample&&f.bitsPerSample+' biți',f.sampleRate&&f.sampleRate/1000+' kHz',!f.lossless&&f.bitrate&&Math.round(f.bitrate/1000)+' kbps',f.numberOfChannels===2?'Stereo':f.numberOfChannels===1?'Mono':''].filter(Boolean).join(' · ')||'Format necunoscut',f.sampleRate)).catch(()=>set('Format necunoscut'))
}

bindPlayer(direct);bindPlayer(processed);bindPlayer(spare)
