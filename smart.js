// What Unda hears in the songs of this device: mixes from a wish, similar songs, and a
// tone correction for each song. Everything is computed here; nothing leaves the device.
;(()=>{
const {cfg,choice,panel,views,show,close,notify,el,act,title,note,check,meta,stat,persist,newList}=window.studioKit
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const local=t=>!!t&&(!!fileOf(t)||t.id.startsWith('demo')),pageOpen=name=>$('studio').open&&window.studioPage===name

// --- Listening: about a minute of each song, once.
const heard=new WeakMap(),failed=new WeakSet()
let worker,job=0,scan=null,ranks=null
window.soundOf=t=>heard.get(t)
window.forgetSound=t=>{heard.delete(t);ranks=null;tagCache('readwrite',s=>s.delete('f1_'+keyOf(t))).catch(()=>{})}
const mark=t=>t.file?stamp(t.file):t.id
const asked=new WeakSet()
let recalling
async function recall(){
 if(recalling)await recalling
 const need=tracks.filter(t=>local(t)&&!heard.has(t)&&!asked.has(t));if(!need.length)return
 for(const t of need)asked.add(t)
 await(recalling=(async()=>{
 // All saved results in one reading: a library may have thousands of songs.
 try{
  const range=IDBKeyRange.bound('f1_','f1_\uffff'),keys=await tagCache('readonly',s=>s.getAllKeys(range)),values=await tagCache('readonly',s=>s.getAll(range)),all=new Map(values.length===keys.length?keys.map((k,i)=>[k,values[i]]):[])
  for(const t of need){const x=all.get('f1_'+keyOf(t));if(heard.has(t)||x?.id!==mark(t))continue;if(x.result){heard.set(t,x.result);ranks=null}else if(x.no===2)failed.add(t)}
 }catch{}
 })())
 recalling=null;redraw()
}
const decode=async b=>{const x=await new OfflineAudioContext(1,1,8000).decodeAudioData(b),y=x.getChannelData(0).slice();if(x.numberOfChannels>1){const z=x.getChannelData(1);for(let i=0;i<y.length;i++)y[i]=(y[i]+z[i])/2}return y}
const LONG=1200
async function stretches(t){
 const file=fileOf(t)||await(await fetch(t.src)).blob(),want=25,length=meta(t).duration||0
 // Long, or of unknown length: three places are enough, and the whole is never opened.
 if(!length||length>100){
  const cut=await window.openPieces(file,{seconds:want,length}).catch(()=>null)
  if(cut?.count>3){
   const out=[];for(const at of [.2,.5,.8])try{const x=await cut.get(Math.min(cut.count-1,Math.floor(cut.count*at)));if(x)out.push(await decode(x.buffer))}catch{}
   if(out.length)return {parts:out,seconds:length?0:Math.round(cut.seconds||0)}
  }
 }
 if(length>LONG||file.size>1.5e8)throw Error('size')
 const x=await decode(await file.arrayBuffer()),n=8000*want
 return {seconds:Math.round(x.length/8000),parts:x.length<n*3?[x]:[.2,.5,.8].map(at=>x.slice(Math.floor((x.length-n)*at),Math.floor((x.length-n)*at)+n))}
}
// Silence, very short sounds and very long files are not tried again at every start.
const refuse=t=>{failed.add(t);tagCache('readwrite',s=>s.put({id:mark(t),no:2},'f1_'+keyOf(t))).catch(()=>{})}
async function listen(t){
 if(heard.has(t))return heard.get(t)
 let took;try{took=await stretches(t)}catch(e){if(e.message==='size')refuse(t);throw e}
 worker??=new Worker('listen.js')
 const {parts,seconds}=took,id=++job,now=worker;worker.postMessage({cmd:'start'});for(const data of parts)worker.postMessage({cmd:'add',data},[data.buffer])
 const result=await new Promise((ok,no)=>{const stop=()=>{now.removeEventListener('message',done);now.removeEventListener('error',broken)},done=({data})=>{if(data.id===id){stop();ok(data.result)}},broken=e=>{stop();if(worker===now)worker=null;no(e)};now.addEventListener('message',done);now.addEventListener('error',broken);now.postMessage({cmd:'end',id})})
 if(!result){refuse(t);throw Error('silent')}
 if(seconds)result.seconds=seconds
 heard.set(t,result);ranks=null;tagCache('readwrite',s=>s.put({id:mark(t),result},'f1_'+keyOf(t))).catch(()=>{})
 return result
}
const open=()=>tracks.filter(t=>local(t)&&!heard.has(t)&&!failed.has(t))
async function scanAll(){
 if(scan)return
 await recall();if(scan||!open().length)return redraw()
 const mine=scan={done:0,all:open().length};redraw()
 for(let t;scan===mine&&(t=open()[0]);){
  while(document.hidden)await new Promise(r=>document.addEventListener('visibilitychange',r,{once:true}))
  try{await listen(t)}catch{failed.add(t)}
  mine.done++;const o=$('scanState');if(o)o.textContent=scanText()
  await new Promise(r=>setTimeout(r,30))
 }
 if(scan===mine)scan=null;redraw()
}
const scanText=()=>'Se analizează · '+Math.min(scan.done+1,Math.max(scan.all,scan.done+open().length))+' din '+Math.max(scan.all,scan.done+open().length)
function redraw(){for(const p of ['Mixul meu','Piese asemănătoare'])if(pageOpen(p)&&!panel.contains(document.activeElement?.matches('input[type=text],input:not([type])')?document.activeElement:null))show(p)}
// Shown on every page that needs the analysis.
function scanBox(){
 const rest=open().length,known=tracks.filter(t=>heard.has(t)).length,not=tracks.filter(t=>failed.has(t)&&!heard.has(t)).length
 recall()
 if(scan){el('p',scanText(),panel).id='scanState';note('Poți asculta muzică în acest timp. Păstrează Unda deschisă.');act('Oprește analiza',()=>{scan=null;redraw()});return}
 if(rest){note(known?'Analizate: '+known+'. Mai sunt '+rest+(rest===1?' piesă.':' piese.'):'Mai întâi, Unda ascultă câte un minut din fiecare piesă. Se face o singură dată, pe acest dispozitiv.');act((known?'Continuă analiza':'Analizează biblioteca')+' · '+rest+(rest===1?' piesă':' piese'),scanAll).className=known?'':'primary'}
 if(not)note(not===1?'O piesă nu a putut fi analizată: este prea scurtă, prea lungă sau fișierul are o problemă.':not+' piese nu au putut fi analizate: sunt prea scurte, prea lungi sau fișierele au o problemă.')
}

// --- Place of a song within this library: 0 is the calmest, 1 the most energetic.
function rank(t){
 const s=heard.get(t);if(!s)return null
 if(!ranks){
  const list=tracks.map(x=>heard.get(x)).filter(Boolean),e=list.map(x=>x.energy).sort((a,b)=>a-b),n=list[0]?.vector.length||0
  const middle=Array.from({length:n},(_,i)=>list.reduce((a,x)=>a+x.vector[i],0)/list.length),wide=middle.map((m,i)=>Math.sqrt(list.reduce((a,x)=>a+(x.vector[i]-m)**2,0)/list.length))
  ranks={e,wide,of:new Map()}
 }
 if(ranks.of.has(t))return ranks.of.get(t)
 const {e}=ranks,first=v=>{let a=0,b=e.length;while(a<b){const c=a+b>>1;if(e[c]<v)a=c+1;else b=c}return a},from=first(s.energy),to=first(s.energy+1e-9),place=(from+to)/2/e.length,fixed=1/(1+Math.exp(-s.energy*1.6)),trust=Math.min(1,e.length/24)
 const value=place*trust+fixed*(1-trust);ranks.of.set(t,value);return value
}
window.energyRank=rank
function distance(a,b){
 const x=heard.get(a),y=heard.get(b);rank(a);const w=ranks.wide;let d=0
 for(let i=0;i<x.vector.length;i++)d+=((x.vector[i]-y.vector[i])/(.6+.4*w[i]*2))**2
 const steps=Math.abs(Math.log2(x.tempo/y.tempo)),pace=Math.min(steps,Math.abs(steps-1))
 return Math.sqrt(d)+pace*1.2+Math.abs(rank(a)-rank(b))*.8
}
const similar=(t,most=25)=>tracks.filter(x=>x!==t&&heard.has(x)&&!missing(x)&&(meta(x).duration||0)<1200).map(x=>[distance(t,x),x]).sort((a,b)=>a[0]-b[0]).slice(0,most).map(x=>x[1])

// --- A wish in plain words, Romanian or English.
const MOODS=[
 [/^(linist|calm|relax|chill|somn|adorm|lent|usoar|usor|odihn|medita|sleep|slow|soft|domol|bland)/,{energy:.14,name:'liniștit'}],
 [/^(seara|noapte|night|evening|citit|lectur|ploai)/,{energy:.26,name:'de seară'}],
 [/^(concentr|focus|invat|lucru|munca|birou|study|work$)/,{energy:.38,name:'pentru concentrare'}],
 [/^(trist|melanc|nostalg|sad$|dor$)/,{energy:.25,major:-1,name:'melancolic'}],
 [/^(romantic|dragost|iubi|love)/,{energy:.3,name:'romantic'}],
 [/^(drum|masin|condus|sofat|drive|driving|calator|road)/,{energy:.58,name:'pentru drum'}],
 [/^(vesel|fericit|bucur|pozitiv|optimist|happy)/,{energy:.66,major:1,name:'vesel'}],
 [/^(energ|sport|sala$|alerg|fitness|antren|gym|workout|petrec|party|dans|dance|club|motiv|rapid|trezi|intens|tare$|puternic|run)/,{energy:.88,name:'energic'}]]
const NUMBERS={un:1,una:1,o:1,doua:2,doi:2,trei:3,patru:4,cinci:5,zece:10,douazeci:20,treizeci:30}
function understand(text){
 const s=' '+fold(text).replace(/(\d)[,.](\d)/g,'$1#$2').replace(/[^\p{L}\p{N}#\s-]/gu,' ').replace(/#/g,'.').replace(/\s+/g,' ')+' ',wish={said:[]},say=x=>{if(!wish.said.includes(x))wish.said.push(x)}
 const number=x=>NUMBERS[x]??Number(String(x).replace(',','.')),N='(\\d+(?:[.,]\\d+)?|'+Object.keys(NUMBERS).join('|')+')'
 let m,rest=s
 const take=re=>{m=rest.match(re);if(m)rest=rest.replace(m[0],' ');return m}
 if(take(/ (?:o )?jumatate de ora /))wish.minutes=30
 else if(take(new RegExp(' '+N+' (?:de )?(?:ore|ora|h|hours?)(?: si jumatate)? ')))wish.minutes=number(m[1])*60+(/jumatate/.test(m[0])?30:0)
 if(take(new RegExp(' '+N+' ?(?:de )?(?:minute|minut|min) ')))wish.minutes=(wish.minutes||0)+number(m[1])
 if(take(/ (\d{2,3}) ?bpm /))wish.tempo=number(m[1])
 if(take(new RegExp(' '+N+' (?:de )?(?:piese|melodii|cantece|songs?|tracks?) ')))wish.count=Math.max(1,Math.min(200,Math.round(number(m[1]))))
 if(wish.minutes)wish.minutes=Math.max(5,Math.min(720,Math.round(wish.minutes)))
 // Artists, albums and genres that this library knows, longest names first.
 const names=new Map();for(const t of tracks){const x=meta(t);for(const [k,v] of [['artist',x.artist],['album',x.album],['genre',x.genre]])for(const one of k==='genre'?String(v||'').split(/[,;/]/):[v]){const f=fold(one).replace(/[^\p{L}\p{N}\s-]/gu,' ').replace(/\s+/g,' ').trim();if(f.length>2&&!names.has(f))names.set(f,[k,one.trim()])}}
 for(const f of [...names.keys()].sort((a,b)=>b.length-a.length))if(rest.includes(' '+f+' ')){const no=rest.match(new RegExp(' (?:fara|nu|without|no) '+f.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+' ')),[k,v]=names.get(f);(no?wish.not??=[]:wish.tags??=[]).push([k,fold(v)]);say((no?'fără ':'')+v);rest=rest.replace(' '+f+' ',' ')}
 const words=rest.trim().split(/[\s,.]+/),levels=[]
 words.forEach((w,i)=>{
  for(const [re,mood] of MOODS)if(re.test(w)){const before=words.slice(Math.max(0,i-2),i);if(before.some(x=>['nu','fara','not','without'].includes(x))){levels.push({energy:mood.energy>.5?.4:.62,name:'mai puțin '+mood.name});break}levels.push(mood);break}
 })
 const arc=/ de la .+ (?:la|spre|pana la) | from .+ to /.test(s)&&levels.length>1
 if(arc){wish.from=levels[0].energy;wish.to=levels.at(-1).energy;say('de la '+levels[0].name+' la '+levels.at(-1).name)}
 else if(levels.length){wish.energy=levels.reduce((a,l)=>a+l.energy,0)/levels.length;wish.major=levels.reduce((a,l)=>a+(l.major||0),0);for(const l of levels)say(l.name)
  if(/ (?:treptat|crescand|crescendo|din ce in ce) /.test(s)){wish.from=Math.max(.08,wish.energy-.4);wish.to=Math.min(.95,wish.energy+.15);wish.energy=undefined;say('treptat')}}
 if(/ (?:favorit|preferat|favou?rit)/.test(s)){wish.liked=true;say('din favorite')}
 if(/ (?:neascultat|unheard|unplayed)/.test(s)){wish.fresh=true;say('neascultate')}
 else if(/ (?:adaugate recent|recent adaugat|cele noi|piese noi|new songs)/.test(s)){wish.recent=true;say('adăugate recent')}
 if(/ (?:uitat|demult|redescop|forgotten)/.test(s)){wish.forgotten=true;say('neascultate de mult')}
 if(/ (?:asemanat|similar|ca asta|ca aceasta|ca piesa|like this)/.test(s)&&local(current)){wish.seed=current;say('asemănătoare cu '+meta(current).name)}
 if(wish.tempo)say(wish.tempo+' BPM')
 wish.long=/ (?:mix|mixuri|seturi) /.test(s)
 wish.clear=wish.said.length>0||!!wish.minutes||!!wish.count
 say(wish.count?wish.count+(wish.count===1?' piesă':' piese'):duration((wish.minutes||45)*60))
 return wish
}
const duration=s=>{const m=Math.round(s/60);return m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':'')}
function compose(wish){
 const day=864e5,now=Date.now(),needs=wish.energy!=null||wish.from!=null||wish.tempo||wish.seed||wish.major
 const has=(t,[k,v])=>k==='genre'?fold(meta(t).genre).split(/[,;/]/).some(x=>x.trim()===v):fold(meta(t)[k])===v
 // „Rock de la X” means both; two artists mean either. If nothing is both, any will do.
 let kinds=[...new Set((wish.tags||[]).map(x=>x[0]))];if(kinds.length>1&&!tracks.some(t=>kinds.every(k=>wish.tags.some(x=>x[0]===k&&has(t,x)))))kinds=[]
 let pool=tracks.filter(t=>!missing(t)&&(wish.long||(meta(t).duration||0)<1200)&&(!needs||heard.has(t))&&(!wish.liked||t.like)&&(!wish.fresh||!stat(t).plays)&&(!wish.recent||now-(t.date||0)<45*day)&&(!wish.forgotten||stat(t).plays&&now-(stat(t).last||0)>45*day)&&(!wish.tags||kinds.every(k=>wish.tags.some(x=>x[0]===k&&has(t,x))))&&(!wish.not||!wish.not.some(x=>has(t,x))))
 if(wish.tags&&!kinds.length)pool=pool.filter(t=>wish.tags.some(x=>has(t,x)))
 if(wish.seed)pool=pool.filter(t=>t!==wish.seed)
 const cost=t=>{
  let c=Math.random()*.16
  const r=rank(t),s=heard.get(t)
  if(wish.energy!=null)c+=Math.abs(r-wish.energy)*2
  if(wish.from!=null){const lo=Math.min(wish.from,wish.to),hi=Math.max(wish.from,wish.to);c+=Math.max(0,lo-r,r-hi)*2}
  if(wish.major)c+=Math.max(0,.15-Math.sign(wish.major)*(s?.major||0))*.9
  if(wish.tempo){const d=Math.abs(Math.log2(s.tempo/wish.tempo));c+=Math.min(d,Math.abs(d-1)+.08)*4}
  if(wish.seed)c+=heard.has(wish.seed)?distance(wish.seed,t)*.5:0
  if(stat(t).last&&now-stat(t).last<day/2)c+=.12
  return c
 }
 const scored=pool.map(t=>[cost(t),t]).sort((a,b)=>a[0]-b[0])
 // What does not fit the wish is left out, even if the mix gets shorter.
 const fit=needs?scored.filter(([c])=>c<(wish.seed?9:wish.tempo?.95:.66)):scored,goal=(wish.minutes||45)*60,out=[];let total=0
 const spaced=wish.from!=null?spread(fit,wish,goal):fit
 for(const [,t] of spaced){if(wish.count?out.length>=wish.count:total>=goal-45)break;const d=meta(t).duration||heard.get(t)?.seconds||210;if(!wish.count&&out.length&&total+d>goal+150)continue;out.push(t);total+=d}
 return {list:arrange(out,wish),short:wish.count?out.length<wish.count:total<goal*.75,total}
}
// For a rise or a fall, songs are needed from every step of the way.
function spread(fit,wish,goal){
 const steps=6,lo=Math.min(wish.from,wish.to),hi=Math.max(wish.from,wish.to),bins=Array.from({length:steps},()=>[]);for(const x of fit)bins[Math.max(0,Math.min(steps-1,Math.floor((rank(x[1])-lo)/(hi-lo)*steps)))].push(x)
 const out=[];for(let i=0;out.length<fit.length;i++)for(const b of bins)if(b[i])out.push(b[i]);return out
}
function arrange(list,wish){
 if(wish.from!=null)return list.sort((a,b)=>(rank(a)-rank(b))*Math.sign(wish.to-wish.from))
 if(list.length<3)return list
 // Each song is followed by one that sounds close, but not by the same artist.
 const left=list.slice(),out=[left.shift()]
 while(left.length){const last=out.at(-1),far=t=>(heard.has(last)&&heard.has(t)?distance(last,t):3)+(meta(t).artist&&meta(t).artist===meta(last).artist?2.5:0);let best=0,least=1/0;left.forEach((t,i)=>{const d=far(t);if(d<least){least=d;best=i}});out.push(...left.splice(best,1))}
 return out
}

// --- Pages
function play(list){if(window.castPlayer)return notify('Oprește Google Cast pentru a reda această listă.');queue=list.slice();resetShuffle();select(queue[0]);render();close()}
function songList(list,changed){
 const box=el('div','',panel,'found')
 for(const t of list){
  const row=el('div','',box,'foundRow'),b=button(row,'',()=>{queue=list.slice();resetShuffle();select(t);render();close()},'pick');b.innerHTML='<img alt=""><span class=title><b></b><small></small></span><time hidden></time>';paintTrack(t,b)
  const s=heard.get(t);if(s)b.querySelector('small').append(' · '+s.tempo+' BPM')
  if(changed)button(row,'×',()=>changed(list.filter(x=>x!==t))).ariaLabel='Elimină din mix '+meta(t).name
 }
}
let wishText='',mix=null
const EXAMPLES=['Ceva liniștit, 40 de minute','Energic pentru sport, o oră','De la calm la energic, 45 de minute','Pentru drum, piese neascultate','Vesel, din favorite'].map(tr)
async function make(text){
 wishText=text.trim();if(!wishText)return notify('Scrie ce vrei să asculți.')
 const wish=understand(wishText);if(!wish.clear){mix=null;show('Mixul meu');return notify('Nu am înțeles dorința. Încearcă o stare, o activitate, un artist sau o durată.')}
 await recall();if(wish.seed&&!heard.has(wish.seed))try{notify('Se analizează piesa…');await listen(wish.seed)}catch{failed.add(wish.seed);return notify('Această piesă nu poate fi analizată.')}
 const result=compose(wish);mix={wish,...result};show('Mixul meu');if(!result.list.length)notify(open().length?'Nicio piesă analizată nu se potrivește. Continuă analiza bibliotecii.':'Nicio piesă din bibliotecă nu se potrivește.')
}
views['Mixul meu']=()=>{
 if(mix)mix.list=mix.list.filter(t=>tracks.includes(t))
 const form=el('form','',panel,'wish'),input=el('input','',form);input.type='text';input.value=wishText;input.placeholder='Ce vrei să asculți?';input.maxLength=200;input.ariaLabel='Ce vrei să asculți?';input.enterKeyHint='go'
 const go=el('button','Creează mixul',form,'primary');go.type='submit';form.onsubmit=e=>{e.preventDefault();input.blur();make(input.value)}
 if(!mix?.list.length){const box=el('div','',panel,'examples');for(const x of EXAMPLES)act(x,()=>make(x),box)}
 if(mix?.list.length){
  const {wish,list}=mix,total=list.reduce((s,t)=>s+(meta(t).duration||heard.get(t)?.seconds||0),0)
  title(wish.said.slice(0,-1).join(', ').replace(/^./,x=>x.toUpperCase())||'Mix din biblioteca ta')
  note(list.length+(list.length===1?' piesă · ':' piese · ')+duration(total)+(mix.short?' · atât se potrivește din biblioteca ta':''))
  const row=el('div','',panel,'mixActions');act('Redă',()=>play(mix.list),row).className='primary';act('Altă variantă',()=>make(wishText),row)
  act('Salvează în listele mele',()=>{newList(wishText.replace(/^./,x=>x.toUpperCase()).slice(0,80),mix.list);render();window.updateViews?.();notify('Lista a fost salvată.')},row)
  songList(list,next=>{mix.list=next;if(!next.length)mix=null;show('Mixul meu')})
 }
 scanBox()
}
let seed=null
window.openSimilar=async t=>{seed=t;show('Piese asemănătoare');if(local(t)&&!heard.has(t))try{await listen(t)}catch{failed.add(t)}finally{if(seed===t&&pageOpen('Piese asemănătoare'))show('Piese asemănătoare')}}
views['Piese asemănătoare']=()=>{
 const t=seed&&tracks.includes(seed)?seed:current;if(!t)return note('Pornește o piesă pentru a găsi altele asemănătoare.')
 title(meta(t).name)
 if(!heard.has(t))note(local(t)&&!failed.has(t)?'Se analizează piesa…':'Această piesă nu poate fi analizată.')
 else{const list=similar(t);if(list.length){const row=el('div','',panel,'mixActions');act('Redă de aici',()=>play([t,...list]),row).className='primary';act('Salvează în listele mele',()=>{newList(tr('Asemănătoare cu '+meta(t).name),[t,...list]);render();window.updateViews?.();notify('Lista a fost salvată.')},row);songList(list)}else note('Analizează biblioteca pentru a găsi piese asemănătoare.')}
 scanBox()
}
window.homeWish=box=>{const b=button(box,'',()=>show('Mixul meu'),'wishOpen');b.innerHTML='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 3l1.900 5.600L19.500 10.500l-5.600 1.900L12 18l-1.900-5.600L4.500 10.500l5.600-1.900Z"/></svg><span>Ce vrei să asculți?</span>'}

// --- Smart tone. The balance of a song is compared with that of a usual, well balanced
// recording; a part of the difference is corrected, as strongly
// as the listener wants.
const CENTRES=[31,62,125,250,500,1000,2000,4000,8000,16000]
const usual=f=>{const o=Math.log2(f/100);return f<50?-3*Math.log2(50/f):f<100?0:f<4000?-1.75*o:-1.75*Math.log2(40)-3.5*Math.log2(f/4000)}
const POWER={'Discret':[.5,4],'Echilibrat':[.7,5],'Pronunțat':[.9,6.5]},power=()=>POWER[cfg.smartPower]?cfg.smartPower:'Echilibrat'
const tones=new WeakMap()
function toneFor(t){
 const q=t&&window.qualityOf?.(t);if(q?.spectrum?.length!==96)return null
 const name=power(),[share,most]=POWER[name],known=tones.get(q)||{};tones.set(q,known);if(name in known)return known[name]
 const hz=i=>25*720**(i/95),off=q.spectrum.map((v,i)=>v-usual(hz(i))),core=off.filter((_,i)=>hz(i)>60&&hz(i)<9000).sort((a,b)=>a-b),middle=core[core.length>>1]
 const gains=CENTRES.map(f=>{
  let s=0,w=0;off.forEach((v,i)=>{const d=Math.log2(hz(i)/f),g=Math.exp(-d*d/.35);s+=g*(v-middle);w+=g})
  let gain=-share*s/w;if(f<50)gain=Math.min(1,gain);if(f>q.cutoff*.8)gain=Math.min(0,gain)
  return Math.round(Math.max(-most,Math.min(most,gain))*2)/2
 })
 const value=gains.some(v=>Math.abs(v)>=1.5)?gains:null;return known[name]=value
}
let preview=null
const kept=t=>getData('tone_'+keyOf(t))
window.smartTone=t=>{if(!t||!(preview?preview.t===t&&preview.on:kept(t)?.on??cfg.smart))return null;return toneFor(t)}
const refreshTone=()=>window.refreshSound?.(true)
function describe(g){
 const mean=(...i)=>i.reduce((s,k)=>s+g[k],0)/i.length,out=[]
 for(const [name,ending,v] of [['bas','',mean(1,2)],['corp','',mean(3,4)],['prezență a vocii','ă',mean(5,6)],['claritate','ă',mean(7,8)]])if(Math.abs(v)>=.75)out.push((v>0?'mai mult':'mai puțin')+ending+' '+name)
 return out.join(', ').replace(/^./,x=>x.toUpperCase())||'Corecție fină'
}
views['Sunet inteligent']=()=>{
 const t=current,ready=t&&window.qualityOf?.(t),no=t&&(window.qualityOf?.(t)===null||ready&&ready.spectrum?.length!==96),g=toneFor(t)
 note('Unda compară echilibrul piesei cu cel al unei înregistrări bine echilibrate și propune o corecție. Se adaugă peste egalizatorul tău.')
 if(!local(t)||window.castPlayer)note('Pornește o piesă de pe acest dispozitiv.')
 else{
  title(meta(t).name)
  if(no)note('Această piesă nu poate fi analizată.')
  else if(!ready){note('Se analizează piesa…');window.analyse(t).then(()=>{if(t===current&&pageOpen('Sunet inteligent')&&window.qualityOf(t)!==undefined)show('Sunet inteligent')})}
  else if(!g)note('Piesa este deja echilibrată. Nu are nevoie de corecții.')
  else{
   const on=!!window.smartTone(t);el('p',describe(g),panel,'toneSay')
   const bars=el('div','',panel,'toneBars');bars.setAttribute('role','img');bars.ariaLabel=describe(g);g.forEach((v,i)=>{const c=el('div','',bars),b=el('i','',c);b.style.cssText=(v<0?'top:50%':'bottom:50%')+';height:'+Math.abs(v)/6.5*48+'%';el('small',CENTRES[i]<1000?String(CENTRES[i]):CENTRES[i]/1000+'k',c)})
   bars.classList.toggle('off',!on)
   // Both versions, one tap apart, at the same loudness.
   const pair=el('div','',panel,'versions'),hear=v=>{preview={t,on:v};refreshTone();if(a.paused)resume();show('Sunet inteligent')}
   for(const [name,v] of [['Original',false],['Corectat',true]]){const b=act(name,()=>hear(v),pair);b.setAttribute('aria-pressed',String(on===v))}
   const state=el('p','',panel,'toneState');state.setAttribute('role','status')
   const say=()=>{if(!state.isConnected)return;const works=a===processed&&graph?.ctx.state==='running';state.textContent=a.paused?'Alege o variantă pentru a o asculta.':on&&!works?'Corecția nu este activă acum. Apasă din nou „Corectat”.':on?'Se aude: varianta corectată':'Se aude: originalul'};say();setTimeout(say,500);setTimeout(say,1500)
   if(preview?.t===t&&preview.on!==(kept(t)?.on??cfg.smart))act(preview.on?'Păstrează corecția pentru această piesă':'Păstrează originalul pentru această piesă',()=>{put('tone_'+keyOf(t),{on:preview.on},false);preview=null;refreshTone();show('Sunet inteligent');notify('Salvat pentru această piesă.')})
  }
 }
 if(g)choice('Intensitate',Object.keys(POWER),power(),v=>{cfg.smartPower=v;persist();refreshTone();show('Sunet inteligent')})
 if(g)note('Volumul rămâne același în ambele variante. Diferența se aude cel mai bine în căști sau pe boxe; difuzorul telefonului redă puțin din bas.')
 check('Aplică la toate piesele','smart',()=>{preview=null;refreshTone();show('Sunet inteligent')})
}
$('studio').addEventListener('close',()=>{if(preview){preview=null;refreshTone()}})
$('smartOpen').onclick=()=>{show('Sunet inteligent');$('settings').close()}
new MutationObserver(()=>{if(pageOpen('Sunet inteligent'))show('Sunet inteligent')}).observe($('song'),{childList:true})
const begun=setInterval(()=>{if(tracks.length){clearInterval(begun);recall()}},800)
window.smartKit={understand,compose,similar,toneFor,listen}
})()
