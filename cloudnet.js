// Reading songs that stay in Dropbox or Google Drive. Used by the page and by the service
// worker, so the player asks for cloud/<library>/<song> as if it were a file of this site.
// The permissions are read-only. Tokens stay in the browser, apart for every library.
const undaNet=(()=>{
const TYPES=['dropbox','drive'],KEEP=3e7,ROOM=1e9,opened={}
const ask=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
const base=scope=>opened[scope]??=new Promise((ok,no)=>{const r=indexedDB.open('unda-cloud-'+scope,1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>{r.result.onversionchange=r.result.onclose=()=>{r.result.close();delete opened[scope]};ok(r.result)};r.onerror=()=>{delete opened[scope];no(r.error)}})
const run=async(scope,mode,job)=>ask(job((await base(scope)).transaction('kv',mode).objectStore('kv')))
const get=(scope,k)=>run(scope,'readonly',s=>s.get(k)),put=(scope,k,v)=>run(scope,'readwrite',s=>v===undefined?s.delete(k):s.put(v,k))
const all=async(scope,head)=>{const r=IDBKeyRange.bound(head,head+'\uffff'),k=await run(scope,'readonly',s=>s.getAllKeys(r)),v=await run(scope,'readonly',s=>s.getAll(r));return k.map((x,i)=>[x.slice(head.length),v[i]])}
const fail=why=>Object.assign(Error(why),{why})
// Another address only for tests on this computer.
const HOSTS={api:'https://api.dropboxapi.com',content:'https://content.dropboxapi.com',drive:'https://www.googleapis.com'}
const host=async(scope,name)=>/^(127\.0\.0\.1|localhost)$/.test(self.location.hostname)&&(await get(scope,'hosts').catch(()=>null))?.[name]||HOSTS[name]
const wait=ms=>new Promise(r=>setTimeout(r,ms))

async function relay(scope,job,body,at){
 let r;try{r=await fetch((await host(scope,'relay')||at)+'/'+job,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})}catch{throw fail('offline')}
 if(r.status===401)throw fail('login');if(!r.ok)throw fail('busy');return r.json()
}
const renewing={}
function token(scope,type,stale){
 return renewing[scope+type]??=(async()=>{
  const t=await get(scope,'token:'+type);if(!t)throw fail('login')
  if(t.access&&t.access!==stale&&t.until>Date.now()+60000)return t.access
  // Google Drive renews through Unda's small worker, which opens the sealed key.
  if(type==='drive'){if(!t.box)throw fail('login');const x=await relay(scope,'renew',{box:t.box},t.relay);await put(scope,'token:drive',{...t,access:x.access,until:Date.now()+(x.seconds||3600)*1000});return x.access}
  if(!t.refresh)throw fail('login')
  let r;try{r=await fetch(await host(scope,'api')+'/oauth2/token',{method:'POST',body:new URLSearchParams({grant_type:'refresh_token',refresh_token:t.refresh,client_id:t.client})})}catch{throw fail('offline')}
  if(r.status===400||r.status===401)throw fail('login');if(!r.ok)throw fail('busy')
  const x=await r.json();await put(scope,'token:'+type,{...t,access:x.access_token,until:Date.now()+(x.expires_in||14400)*1000});return x.access_token
 })().finally(()=>delete renewing[scope+type])
}
// One answered request, with a fresh token and patience for a busy service.
async function call(scope,type,make){
 let stale
 for(let i=0;;i++){
  const key=await token(scope,type,stale);let r
  try{const [url,o={}]=await make(key);r=await fetch(url,o)}catch(e){if(e.why)throw e;throw fail('offline')}
  if(r.ok)return r
  if(r.status===401&&!stale){stale=key;continue}
  if(r.status===401)throw fail('login')
  if((r.status===429||r.status>=500)&&i<3){await wait(Math.min(8000,(Number(r.headers.get('retry-after'))||2**i*.5)*1000));continue}
  if(r.status===403&&/rateLimit|quota/i.test(await r.clone().text().catch(()=>''))){if(i<3){await wait(2**i*1000);continue}throw fail('busy')}
  throw fail(r.status===404||r.status===409||r.status===403||r.status===410?'gone':r.status===429||r.status>=500?'busy':'gone')
 }
}
async function part(scope,f,range){
 const drive=await host(scope,'drive'),content=await host(scope,'content')
 return call(scope,f.type,key=>f.type==='drive'?[drive+'/drive/v3/files/'+encodeURIComponent(f.id)+'?alt=media&supportsAllDrives=true',{headers:{authorization:'Bearer '+key,...(range&&{range})}}]:[content+'/2/files/download',{method:'POST',headers:{authorization:'Bearer '+key,'dropbox-api-arg':JSON.stringify({path:f.id}),...(range&&{range})}}])
}

const store=scope=>caches.open('unda-cloud-'+scope),place=key=>new URL('cloud/'+key,'https://unda.invalid/').href
async function kept(scope,key){
 const r=await(await store(scope)).match(place(key));if(!r)return null
 const b=await r.blob(),f=await get(scope,'file:'+key);if(f?.size&&b.size!==f.size){await drop(scope,key);return null}
 return b
}
const drop=async(scope,key)=>{await(await store(scope)).delete(place(key));await put(scope,'used:'+key,undefined)}
// The songs heard last stay on the device, up to a limit; the oldest leave first.
async function keep(scope,key,f,body){
 await(await store(scope)).put(place(key),new Response(body,{headers:{'content-type':f.mime||'application/octet-stream'}}))
 const b=await kept(scope,key);if(!b)return null
 await put(scope,'used:'+key,{at:Date.now(),size:b.size});const used=(await all(scope,'used:')).sort((x,y)=>x[1].at-y[1].at);let sum=used.reduce((s,x)=>s+x[1].size,0)
 const most=await get(scope,'room')??ROOM;for(const [k,x] of used)if(sum>most&&k!==key){sum-=x.size;await drop(scope,k)}
 return b
}
async function whole(scope,key){
 const have=await kept(scope,key);if(have)return have
 const f=await get(scope,'file:'+key);if(!f)throw fail('gone')
 const r=await part(scope,f),b=await r.blob().catch(()=>{throw fail('offline')});if(f.size&&b.size!==f.size)throw fail('changed')
 return (f.size<=KEEP&&await get(scope,'keep')!==false&&await keep(scope,key,f,b).catch(()=>null))||new Blob([b],{type:f.mime||''})
}
const NAMES={login:401,offline:503,gone:404,busy:503,changed:409}
// The answer for the player, always in the part it asked for.
async function serve(scope,key,asked,told){
 try{
  const f=await get(scope,'file:'+key);if(!f)throw fail('gone')
  const have=await kept(scope,key),size=have?.size||f.size,m=/^bytes=(\d+)-(\d*)$/.exec(asked||''),from=m?+m[1]:0,to=m&&m[2]?Math.min(size-1,+m[2]):size-1,type=f.mime||'audio/mpeg'
  if(from>to)return new Response(null,{status:416,headers:{'content-range':'bytes */'+size}})
  const head={'content-type':type,'accept-ranges':'bytes','content-length':String(to-from+1),'cache-control':'no-store'},answer=body=>new Response(body,m?{status:206,headers:{...head,'content-range':'bytes '+from+'-'+to+'/'+size}}:{headers:head})
  if(have){put(scope,'used:'+key,{at:Date.now(),size}).catch(()=>{});return answer(have.slice(from,to+1,type))}
  const full=!from&&to===size-1
  if(full&&size<=KEEP&&await get(scope,'keep')!==false){
   const r=await part(scope,f),[one,two]=r.body.tee();told?.(keep(scope,key,f,two).then(b=>b&&key).catch(()=>null));return answer(one)
  }
  const r=await part(scope,f,full?undefined:'bytes='+from+'-'+to)
  if(r.status===200&&!full)return answer((await r.blob()).slice(from,to+1,type))
  return answer(r.body)
 }catch(e){return new Response(e.why||'busy',{status:NAMES[e.why]||503,headers:{'cache-control':'no-store'}})}
}
return {TYPES,get,put,all,host,token,relay,call,part,whole,kept,drop,serve,store,fail,KEEP}
})()
