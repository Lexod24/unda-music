;(()=>{
const {cfg,pages,views,panel,persist,show,notify,el,act,title,note,field,choice,meta,finite}=window.studioKit
const TARGET=-14,CEILING=-1
const known=new WeakMap(),busy=new Map()
const db1=v=>(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(1).replace('.',',')
const local=t=>!!t&&(!!fileOf(t)||t.id.startsWith('demo'))

// --- Measurement. Long recordings are read in pieces, to keep memory low.
let worker,chain=Promise.resolve(),job=0
function measure(pieces){
 worker??=new Worker('analyzer.js')
 return new Promise(async(ok,no)=>{
  const id=++job
  const done=({data})=>{if(data.id===id){worker.removeEventListener('message',done);ok(data.result)}}
  worker.addEventListener('message',done);worker.onerror=no
  worker.postMessage({cmd:'start'})
  try{for await(const channels of pieces)worker.postMessage({cmd:'add',channels},channels.map(c=>c.buffer))}catch(e){worker.removeEventListener('message',done);return no(e)}
  worker.postMessage({cmd:'end',id})
 })
}
const decode=buffer=>new OfflineAudioContext(2,1,48000).decodeAudioData(buffer)
const copy=(b,from=0)=>Array.from({length:Math.min(2,b.numberOfChannels)},(_,c)=>b.getChannelData(c).slice(from))
async function* slices(t){
 const file=fileOf(t)||await (await fetch(t.src)).blob(),length=meta(t).duration||0
 const cut=!length||length>600||file.size>12e7||/\.mp3$/i.test(fileOf(t)?.name||'')?await window.openPieces(file,{seconds:45,length}).catch(()=>null):null
 let good=0
 if(cut){
  // All of a usual song; of a long mix, 24 places spread over it.
  const count=Math.min(cut.count,24)
  for(let i=0;i<count;i++){
   if(document.hidden)throw LATER
   try{const x=await cut.get(cut.count===count?i:Math.floor(i*(cut.count-1)/(count-1)));if(x){const b=await decode(x.buffer);good++;yield copy(b,i?2400:0)}}catch{}
   await new Promise(r=>setTimeout(r,20))
  }
 }
 if(!good){
  if(!length||length>600||file.size>12e7)throw Error('size')
  yield copy(await decode(await file.arrayBuffer()))
 }
}
const LATER={}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!a.paused)follow()})
window.qualityOf=t=>known.get(t)
window.analyse=t=>{
 if(!local(t))return Promise.resolve(null)
 if(known.has(t))return Promise.resolve(known.get(t))
 if(busy.has(t))return busy.get(t)
 const key='q1_'+keyOf(t),id=t.file?stamp(t.file):t.id
 const run=async()=>{
  try{const saved=await tagCache('readonly',s=>s.get(key));if(saved?.id===id){known.set(t,saved.result);if(saved.result.spectrum!==undefined)return saved.result;window.applyLevels?.()}}catch{}
  if(!tracks.includes(t))return null
  // Decoding takes much memory. With the screen locked, the phone could stop the app.
  if(document.hidden)return LATER
  const old=known.get(t),result=old?await measure(slices(t)).catch(e=>{if(e===LATER)throw e;return {...old,spectrum:null}}):await measure(slices(t));known.set(t,result)
  tagCache('readwrite',s=>s.put({id,result},key)).catch(()=>{})
  return result
 }
 const p=chain.then(run).then(r=>r===LATER?known.get(t)||null:r).catch(e=>{if(e!==LATER)known.set(t,null);return known.get(t)||null}).finally(()=>busy.delete(t))
 chain=p;busy.set(t,p);return p
}
window.forgetQuality=t=>{known.delete(t);window.forgetSound?.(t);tagCache('readwrite',s=>s.delete('q1_'+keyOf(t))).catch(()=>{})}

// --- One fixed gain per track. Dynamics stay as mastered. Quiet tracks are
// raised only as far as their own peaks allow.
const fixed=(lufs,peak)=>{const wanted=TARGET-lufs;return wanted<=0?Math.max(-14,wanted):Math.max(0,Math.min(wanted,9,CEILING-peak))}
// An album played in order keeps the differences between its songs, as it was mastered:
// one level for all of them, once all were measured.
const albumKey=t=>{const m=t&&fileOf(t)?meta(t):null;return m?.album?(m.album+'|'+(m.folder&&m.folder!==t.source?m.folder:m.artist||'')).toLowerCase():''}
let album={}
function albumOf(t){
 const key=albumKey(t),i=key?queue.indexOf(t):-1
 if(i<0||albumKey(queue[i-1])!==key&&albumKey(queue[i+1])!==key)return null
 if(album.key!==key||album.count!==tracks.length||performance.now()-album.at>5000)album={key,count:tracks.length,at:performance.now(),songs:tracks.filter(x=>albumKey(x)===key)}
 return album.songs.length>1&&album.songs.length<=40?album.songs:null
}
function albumLevel(t){
 const songs=albumOf(t);if(!songs||!songs.every(x=>known.has(x)))return null
 const good=songs.map(x=>[known.get(x),meta(x).duration||200]).filter(([q])=>Number.isFinite(q?.lufs)&&Number.isFinite(q.peak));if(!good.length)return null
 return fixed(10*Math.log10(good.reduce((s,[q,d])=>s+d*10**(q.lufs/10),0)/good.reduce((s,[,d])=>s+d,0)),Math.max(...good.map(([q])=>q.peak)))
}
window.levelOf=t=>{
 if(!cfg.auto||!fileOf(t))return 0
 const whole=albumLevel(t);if(whole!==null)return whole
 const q=known.get(t)
 if(Number.isFinite(q?.lufs)&&Number.isFinite(q.peak)){
  return fixed(q.lufs,q.peak)
 }
 // ReplayGain 2 aims at -18 LUFS. The peak is unknown here, so never raise.
 const tag=albumInfo.get(t)?.gain
 return Number.isFinite(tag)?Math.max(-14,Math.min(0,tag+4)):0
}
window.missingHighs=t=>{const q=known.get(t);return cfg.restore&&q&&q.cutoff<17500?q.cutoff:0}

// --- Perceived level of a response, for pink-like music with K weighting.
const grid=Float32Array.from({length:96},(_,i)=>25*(18000/25)**(i/95))
const hearing=(()=>{
 return grid.map(f=>{const hp=(f*f)/(f*f+38*38),shelf=1+(10**(4/20)-1)*(f*f)/(f*f+1500*1500);return (hp*shelf)**2})
})()
const share=w=>{const sum=w.reduce((x,y)=>x+y,0);return w.map(v=>v/sum)}
const weights=share(Array.from(hearing)),own=new WeakMap(),energy=new WeakMap()
// The same curve changes a bright track and a dark track differently.
function weightsOf(t){
 const q=t&&known.get(t);if(q?.spectrum?.length!==96)return weights
 if(!own.has(q))own.set(q,share(q.spectrum.map((v,i)=>10**(v/10)*hearing[i])))
 return own.get(q)
}
function energyOf(t){
 const q=t&&known.get(t);if(q?.spectrum?.length!==96)return null
 if(!energy.has(q))energy.set(q,share(q.spectrum.map(v=>10**(v/10))))
 return energy.get(q)
}
window.toneResponse=(ctx,bands)=>{
 const total=new Float64Array(grid.length).fill(1),mag=new Float32Array(grid.length),phase=new Float32Array(grid.length)
 for(const {type,frequency,Q=1,gain} of bands)if(gain){
  const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=frequency;n.Q.value=Q;n.gain.value=gain
  n.getFrequencyResponse(grid,mag,phase);for(let i=0;i<total.length;i++)total[i]*=mag[i]**2
 }
 return total
}
window.responseLevel=(total,t)=>{
 const heard=w=>10*Math.log10(total.reduce((s,v,i)=>s+v*w[i],0)),usual=heard(weights)
 // Peaks grow about as much as the energy of the track. Unknown track: worst case.
 const most=Math.max(0,10*Math.log10(Math.max(...total))),real=energyOf(t),peak=real?Math.min(most,heard(real)+1):most
 return {level:Math.max(usual-5,Math.min(usual+5,heard(weightsOf(t)))),peak}
}
// Free space above the peaks of a track, once its own level is applied.
window.headroomOf=t=>{const q=known.get(t);return Number.isFinite(q?.peak)?Math.max(0,Math.min(8,CEILING-q.peak-levelOf(t))):2}

// --- Follow playback: measure the current track, then prepare the next one.
let limiting=0
window.limiterReport=v=>{limiting=v;const o=$('limiterState');if(o)o.textContent=limiterText()}
const limiterText=()=>limiting<-.1?'Protecția reduce acum vârfurile cu '+db1(-limiting).replace('+','')+' dB':'Protecția nu intervine'
async function follow(){
 const t=current
 if(!local(t)||window.castPlayer)return
 const fresh=!known.has(t)
 await new Promise(r=>setTimeout(r,fresh?700:0));if(t!==current)return
 await analyse(t);if(t!==current)return
 window.applyLevels?.(fresh)
 if(dialogPage()==='Calitate')show('Calitate')
 const next=queue.slice(queue.indexOf(t)+1).find(x=>!missing(x))
 if(fileOf(next)&&!document.hidden)await analyse(next)
 for(const x of albumOf(t)||[]){if(document.hidden||t!==current||a.paused)return;if(!known.has(x))await analyse(x)}
 if(t===current&&albumLevel(t)!==null)window.applyLevels?.(true)
}
window.followNow=()=>follow()
const dialogPage=()=>$('studio').open&&$('studioTabs').querySelector('.on')?.textContent
eachPlayer(p=>{p.addEventListener('playing',()=>{if(p===a)follow()})})

// --- Quality page
function verdict(t){
 const q=known.get(t),info=albumInfo.get(t)||{},lines=[]
 if(!q)return null
 const lossless=info.lossless||t.id.startsWith('demo'),limit=q.cutoff<20500?q.cutoff:0
 if(lossless&&limit&&limit<20000)lines.push(['Atenție','Fișier fără pierderi, dar frecvențele înalte lipsesc peste '+khz(limit)+'. Poate proveni dintr-un MP3.'])
 else if(lossless)lines.push(['Sursă','Fără pierderi, bandă completă'])
 else lines.push(['Sursă',limit?limit<17500?'Comprimat puternic, frecvențe limitate la '+khz(limit):'Comprimat bine, conținut până la '+khz(limit):'Comprimat, bandă completă'])
 if(Number.isFinite(q.lufs)){
  const range=q.peak-q.lufs
  lines.push(['Nivel',db1(q.lufs)+' LUFS'],['Dinamică',range.toFixed(1).replace('.',',')+' dB · '+(range>=14?'foarte bună':range>=10?'bună':range>=8?'redusă':'foarte comprimată la masterizare')])
  lines.push(['Vârf real',db1(q.peak)+' dBTP'+(q.peak>0?' · depășește limita digitală':'')])
  if(fileOf(t))lines.push(['Ajustare volum',cfg.auto?db1(levelOf(t))+(albumLevel(t)!==null?' dB, la fel pe tot albumul':' dB, fix pe toată piesa'):'oprită'])
 }
 return lines
}
const khz=f=>(f/1000).toFixed(1).replace('.',',')+' kHz'
let comparing=false
window.isComparing=()=>comparing
window.setCompare=setCompare
function setCompare(on){comparing=on;window.refreshSound?.()}
$('studio').addEventListener('close',()=>{test=null;if(comparing)setCompare(false);window.refreshSound?.()})
views['Calitate']=()=>{
 if(comparing)setCompare(false)
 test=null
 title('Piesa curentă')
 const t=current,lines=t&&verdict(t)
 if(!local(t))note('Analiza este disponibilă pentru fișiere importate.')
 else if(lines)for(const [k,v] of lines)note(k+' · '+v)
 else if(known.has(t))note('Fișierul este prea lung sau are un format care nu poate fi analizat aici.')
 else{note('Se analizează…');analyse(t).then(()=>{if(t===current&&dialogPage()==='Calitate'){window.applyLevels?.(true);show('Calitate')}})}
 const processing=a===processed&&graph&&!window.castPlayer&&!window.airRouting
 if(processing){const p=el('p',limiterText());p.id='limiterState'}
 window.studioKit.check('Reconstruiește frecvențele înalte','restore',()=>window.refreshSound?.())
 note('Pentru fișiere foarte comprimate, cu o limită sub 17,5 kHz. Unda adaugă discret armonice create din sunetul existent. Pot suna mai deschis, dar nu fac parte din înregistrare; pentru fidelitate, lasă opțiunea oprită.')
 if(processing){
  title('Ascultă diferența')
  const b=act('Fără efecte',()=>{setCompare(!comparing);b.textContent=comparing?'Cu efecte':'Fără efecte';state.textContent=comparing?'Se aude: fără efecte':'Se aude: cu efecte'})
  const state=el('p','Se aude: cu efecte');state.setAttribute('role','status')
  note('Nivelul este egalat aproximativ. O variantă cu volum mai mare pare adesea mai bună.')
 }
 title('Calibrare pentru căști')
 choice('Activ',['Fără',...cfg.tunings.map(x=>x.name)],cfg.tuning||'Fără',v=>{cfg.tuning=v==='Fără'?'':v;persist();window.refreshSound?.(true)})
 note('Un test de aproximativ două minute, la același volum. Alegi de fiecare dată varianta care îți place, iar Unda reține sunetul potrivit pentru aceste căști sau boxe.')
 act('Începe calibrarea',startTest)
 cfg.tunings.forEach(x=>{const row=el('div','',panel,'qrow markRow');el('span',x.name+' · '+summary(x),row);act('×',()=>{cfg.tunings=cfg.tunings.filter(y=>y!==x);if(cfg.tuning===x.name)cfg.tuning='';persist();window.refreshSound?.();show('Calitate')},row).ariaLabel='Șterge calibrarea'})
}
pages.splice(pages.indexOf('Sunet')+1,0,'Calitate')

// --- Blind A/B tuning, one part of the sound at a time. Each answer halves the step. The
// two variants are equally loud, and which one is A changes by chance.
const ZONES=[
 {key:'bass',name:'Bas',steps:3,start:1.5,span:3,ask:'În care variantă îți place mai mult basul?'},
 {key:'warm',name:'Căldură',steps:2,start:0,span:2.8,ask:'Care variantă sună mai natural, nici subțire, nici înfundat?'},
 {key:'voice',name:'Voce',steps:3,start:0,span:3.2,ask:'În care variantă vocile sunt clare, fără să fie stridente?'},
 {key:'air',name:'Înalte',steps:2,start:0,span:3.6,ask:'În care variantă cinelele și detaliile fine sunt mai plăcute?'},
 {key:'balance',name:'Echilibru',steps:2,start:0,span:2,ask:'În care variantă vocea se aude mai în centru?'}]
const PLAN=ZONES.flatMap(z=>Array.from({length:z.steps},(_,i)=>({...z,span:z.span/2**i,first:!i,last:i===z.steps-1}))),NONE={bass:0,treble:0,warm:0,voice:0,air:0,balance:0}
const summary=x=>[['bas',x.bass],['căldură',x.warm],['voce',x.voice],['înalte',x.air||x.treble]].filter(([,v])=>v).map(([n,v])=>n+' '+db1(v)+' dB').concat(x.balance?['echilibru spre '+(x.balance>0?'dreapta':'stânga')+' '+db1(Math.abs(x.balance)).slice(1)+' dB']:[]).join(' · ')||'fără modificări'
let test=null
window.tuningNow=()=>test?{...test.plain?NONE:test.set,reserve:3}:cfg.tunings.find(x=>x.name===cfg.tuning)||null
function startTest(){
 if(!local(current)||window.castPlayer||window.airRouting)return notify('Pornește mai întâi o piesă importată, pe acest dispozitiv.')
 test={step:0,set:{...NONE},mid:Object.fromEntries(ZONES.map(z=>[z.key,z.start])),heard:{},past:[]}
 window.refreshSound?.(true);if(a.paused)resume();ask()
}
// A window drawn again starts from its question, for the keyboard and the screen reader.
const begin=name=>{panel.replaceChildren();panel.classList.remove('solo');const h=el('h3',name);h.tabIndex=-1;h.focus({preventScroll:true});$('studioHeading').textContent='Calibrare pentru căști'}
function ask(){
 const {key,name,span,ask:question}=PLAN[test.step],swap=Math.random()<.5,mid=test.mid[key]
 const values=[mid-span,mid+span];if(swap)values.reverse()
 const hear=i=>{test.set[key]=values[i];window.refreshSound?.();heard.textContent='Se aude varianta '+(i?'B':'A');[A,B].forEach((b,j)=>{b.classList.toggle('on',i===j);b.setAttribute('aria-pressed',String(i===j))})}
 begin(name+' · '+(test.step+1)+' din '+PLAN.length)
 const bar=el('progress','',panel,'testBar');bar.max=PLAN.length;bar.value=test.step;bar.ariaLabel='Progresul testului'
 note(question)
 const pair=el('div','',panel,'qrow'),A=act('Ascultă A',()=>hear(0),pair),B=act('Ascultă B',()=>hear(1),pair)
 const heard=el('p','');heard.setAttribute('role','status')
 const answer=v=>{
  test.past.push(JSON.stringify([test.set,test.mid,test.heard]))
  if(v!=null){test.mid[key]=(mid+values[v])/2;test.heard[key]=true}
  // Where no difference was ever heard, nothing is changed.
  if(PLAN[test.step].last&&!test.heard[key])test.mid[key]=0
  test.set[key]=test.mid[key];test.step++
  test.step<PLAN.length?ask():finishTest()
 }
 const row=el('div','',panel,'qrow');act('Prefer A',()=>answer(0),row);act('Nicio diferență',()=>answer(null),row);act('Prefer B',()=>answer(1),row)
 const end=el('div','',panel,'qrow');if(test.step)act('Înapoi',back,end);act('Renunță',()=>show('Calitate'),end);hear(0)
}
function back(){[test.set,test.mid,test.heard]=JSON.parse(test.past.pop());test.step--;test.plain=false;ask()}
function finishTest(){
 const round=v=>Math.round(v*2)/2||0,result=Object.fromEntries(Object.keys(NONE).map(k=>[k,round(test.set[k])]))
 Object.assign(test.set,result);begin('Calibrare finalizată');note('Rezultat: '+summary(result))
 const pair=el('div','',panel,'qrow'),state=el('p','');state.setAttribute('role','status')
 const hear=plain=>{test.plain=plain;window.refreshSound?.();state.textContent=plain?'Se aude: fără calibrare':'Se aude: cu calibrare';[on,off].forEach((b,i)=>{b.classList.toggle('on',!i===!plain);b.setAttribute('aria-pressed',String(!i===!plain))})}
 const on=act('Cu calibrare',()=>hear(false),pair),off=act('Fără calibrare',()=>hear(true),pair);hear(false)
 const name=field('Nume',tr('Căștile mele'))
 act('Salvează',()=>{const n=name.value.trim();if(!n||n==='Fără')return;cfg.tunings=cfg.tunings.filter(x=>x.name!==n).concat({name:n,...result});cfg.tuning=n;persist();test=null;window.refreshSound?.(true);show('Calitate');notify('Calibrare salvată și activă.')}).className='primary'
 const end=el('div','',panel,'qrow');act('Înapoi',back,end);act('Renunță',()=>show('Calitate'),end)
 if(!$('perOutput').hidden&&!$('eachOutput').checked)note('Pentru ca aceste căști să își regăsească singure calibrarea, pornește „Profil pentru fiecare ieșire” din Meniu.')
}
})()
