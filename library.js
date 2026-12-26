let cloud,userId='',state={},prefix='',chosen='',restoring=false,connected=false
// copy: a song from the cloud whose whole file is in the cache of this device.
const keyOf=t=>t.key||t.id, missing=t=>!t.file&&!t.src, fileOf=t=>t?.file||t?.copy, playsHere=t=>!!t&&(!!fileOf(t)||!!t.cloud||!!t.open&&!plainOnly.has(t)||t.id.startsWith('demo'))
// Music found online is asked for openly, so that the equalizer may work on it.
const plainOnly=new WeakSet()
const sharing=(p,t)=>{if(t?.open&&!fileOf(t)&&!plainOnly.has(t))p.crossOrigin='anonymous';else if(p.hasAttribute('crossorigin'))p.removeAttribute('crossorigin')}
const findTrack=k=>tracks.find(t=>keyOf(t)===k)
const resolveKeys=keys=>Array.isArray(keys)?keys.map(findTrack).filter(Boolean):[]
const getData=id=>state[id]?.value
const playlists=()=>Object.keys(state).filter(k=>k.startsWith('p_')&&getData(k)?.name)
const activeList=()=>getData(chosen)
const statusText=text=>$('syncStatus').textContent=text
function storeRecord(id,record){
 state[id]=record
 try{localStorage.setItem(prefix+id,JSON.stringify(record))}catch{message('Stocare plină. Progresul poate fi pierdut.')}
}
// Only these leave the device, the same as in Firebase/firestore.rules.
const synced=id=>/^(playback|[tp]_[a-zA-Z0-9-]{1,64})$/.test(id)
function send(id){
 if(!synced(id))return
 const r=state[id]
 if(!connected||!r?.dirty)return
 cloud.send(id,{changed:r.changed,payload:JSON.stringify(r.value)}).then(()=>{
 if(state[id]===r)storeRecord(id,{...r,dirty:false})
 }).catch(()=>statusText('Modificări nesincronizate. Verifică accesul și conexiunea.'))
}
function put(id,value,immediate=true){
 storeRecord(id,{value,changed:Math.max(Date.now(),(state[id]?.changed||0)+1),dirty:!!userId&&synced(id)})
 if(immediate)send(id)
}
function publishTrack(t){
 if(userId)put('t_'+keyOf(t),{name:(/^https?:/i.test(t.name)?'Piesă online':t.name).slice(0,250),art:t.art,like:!!t.like,link:t.id.startsWith('url:')||!!t.link,...(t.cloud&&{cloud:t.cloud}),...(t.open&&{open:t.open}),...(t.shelf!==undefined&&{shelf:t.shelf})})
}
// With an account, a song may leave only this device. Its key and name are remembered here, so
// that the account does not bring it back; a file added again takes its old place.
const awayMark=()=>'undaAway.'+(userId||'guest')
const awayList=()=>{try{const x=JSON.parse(localStorage.getItem(awayMark())||'{}');return x&&typeof x==='object'?x:{}}catch{return {}}}
function setAway(change){const x=awayList();change(x);try{if(Object.keys(x).length)localStorage.setItem(awayMark(),JSON.stringify(x));else localStorage.removeItem(awayMark());drawAway();return true}catch{message('Stocare plină. Progresul poate fi pierdut.');return false}}
const comeBack=(...keys)=>{if(keys.some(k=>awayList()[k]))setAway(x=>{for(const k of keys)delete x[k]})}
const backKey=name=>{const k=Object.entries(awayList()).find(([k,n])=>n===name&&!findTrack(k))?.[0];if(k)comeBack(k);return k}
function forget(...all){
 const away=awayList(),list=all.filter(t=>!away[keyOf(t)])
 for(const t of all)if(away[keyOf(t)])for(const kind of ['marks_','stats_','chapters_','tone_']){const id=kind+keyOf(t);delete state[id];try{localStorage.removeItem(prefix+id)}catch{}}
 if(!list.length)return
 const gone=new Set(list.map(keyOf)),stays=k=>!gone.has(k)
 for(const k of gone)for(const kind of ['marks_','stats_','chapters_','tone_']){
 const id=kind+k
 delete state[id];try{localStorage.removeItem(prefix+id)}catch{}
 }
 const prev=getData('playback')
 if(prev)put('playback',{...prev,queue:prev.queue.filter(stays),recent:prev.recent.filter(stays),...(gone.has(prev.track)?{track:'',seconds:0}:{})})
 if(userId)for(const k of gone)put('t_'+k,null)
 for(const id of playlists()){
 const list=getData(id)
 if(list.keys.some(k=>gone.has(k)))put(id,{...list,keys:list.keys.filter(stays)})
 }
}
// Erasing a song from this device. A removal cut short by closing Unda is finished at the
// next start.
const goneMark=()=>'undaGone.'+(userId||'guest')
async function erase(list){
 // A song that came back in the meantime is left alone.
 list=list.filter(t=>!findTrack(keyOf(t)));const bad=[]
 for(const t of list)try{
  await write(t.id,t.id.startsWith('demo')?{id:t.id,deleted:true}:undefined)
  if(t.cloud){await undaNet.drop(userId||'guest',keyOf(t)).catch(()=>{});await undaNet.put(userId||'guest','file:'+keyOf(t),undefined).catch(()=>{})}
  await write('wave_'+keyOf(t),undefined);await write('lyrics_'+keyOf(t),undefined)
 }catch{bad.push(keyOf(t))}
 forget(...list)
 try{if(bad.length)localStorage.setItem(goneMark(),JSON.stringify(bad));else localStorage.removeItem(goneMark())}catch{}
 return bad.length
}
function remember(played,seconds=a.currentTime,immediate=true){
 if(!current||missing(current)||restoring||!isFinite(seconds)||window.privateMode)return
 window.logProgress?.(current,played,seconds)
 const k=keyOf(current),old=getData('playback')?.recent||[]
 const recent=played?[k,...old.filter(x=>x!==k)].slice(0,60):old
 put('playback',{track:k,seconds,queue:(window.castPlayer?.savedQueue||queue).map(keyOf).slice(0,3000),recent,...window.undaLevel.record()},immediate)
 if(tab===3&&played)render()
}
setInterval(()=>{if(window.castPlayer)remember(false,window.castPlayer.time(),false);else if(!a.paused)remember(false,a.currentTime,false)},2000)
setInterval(()=>{if(!a.paused)send('playback')},12000)
window.sendLevel=()=>{const p=getData('playback');if(p)put('playback',{...p,...window.undaLevel.record()})}
function checkpoint(){if(window.castPlayer)remember(false,window.castPlayer.time());else if(!a.paused)remember(false)}
window.addEventListener('pagehide',checkpoint)
document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpoint()})
function restore(){
 resetShuffle()
 let last=getData('playback')
 queue=resolveKeys(last?.queue)
 if(!queue.length)queue=tracks.slice()
 let t=findTrack(last?.track)||queue[0]
 if(t&&!queue.includes(t))queue.unshift(t)
 restoring=true
 select(t,false,t&&last?.track===keyOf(t)?Number(last.seconds)||0:0)
 restoring=false
}
function viewTracks(){
 if(tab===2)return queue.slice(queue.indexOf(current)+1)
 if(tab===3)return resolveKeys(getData('playback')?.recent)
 if(tab===4)return resolveKeys(activeList()?.keys)
 return tracks
}
function button(parent,text,action,style=''){
 const b=document.createElement('button');b.textContent=text;b.className=style;b.onclick=action;parent.append(b);return b
}
function drawTools(){
 const box=$('toolbar');box.replaceChildren();window.shelfRow?.()
 const label=tab===0&&window.collectionLabel?.()
 if(label){
 const title=document.createElement('b');title.textContent=label;box.append(title)
 button(box,'Toate piesele',()=>{window.resetCollection();render()},'accent')
 }
 if(window.selectionTools?.(box))return
 if(tab===0){window.shelfTools?.(box);window.twinsButton?.(box)}
 if(tab!==4)return
 if(!activeList())chosen=''
 if(!chosen){
 button(box,'+ Listă nouă',()=>editList(),'accent')
 for(const id of playlists()){
 const l=getData(id),b=button(box,l.name+' · '+l.keys.length,()=>{chosen=id;$('query').value='';render()},'plbutton')
 if(l.cover){const img=new Image();img.src=l.cover;img.alt='';b.prepend(img)}
 }
 }else{
 const l=activeList()
 button(box,'‹ Listele mele',()=>{chosen='';render()})
 const title=document.createElement('b');title.textContent=l.name;box.append(title)
 window.listTools?.(box,chosen,l)
 button(box,'Adaugă piese',()=>tabs[0].click(),'accent')
 button(box,'Redenumește',()=>editList(null,chosen))
 button(box,'Șterge',()=>{if(confirm('Ștergi lista? Piesele rămân în bibliotecă.')){put(chosen,null);chosen='';render()}})
 }
}
function changeList(list,t,id=chosen){
 const key=keyOf(t)
 put(id,{...list,keys:list.keys.includes(key)?list.keys.filter(k=>k!==key):[...list.keys,key]})
 render()
}
function editList(t,id){
 const box=$('choices');box.replaceChildren()
 $('pickTitle').textContent=id?'Redenumește':t?'Adaugă în listele mele':'Listă nouă'
 if(t)for(let k of playlists()){
 let l=getData(k)
 button(box,l.name+(l.keys.includes(keyOf(t))?'  ✓':'  +'),()=>{changeList(l,t,k);$('picker').close()})
 }
 $('listName').value=id?getData(id).name:''
 $('createList').textContent=id?'Salvează':'Creează lista'
 $('listForm').onsubmit=e=>{
 e.preventDefault();let name=$('listName').value.trim();if(!name)return
 let k=id||'p_'+crypto.randomUUID()
 put(k,{...(id?getData(id):{}),name,keys:id?getData(id).keys:t?[keyOf(t)]:[]})
 $('picker').close()
 if(!t){chosen=k;tabs[4].click()}else render()
 }
 $('picker').showModal()
}
function decorateRow(r,t,pick,remove){
 r.track=t
 if(missing(t)){r.classList.add('missing');pick.querySelector('small').textContent='Reconectează'}
}
function reconnect(t){
 const modal=$('relink')
 $('missingName').textContent=t.name;$('linkError').textContent=''
 $('newLink').hidden=!t.link;$('newFile').hidden=!!t.link;$('newFile').value='';$('newLink').reset()
 async function attach(data){
 try{
 const updated={...t,...data,source:t.link?'Link reconectat':'Import local'}
 await write(t.id,updated);Object.assign(t,updated);modal.close()
 if(current===t)select(t,false,getData('playback')?.track===keyOf(t)?getData('playback').seconds:0)
 render()
 }catch{$('linkError').textContent='Fișierul nu a putut fi salvat.'}
 }
 $('newFile').onchange=e=>{const file=e.target.files[0];if(file)attach({file})}
 $('newLink').onsubmit=e=>{e.preventDefault();let url=new URL(e.target.elements[0].value);if(url.protocol==='https:')attach({src:url.href});else $('linkError').textContent='Folosește HTTPS.'}
 modal.showModal()
}
async function applyTrack(id,v){
 const key=id.slice(2),t=findTrack(key);if(!t&&retired(key))return
 if(v===null)comeBack(key);else if(awayList()[key])return
 if(v===null){
 if(t){
 tracks=tracks.filter(x=>x!==t);queue=queue.filter(x=>x!==t)
 await write(t.id,t.id.startsWith('demo')?{id:t.id,deleted:true}:undefined)
 }
 return
 }
 if(!v||typeof v.name!=='string'||!Number.isInteger(v.art)||v.art<0||v.art>3)return
 const target=t||{id:'remote:'+key,key,source:'De reconectat',date:Date.now()}
 Object.assign(target,{name:v.name,art:v.art,like:!!v.like,link:!!v.link})
 if(!target.file&&v.cloud&&window.cloudOf?.(v.cloud)){target.cloud=v.cloud;await window.placeCloud(target)}
 if(typeof v.shelf==='string')target.shelf=window.shelfKit.clean(v.shelf)
 if(!target.file&&v.open)window.placeOpen?.(target,v.open)
 if(!t){tracks.unshift(target);if(!getData('playback'))queue.unshift(target)}
 await write(target.id,target)
}
async function receive(entries){
 let refresh=false
 const remote=new Map(entries)
 for(const [id,r] of entries){
 if(state[id]?.changed>=r.changed)continue
 let value
 try{value=JSON.parse(r.payload)}catch{continue}
 if(id.startsWith('p_')&&value!==null&&(!Array.isArray(value?.keys)||typeof value.name!=='string'))continue
 if(id==='playback'&&(!Array.isArray(value?.recent)||!Array.isArray(value.queue)||!Number.isFinite(value.seconds)))continue
 storeRecord(id,{changed:r.changed,value})
 if(id.startsWith('t_'))await applyTrack(id,value)
 if(id==='playback'){refresh=true;window.undaLevel.adopt(value.view)}
 }
 connected=true
 for(const [id,r] of Object.entries(state))if(r.dirty&&(!remote.has(id)||remote.get(id).changed<r.changed))send(id)
 if((refresh&&a.paused)||(current&&!current.open&&!tracks.includes(current)))restore()
 else render()
 statusText('Sincronizare activă • '+(cloud.user.email||'Cont conectat'))
}
async function startLibrary(){
 prefix='unda.v2.'+(userId||'guest')+'.'
 for(let i=0;i<localStorage.length;i++){
 const key=localStorage.key(i)
 if(key.startsWith(prefix))try{state[key.slice(prefix.length)]=JSON.parse(localStorage.getItem(key))}catch{}
 }
 for(let t of tracks)if(!t.id.startsWith('demo')&&!t.key){t.key=crypto.randomUUID();await write(t.id,t)}
 let gone=[];try{gone=JSON.parse(localStorage.getItem(goneMark())||'[]')}catch{}
 if(gone.length){const set=new Set(gone),list=tracks.filter(t=>set.has(keyOf(t)));tracks=tracks.filter(t=>!set.has(keyOf(t)));await erase(list)}
 // Only now is it known whether the library is empty.
 document.body.dataset.library='ready';restore();window.startCloud?.()
 if(userId){
 window.startDevices?.()
 let chain=Promise.resolve()
 cloud.listen(entries=>{chain=chain.then(()=>receive(entries)).catch(()=>statusText('Biblioteca nu s-a putut actualiza.'))},()=>statusText('Sincronizare indisponibilă. Verifică regulile Firestore.'))
 }
}
async function copyGuest(){
 if(!confirm('Copiază piesele și listele locale în cont? Titlurile și listele se vor sincroniza.'))return
 const moved=new Map()
 try{
 const op=indexedDB.open('unda',1);op.onupgradeneeded=()=>op.result.createObjectStore('data');const guest=await request(op)
 if(guest.objectStoreNames.contains('data')){
 const items=await readLibrary(guest)
 for(let t of items.filter(x=>x.id&&!x.deleted)){
 if(!t.key&&!t.id.startsWith('demo')||retired(t)&&!t.file)continue
 let existing=findTrack(keyOf(t))
 const twin=!existing&&t.file&&await window.twinOf?.(t.file);if(twin){moved.set(keyOf(t),keyOf(twin));continue}
 if(existing&&!missing(existing)&&!t.id.startsWith('demo'))continue
 if(existing){Object.assign(existing,{file:t.file,src:t.src,like:existing.like||t.like,source:t.source,...(t.cloud&&{cloud:t.cloud})});t=existing}
 else{if(!t.id.startsWith('demo')){t.link=t.id.startsWith('url:');t.id='remote:'+t.key}tracks.push(t)}
 if(t.cloud)await window.placeCloud?.(t)
 await write(t.id,t);publishTrack(t)
 }
 const store=()=>guest.transaction('data').objectStore('data')
 for(const k of await request(store().getAllKeys()))if(String(k).startsWith('lyrics_')&&!await request(db.transaction('data').objectStore('data').get(k)))await write(k,await request(store().get(k)))
 }
 guest.close()
 for(const k of Object.keys(localStorage)){
 const id=k.match(/^unda\.v2\.guest\.((?:marks|stats|chapters|tone)_.+)$/)?.[1],value=id&&!getData(id)&&JSON.parse(localStorage.getItem(k)).value
 if(value)put(id,value,false)
 }
 for(const k of Object.keys(localStorage).filter(k=>k.startsWith('unda.v2.guest.p_'))){
 const id=k.slice('unda.v2.guest.'.length),l=JSON.parse(localStorage.getItem(k)).value
 if(l&&!state[id])put(id,{...l,keys:[...new Set(l.keys.map(k=>moved.get(k)||k))]})
 }
 const prev=JSON.parse(localStorage.getItem('unda.v2.guest.playback')||'null')?.value
 if(prev&&!getData('playback'))put('playback',prev)
 if(a.paused)restore();else render()
 $('profileBox').close();message('Biblioteca locală a fost copiată.')
 }catch{statusText('Import incomplet. Verifică spațiul local.')}
}
const AUTH={'auth/popup-blocked':'Browserul a blocat fereastra de conectare. Permite ferestrele pentru Unda și încearcă din nou.','auth/popup-closed-by-user':'Conectarea a fost întreruptă.','auth/cancelled-popup-request':'Conectarea a fost întreruptă.','auth/user-cancelled':'Conectarea a fost întreruptă.','auth/network-request-failed':'Nu există conexiune la internet.','auth/unauthorized-domain':'Această adresă nu este autorizată pentru conectare.','auth/account-exists-with-different-credential':'Ai deja un cont cu acest email. Conectează-te cu serviciul folosit prima dată.','auth/too-many-requests':'Prea multe încercări. Așteaptă câteva minute.','auth/user-mismatch':'Alege același cont cu care ești conectat.'}
const authText=e=>AUTH[e?.code]||'Conectare nereușită. Încearcă din nou.'
async function deleteAccount(){
 if(!navigator.onLine)return statusText(AUTH['auth/network-request-failed'])
 if(!confirm('Ștergi definitiv contul Unda?\n\nSe șterg listele, favoritele și progresul din cont. Piesele adăugate cât ai fost conectat se șterg și de pe acest dispozitiv. Dacă vrei să le păstrezi, creează mai întâi un backup din Meniu.'))return
 const b=$('removeAccount');b.disabled=true;statusText('Se șterge contul…');a.pause();connected=false
 try{await cloud.remove()}catch(e){b.disabled=false;connected=true;return statusText(e?.code?.startsWith('auth/')?authText(e)+' Contul nu a fost șters.':'Contul nu a fost șters complet. Verifică conexiunea și încearcă din nou.')}
 restoring=true
 for(const k of Object.keys(localStorage))if(k.startsWith(prefix))localStorage.removeItem(k)
 db?.close();await new Promise(done=>{const r=indexedDB.deleteDatabase('unda-'+userId);r.onsuccess=r.onerror=r.onblocked=done})
 for(const type of undaNet.TYPES)await window.leaveCloud?.(type,userId).catch(()=>{})
 await caches.delete('unda-cloud-'+userId).catch(()=>{});indexedDB.deleteDatabase('unda-cloud-'+userId)
 location.reload()
}
// Songs removed only from here can be brought back to the list from the account window.
function drawAway(){
 $('awayBack')?.remove();const n=Object.keys(awayList()).length;if(!userId||!n)return
 const b=document.createElement('button');b.id='awayBack';b.textContent='Afișează piesele eliminate de aici · '+n;$('copyLocal').after(b)
 b.onclick=async()=>{const keys=Object.keys(awayList());setAway(x=>{for(const k of keys)delete x[k]});for(const k of keys)if(getData('t_'+k))await applyTrack('t_'+k,getData('t_'+k));drawAway();render();statusText('Piesele apar din nou în bibliotecă.')}
}
async function boot(){
 $('account').onclick=()=>$('profileBox').showModal()
 try{localStorage.removeItem('undaAccount')}catch{}
 if(window.undaConfig)try{cloud=await openCloud(window.undaConfig);userId=cloud.user?.uid||''}catch{statusText('Nu am putut deschide contul. Modul local rămâne disponibil.')}
 for(let provider of ['google','facebook','apple']){
 $(provider).hidden=!!userId||!cloud||!(window.undaConfig.providers||['google']).includes(provider)
 $(provider).onclick=()=>cloud.login(provider).catch(e=>statusText(authText(e)))
 }
 $('copyLocal').hidden=$('logout').hidden=$('removeAccount').hidden=!userId;$('removeAccount').onclick=deleteAccount
 if(userId){
 $('loginLabel').textContent='Contul meu';$('identity').textContent=cloud.user.displayName||'Cont Unda'
 statusText('Se verifică sincronizarea…');$('logout').onclick=()=>cloud.logout();$('copyLocal').onclick=copyGuest
 }else if(cloud)statusText('Conectează-te pentru a sincroniza biblioteca.')
 await init();drawAway()
}
