const $=id=>document.getElementById(id),ms=navigator.mediaSession
let a=$('audio')
const drawIcons=()=>document.querySelectorAll('[data-i]:empty').forEach(e=>e.tagName==='I'?e.outerHTML=I[e.dataset.i]:e.innerHTML=I[e.dataset.i])
drawIcons()
// Windows further down the page are not read yet.
document.addEventListener('DOMContentLoaded',drawIcons)
let tracks=[],queue=[],current,tab=0,blob,db,folders=[],installEvent
// The library starts empty. Songs come only from the listener; tests bring their own.
const demos=window.undaSamples||[],retired=t=>!demos.length&&/^demo[0-3]$/.test(t?.id||t)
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
 if(value?.copy){const {copy,...rest}=value;value=rest}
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
 try{
 let op=indexedDB.open(userId?'unda-'+userId:'unda',1)
 op.onupgradeneeded=()=>op.result.createObjectStore('data')
 db=await request(op)
 let data=await readLibrary(db)
 {const store=()=>db.transaction('data').objectStore('data');folders=[];for(const key of await request(store().getAllKeys()))if(/^folder(:|$)/.test(key))folders.push({key,handle:await request(store().get(key))})}
 tracks=data.filter(x=>x.id).sort((x,y)=>y.date-x.date)
 for(let t of demos)if(!tracks.some(x=>x.id===t.id))tracks.push(t)
 tracks=tracks.filter(t=>!t.deleted)
 if(demos.length){for(let t of tracks)if(t.id.startsWith('demo'))t.src=t.art+'.flac'}
 else for(const t of data.filter(retired)){
  // Earlier versions came with four sample songs. One that was given a file is the listener's.
  if(t.file&&!t.deleted){delete t.src;continue}
  tracks=tracks.filter(x=>x!==t);write(t.id).catch(()=>{})
 }
 }catch{tracks=[...demos];message('Stocarea locală nu este disponibilă.')}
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
function favorite(t){if(t.open&&!tracks.includes(t))window.keepOpen(t);t.like=!t.like;save(t);publishTrack(t);render()}
// The first music, wherever it came from, is ready in the player.
function firstSong(){
 if(current||restoring)return
 if(!queue.some(t=>!missing(t)))queue=tracks.slice()
 const t=queue.find(t=>!missing(t));if(t)select(t,false)
}
function render(){
 $('count').textContent=tracks.length+(tracks.length===1?' piesă':' piese')
 $('like').classList.toggle('liked',!!current?.like)
 // Only beside the whole list, never beside favourites or a playlist.
 $('clearAll').hidden=tab!==0||!tracks.length||!!window.castPlayer
 drawTools();const list=visible()
 scanTags();if(!current&&!restoring&&tracks.some(t=>!missing(t)))queueMicrotask(firstSong)
 $('rows').innerHTML=list.length?'':'<p>'+(!tracks.length?'Adaugă muzică pentru a începe.':$('query').value?'Niciun rezultat.'+(tab===0&&!window.castPlayer?'</p><p><button class=accent id=lookOnline>Caută pe Audius</button>':''):tab===1?'Marchează cu ♡ piesele preferate.':tab===3?'Piesele ascultate vor apărea aici.':tab===4?'Deschide meniul ••• al unei piese pentru a o adăuga într-o listă.':tab===0?'Nicio piesă nu corespunde filtrului.':'Nu urmează nicio piesă.')+'</p>'
 if($('lookOnline'))$('lookOnline').onclick=()=>window.findMusic($('query').value)
 if(!tracks.length){$('rows').replaceChildren();window.welcome?.($('rows'))}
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
 window.askRemoval([t],'Elimini „'+t.name+'” din bibliotecă'+(userId?'?':' și din listele tale?')).then(how=>how&&removeTracks([t],how==='here'))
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
 message('');if(!prepared&&window.cloudSource?.(t)==='whole'){a.removeAttribute('src');a.load();render();bringCloud(t,start,offset);return}
 if(!prepared)sharing(a,t);if(!prepared)a.src=fileOf(t)?(blob=URL.createObjectURL(fileOf(t))):t.src
 $('duration').textContent=fmt(t.duration);$('seek').value=0;render()
 if(offset>0)a.currentTime=offset; if(start)resume()
 if(prepared){a.onloadedmetadata();a.onplay()}
}
function resume(automatic){if(window.beforeStart?.(automatic===true)===false)return;if(a.paused&&!window.castPlayer&&!document.hidden)window.renewSound?.();if(window.castPlayer)return window.castPlayer.play();if(current&&missing(current))return reconnect(current);if(a===processed)wakeEngine();const asked=current;if(asked)a.play().catch(e=>{if(e.name!=='AbortError'&&asked===current&&!(asked.open&&e.name==='NotSupportedError'))message('Redare indisponibilă. Verifică formatul, linkul sau conexiunea.')})}
function move(n){if(window.castPlayer)return window.castPlayer.step(n);for(let i=1;i<=queue.length;i++){let t=queue[(queue.indexOf(current)+i*n+queue.length)%queue.length];if(!missing(t))return select(t)}}
$('next').onclick=()=>move(1);$('prev').onclick=()=>move(-1)
$('play').onclick=()=>!current&&!window.castPlayer?$('add').click():window.castPlayer?window.castPlayer.toggle():a.paused?resume():a.pause()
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
player.onerror=async()=>{const t=current;if(player===a&&t&&a.getAttribute('src')&&!await window.cloudError?.(t)&&!window.openError?.(t)&&t===current)message('Fișier inaccesibil sau format incompatibil.')}
}
const lockButtons=()=>{
if(ms)for(let [action,handler] of Object.entries({play:resume,pause:()=>window.castPlayer?window.castPlayer.pause():a.pause(),nexttrack:()=>move(1),previoustrack:()=>move(-1),seekto:e=>seekTo(e.seekTime),stop:()=>{if(window.castPlayer)return window.castPlayer.stop();a.pause();seekTo(0)}})){
 try{ms.setActionHandler(action,handler)}catch{}
}
// iOS shows ±10 s instead of previous/next when these two have handlers.
// Seeking stays available on the progress bar, through seekto.
if(ms)for(const action of ['seekforward','seekbackward'])try{ms.setActionHandler(action,null)}catch{}
}
lockButtons()
$('query').oninput=render
const tabs=[...document.querySelectorAll('nav button')]
// The row of tabs may be wider than a phone: the chosen one comes fully into view.
const showTab=b=>requestAnimationFrame(()=>{const n=b.parentElement,x=b.getBoundingClientRect(),y=n.getBoundingClientRect();if(!x.width)return;if(x.right>y.right-8)n.scrollLeft+=x.right-y.right+8;else if(x.left<y.left+8)n.scrollLeft-=y.left+8-x.left})
tabs.forEach((b,i)=>b.onclick=()=>{tab=i;tabs.forEach(x=>x.classList.toggle('on',x===b));render();showTab(b)})
$('add').onclick=()=>{$('error').textContent='';$('modal').showModal()}
$('choose').onclick=()=>$('files').click()
// Every folder stays known; one that is already here is not kept twice.
function updateFolder(){const n=folders.length;$('refresh').hidden=!n;$('refresh').style.display=n?'flex':'none';if(n)$('refresh').textContent=n===1?'Actualizează • '+folders[0].handle.name:'Actualizează folderele · '+n}
async function keepFolder(handle){
 for(const f of folders)if(await f.handle.isSameEntry(handle).catch(()=>false))return
 const key='folder:'+crypto.randomUUID();await write(key,handle);folders.push({key,handle});updateFolder()
}
async function forgetFolder(f){await putRecord(f.key,undefined);folders=folders.filter(x=>x!==f);updateFolder()}
const folderOf=new WeakMap()
// One import at a time: two at once could add the same song twice.
let importing=Promise.resolve()
function importMusic(...x){return importing=importing.then(()=>importNow(...x))}
async function importNow(files,links='',handle,place){
 const chosen=!!place,used=new Set();let moved=0;place??=window.knownPlace?.()||(()=>'')
 let items=[],bad=0,lists=[],beside=[]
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
 if(/\.(lrc|cue)$/i.test(f.name)){beside.push(f);continue}
 if(!/\.(mp3|wav|m4a|aac|flac|ogg|opus|webm|aiff)$/i.test(f.name)&&!f.type.startsWith('audio/'))continue
 items.push({file:f,name:f.name.replace(/\.[^.]+$/,''),source:folderOf.get(f)||handle?.name||'Import local',id:'file:'+ (f.webkitRelativePath||f.name)+':'+f.size+':'+f.lastModified,...(window.dirOf?.(f)&&{dir:window.dirOf(f)})})
 }
 if(!items.length&&!lists.length&&!beside.length)throw Error('Alege fișiere audio sau linkuri HTTPS valide.')
 let added=[],date=Date.now(),twice=0;const twins=new Map()
 for(let item of items){
 const shelf=item.file?place(item.file):window.shelfKit?.here()||'';used.add(shelf)
 // Same name, size and date in two folders may still be two songs: the content decides.
 const taken=tracks.find(t=>t.id===item.id),twin=item.file?await window.twinOf(item.file):taken
 if(!twin&&taken)item.id+=':'+crypto.randomUUID()
 if(twin){twice++;if(item.file){twins.set(item.file.name,twin);await window.giveFile?.(twin,item.file)}if(chosen&&shelf&&!twin.shelf){const next={...twin,shelf,dir:item.dir||twin.dir};await write(twin.id,next);Object.assign(twin,next);publishTrack(twin);moved++}continue}
 if(shelf)item.shelf=shelf
 Object.assign(item,{art:tracks.length%4,date:date--})
 const back=item.file&&backKey(item.name),old=back&&getData('t_'+back);item.key=back||crypto.randomUUID();if(old){item.like=!!old.like;if(!shelf&&old.shelf)item.shelf=old.shelf}await write(item.id,item);tracks.push(item);publishTrack(item);added.push(item)
 }
 tracks=[...added,...tracks.filter(t=>!added.includes(t))]
 for(const list of lists){
  const keys=[]
  for(const path of list.lines){
   const matches=tracks.filter(t=>t.src===path||t.file?.name===path.split(/[\\/]/).pop())
   const twin=twins.get(path.split(/[\\/]/).pop());if(!matches.length&&twin)matches.push(twin)
   if(matches.length===1)keys.push(keyOf(matches[0]));else bad++
  }
  if(keys.length)put('p_'+crypto.randomUUID(),{name:list.name,keys:[...new Set(keys)]})
 }
 if(handle)await keepFolder(handle)
 $('error').textContent='';$('urls').value='';$('modal').close();$('query').value='';window.resetCollection?.();tabs[0].click()
 if(a.paused&&added.length&&!getData('playback')){queue=tracks.slice();select(added[0],false)}else queue.push(...added.filter(t=>(t.shelf||'')===(current?.shelf||'')))
 if(chosen&&window.shelfKit)window.shelfKit.choose(used.size===1?[...used][0]:'')
 if(added.length)navigator.storage?.persist?.().catch(()=>{})
 const matched=beside.length?await window.importBeside(beside):0;bad+=beside.length-matched
 message('Piese noi: '+added.length+(twice?' • Deja în bibliotecă: '+twice:'')+(moved?' • Mutate: '+moved:'')+(matched?' • Versuri și capitole: '+matched:'')+(bad?' • Intrări omise: '+bad:''))
 }catch(e){$('error').textContent=e.message+' Verifică și spațiul local disponibil.';render()}
}
$('stream').onclick=()=>importMusic([],$('urls').value)
for(let id of ['files','directory'])$(id).onchange=e=>{let files=[...e.target.files];e.target.value='';if(id==='directory'&&files.length)window.whereTo(files).then(place=>place&&importMusic(files,'',undefined,place));else importMusic(files)}
async function filesIn(h){
 const files=[],walk=async(d,path)=>{for await(const entry of d.values())if(entry.kind==='directory')await walk(entry,path+'/'+entry.name);else{const f=await entry.getFile();folderOf.set(f,h.name);window.placePath?.(f,path);files.push(f)}}
 await walk(h,h.name);return files
}
// All known folders in one go. One that is gone or refused does not stop the others.
async function refreshFolders(list=folders){
 const open=[],closed=[],files=[]
 // Permissions first, while the tap still counts.
 for(const f of list){let ok=false;try{ok=await f.handle.requestPermission({mode:'read'})==='granted'}catch{};(ok?open:closed).push(f)}
 for(const f of open)try{files.push(...await filesIn(f.handle))}catch{closed.push(f)}
 if(files.length)await importMusic(files)
 const names=closed.map(f=>f.handle.name).join(', ')
 if(closed.length){const text='Nu am acces la: '+names+'. Permite accesul sau adaugă folderul din nou.';$('error').textContent=text;if(files.length)message($('msg').textContent+' • Fără acces: '+names);return text}
 if(!files.length)message('Nu sunt fișiere în foldere.')
 return ''
}
async function scan(h){
 try{
 if(!h)h=await showDirectoryPicker()
 if(await h.requestPermission({mode:'read'})!=='granted')throw Error()
 const files=await filesIn(h),place=await window.whereTo(files);if(!place)return
 await importMusic(files,'',h,place)
 }catch(e){if(e.name!=='AbortError')$('error').textContent='Nu am acces la folder. Alege fișierele individual.'}
}
$('folder').onclick=()=>window.showDirectoryPicker?scan():$('directory').click()
$('refresh').onclick=()=>refreshFolders()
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
const direct=a
// Setups run for the present players, and again for new ones after a rebuild.
const setups=[]
function eachPlayer(setup,plain=true){if(plain)setup(direct);setup(processed);setup(spare);setups.push(setup)}
// Safari lets a player or a context start by itself only after a tap has touched it.
// The first tap prepares all players, and two more for a rebuild.
const needsTap=!direct.captureStream,prepared=new WeakSet();let inTap=false,reserve=[]
window.tapped=()=>inTap||!needsTap
if(needsTap)for(const type of ['click','touchend','keydown'])window.addEventListener(type,e=>{
 if(!e.isTrusted)return
 inTap=true;setTimeout(()=>{inTap=false})
 while(reserve.length<2)reserve.push(new Audio())
 for(const p of [direct,processed,spare,...reserve])if(!prepared.has(p)&&!p.hasAttribute('src')){const speed=p.playbackRate;p.load();p.playbackRate=speed;prepared.add(p)}
},true)
// A sound engine that stopped cannot be woken, and its players belong to it. Both are
// replaced: a new context, new players, the same listeners and the same effects.
function dropEngine(){
 window.unstage?.()
 const old=[processed,spare],engine=graph,active=a===processed
 processed=reserve.shift()||new Audio();spare=reserve.shift()||new Audio();graph=null
 for(const setup of setups){setup(processed);setup(spare)}
 if(active){for(const k of ['volume','muted','loop'])processed[k]=a[k];a=processed}
 for(const p of old){p.pause();p.removeAttribute('src');p.load()}
 engine?.ctx.close().catch(()=>{})
}
const presets={
 'Original':null,'Echilibrat':[2,0,-1,1,2],'Bas cald':[8,4,-1,-2,-1],
 'Voce':[-6,-2,4,5,1],'Acustic':[-1,2,0,3,4],'Clasică':[2,0,-1,1,4],'Rock':[6,2,-3,3,5],'Electronic':[8,2,-4,2,6],
 'Pop':[-2,2,4,2,-2],'Hip-Hop':[9,4,-2,1,2],'Jazz':[3,3,-2,1,4],'Dans':[7,-2,0,4,3],
 'Căști':[5,1,-2,1,3],'Telefon':[-8,5,2,4,2],'Mașină':[5,-4,0,3,4],'Bas redus':[-9,-3,0,1,1],'Manual':[0,0,0,0,0]}
let eqAmount=1
// Active tone in dB: the profile, scaled by its intensity.
const toneValues=()=>(presets[mode]||[0,0,0,0,0]).map(v=>Math.max(-12,Math.min(12,mode==='Manual'?v:Math.round(v*eqAmount*2)/2)))
// Neighbouring bands add up: with every slider at +6 the sound would rise by 9 dB. The filters get
// gains worked out so that what is heard at each band is exactly what the slider shows.
const exactKept=new Map()
function exactGains(values,five,rate=graph?.ctx.sampleRate||48000){
 if(!values.some(Boolean))return values.slice()
 const key=values.join()+five+rate;if(exactKept.has(key))return exactKept.get(key)
 const centres=five?hz:[31,62,125,250,500,1000,2000,4000,8000,16000],points=five?[55,300,1000,3500,13000]:centres,n=values.length
 // Response in dB of one filter, the same formulas as BiquadFilterNode.
 const one=(i,gain,f)=>{
  const A=10**(gain/40),w=2*Math.PI*Math.min(centres[i],rate*.45)/rate,c=Math.cos(w),s=Math.sin(w),shelf=five&&(i===0?1:i===4?-1:0);let b,a
  if(shelf){const q=Math.SQRT2*Math.sqrt(A)*s,m=A-1,p=A+1,x=shelf*c;b=[A*(p-m*x+q),2*A*shelf*(m-p*x),A*(p-m*x-q)];a=[p+m*x+q,-2*shelf*(m+p*x),p+m*x-q]}
  else{const q=s/(2*(five?.85:1.35));b=[1+q*A,-2*c,1-q*A];a=[1+q/A,-2*c,1-q/A]}
  const t=2*Math.PI*Math.min(f,rate*.45)/rate,size=([x,y,z])=>(x+y*Math.cos(t)+z*Math.cos(2*t))**2+(y*Math.sin(t)+z*Math.sin(2*t))**2
  return 10*Math.log10(size(b)/size(a))
 }
 let g=values.slice()
 for(let k=0;k<30;k++){
  const miss=points.map((f,j)=>values[j]-g.reduce((sum,v,i)=>sum+(v?one(i,v,f):0),0));if(Math.max(...miss.map(Math.abs))<.02)break
  g=g.map((v,i)=>Math.max(-24,Math.min(24,v+miss[i]*.8)))
 }
 if(exactKept.size>400)exactKept.clear();exactKept.set(key,g);return g
}
let mode='Original',graph,visual=false,forceDirect=false,suspendedMode=''
try{
 const saved=JSON.parse(localStorage.undaSound||'{}')
 if(Object.hasOwn(presets,saved.mode))mode=saved.mode
 if(saved.manual?.length===5&&saved.manual.every(v=>Number.isFinite(v)&&Math.abs(v)<=12))presets.Manual=saved.manual
 if(Number.isFinite(saved.amount)&&saved.amount>=0&&saved.amount<=1.5)eqAmount=saved.amount
}catch{}
const eqBands=[[110,'Bas'],[300,'Medii joase'],[1000,'Medii'],[3500,'Medii înalte'],[8000,'Înalte']]
const hz=eqBands.map(([frequency])=>frequency)
for(let name of Object.keys(presets)){
 let b=document.createElement('button');b.textContent=b.dataset.mode=name;b.onclick=()=>applyMode(name)
 $('modes').append(b)
}
eqBands.forEach(([,name],i)=>{
 let label=document.createElement('label')
 label.innerHTML='<span>'+name+'</span><input type=range min=-12 max=12 step=1><output></output>'
 let slider=label.querySelector('input')
 slider.setAttribute('aria-label',name)
 slider.oninput=()=>{
 presets.Manual=toneValues()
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
// Glides to a value and then holds it exactly; a glide alone only comes near it.
function glide(param,v,now,time){param.cancelScheduledValues(now);param.setTargetAtTime(v,now,time);param.setValueAtTime(v,now+time*18)}
function tune(g,values,smooth){
 const now=g.ctx.currentTime
 const adjust=(param,v)=>{if(smooth)return glide(param,v,now,.018);param.cancelScheduledValues(now);param.setValueAtTime(v,now)}
 // Level and headroom for the whole chain are set once, in tuneStudio.
 adjust(g.trim.gain,1)
 values=exactGains(values,true,g.ctx.sampleRate)
 g.filters.forEach((node,i)=>adjust(node.gain,window.isComparing?.()?0:values[i]))
}
function route(){
 let target=direct
 const local=playsHere(current)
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
 if(output===graph.tail)tune(graph,toneValues(),a===processed&&graph.lastMode!=='Original')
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
let curveContext
function drawEqCurve(){
 // Everything that shapes the tone, exactly as it is applied.
 curveContext??=new OfflineAudioContext(1,1,48000)
 const freqs=Float32Array.from({length:181},(_,i)=>30*600**(i/180)),mag=new Float32Array(181),phase=new Float32Array(181),sum=new Float32Array(181)
 for(const {type,frequency,Q=1,gain} of window.toneBands?.()||[])if(gain){
  const n=curveContext.createBiquadFilter();n.type=type;n.frequency.value=frequency;n.Q.value=Q;n.gain.value=gain
  n.getFrequencyResponse(freqs,mag,phase);for(let j=0;j<181;j++)if(mag[j]>0)sum[j]+=20*Math.log10(mag[j])
 }
 window.curveAt=f=>sum[Math.round(Math.max(0,Math.min(180,Math.log(f/30)/Math.log(600)*180)))]
 const line=Array.from(sum,(v,i)=>(i?'L':'M')+i*2+' '+(36-Math.max(-15,Math.min(15,v))*2.25).toFixed(2)).join('')
 $('eqLine').setAttribute('d',line)
 $('eqShade').setAttribute('d',line+' L360 36 L0 36 Z')
}
function showMode(){
 drawEqCurve();const tone=toneValues()
 window.drawTone?.()
 const external=current&&!playsHere(current)
 $('profile').textContent=external?'Original':mode
 $('advice').textContent=external?'Link extern • Redare directă. Reglajele se aplică pieselor importate.':mode==='Original'?'Sunet original. La schimbarea profilului, volumul rămâne constant, pentru o comparație corectă.':'Volumul se egalizează automat. Ține apăsat pentru comparația cu originalul.'
 ;[...$('modes').children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)))
 ;[...$('bands').children].forEach((label,i)=>{
 const v=tone[i]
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
 if(!suspendedMode||document.hidden||window.soundStopped?.(true)&&!window.tapped())return
 mode=suspendedMode;suspendedMode='';forceDirect=false
 if(window.soundStopped?.())dropEngine()
}
function fallbackAudio(){
 if(window.audioInterrupted?.())return
 bypassEffects('Procesarea audio s-a oprit. Redare directă.')
}
// An engine that was replaced meanwhile must not switch off the effects of the new one.
function wakeEngine(){const engine=graph;engine.ctx.resume().catch(()=>{if(engine===graph)fallbackAudio()})}
function applyMode(name,temporary=false){
 if(!temporary){forceDirect=false;suspendedMode=''}
 const old=a,playing=!a.paused,t=a.currentTime,src=a.src
 mode=name;route()
 if(old!==a&&src){sharing(a,current);a.src=src;a.currentTime=t;if(playing)resume()}
 if(graph&&a===processed)wakeEngine()
 if(!temporary)try{localStorage.undaSound=JSON.stringify({mode,manual:presets.Manual,amount:eqAmount})}catch{}
}
$('sound').onclick=()=>$('settings').showModal()
$('reset').onclick=()=>{presets.Manual=[0,0,0,0,0];eqAmount=1;window.resetTone?.();applyMode('Original')}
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
 if(!fileOf(t))return set(t.cloud?t.source+' · redare directă':'Link extern')
 set('Analiză audio…')
 readFormat(fileOf(t)).then(f=>set([f.codec||f.container,f.lossless&&f.bitsPerSample&&f.bitsPerSample+' biți',f.sampleRate&&f.sampleRate/1000+' kHz',!f.lossless&&f.bitrate&&Math.round(f.bitrate/1000)+' kbps',f.numberOfChannels===2?'Stereo':f.numberOfChannels===1?'Mono':''].filter(Boolean).join(' · ')||'Format necunoscut',f.sampleRate)).catch(()=>set('Format necunoscut'))
}

eachPlayer(bindPlayer)
// iOS ignores handlers set before the player is "now playing" and shows ±10 s, so
// they are set again with every start and when the screen locks.
eachPlayer(player=>{player.addEventListener('playing',()=>{if(player===a){lockButtons();holdSession()}})})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!a.paused)lockButtons();holdSession()})
// At the natural end of a track iOS may close the audio session of a locked phone,
// and the next track cannot start. There the player loops, and the jump back to
// the start counts as the end.
let holding=null,lastTime=0
function holdSession(){
 const follows=repeatMode==='all'||queue.slice(queue.indexOf(current)+1).some(t=>!missing(t))
 const wanted=document.hidden&&!direct.captureStream&&!window.castPlayer&&!window.singleTrack&&repeatMode!=='one'&&!window.sleepTimer?.end&&follows&&isFinite(a.duration)
 if(holding&&holding!==a)holding.loop=false
 if(wanted){holding=a;a.loop=true}else if(holding){holding=null;updateRepeat()}
}
eachPlayer(player=>{
 player.addEventListener('timeupdate',()=>{if(player===holding&&!player.seeking&&player.currentTime>lastTime)lastTime=player.currentTime})
 player.addEventListener('loadstart',()=>{if(player===a)lastTime=0})
 player.addEventListener('seeking',()=>{
  const end=player===holding&&player===a&&lastTime>player.duration-1.5&&player.currentTime<1
  lastTime=player.currentTime
  if(!end)return
  holding=null;player.loop=false;player.onended()
 })
})
