// Music from Dropbox and Google Drive: connecting, choosing songs, and playing them from
// there. The songs are listed like all others; the sound comes through the service worker.
;(()=>{
const {panel,views,show,close,notify,el,act,title,note,meta}=window.studioKit
const PAGE='Muzică din cloud',LABEL={dropbox:'Dropbox',drive:'Google Drive'},AUDIO=/\.(mp3|wav|m4a|aac|flac|ogg|opus|webm|aiff?)$/i,MIME={mp3:'audio/mpeg',m4a:'audio/mp4',aac:'audio/aac',wav:'audio/wav',flac:'audio/flac',ogg:'audio/ogg',opus:'audio/ogg',webm:'audio/webm',aif:'audio/aiff',aiff:'audio/aiff'}
const N=undaNet,scope=()=>userId||'guest',cfg=()=>window.undaConfig||{},ready=type=>type==='dropbox'?!!cfg().dropbox?.key:!!(cfg().drive?.client&&cfg().drive?.key)
const pageOpen=()=>$('studio').open&&window.studioPage===PAGE,redraw=()=>{if(pageOpen())show(PAGE)}
const SAY={login:t=>'Conexiunea cu '+t+' a expirat. Reconectează-te din Muzică din cloud.',offline:()=>'Fără internet. Piesele descărcate pot fi ascultate în continuare.',gone:t=>'Piesa nu mai există în '+t+' sau nu mai este accesibilă.',busy:t=>t+' nu răspunde acum. Încearcă din nou peste câteva minute.',changed:t=>'Fișierul s-a modificat în '+t+'. Adaugă piesa din nou.'}
const say=(e,type)=>(SAY[e?.why||e]||(()=>'Operația nu a reușit. Încearcă din nou.'))(LABEL[type]||'cloud')
const known={dropbox:false,drive:false}
const look=async()=>{for(const t of N.TYPES){const x=await N.get(scope(),'token:'+t).catch(()=>null);known[t]=!!x&&(!!x.refresh||!!x.box||x.until>Date.now()+60000)}}

// --- Songs
const clean=c=>c&&N.TYPES.includes(c.type)&&typeof c.id==='string'&&c.id.length<300&&typeof c.name==='string'&&Number.isSafeInteger(c.size)&&c.size>0?{type:c.type,id:c.id,name:c.name.slice(0,300),size:c.size,mime:/^audio\/[\w.+-]{1,60}$/.test(c.mime)?c.mime:MIME[c.name.split('.').pop().toLowerCase()]||'audio/mpeg'}:null
window.cloudOf=clean
window.placeCloud=async t=>{t.cloud=clean(t.cloud);if(!t.cloud){delete t.cloud;return}t.src='cloud/'+scope()+'/'+keyOf(t);t.source=LABEL[t.cloud.type];await N.put(scope(),'file:'+keyOf(t),t.cloud)}
async function add(type,list){
 const have=new Set(tracks.filter(t=>t.cloud).map(t=>t.cloud.type+t.cloud.id)),fresh=list.map(x=>clean({...x,type})).filter(x=>x&&AUDIO.test(x.name)&&!have.has(x.type+x.id)&&have.add(x.type+x.id)&&!window.twinOfCloud(x)),added=[];let date=Date.now()
 for(const c of fresh){const t={id:'cloud:'+type+':'+c.id,key:crypto.randomUUID(),name:c.name.replace(/\.[^.]+$/,''),art:tracks.length%4,date:date--,cloud:c};await placeCloud(t);await write(t.id,t);tracks.push(t);publishTrack(t);added.push(t)}
 tracks=[...added,...tracks.filter(t=>!added.includes(t))];queue.push(...added);render();window.updateViews?.();return added.length
}
// A copy from the cache serves the analyses, which need the file more than once.
async function lend(t,b){
 if(!t?.cloud||t.file||t.copy)return;b??=await N.kept(scope(),keyOf(t)).catch(()=>null);if(!b||!tracks.includes(t))return
 t.copy=new File([b],t.cloud.name,{type:t.cloud.mime,lastModified:0});loadAlbum(t);if(t===current){describe(t);window.redoWave?.();window.followNow?.()}render()
}
async function fetchWhole(t){const b=await N.whole(scope(),keyOf(t));await lend(t,b);return t.copy||new File([b],t.cloud.name,{type:t.cloud.mime})}
// --- Downloads: the songs asked for stay on the device until they are released. One at a
// time; what was not finished is remembered and goes on when asked.
const size=n=>n<1e6?Math.max(1,Math.round(n/1e3))+' KB':n<1e9?Math.round(n/1e6)+' MB':(n/1e9).toFixed(1).replace('.',',')+' GB',songs=n=>n+(n===1?' piesă':n%100>0&&n%100<20||n===0?' piese':' de piese')
const lacks=t=>!!t?.cloud&&!t.file&&tracks.includes(t),weight=l=>l.reduce((s,t)=>s+t.cloud.size,0)
let down=null,unfinished=[]
const recall=async()=>{unfinished=(await N.get(scope(),'wanted').catch(()=>null)||[]).map(findTrack).filter(lacks)}
const noteDown=()=>N.put(scope(),'wanted',down?.list.filter(lacks).map(keyOf)).catch(()=>{})
async function download(t){
 const s=scope();let b=await N.kept(s,keyOf(t)).catch(()=>null)
 if(!b){b=await(await N.part(s,t.cloud)).blob().catch(()=>{throw N.fail('offline')});if(b.size!==t.cloud.size)throw N.fail('changed')}
 if(!tracks.includes(t)||s!==scope()||down?.stopped)return
 const file=new File([b],t.cloud.name,{type:t.cloud.mime,lastModified:Date.now()});await write(t.id,{...t,file});t.file=file;delete t.copy;N.drop(s,keyOf(t)).catch(()=>{});loadAlbum(t);render()
}
window.downloadSongs=async list=>{
 list=list.filter(lacks)
 if(down){const more=list.filter(t=>!down.list.includes(t));down.list.push(...more);noteDown();redraw();return message(more.length?'Adăugate la descărcare: '+more.length+'.':'Descărcarea este deja în curs.')}
 if(!list.length)return message('Piesele sunt deja pe dispozitiv.')
 const need=weight(list),e=await navigator.storage?.estimate?.().catch(()=>null),room=e?.quota?e.quota-e.usage:Infinity
 if(down)return window.downloadSongs(list)
 if(room<need*1.05+2e7){const said='Spațiu insuficient: sunt necesari '+size(need)+', disponibili aproximativ '+size(Math.max(0,room))+'.';if($('studio').open)notify(said);else message(said);return}
 const me=down={list:[...list],done:0,bad:0,stopped:false},one=list.length===1;let said='',lock;unfinished=[];await noteDown();navigator.storage?.persist?.().catch(()=>{});try{lock=await navigator.wakeLock?.request('screen')}catch{}
 for(let i=0;i<me.list.length&&!me.stopped;i++){
  const t=me.list[i];if(!lacks(t)){me.done++;continue}
  if(!pageOpen())message(me.list.length===1?'Se descarcă „'+meta(t).name+'”…':'Se descarcă '+(i+1)+' din '+me.list.length+'…');redraw()
  try{await download(t);me.done++}catch(e){
   if(e?.name==='QuotaExceededError')said='Spațiu insuficient pe acest dispozitiv.'
   else if(e?.why==='gone'||e?.why==='changed'){me.bad++;if(me.list.length===1)said=say(e,t.cloud.type);continue}
   else{said=say(e,t.cloud.type);if(e?.why==='login')known[t.cloud.type]=false}
   break
  }
 }
 lock?.release?.().catch(()=>{});await noteDown()
 // Songs that are gone from the cloud are not asked for again.
 if(!said&&!me.stopped||me.bad===me.list.length)await N.put(scope(),'wanted',undefined).catch(()=>{});down=null;await recall()
 if(me.stopped)said='Descărcarea a fost oprită. Piesele descărcate rămân pe dispozitiv.'
 message(said||(one&&me.list.length===1?'Disponibilă offline.':'Descărcate: '+songs(me.done)+(me.bad?' • Indisponibile: '+me.bad:'')));redraw();render()
}
window.stopDownload=async()=>{if(!down)return;down.stopped=true;redraw()}
window.keepOffline=t=>window.downloadSongs([t])
window.cloudLacks=()=>tracks.filter(lacks)
window.releaseOffline=async t=>{if(t===current&&!a.paused)return notify('Oprește întâi redarea.');const x={...t};delete x.file;await write(t.id,x);delete t.file;if(t===current)select(t,false,a.currentTime);render();message('Piesa se redă din nou din '+LABEL[t.cloud.type]+'.')}

// --- Playing. Without a service worker, or if the browser refuses its answers, the song
// is brought whole and played from memory.
const direct=new WeakSet()
window.cloudSource=t=>!t?.cloud||t.file?null:t.copy?'copy':navigator.serviceWorker?.controller&&!direct.has(t)?'stream':'whole'
window.bringCloud=async(t,start,offset)=>{
 message('Se încarcă din '+LABEL[t.cloud.type]+'…')
 try{const f=await fetchWhole(t);t.copy??=f;if(current===t)select(t,start,offset)}catch(e){if(current===t)failed(t,e,start)}
}
let skipped=0
function failed(t,e,start){
 message(say(e,t.cloud.type));if(e?.why==='login'){known[t.cloud.type]=false;redraw()}
 // In a list that plays by itself, go on with what can be heard.
 const next=queue.slice(queue.indexOf(t)+1).find(x=>x.file||x.copy||x.id.startsWith('demo'));if(start&&next&&skipped<20&&(document.hidden||e?.why!=='login')){skipped++;select(next);message(say(e,t.cloud.type)+' Se redă piesa următoare.')}
}
window.cloudError=async t=>{
 if(!t?.cloud||t.file||t.copy)return false
 const at=a.currentTime
 try{await(await N.part(scope(),t.cloud,'bytes=0-1')).arrayBuffer()}catch(e){failed(t,e,true);return true}
 if(direct.has(t))return false
 direct.add(t);bringCloud(t,true,at);return true
}
eachPlayer(p=>p.addEventListener('playing',()=>{if(p===a){skipped=0;ahead()}}))
// The next songs are ready before their turn: a locked screen, a tunnel or a connection that
// has to be renewed does not stop the music.
const AHEAD=5,AHEAD_ROOM=8e7
let bringing=false
async function ahead(){
 const t=current;if(t?.cloud&&!t.copy&&!t.file)lend(t)
 if(bringing||navigator.connection?.saveData)return
 bringing=true
 try{
  // Only the next one when copies are not kept: they would stay in memory.
  const many=await N.get(scope(),'keep')===false?1:AHEAD;let i=0,room=AHEAD_ROOM
  while(i<many){
   const l=queue.slice(queue.indexOf(current)+1).filter(x=>!missing(x)).slice(0,many),next=l.find(x=>x.cloud&&!x.file&&!x.copy&&x.cloud.size<=N.KEEP);if(!next||(room-=next.cloud.size)<0)break
   await fetchWhole(next);i++
  }
 }catch{}finally{bringing=false}
}
navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.type==='unda-cloud'){const t=findTrack(e.data.key);if(t)lend(t)}})

// --- Connecting. Dropbox: a code with proof of origin (PKCE), no secret anywhere.
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),back=()=>new URL('oauth.html',location.href).href.split(/[?#]/)[0]
const authHost=()=>/^(127\.0\.0\.1|localhost)$/.test(location.hostname)&&window.undaTestAuth||'https://www.dropbox.com'
async function signDropbox(){
 // The window opens inside the tap; the address follows.
 const w=window.open('','unda-oauth','width=520,height=720'),proof=b64(crypto.getRandomValues(new Uint8Array(48))),state=b64(crypto.getRandomValues(new Uint8Array(16)))
 localStorage.undaOauthAsk=JSON.stringify({proof,state,scope:scope(),at:Date.now()})
 const url=authHost()+'/oauth2/authorize?'+new URLSearchParams({client_id:cfg().dropbox.key,response_type:'code',code_challenge:b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(proof))),code_challenge_method:'S256',token_access_type:'offline',scope:'files.metadata.read files.content.read',redirect_uri:back(),state})
 if(w)w.location.href=url;else location.href=url
}
// The answer may come from the window or, where windows are not allowed, after a new start.
async function finishDropbox(){
 let got,asked;try{got=localStorage.undaOauth;asked=JSON.parse(localStorage.undaOauthAsk||'null')}catch{return}
 if(!got)return;localStorage.removeItem('undaOauth');localStorage.removeItem('undaOauthAsk')
 const q=new URLSearchParams(got);if(!asked||q.get('state')!==asked.state||Date.now()-asked.at>9e5||asked.scope!==scope())return
 if(!q.get('code')){notify('Conectarea a fost întreruptă.');return}
 try{
  const r=await fetch(await N.host(scope(),'api')+'/oauth2/token',{method:'POST',body:new URLSearchParams({grant_type:'authorization_code',code:q.get('code'),code_verifier:asked.proof,client_id:cfg().dropbox.key,redirect_uri:back()})});if(!r.ok)throw 0
  const x=await r.json();await N.put(scope(),'token:dropbox',{access:x.access_token,refresh:x.refresh_token,until:Date.now()+x.expires_in*1000,client:cfg().dropbox.key});known.dropbox=true;where='';if(!pageOpen())show(PAGE);else redraw();notify('Dropbox este conectat.')
 }catch{notify('Conectarea nu a reușit. Încearcă din nou.')}
}
try{new BroadcastChannel('unda-oauth').onmessage=finishDropbox}catch{}
window.addEventListener('storage',e=>{if(e.key==='undaOauth'&&e.newValue)finishDropbox()})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)finishDropbox()})

const load=(src,test)=>test()?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();no(N.fail('offline'))};document.head.append(s)})
const readyDrive=()=>Promise.all([load('https://accounts.google.com/gsi/client',()=>window.google?.accounts?.oauth2),load('https://apis.google.com/js/api.js',()=>window.gapi)]).then(()=>new Promise(ok=>gapi.load('picker',ok)))
async function signDrive(){
 await readyDrive()
 const at=cfg().drive.renew,scope_='https://www.googleapis.com/auth/drive.file'
 // One consent, renewed from then on without the listener.
 if(at){
  const code=await new Promise((ok,no)=>google.accounts.oauth2.initCodeClient({client_id:cfg().drive.client,scope:scope_,ux_mode:'popup',callback:r=>r.code?ok(r.code):no(N.fail('stopped')),error_callback:()=>no(N.fail('stopped'))}).requestCode()),x=await N.relay(scope(),'connect',{code},at)
  await N.put(scope(),'token:drive',{access:x.access,box:x.box,relay:at,until:Date.now()+x.seconds*1000});known.drive=true;return
 }
 const x=await new Promise((ok,no)=>google.accounts.oauth2.initTokenClient({client_id:cfg().drive.client,scope:scope_,callback:r=>r.access_token?ok(r):no(N.fail('login')),error_callback:()=>no(N.fail('stopped'))}).requestAccessToken())
 await N.put(scope(),'token:drive',{access:x.access_token,until:Date.now()+x.expires_in*1000});known.drive=true
}
async function pickDrive(){
 try{
  if(!known.drive)await signDrive();else await readyDrive()
  const access=await N.token(scope(),'drive');close()
  const V=google.picker,view=new V.DocsView().setIncludeFolders(true).setMimeTypes('audio/mpeg,audio/mp4,audio/x-m4a,audio/flac,audio/x-flac,audio/wav,audio/x-wav,audio/ogg,audio/aac,audio/webm,application/ogg')
  new V.PickerBuilder().addView(view).enableFeature(V.Feature.MULTISELECT_ENABLED).setOAuthToken(access).setDeveloperKey(cfg().drive.key).setAppId(cfg().drive.project).setLocale(undaLang.now).setCallback(async d=>{
   if(d.action!==V.Action.PICKED)return;const n=await add('drive',d.docs.map(x=>({id:x.id,name:AUDIO.test(x.name)?x.name:x.name+'.mp3',size:Number(x.sizeBytes),mime:x.mimeType})));message(n?'Piese adăugate din Google Drive: '+n:'Piesele sunt deja în bibliotecă.')
  }).build().setVisible(true)
 }catch(e){if(e?.why==='login'){known.drive=false;redraw()}if(e?.why!=='stopped')notify(say(e,'drive'))}
}
window.leaveCloud=async(type,s=scope())=>{
 if(down)down.stopped=true;unfinished=unfinished.filter(t=>t.cloud?.type!==type)
 const t=await N.get(s,'token:'+type).catch(()=>null);await N.put(s,'token:'+type,undefined).catch(()=>{})
 if(type==='dropbox'&&t?.access)fetch(await N.host(s,'api')+'/2/auth/token/revoke',{method:'POST',headers:{authorization:'Bearer '+t.access}}).catch(()=>{})
 if(type==='drive'&&t?.box)N.relay(s,'leave',{box:t.box},t.relay).catch(()=>{})
 else if(type==='drive'&&t?.access)window.google?.accounts?.oauth2?.revoke(t.access)
 for(const [k,f] of await N.all(s,'file:').catch(()=>[]))if(f.type===type){await N.drop(s,k);const x=findTrack(k);if(x)delete x.copy}
}

// --- Dropbox folders
let where='',found=null,busy='',problem=''
const lists=async(path,deep)=>{const h=await N.host(scope(),'api'),json=(p,b)=>N.call(scope(),'dropbox',k=>[h+'/2/files/'+p,{method:'POST',headers:{authorization:'Bearer '+k,'content-type':'application/json'},body:JSON.stringify(b)}]).then(r=>r.json());let x=await json('list_folder',{path,recursive:!!deep,limit:2000});const out=x.entries;while(x.has_more){x=await json('list_folder/continue',{cursor:x.cursor});out.push(...x.entries)}return out}
const songsIn=l=>l.filter(x=>x['.tag']==='file'&&AUDIO.test(x.name)&&x.is_downloadable!==false).map(x=>({id:x.id,name:x.name,size:x.size})),inOrder=new Intl.Collator('ro',{numeric:true}).compare
const shown=new Map(),pathName=p=>shown.get(p)||p.split('/').pop()
async function go(path){where=path;found=null;problem='';redraw();try{const l=await lists(path);for(const x of l)if(x['.tag']==='folder')shown.set(x.path_lower,x.name);if(where===path){found={folders:l.filter(x=>x['.tag']==='folder').sort((x,y)=>inOrder(x.name,y.name)),songs:songsIn(l).sort((x,y)=>inOrder(x.name,y.name))};redraw()}}catch(e){if(where===path){problem=say(e,'dropbox');if(e.why==='login')known.dropbox=false;redraw()}}}
async function take(path,name){
 if(busy)return;busy='Se adaugă piesele din „'+name+'”…';redraw()
 try{const n=await add('dropbox',songsIn(await lists(path,true)).sort((x,y)=>inOrder(x.name,y.name))),f=await N.get(scope(),'folders')||[];if(!f.some(x=>x.path===path))await N.put(scope(),'folders',[...f,{path,name}]);busy='';redraw();notify(n?'Piese adăugate: '+n+'.':'Toate piesele din acest folder sunt deja în bibliotecă.')}
 catch(e){busy='';if(e.why==='login')known.dropbox=false;redraw();notify(say(e,'dropbox'))}
}
async function refresh(folders){
 if(busy)return;busy='Se caută piese noi…';redraw();let n=0
 try{for(const f of folders)n+=await add('dropbox',songsIn(await lists(f.path,true)));busy='';redraw();notify(n?'Piese noi: '+n+'.':'Nu sunt piese noi.')}catch(e){busy='';if(e.why==='login')known.dropbox=false;redraw();notify(say(e,'dropbox'))}
}

// --- Page
let folders=[]
views[PAGE]=()=>{
 if(!db)return note('Stocarea locală nu este disponibilă, deci piesele din cloud nu pot fi adăugate.')
 note('Asculți direct din '+(N.TYPES.filter(ready).map(t=>LABEL[t]).join(' sau ')||'Dropbox sau Google Drive')+', fără să copiezi întâi piesele. Unda doar citește fișierele alese.')
 if(busy)el('p',busy,panel,'toneSay').setAttribute('role','status')
 const any=N.TYPES.some(ready)
 // A service that is not set up is not shown beside one that is.
 if(ready('dropbox')||!any)title('Dropbox')
 if(!ready('dropbox')){if(!any)note('Conectarea cu Dropbox nu este încă activată în această versiune.')}
 else if(!known.dropbox){if(problem)note(problem);act('Conectează Dropbox',()=>{problem='';signDropbox().catch(()=>notify('Conectarea nu a reușit. Încearcă din nou.'))}).className='primary'}
 else{
  if(folders.length)act('Caută piese noi în '+(folders.length===1?'„'+folders[0].name+'”':folders.length+' foldere'),()=>refresh(folders))
  const parts=where.split('/').filter(Boolean),name=parts.length?pathName(where):'Dropbox';el('p',parts.length?parts.map((_,i)=>pathName('/'+parts.slice(0,i+1).join('/'))).join(' › '):'Toate folderele',panel,'cloudPath')
  if(parts.length)act('‹ Înapoi',()=>go(where.slice(0,where.lastIndexOf('/'))))
  if(problem){note(problem);act('Încearcă din nou',()=>go(where))}
  else if(!found){note('Se încarcă…');if(!where&&!found)queueMicrotask(()=>{if(!found&&!problem&&!loading)firstLook()})}
  else{
   if(parts.length&&(found.songs.length||found.folders.length))act('Adaugă tot folderul, cu subfoldere',()=>take(where,name)).className='primary'
   const box=el('div','',panel,'cloudList');for(const f of found.folders)act(f.name+' ›',()=>go(f.path_lower),box).className='cloudFolder'
   const have=new Set(tracks.filter(t=>t.cloud).map(t=>t.cloud.id));for(const s of found.songs){const b=act(s.name,async()=>{if(have.has(s.id))return;have.add(s.id);b.disabled=true;await add('dropbox',[s]);b.append(' ✓')},box);if(have.has(s.id)){b.disabled=true;b.append(' ✓')}}
   if(!found.folders.length&&!found.songs.length)note('Acest folder nu conține muzică.')
  }
  act('Deconectează Dropbox',()=>leave('dropbox'))
 }
 if(ready('drive')||!any)title('Google Drive')
 if(!ready('drive')){if(!any)note('Conectarea cu Google Drive nu este încă activată în această versiune.')}
 else{note('Alegi piesele în fereastra Google. Unda vede numai fișierele alese.');act(known.drive?'Alege piese':'Conectează și alege piese',pickDrive).className=known.drive?'':'primary';if(known.drive)act('Deconectează Google Drive',()=>leave('drive'))}
 if(tracks.some(t=>t.cloud)){
  title('Pe acest dispozitiv')
  const left=tracks.filter(lacks)
  if(down){
   const p=el('progress','',panel);p.id='transferBar';p.max=weight(down.list)||1;p.value=weight(down.list.filter(t=>t.cloud&&t.file));p.ariaLabel='Progresul descărcării'
   note(down.stopped?'Se oprește…':'Se descarcă · '+Math.min(down.done+down.bad+1,down.list.length)+' din '+down.list.length);if(!down.stopped)act('Oprește descărcarea',stopDownload)
  }else if(!left.length)note('Toate piesele din cloud sunt descărcate pe acest dispozitiv.')
  else{
   if(unfinished.length)act('Continuă descărcarea · '+songs(unfinished.length),()=>downloadSongs(unfinished)).className='primary'
   act('Descarcă toate piesele · '+songs(left.length)+' · '+size(weight(left)),()=>{if(weight(left)<2e8||confirm('Descarci '+songs(left.length)+', în total '+size(weight(left))+'?'))downloadSongs(left)})
   note('Piesele descărcate se ascultă fără internet. Pentru câteva piese, folosește Selectează mai multe sau meniul piesei.')
  }
  title('Fără internet');const l=el('label','Păstrează piesele ascultate',panel),i=el('input','',l);i.type='checkbox';N.get(scope(),'keep').then(v=>i.checked=v!==false).catch(()=>{});i.onchange=()=>N.put(scope(),'keep',i.checked)
  note('Ultimele piese ascultate rămân pe dispozitiv, până la 1 GB.')
 }
 note('Folderele iCloud se adaugă din Adaugă muzică → Fișiere.')
}
let loading=false
async function firstLook(){loading=true;folders=await N.get(scope(),'folders').catch(()=>[])||[];await go('');loading=false}
async function leave(type){if(!confirm('Deconectezi '+LABEL[type]+'? Piesele rămân în bibliotecă, dar nu se vor reda decât cele descărcate.'))return;if(current?.cloud?.type===type&&!current.file)a.pause();await leaveCloud(type);known[type]=false;found=null;where='';folders=[];redraw();render()}
window.startCloud=async()=>{
 // What is connected comes first: the page may already be open.
 await look().catch(()=>{});await recall().catch(()=>{});if(pageOpen())redraw()
 try{await Promise.all(tracks.filter(t=>t.cloud).map(placeCloud))}catch{}
 await finishDropbox();if(current?.cloud)lend(current)
}
window.cloudKit={add,known,go,look,finishDropbox,scope}
})()
