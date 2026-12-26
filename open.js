// Music by independent artists, from the open network Audius. Nothing is sent before the
// person searches; only the words searched for leave the device. Songs stay online: the
// library keeps where they are, never the file.
;(()=>{
const {panel,views,show,close,notify,el,act,title,note,meta}=window.studioKit
const PAGE='Caută melodii',HOST='https://api.audius.co',MORE=20
const pageOpen=()=>$('studio').open&&window.studioPage===PAGE,words=(s,n)=>typeof s==='string'?s.replace(/\s+/g,' ').trim().slice(0,n):''
// --- What is kept about a song. Checked the same whether it comes from the network, from
// the account or from a backup made by somebody else.
window.openOf=x=>{
 if(!x||typeof x.id!=='string'||!/^[A-Za-z0-9]{1,24}$/.test(x.id)||!words(x.title,200))return null
 const o={id:x.id,title:words(x.title,200),artist:words(x.artist,200)}
 if(words(x.genre,60))o.genre=words(x.genre,60)
 if(/^[12]\d{3}$/.test(x.year))o.year=String(x.year)
 if(Number.isFinite(x.duration)&&x.duration>0)o.duration=Math.round(x.duration)
 if(typeof x.art==='string'&&/^https:\/\/[^\s"'<>\\]{4,300}$/.test(x.art))o.art=x.art
 if(typeof x.page==='string'&&/^\/[\w%.~-]{1,80}\/[\w%.~-]{1,220}$/.test(x.page))o.page=x.page
 return o
}
window.placeOpen=(t,x)=>{const o=window.openOf(x);if(!o){delete t.open;return}t.open=o;t.src=HOST+'/v1/tracks/'+o.id+'/stream?app_name=unda';t.source='Audius';if(o.duration)t.duration??=o.duration}
window.openPage=t=>{if(t.open?.page)window.open('https://audius.co'+t.open.page,'_blank','noopener')}
const fresh=o=>{const t={id:'audius:'+o.id,key:crypto.randomUUID(),name:(o.artist?o.artist+' - ':'')+o.title,art:o.id.charCodeAt(0)%4,date:Date.now()};window.placeOpen(t,o);return t}
const mine=id=>tracks.find(t=>t.open?.id===id)
window.keepOpen=t=>{
 if(tracks.includes(t))return t;const old=mine(t.open.id);if(old)return old
 t.date=Date.now();tracks.unshift(t);save(t);publishTrack(t);render();window.updateViews?.();return t
}
// Some places of the network do not allow the sound to be worked on: then it plays as it is.
let missed=0;eachPlayer(p=>p.addEventListener('playing',()=>{if(p===a)missed=0}))
window.openError=t=>{
 if(!t?.open)return false
 if(!navigator.onLine){message('Fără internet. Piesele de pe Audius se aud numai online.');return true}
 if(plainOnly.has(t)){
  // Withdrawn by its artist: the music goes on, unless nothing answers any more.
  const next=queue.slice(queue.indexOf(t)+1).find(x=>!missing(x));if(next&&++missed<4)select(next)
  message('„'+meta(t).name+'” nu mai este disponibilă pe Audius.');return true
 }
 plainOnly.add(t);const at=a.currentTime;message('');select(t,true,at);return true
}
// --- Searching
let asked='',found=[],busy=null,end=true,said='',kind='';const seen=new Map()
const usable=x=>x&&x.is_streamable!==false&&x.is_available!==false&&!x.is_stream_gated&&x.access?.stream!==false&&!x.is_unlisted&&!x.is_delete&&!x.user?.is_deactivated
const read=x=>window.openOf({id:x.id,title:x.title,artist:x.user?.name||x.user?.handle,genre:x.genre,year:String(x.release_date||'').slice(0,4),duration:x.duration,art:x.artwork?.['480x480']||x.artwork?.['150x150'],page:x.permalink})
async function ask(more=false){
 busy?.abort();const mineNow=busy=new AbortController(),from=more?found.length?found.from:0:0;if(!more){found=[];found.from=0;end=true}said='';redraw()
 const q=new URLSearchParams({...(kind==='search'?{query:asked}:{}),limit:MORE,offset:from,app_name:'unda'}),late=setTimeout(()=>mineNow.abort('late'),15000)
 try{
  const r=await fetch(HOST+'/v1/tracks/'+(kind==='search'?'search':'trending')+'?'+q,{signal:mineNow.signal});if(!r.ok)throw Error(r.status===429||r.status>=500?'busy':'odd')
  const d=(await r.json()).data;if(busy!==mineNow)return;const all=Array.isArray(d)?d:[],have=new Set(found.map(t=>t.open.id))
  for(const x of all)if(usable(x)){const o=read(x);if(o&&!have.has(o.id)){have.add(o.id);const t=mine(o.id)||seen.get(o.id)||fresh(o);seen.set(o.id,t);found.push(t)}}
  found.from=from+MORE;end=all.length<MORE||found.from>=100;if(!found.length)said='Nu am găsit piese pentru „'+asked+'”. Încearcă numele artistului sau mai puține cuvinte.'
 }catch(e){if(busy!==mineNow)return;said=!navigator.onLine?'Fără internet. Poți asculta în continuare piesele de pe acest dispozitiv.':'Audius nu răspunde acum. Încearcă din nou peste câteva minute.'}
 clearTimeout(late);if(busy===mineNow)busy=null;redraw()
}
function redraw(){if(pageOpen()){const top=$('studio').scrollTop,typed=$('openWords')?.value,at=document.activeElement===$('openWords');draw(typed);if(at)$('openWords').focus({preventScroll:true});$('studio').scrollTop=top}}
window.findMusic=text=>{text=words(text,120);show(PAGE);if(!text)return;asked=text;kind='search';$('openWords').value=text;ask()}
function play(t){
 if(window.castPlayer)return notify('Oprește Google Cast pentru a reda această listă.')
 if(t===current)return a.paused?resume():a.pause()
 queue=found.slice();resetShuffle();select(t);draw($('openWords')?.value)
}
function row(box,t,own){
 const r=el('div','',box,'foundRow'),b=button(r,'',()=>own?(queue=own.slice(),resetShuffle(),select(t),draw($('openWords')?.value)):play(t),'pick'+(t===current?' playing':''));b.innerHTML='<img alt=""><span class=title><b></b><small></small></span><time hidden></time>';paintTrack(t,b)
 const m=meta(t);b.querySelector('small').textContent=[m.artist,m.duration&&fmt(m.duration)].filter(Boolean).join(' · ');b.ariaLabel=(t===current&&!a.paused?'Pauză':'Redă')+': '+m.name+(m.artist?', '+m.artist:'')
 if(own)return
 const inside=tracks.includes(t),k=button(r,inside?'✓':'+',()=>{if(tracks.includes(t))return notify('Piesa este deja în bibliotecă.');window.keepOpen(t);notify('Adăugată în bibliotecă.');k.textContent='✓';k.ariaLabel='În bibliotecă: '+m.name});k.ariaLabel=(inside?'În bibliotecă: ':'Adaugă în bibliotecă: ')+m.name
}
function draw(typed=asked){
 panel.replaceChildren()
 const form=el('form','',panel,'openForm'),i=el('input','',form);i.id='openWords';i.type='search';i.maxLength=120;i.value=typed||'';i.placeholder='Titlu, artist sau gen';i.ariaLabel='Ce muzică vrei să cauți?';i.enterKeyHint='search';const go=el('button','Caută',form,'primary');go.type='submit'
 form.onsubmit=e=>{e.preventDefault();const w=words(i.value,120);if(!w)return i.focus();asked=w;kind='search';i.blur();ask()}
 if(kind==='search'){const own=fits();if(own.length){title('În biblioteca ta');const box=el('div','',panel);for(const t of own.slice(0,5))row(box,t,own)}}
 if(kind&&(found.length||busy||said)){title(kind==='search'?'Pe Audius':'Ascultate acum pe Audius');const box=el('div','',panel);for(const t of found)row(box,t)}
 if(busy)el('p','Se caută…',panel,'toneSay').setAttribute('role','status');else if(said)el('p',said,panel,'toneSay').setAttribute('role','status')
 if(!busy&&found.length&&!end)act('Mai multe rezultate',()=>ask(true)).className='accent'
 if(!kind||!found.length&&!busy)act('Ce se ascultă acum',()=>{kind='trending';asked='';ask()}).className=kind?'':'accent'
 note(kind&&found.length?'Muzica este publicată de artiști pe Audius și se redă numai online.':'Audius este o rețea deschisă, unde artiști independenți își publică muzica gratuit. Piesele foarte cunoscute lipsesc de obicei. Se trimit numai cuvintele căutate.')
}
const plain=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),fits=()=>{const w=plain(asked).split(/\s+/).filter(Boolean);return tracks.filter(t=>!t.open&&!missing(t)&&w.every(x=>{const m=meta(t);return plain([m.name,m.artist,m.album,t.name].join(' ')).includes(x)}))}
views[PAGE]=()=>draw()
for(const n of ['playing','pause'])eachPlayer(p=>p.addEventListener(n,()=>{if(p===a&&pageOpen())redraw()}))
window.openKit={get found(){return found}}
})()
