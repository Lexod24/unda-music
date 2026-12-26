// The devices of one account find each other by themselves, without codes. Each open Unda has
// one small document in the account, with its latest messages; the others read it. Nothing is
// written before somebody opens Remote control or Transfer.
;(()=>{
const FRESH=20000,PAUSE=350,DAY=864e5,ALONE=/^(r-state|r-cover|r-hi|who|here)$/
// The same after a reload or an update, so that a remote control goes on; new in a new window.
const me=(()=>{let id='';try{if(performance.getEntriesByType('navigation')[0]?.type==='reload')id=sessionStorage.undaDevice||'';if(!/^[a-f0-9-]{36}$/.test(id))id=crypto.randomUUID();sessionStorage.undaDevice=id}catch{id=id||crypto.randomUUID()}return id})(),mine='p_device-'+me,seen=new Map(),late=new Map(),others=new Map()
let on=false,first=true,log=[],n=Date.now(),spoke=false,changed=0,last=0,timer=null,round=0,looking=null
const clean=(s,k)=>typeof s==='string'?s.replace(/[\u0000-\u001f<>&"]/g,' ').trim().slice(0,k):''
function flush(){
 timer=null;spoke=true;last=Date.now();log=log.filter(x=>last-x.at<FRESH);changed=Math.max(last,changed+1)
 let payload;while((payload=JSON.stringify({name:window.transferKit.deviceName,log})).length>140000&&log.length)log.shift()
 cloud.tell(mine,{changed,payload}).catch(()=>{})
}
function say(to,m){
 if(!on)return
 // Of a state, a picture or a slider only the latest counts.
 log=log.filter(x=>!(x.to===to&&x.m.t===m.t&&(ALONE.test(m.t)||m.t==='r-do'&&x.m.do===m.do&&/^(volume|seek)$/.test(m.do))))
 log.push({n:++n,to,at:Date.now(),m});timer??=setTimeout(flush,Math.max(0,PAUSE-(Date.now()-last)))
}
function device(id,name){let d=others.get(id);if(!d)others.set(id,d={id,name:'',song:'',paused:true,round:-1,say:m=>say(id,m)});d.name=clean(name,40)||'alt dispozitiv';return d}
function hear(entries,cached){
 for(const [key,r] of entries){
  const id=key.slice(9);if(id===me)continue
  if(first&&!cached&&Date.now()-r.changed>DAY){cloud.forget(key).catch(()=>{});continue}
  let x;try{x=JSON.parse(r.payload)}catch{continue}
  if(!Array.isArray(x?.log))continue
  const from=seen.get(id)||0,news=x.log.filter(l=>Number.isSafeInteger(l?.n)&&l.n>from&&Number.isFinite(l.at)&&typeof l.m?.t==='string');if(!news.length)continue
  seen.set(id,Math.max(...news.map(l=>l.n)));if(first)continue
  for(const l of news){
   if(l.to!==me&&!(l.to==='*'&&/^(who|bye)$/.test(l.m.t)))continue
   // Clocks differ between devices; what counts is how much later than usual it came.
   const took=Date.now()-l.at,usual=Math.min(took,late.get(id)??1/0);late.set(id,usual);if(took-usual>15000)continue
   got(device(id,x.name),l.m)
  }
 }
 if(!cached)first=false
}
function got(d,m){
 if(m.t==='who'){const t=current;d.say({t:'here',song:t?window.studioKit.meta(t).name.slice(0,160):'',paused:$('play').ariaLabel!=='Pauză'})}
 else if(m.t==='here'){d.song=clean(m.song,160);d.paused=!!m.paused;d.round=round;changedList()}
 else if(m.t==='bye'){d.round=-1;changedList();window.remoteKit?.heard({t:'r-end'},d)}
 else if(m.t.startsWith('r-'))window.remoteKit?.heard(m,d)
 else if(m.t.startsWith('t-'))window.transferKit?.heard(m,d)
}
const changedList=()=>document.dispatchEvent(new Event('unda-devices'))
// Ask who is there while a page that needs it is open; a device that no longer answers is left out.
function look(){
 if(!on||looking)return
 let times=0;const ask=()=>{if(times++>11||!window.myDevices.wanted()){clearInterval(looking);looking=null;changedList();return}round++;say('*',{t:'who'});changedList()}
 looking=setInterval(ask,5000);ask()
}
window.deviceList=choose=>{
 const {panel,el,title,note,act}=window.studioKit,page=window.studioPage;title('Dispozitivele tale')
 const box=el('div','',panel);box.id='deviceList';box.setAttribute('role','status');let from=round,key='';look()
 const draw=()=>{
  if(!box.isConnected)return document.removeEventListener('unda-devices',draw)
  const list=window.myDevices.list(),now=JSON.stringify([list.map(d=>[d.id,d.name,d.song,d.paused]),round-from>1,!!looking]);if(now===key)return;key=now
  const focus=document.activeElement?.dataset?.id;box.replaceChildren()
  for(const d of list){const b=button(box,'',()=>choose(d),'farRow deviceRow');b.dataset.id=d.id;el('b',d.name,b);el('small',d.song?(d.paused?'Pe pauză: ':'Se redă: ')+d.song:'Pregătit',b);if(focus===d.id)b.focus()}
  if(!list.length){if(round-from<2&&looking)el('p','Se caută…',box);else{el('p','Niciun alt dispozitiv găsit. Deschide Unda pe celălalt dispozitiv, actualizată, și conectează-te cu același cont:',box);el('b',cloud.user?.email||cloud.user?.displayName||'',box);if(!looking)act('Caută din nou',()=>window.showStudio(page),box)}}
 }
 document.addEventListener('unda-devices',draw);draw()
}
window.startDevices=()=>{if(!cloud?.hear||on)return;on=true;cloud.hear(hear);if(window.myDevices.wanted())look()}
window.addEventListener('pagehide',()=>{if(spoke){say('*',{t:'bye'});clearTimeout(timer);flush()}})
window.myDevices={get on(){return on},get searching(){return !!looking},get rounds(){return round},look,wanted:()=>$('studio').open&&/^(Telecomandă|Transfer între dispozitive)$/.test(window.studioPage)&&!document.hidden,
 list:()=>[...others.values()].filter(d=>d.round>=0&&d.round>=round-2)}
document.addEventListener('visibilitychange',()=>{if(window.myDevices.wanted())look()})
})()
