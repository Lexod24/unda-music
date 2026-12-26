// Album, year and genre for songs that lack them, from the free archive MusicBrainz. Only when
// asked; only the artist and the title leave the device. What is already written stays.
;(()=>{
const {panel,views,show,el,act,title,note,meta}=window.studioKit,{ask,quote,alike,who,plain,host}=window.archive
const PAGE='Detalii lipsă',FILL=['album','year','genre'],open=()=>window.studioPage===PAGE&&$('studio').open
const STYLES=['rock','pop','jazz','blues','classical','hip hop','electronic','house','techno','trance','metal','heavy metal','folk','country','reggae','soul','funk','disco','latin','r&b','ambient','punk','punk rock','hard rock','indie rock','alternative rock','pop rock','dance','drum and bass','dubstep','gospel','soundtrack','world','swing','new age','synthpop','trap','reggaeton','rap']
const amount=n=>n+(n===1?' piesă':n%100>0&&n%100<20?' piese':' de piese'),label={album:'Album',year:'An',genre:'Gen'}
let work=null,found=[],only=null,said='';const tried=new Set()
// The same song twice is one question. A long mix is not a song from an album.
function wanted(list=tracks){
 const m=new Map();for(const t of list){const x=meta(t);if(t.id.startsWith('demo')||missing(t)||fileOf(t)&&!albumInfo.has(t)||!x.artist||!x.name||x.duration>1200||FILL.every(k=>x[k]))continue;const k=plain(x.artist)+'|'+plain(x.name);if(k.startsWith('|')||k.endsWith('|')||tried.has(k))continue;if(!m.has(k))m.set(k,{k,artist:x.artist,name:x.name,album:x.album,duration:x.duration,list:[]});m.get(k).list.push(t)}
 return [...m.values()]
}
const RANK={Album:0,EP:1,Single:2},year=d=>/^[12]\d{3}/.test(d||'')?d.slice(0,4):''
function choose(d,x){
 const near=r=>!x.duration||!r.length||Math.abs(r.length/1000-x.duration)<=10
 const all=(d.recordings||[]).filter(r=>alike(r.title,x.name)&&alike(who(r),x.artist)&&near(r));if(!all.length)return null
 const from=all.flatMap(r=>(r.releases||[]).map(z=>({name:z['release-group']?.title||z.title,type:z['release-group']?.['primary-type'],other:z['release-group']?.['secondary-types']||[],date:z.date||'',status:z.status}))).filter(z=>typeof z.name==='string'&&!z.other.length&&(!z.status||z.status==='Official')&&z.type in RANK&&(!x.album||alike(z.name,x.album)))
 from.sort((a,b)=>RANK[a.type]-RANK[b.type]||(a.date||'9').localeCompare(b.date||'9'));const best=from[0],out={}
 if(best&&best.type!=='Single')out.album=best.name.slice(0,180)
 const first=[...(x.album?[]:all.map(r=>r['first-release-date'])),...from.filter(z=>z.name===best.name).map(z=>z.date)].map(year).filter(Boolean).sort()[0];if(first)out.year=first
 const tags=all.flatMap(r=>r.tags||[]).filter(t=>STYLES.includes(String(t.name).toLowerCase())&&t.count>0).sort((a,b)=>b.count-a.count);if(tags[0])out.genre=tags[0].name.toLowerCase().replace(/(^|[ &])\p{L}/gu,c=>c.toUpperCase())
 return Object.keys(out).length?out:null
}
async function run(){
 const list=wanted(only||tracks),mine=work={done:0,all:list.length};said='';show(PAGE)
 try{for(const x of list){if(work!==mine)return;const d=await ask(host().music+'/ws/2/recording?query='+encodeURIComponent('recording:'+quote(x.name)+' AND artist:'+quote(x.artist))+'&limit=10&fmt=json');if(work!==mine)return;tried.add(x.k);mine.done++;const got=d&&choose(d,x);if(got&&x.list.some(t=>FILL.some(k=>got[k]&&!meta(t)[k])))found.push({...x,got,use:true});mine.draw?.()}}
 catch(e){said=e.message==='offline'?'Nu există conexiune la internet.':'Arhiva nu răspunde acum. Încearcă din nou peste câteva minute.'}
 if(work===mine)work=null;if(open())show(PAGE);else if(found.length)message('Detalii găsite pentru '+amount(found.reduce((n,x)=>n+x.list.length,0))+'.')
}
async function keep(){
 const changes=[];for(const x of found.filter(x=>x.use))for(const t of x.list){if(!tracks.includes(t))continue;const now=meta(t),part=Object.fromEntries(FILL.filter(k=>x.got[k]&&!now[k]).map(k=>[k,x.got[k]]));if(Object.keys(part).length)changes.push([t,part])}
 try{const n=await window.changeDetails(changes,n=>'Detalii adăugate la '+amount(n));found=[];said='Detalii adăugate la '+amount(n)+'.'}catch{said='Spațiu insuficient. Nicio piesă nu a fost schimbată.'}
 show(PAGE)
}
views[PAGE]=()=>{
 only=only?.filter(t=>tracks.includes(t));if(!only?.length)only=null
 const list=wanted(only||tracks),n=list.reduce((s,x)=>s+x.list.length,0);if(said)el('p',said,panel,'toneSay').setAttribute('role','status')
 if(work){const p=el('progress','',panel);p.id='transferBar';p.max=work.all||1;p.ariaLabel='Căutarea detaliilor';const line=el('p','',panel),mine=work;(mine.draw=()=>{p.value=mine.done;line.textContent='Se caută · '+mine.done+' din '+mine.all+' · găsite '+found.length})();note('Căutarea durează o secundă-două pentru fiecare piesă și continuă dacă închizi pagina.');act('Oprește căutarea',()=>{work=null;show(PAGE)})}
 else if(n){note('Unda caută albumul, anul și genul în arhiva liberă MusicBrainz. Se trimit numai artistul și titlul, niciodată fișierul. Ce ai completat deja nu se schimbă.');act('Caută detalii · '+amount(n),run).className='primary';if(only)act('Caută pentru toată biblioteca',()=>{only=null;show(PAGE)})}
 else if(!found.length){note(tried.size?'Nu mai sunt detalii de căutat. Le poți completa și manual, din meniul piesei.':'Toate piesele cu artist cunoscut au album, an și gen.');if(only)act('Caută pentru toată biblioteca',()=>{only=null;show(PAGE)})}
 if(found.length&&!work){
  title('Detalii găsite');note('Atinge o piesă pentru a o exclude. Nimic nu se schimbă până la salvare.');const box=el('div','',panel,'detailList')
  const text=()=>'Salvează detaliile · '+found.filter(x=>x.use).length
  for(const x of found.slice(0,200)){const b=button(box,'',()=>{x.use=!x.use;b.setAttribute('aria-pressed',String(x.use));go.textContent=text();go.disabled=!found.some(x=>x.use)});b.setAttribute('aria-pressed',String(x.use));b.innerHTML='<span class=title><b></b><small></small></span><span class=got></span>';b.querySelector('b').textContent=x.name;b.querySelector('small').textContent=x.artist;const now=x.list.map(meta);for(const k of FILL)if(x.got[k]&&now.some(m=>!m[k])){const s=document.createElement('span');s.innerHTML='<i></i> <em></em>';s.querySelector('i').textContent=label[k];s.querySelector('em').textContent=x.got[k];b.querySelector('.got').append(s)}}
  if(found.length>200)note('Se salvează și celelalte '+(found.length-200)+', care nu încap aici.')
  const go=act(text(),keep);go.className='primary';go.disabled=!found.some(x=>x.use)
 }
}
window.detailKit={wanted,choose,open(list){only=list;said='';show(PAGE)},reset(){tried.clear();found=[];only=null;said=''}}
})()
