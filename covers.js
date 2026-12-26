// Covers for songs without one, from the free archives MusicBrainz and Cover Art Archive.
// Only when asked: the names of the artist and the album leave the device, nothing else.
;(()=>{
const {panel,views,show,notify,el,act,title,note,meta,squareCover}=window.studioKit
const PAGE='Coperți lipsă',here=/^(127\.0\.0\.1|localhost)$/.test(location.hostname),HOST=()=>here&&window.undaTestCovers||{music:'https://musicbrainz.org',art:'https://coverartarchive.org'}
const plain=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim(),open=()=>window.studioPage===PAGE&&$('studio').open
let work=null,found=[],tried=new Set(),said=''
// Songs of the same album share one question. A long mix has no album.
function wanted(){
 const m=new Map();for(const t of tracks){const x=meta(t);if(t.id.startsWith('demo')||missing(t)||t.meta?.cover||albumInfo.get(t)?.art||!x.artist||x.duration>1200)continue;const by=x.album?'album':'song',name=x.album||x.name;if(!name)continue;const k=by+'|'+plain(x.artist)+'|'+plain(name);if(!m.has(k))m.set(k,{k,by,artist:x.artist,name,list:[]});m.get(k).list.push(t)}
 return [...m.values()].filter(x=>!tried.has(x.k))
}
let last=0
async function ask(url){
 // The archive allows one question a second.
 for(let i=0;i<4;i++){const rest=1100-(Date.now()-last);if(rest>0)await new Promise(r=>setTimeout(r,rest));last=Date.now();let r;try{r=await fetch(url)}catch{if(!navigator.onLine)throw Error('offline');await new Promise(r=>setTimeout(r,2500));continue}if(r.ok)return r.json();if(r.status===503||r.status===429){await new Promise(x=>setTimeout(x,2500*(i+1)));continue}return null}
 throw Error('busy')
}
const quote=s=>'"'+s.replace(/["\\]/g,' ').slice(0,150)+'"',alike=(a,b)=>{a=plain(a);b=plain(b);return !!a&&(a===b||a.length>4&&b.length>4&&(a.startsWith(b)||b.startsWith(a)))},who=x=>(x['artist-credit']||[]).map(c=>c.name||c.artist?.name).join(' ')
async function look(x){
 const url=x.by==='album'?'/ws/2/release-group?query='+encodeURIComponent('releasegroup:'+quote(x.name)+' AND artist:'+quote(x.artist)):'/ws/2/recording?query='+encodeURIComponent('recording:'+quote(x.name)+' AND artist:'+quote(x.artist))
 const d=await ask(HOST().music+url+'&limit=5&fmt=json');if(!d)return null
 const groups=x.by==='album'?(d['release-groups']||[]).filter(g=>alike(g.title,x.name)&&alike(who(g),x.artist)):(d.recordings||[]).filter(r=>alike(r.title,x.name)&&alike(who(r),x.artist)).flatMap(r=>(r.releases||[]).map(z=>z['release-group'])).filter(g=>g&&!(g['secondary-types']||[]).includes('Compilation'))
 for(const id of [...new Set(groups.map(g=>g.id))].slice(0,3)){if(!/^[\w-]{10,60}$/.test(id))continue;try{const r=await fetch(HOST().art+'/release-group/'+id+'/front-500');if(!r.ok)continue;const b=await r.blob();if(b.size>8e6)continue;return await squareCover(b,512)}catch{if(!navigator.onLine)throw Error('offline')}}
 return null
}
async function run(){
 const list=wanted(),mine=work={done:0,all:list.length};said='';show(PAGE)
 try{for(const x of list){if(work!==mine)return;const cover=await look(x);if(work!==mine)return;tried.add(x.k);mine.done++;if(cover)found.push({...x,cover,use:true});mine.draw?.()}}
 catch(e){said=e.message==='offline'?'Nu există conexiune la internet.':'Arhiva de coperți nu răspunde acum. Încearcă din nou peste câteva minute.'}
 if(work===mine)work=null;if(open())show(PAGE);else if(found.length)message('Coperți găsite: '+found.length+'.')
}
async function keep(){
 let n=0;try{for(const x of found.filter(x=>x.use))for(const t of x.list){if(!tracks.includes(t)||t.meta?.cover)continue;const next={...t,meta:{name:'',artist:'',album:'',genre:'',...t.meta,cover:x.cover}};await write(t.id,next);t.meta=next.meta;n++}found=[];said='Coperți adăugate la '+n+(n===1?' piesă.':' piese.')}catch{said='Spațiu insuficient pe acest dispozitiv.'}
 render();window.updateViews?.();show(PAGE)
}
views[PAGE]=()=>{
 const list=wanted();if(said)el('p',said,panel,'toneSay').setAttribute('role','status')
 if(work){const p=el('progress','',panel);p.id='transferBar';p.max=work.all||1;p.ariaLabel='Căutarea coperților';const line=el('p','',panel),mine=work;(mine.draw=()=>{p.value=mine.done;line.textContent='Se caută · '+mine.done+' din '+mine.all+' · găsite '+found.length})();note('Căutarea durează una-două secunde pentru fiecare album și continuă dacă închizi pagina.');act('Oprește căutarea',()=>{work=null;show(PAGE)})}
 else if(list.length){note('Unda caută în arhivele libere MusicBrainz și Cover Art Archive. Se trimit numai numele artistului și al albumului sau al piesei, niciodată fișierul.');act('Caută coperți · '+list.length+(list.length===1?' album':' albume'),run).className='primary'}
 else if(!found.length)note(tried.size?'Nu mai sunt coperți de căutat. Poți alege o imagine proprie din Detalii și copertă.':'Toate piesele cu artist cunoscut au copertă.')
 if(found.length&&!work){
  title('Coperți găsite');note('Atinge o copertă pentru a o exclude.');const box=el('div','',panel,'coverGrid')
  for(const x of found){const b=button(box,'',()=>{x.use=!x.use;b.setAttribute('aria-pressed',String(x.use));go.textContent=label();go.disabled=!found.some(x=>x.use)});b.setAttribute('aria-pressed',String(x.use));const i=new Image();i.src=x.cover;i.alt='';b.append(i);const s=document.createElement('span');s.className='title';s.innerHTML='<b></b><small></small>';s.querySelector('b').textContent=x.name;s.querySelector('small').textContent=x.artist;b.append(s)}
  const label=()=>'Salvează coperțile · '+found.filter(x=>x.use).length,go=act(label(),keep);go.className='primary'
 }
}
window.archive={ask,quote,alike,who,plain,host:HOST}
window.coverKit={wanted,reset(){tried.clear();found=[];said=''}}
})()
