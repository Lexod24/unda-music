// Songs straight from one device to another, over the local network. The two devices meet
// through two codes that people show to each other; there is no server in between, and the
// codes hold the keys of the connection, so nobody else can join it.
;(()=>{
const {panel,views,show,notify,el,act,title,note,meta,stat}=window.studioKit
const PAGE='Transfer între dispozitive',LIFE=10*60e3,PART=48000
const pageOpen=()=>$('studio').open&&window.studioPage===PAGE,redraw=()=>{if(pageOpen())show(PAGE)}
const size=n=>n<1e6?Math.max(1,Math.round(n/1e3))+' KB':n<1e9?Math.round(n/1e6)+' MB':(n/1e9).toFixed(1).replace('.',',')+' GB',songs=n=>n+(n===1?' piesă':n%100>0&&n%100<20||n===0?' piese':' de piese'),listsOf=n=>n===1?'o listă':n+(n%100>0&&n%100<20?' liste':' de liste')
const deviceName=(()=>{const u=navigator.userAgent;return /iPhone/.test(u)?'iPhone':/iPad/.test(u)||/Macintosh/.test(u)&&navigator.maxTouchPoints>1?'iPad':/Android/.test(u)?(/Mobile/.test(u)?'telefon Android':'tabletă Android'):/Macintosh/.test(u)?'Mac':/Windows/.test(u)?'calculator Windows':'alt dispozitiv'})()

// --- The code: only what the other side cannot guess, short enough for an easy QR.
const b64=b=>btoa(String.fromCharCode(...b)).replace(/=+$/,''),hex=s=>Uint8Array.from(s.split(':'),x=>parseInt(x,16))
function pack(sdp,kind){
 const get=r=>sdp.match(r)?.[1].trim(),seen=new Set(),rank=c=>/^(192\.168|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(c)?0:/\.local:/.test(c)?1:/^169\.254|^\[fe80/i.test(c)?3:2
 const spots=[...sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/gim)].map(m=>(m[1].includes(':')?'['+m[1]+']':m[1])+':'+m[2]).filter(x=>!seen.has(x)&&seen.add(x)).sort((x,y)=>rank(x)-rank(y)).slice(0,6)
 return ['UNDA1',kind,get(/^a=ice-ufrag:(.+)$/m),get(/^a=ice-pwd:(.+)$/m),b64(hex(get(/^a=fingerprint:sha-256 (.+)$/mi))),spots.join(','),deviceName].join('|')
}
function unpack(text){
 const [mark,kind,user,pass,print,spots,name]=String(text).trim().split('|'),ok=mark==='UNDA1'&&/^[OA]$/.test(kind)&&/^[\w+/-]{4,256}$/.test(user)&&/^[\w+/-]{22,256}$/.test(pass)&&/^[A-Za-z0-9+/]{43}$/.test(print)
 const list=(spots||'').split(',').map(s=>s.match(/^(?:\[([0-9a-f:.]+)\]|([\w.-]+)):(\d{1,5})$/i)).filter(Boolean)
 if(!ok||!list.length)return null
 const finger=[...atob(print)].map(c=>c.charCodeAt(0).toString(16).padStart(2,'0').toUpperCase()).join(':')
 return {kind,name:String(name||'').replace(/[<>&"]/g,'').slice(0,40)||'alt dispozitiv',sdp:['v=0','o=- 1 2 IN IP4 127.0.0.1','s=-','t=0 0','a=group:BUNDLE 0','m=application 9 UDP/DTLS/SCTP webrtc-datachannel','c=IN IP4 0.0.0.0','a=ice-ufrag:'+user,'a=ice-pwd:'+pass,'a=fingerprint:sha-256 '+finger,'a=setup:'+(kind==='O'?'actpass':'active'),'a=mid:0','a=sctp-port:5000','a=max-message-size:262144',...list.map((m,i)=>'a=candidate:'+(i+1)+' 1 udp '+(2113937151-i*256)+' '+(m[1]||m[2])+' '+m[3]+' typ host'),''].join('\r\n')}
}

// --- The connection
let link=null,view='start',lock=null
const why={lost:'Conexiunea s-a întrerupt. Piesele primite până acum sunt păstrate; reconectează dispozitivele și continuă cu restul.',never:'Dispozitivele nu s-au găsit. Verifică dacă sunt în aceeași rețea Wi‑Fi și dacă rețeaua permite legătura dintre ele; rețelele pentru oaspeți o blochează adesea.'}
let trouble=''
function drop(reason=''){
 if(!link)return
 const old=link;link=null;clearTimeout(old.timer);clearTimeout(old.slow);old.over?.(Error('lost'));try{old.channel?.close()}catch{}try{old.peer.close()}catch{}
 lock?.release?.().catch(()=>{});lock=null;window.remoteKit?.gone(reason);trouble=reason;view='start';camera(false);redraw();if(reason&&!pageOpen())message(reason)
}
function fresh(){
 drop();trouble='';const peer=new RTCPeerConnection({iceServers:[]}),me=link={peer,parts:[],timer:0};me.timer=setTimeout(()=>{
  if(link!==me||me.ready)return
  // A code on the screen is renewed by itself; one nobody looks at ends without a word.
  if(view==='show'&&pageOpen())invite().catch(()=>drop());else drop(pageOpen()?'Codul a expirat. Creează unul nou.':'')
 },LIFE)
 peer.onconnectionstatechange=()=>{
  if(link!==me)return
  if(peer.connectionState==='failed')drop(me.ready?why.lost:why.never)
  else if(peer.connectionState==='disconnected')me.slow=setTimeout(()=>{if(link===me&&peer.connectionState!=='connected')drop(why.lost)},9000)
  else clearTimeout(me.slow)
 }
 return me
}
const gathered=peer=>new Promise(ok=>{if(peer.iceGatheringState==='complete')return ok();const t=setTimeout(ok,4000);peer.addEventListener('icegatheringstatechange',()=>{if(peer.iceGatheringState==='complete'){clearTimeout(t);ok()}})})
function attach(me,channel){
 me.channel=channel;channel.binaryType='arraybuffer';channel.bufferedAmountLowThreshold=1<<20
 channel.onopen=()=>{if(link!==me)return;clearTimeout(me.timer);send({t:'hello',v:1,name:deviceName,...inventory()})}
 channel.onclose=()=>{if(link===me)drop(why.lost)}
 channel.onmessage=e=>{if(link===me)receive(me,e.data)}
}
async function invite(to){
 const me=fresh();attach(me,me.peer.createDataChannel('unda'))
 await me.peer.setLocalDescription(await me.peer.createOffer());await gathered(me.peer);if(link!==me)return
 me.code=pack(me.peer.localDescription.sdp,'O');if(to){me.name=to.name;me.to=to;view='wait';to.say({t:'t-code',code:me.code});setTimeout(()=>{if(link===me&&!me.ready)drop(to.name+' nu răspunde sau este în altă rețea. Transferul cere aceeași rețea Wi‑Fi pe ambele dispozitive.')},30000)}else view='show';redraw()
}
async function use(text,from){
 const x=unpack(text);if(!x){notify('Acesta nu este un cod Unda.');return false}
 if(x.kind==='A'){
  if(!link||link.ready||link.peer.signalingState!=='have-local-offer'){notify('Codul de răspuns aparține altei conectări. Creează un cod nou.');return false}
  link.name=x.name;view='wait';camera(false);redraw();const me=link
  try{await me.peer.setRemoteDescription({type:'answer',sdp:x.sdp})}catch{drop('Codul nu a putut fi folosit. Creează unul nou.')}
  setTimeout(()=>{if(link===me&&!me.ready)drop(why.never)},25000);return true
 }
 const me=fresh();me.name=x.name;camera(false);view='wait';redraw()
 try{
  me.peer.ondatachannel=e=>attach(me,e.channel)
  await me.peer.setRemoteDescription({type:'offer',sdp:x.sdp});await me.peer.setLocalDescription(await me.peer.createAnswer());await gathered(me.peer);if(link!==me)return true
  me.code=pack(me.peer.localDescription.sdp,'A');if(from){me.name=from.name;from.say({t:'t-code',code:me.code});setTimeout(()=>{if(link===me&&!me.ready)drop(why.never)},25000)}else view='answer';redraw()
 }catch{drop('Codul nu a putut fi folosit. Creează unul nou.')}
 return true
}

// --- Devices of the same account exchange the codes by themselves.
const reach=d=>{trouble='';view='wait';invite(d).catch(()=>drop('Conexiunea nu a putut fi pregătită. Încearcă din nou.'));redraw()}
async function fromAccount(x,d){
 if(x.t==='t-no'){if(link?.to?.id===d.id&&!link.ready)drop(d.name+' este ocupat cu alt transfer.');return}
 if(x.t!=='t-code'||typeof x.code!=='string'||x.code.length>2000)return
 const c=unpack(x.code);if(!c)return
 if(c.kind==='A'){if(link?.to?.id===d.id)use(x.code);return}
 if(!window.RTCPeerConnection||!db||link?.incoming||link?.outgoing)return d.say({t:'t-no'})
 // Both asked at the same moment: one of the two questions is enough.
 if(link?.to?.id===d.id&&!link.ready&&link.code>x.code)return
 use(x.code,d)
}

// --- Messages: texts in parts, songs as plain bytes between two texts.
function send(x){const s=JSON.stringify(x);for(let i=0;i<s.length||!i;i+=PART)link.channel.send((i+PART>=s.length?'.':'+')+s.slice(i,i+PART))}
const mark=f=>f.name+'|'+f.size
const inventory=()=>({keys:tracks.filter(t=>t.file).map(keyOf),marks:tracks.filter(t=>t.file).map(t=>mark(t.file))})
const until=me=>new Promise((ok,no)=>{me.answer=x=>{me.over=me.answer=null;ok(x)};me.over=e=>{me.over=me.answer=null;no(e)}})
let chain=Promise.resolve()
function receive(me,data){
 if(typeof data!=='string'){if(me.file)take(me,data);return}
 me.parts.push(data.slice(1));if(data[0]==='+'){if(me.parts.length>400)drop(why.lost);return}
 let x;try{x=JSON.parse(me.parts.join(''))}catch{return drop(why.lost)}me.parts=[]
 if(x.t==='hello'){me.ready=true;me.theirs={keys:new Set(Array.isArray(x.keys)?x.keys:[]),marks:new Set(Array.isArray(x.marks)?x.marks:[])};if(typeof x.name==='string')me.name=x.name.replace(/[<>&"]/g,'').slice(0,40);view='ready';camera(false);redraw();if(!window.remoteKit?.met()&&!pageOpen())message('Conectat cu '+me.name)}
 else if(['accept','refuse','saved','full','failed'].includes(x.t))me.answer?.(x)
 else if(String(x.t).startsWith('r-'))window.remoteKit?.heard(x)
 else if(x.t==='offer')asked(me,x)
 else if(x.t==='song')begin(me,x)
 else if(x.t==='end')chain=chain.then(()=>finish(me))
 else if(x.t==='lists')chain=chain.then(()=>takeLists(me,x.lists))
 else if(x.t==='done')chain=chain.then(()=>{if(link!==me)return;const n=me.got||0;me.incoming=me.file=null;view='ready';rest();me.said='Primite: '+songs(n)+'.';redraw();message('Transfer finalizat · '+songs(n))})
 else if(x.t==='cancel'){me.stopped=true;me.answer?.({t:'cancel'});me.incoming=me.file=null;rest();view='ready';me.said='Transferul a fost oprit. Piesele primite sunt păstrate.';redraw()}
}
async function stayAwake(){try{lock=await navigator.wakeLock?.request('screen')}catch{}}
const rest=()=>{lock?.release?.().catch(()=>{});lock=null}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&link&&(link.incoming||link.outgoing))stayAwake()})

// --- Sending
const chosen=kind=>kind==='all'?tracks.filter(t=>t.file):kind==='like'?tracks.filter(t=>t.file&&t.like):kind==='one'?[current].filter(t=>t?.file):resolveKeys(getData(kind)?.keys).filter(t=>t.file)
const lacking=(me,list)=>list.filter(t=>!me.theirs.keys.has(keyOf(t))&&!me.theirs.marks.has(mark(t.file)))
async function give(kind){
 const me=link,list=chosen(kind),need=lacking(me,list),lists=kind==='all'?playlists():/^p_/.test(kind)?[kind]:[]
 if(!need.length&&!lists.length)return notify('Piesele se află deja pe celălalt dispozitiv.')
 const all=need.reduce((s,t)=>s+t.file.size,0),out=me.outgoing={done:0,count:need.length,bytes:0,all,name:''};me.stopped=false;me.said='';view='move';redraw();stayAwake()
 try{
  send({t:'offer',count:need.length,bytes:all,lists:lists.length});out.name='Se așteaptă acordul pe '+me.name;progress()
  const reply=await until(me);if(reply.t==='refuse')throw Error('refuse');if(reply.t==='full')throw Error('full');if(reply.t!=='accept')throw Error('cancel')
  const words=await window.allLyrics()
  for(const t of need){
   if(me.stopped)throw Error('cancel');const key=keyOf(t),f=t.file;out.name=meta(t).name;progress()
   send({t:'song',key,shelf:t.shelf,name:t.name,meta:t.meta,like:!!t.like,art:t.art,file:{name:f.name,type:f.type,size:f.size,date:f.lastModified},marks:getData('marks_'+key),chapters:getData('chapters_'+key),tone:getData('tone_'+key),lyrics:words.get(key)})
   const step=Math.min(65536,me.peer.sctp?.maxMessageSize||65536)
   for(let at=0;at<f.size;at+=1<<20){
    let b;try{b=await f.slice(at,at+(1<<20)).arrayBuffer()}catch{throw Error('read')}
    for(let i=0;i<b.byteLength;i+=step){if(me.channel.bufferedAmount>4<<20)await new Promise((ok,no)=>{me.over=no;me.channel.addEventListener('bufferedamountlow',ok,{once:true})});if(link!==me)throw Error('lost');if(me.stopped)throw Error('cancel');me.channel.send(b.slice(i,i+step));out.bytes+=Math.min(step,b.byteLength-i)}
    progress()
   }
   const wait=until(me);send({t:'end'});const r=await wait
   if(r.t==='full')throw Error('full');if(r.t==='cancel')throw Error('cancel')
   if(r.t==='saved'){out.done++;me.theirs.keys.add(key);me.theirs.marks.add(mark(f))}else out.bad=(out.bad||0)+1
  }
  if(lists.length)send({t:'lists',lists:lists.map(id=>{const l=getData(id);return {id,name:l.name,cover:l.cover,keys:l.keys.map(k=>{const t=findTrack(k);return [k,t?.file?mark(t.file):'']})}})})
  send({t:'done'});me.said='Trimise: '+songs(out.done)+(lists.length?' și '+listsOf(lists.length):'')+'.'+(out.bad?' Netrimise: '+out.bad+'.':'');message(me.said)
 }catch(e){
  if(link!==me)return
  if(e.message==='read'){try{send({t:'cancel'})}catch{}}
  me.said={refuse:'Transferul a fost refuzat pe celălalt dispozitiv.',full:'Celălalt dispozitiv nu are suficient spațiu. Piesele trimise până acum sunt păstrate.',cancel:'Transferul a fost oprit. Piesele trimise sunt păstrate.',read:'Un fișier nu a putut fi citit. Verifică piesa „'+out.name+'”.'}[e.message]||'Transferul nu a putut continua.'
 }
 me.outgoing=null;rest();view='ready';redraw()
}

// --- Receiving. What arrives is checked like a backup made by somebody else.
const valid=k=>typeof k==='string'&&/^(demo[0-3]|[a-f0-9-]{36})$/.test(k),text=(s,n=400)=>typeof s==='string'?s.slice(0,n):undefined
async function asked(me,x){
 if(!Number.isSafeInteger(x.count)||!Number.isSafeInteger(x.bytes)||x.count<0||x.bytes<0||me.outgoing)return send({t:'refuse'})
 const room=await navigator.storage?.estimate?.().then(s=>s.quota-s.usage).catch(()=>1/0)??1/0;if(link!==me)return
 if(room<x.bytes*1.05+2e7){send({t:'full'});me.said='Spațiu insuficient: sunt necesari '+size(x.bytes)+', disponibili aproximativ '+size(Math.max(0,room))+'.';redraw();if(!pageOpen())message(me.said);return}
 me.incoming={done:0,count:x.count,bytes:0,all:x.bytes,lists:x.lists|0,name:''};me.got=0;me.map=new Map();me.said='';view='ask';if(!pageOpen())show(PAGE);else redraw()
}
function begin(me,x){
 if(!me.incoming||view!=='move'||!x.file||!Number.isSafeInteger(x.file.size)||x.file.size<0)return
 me.file={x,parts:[],small:[],held:0,got:0};me.incoming.name=text(x.meta?.name)||text(x.name)||'';progress()
}
function take(me,data){
 const f=me.file;f.small.push(data);f.held+=data.byteLength;f.got+=data.byteLength;if(me.incoming)me.incoming.bytes+=data.byteLength
 // Gathered in larger blobs, which the browser may keep on disk instead of in memory.
 if(f.held>4<<20){f.parts.push(new Blob(f.small));f.small=[];f.held=0;progress()}
}
async function finish(me){
 const f=me.file;me.file=null;if(!f||link!==me)return
 const {x}=f,answer=t=>{if(link===me)try{send({t})}catch{}}
 if(f.got!==x.file.size)return answer('failed')
 try{
  const file=new File([...f.parts,...f.small],text(x.file.name,300)||'piesa',{type:text(x.file.type,80)||'',lastModified:Number.isFinite(x.file.date)?x.file.date:Date.now()})
  const key=valid(x.key)?x.key:crypto.randomUUID(),info={};for(const k of ['name','artist','album','genre','year'])if(typeof x.meta?.[k]==='string')info[k]=x.meta[k].slice(0,400)
  if(typeof x.meta?.cover==='string'&&x.meta.cover.length<2e6&&x.meta.cover.startsWith('data:image/jpeg;base64,'))info.cover=x.meta.cover
  // A song that is known only by name, from the account or a backup, gets its file here.
  const twin=!findTrack(key)&&await window.twinOf(file);if(twin){await window.giveFile(twin,file);if(x.like&&!twin.like){twin.like=true;save(twin);publishTrack(twin)}me.map.set(x.key,keyOf(twin));me.got++;if(me.incoming)me.incoming.done++;answer('saved');render();progress();return}
  comeBack(key);const old=findTrack(key),next=old?{...old,like:old.like||!!x.like,meta:old.meta||(x.meta?info:undefined)}:{id:'remote:'+key,key,name:text(x.name,250)||file.name,art:[0,1,2,3].includes(x.art)?x.art:0,like:!!x.like,date:Date.now(),...(x.meta?{meta:info}:{}),...(window.shelfKit.clean(x.shelf)&&{shelf:window.shelfKit.clean(x.shelf)})}
  if(!old||missing(old)||old.id.startsWith('demo')&&!old.file){next.file=file;next.source='Transfer'}
  await write(next.id,next);let t=old
  if(old){Object.assign(old,next)}else{t=next;tracks.unshift(t);queue.push(t)}
  publishTrack(t)
  const marks=Array.isArray(x.marks)?x.marks.filter(m=>Number.isFinite(m?.at)&&typeof m.name==='string').slice(0,500).map(m=>({at:m.at,name:m.name.slice(0,160)})):null,chapters=window.checkChapters(x.chapters),lyrics=window.checkLyrics(x.lyrics)
  if(marks?.length&&!getData('marks_'+key))put('marks_'+key,marks,false)
  if(chapters&&!getData('chapters_'+key))put('chapters_'+key,chapters,false)
  if(typeof x.tone?.on==='boolean'&&!getData('tone_'+key))put('tone_'+key,{on:x.tone.on},false)
  if(lyrics)await window.keepLyrics(key,lyrics)
  me.map.set(x.key,key);me.got++;if(me.incoming)me.incoming.done++;answer('saved');render();window.updateViews?.();progress()
 }catch(e){
  if(e?.name==='QuotaExceededError'){answer('full');if(link===me){me.incoming=null;view='ready';me.said='Spațiul s-a umplut. Piesele primite până acum sunt păstrate.';rest();redraw()}}else answer('failed')
 }
}
function takeLists(me,lists){
 if(!me.incoming||!Array.isArray(lists))return
 const here=new Map(tracks.filter(t=>t.file).map(t=>[mark(t.file),keyOf(t)]))
 for(const l of lists.slice(0,500)){
  if(!/^p_[a-f0-9-]{36}$/.test(l?.id)||typeof l.name!=='string'||!l.name.trim()||!Array.isArray(l.keys))continue
  const keys=[...new Set(l.keys.map(([k,m])=>me.map.get(k)||(findTrack(k)?k:here.get(m))).filter(Boolean))],old=getData(l.id)
  if(old)put(l.id,{...old,keys:[...new Set([...old.keys,...keys])]})
  else put(l.id,{name:l.name.slice(0,60),keys,...(typeof l.cover==='string'&&l.cover.length<2e6&&l.cover.startsWith('data:image/jpeg;base64,')?{cover:l.cover}:{})})
 }
 render()
}

// --- Camera
let film=null,filming=0
const loadQR=()=>window.undaQR?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='qr.js';s.onload=ok;s.onerror=()=>{s.remove();no()};document.head.append(s)})
async function camera(on){
 const turn=++filming;film?.getTracks().forEach(t=>t.stop());film=null;if(!on)return
 const video=$('transferFilm'),state=$('transferState')
 try{
  await loadQR();const got=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280}},audio:false})
  if(turn!==filming||!video.isConnected)return got.getTracks().forEach(t=>t.stop())
  film=got;video.srcObject=film;await video.play().catch(()=>{})
  const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true});let last=''
  while(turn===filming&&video.isConnected){
   if(video.videoWidth){const k=Math.min(1,800/Math.max(video.videoWidth,video.videoHeight));c.width=video.videoWidth*k;c.height=video.videoHeight*k;g.drawImage(video,0,0,c.width,c.height);const s=undaQR.read(g.getImageData(0,0,c.width,c.height));if(s&&s!==last){last=s;if(unpack(s)?.kind==='O'&&link?.code===s)state.textContent='Acesta este codul acestui dispozitiv.';else if(await use(s))return}}
   await new Promise(r=>setTimeout(r,140))
  }
 }catch(e){if(turn===filming&&state?.isConnected)state.textContent=e?.name==='NotAllowedError'?'Unda nu are acces la cameră. Permite accesul din setările browserului sau folosește codul text.':'Camera nu este disponibilă. Folosește codul text.'}
}
$('studio').addEventListener('close',()=>{trouble='';camera(false);if(view==='scan')view=link?.code?'show':'start'})

// --- Page
function progress(){
 const me=link,x=me?.outgoing||me?.incoming,bar=$('transferBar');if(!x||!bar)return
 bar.value=x.all?x.bytes/x.all:0;$('transferName').textContent=x.name;$('transferCount').textContent=x.done+' din '+songs(x.count)+' · '+size(x.bytes)+' din '+size(x.all)
}
function scanner(){
 const video=el('video','',panel);video.id='transferFilm';video.muted=true;video.playsInline=true;video.setAttribute('playsinline','');const s=el('p','Îndreaptă camera spre codul de pe celălalt dispozitiv.',panel);s.id='transferState';s.setAttribute('role','status');camera(true)
}
function typed(label){
 const box=el('details','',panel);el('summary','Fără cameră: cod text',box)
 if(link?.code&&view!=='scan')act('Copiază codul acestui dispozitiv',async()=>{try{await navigator.clipboard.writeText(link.code);notify('Cod copiat.')}catch{notify('Codul nu a putut fi copiat.')}},box)
 const area=el('textarea','',box);area.rows=3;area.placeholder='Lipește codul celuilalt dispozitiv';area.ariaLabel=area.placeholder;area.autocapitalize='off';area.spellcheck=false;act(label,()=>use(area.value),box)
}
async function picture(){const box=el('div','',panel,'transferCode'),me=link;try{await loadQR();if(link===me&&box.isConnected){box.innerHTML=undaQR.draw(me.code);box.setAttribute('role','img');box.ariaLabel='Cod QR de conectare'}}catch{box.textContent='Codul nu a putut fi afișat. Folosește codul text.'}}
views[PAGE]=()=>{
 if(!window.RTCPeerConnection)return note('Browserul de pe acest dispozitiv nu permite transferul direct. Poți folosi Backup.')
 if(!db)return note('Stocarea locală nu este disponibilă, deci piesele nu pot fi primite sau trimise.')
 const me=link
 if(view==='start'||!me&&view!=='scan'){
  view='start';if(trouble){el('p',trouble,panel,'toneSay').setAttribute('role','status');trouble=''}
  let box=panel
  if(window.myDevices.on){note('Trimite piese direct pe alt dispozitiv din aceeași rețea Wi‑Fi. Fișierele nu trec prin internet.');window.deviceList(reach);box=el('details','',panel);el('summary','Fără cont',box)}
  else note('Trimite piese direct pe alt dispozitiv, fără internet și fără cont. Ambele trebuie să fie în aceeași rețea Wi‑Fi, cu Unda deschisă pe această pagină.')
  act('Arată codul',()=>{invite().catch(()=>drop('Conexiunea nu a putut fi pregătită. Încearcă din nou.'))},box).className=box===panel?'primary':'';act('Scanează codul',()=>{trouble='';view='scan';redraw()},box)
  el('p','Pe un dispozitiv arăți codul, pe celălalt îl scanezi. Nu contează care trimite.',box)
  if(box===panel&&typeof cloud==='object'&&cloud)note('Cu același cont pe ambele dispozitive nu mai sunt necesare coduri.');return
 }
 if(view==='show'){title('Pasul 1 din 2');note('Pe celălalt dispozitiv: Meniu → Transfer → Scanează codul.');picture();act('Am scanat. Continuă',()=>{view='scan';redraw()}).className='primary';typed('Conectează');act('Renunță',()=>drop());return}
 if(view==='scan'){title(me?.code?'Pasul 2 din 2':'Pasul 1 din 2');if(me?.code)note('Scanează codul care a apărut acum pe celălalt dispozitiv.');scanner();typed('Conectează');act('Înapoi',()=>{camera(false);view=link?.code?'show':'start';redraw()});return}
 if(view==='answer'){title('Pasul 2 din 2');note('Arată acest cod dispozitivului „'+me.name+'”. Conectarea se face singură.');picture();typed('Conectează');act('Renunță',()=>drop());return}
 if(view==='wait'){title(me.name);note('Se conectează…');act('Renunță',()=>drop());return}
 title('Conectat cu '+me.name)
 if(view==='ask'){
  const x=me.incoming;el('p',(x.count?songs(x.count)+' · '+size(x.all):'Fără piese noi')+(x.lists?' · '+listsOf(x.lists):''),panel,'toneSay');act('Primește',()=>{view='move';redraw();stayAwake();send({t:'accept'})}).className='primary';act('Refuză',()=>{me.incoming=null;view='ready';send({t:'refuse'});redraw()});return
 }
 if(view==='move'){
  const p=el('progress','',panel);p.id='transferBar';p.max=1;p.ariaLabel='Progresul transferului';el('p','',panel,'toneSay').id='transferName';const c=el('p','',panel);c.id='transferCount';progress();note('Păstrează Unda deschisă pe ambele dispozitive. Muzica poate continua.')
  act('Oprește transferul',()=>{me.stopped=true;send({t:'cancel'});if(me.incoming){me.incoming=me.file=null;rest();view='ready';me.said='Transferul a fost oprit. Piesele primite sunt păstrate.';redraw()}else me.answer?.({t:'cancel'})});return
 }
 if(me.said)el('p',me.said,panel,'toneSay')
 const row=(name,kind)=>{const list=chosen(kind),need=lacking(me,list);if(!list.length)return;act(name+' · '+(need.length?songs(need.length)+', '+size(need.reduce((s,t)=>s+t.file.size,0)):'deja trimise'),()=>give(kind)).className=kind==='all'&&need.length?'primary':''}
 el('h3','Trimite',panel);row('Toată biblioteca','all');row('Favorite','like');row('Piesa curentă','one');for(const id of playlists())row(getData(id).name,id)
 if(!tracks.some(t=>t.file))note('Pe acest dispozitiv nu sunt piese importate. Trimite de pe celălalt dispozitiv.')
 note('Piesele care se află deja pe celălalt dispozitiv nu se trimit din nou.');act('Telecomandă',()=>show('Telecomandă')).className='accent';act('Deconectează',()=>drop())
}
window.transferKit={deviceName,heard:fromAccount,say:x=>{if(link?.ready&&link.channel.readyState==='open')send(x)},pack,unpack,use,get link(){return link},get view(){return view},drop}
})()
