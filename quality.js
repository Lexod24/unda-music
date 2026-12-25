;(()=>{
const {cfg,pages,views,panel,persist,show,notify,el,act,title,note,field,choice,meta,finite}=window.studioKit
const TARGET=-14,CEILING=-1
const known=new WeakMap(),busy=new Map()
const db1=v=>(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(1).replace('.',',')
const local=t=>!!t&&(!!t.file||t.id.startsWith('demo'))

// --- Measurement. Long MP3 files are read in slices, to keep memory low.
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
 const file=t.file||await (await fetch(t.src)).blob(),length=meta(t).duration
 if(/\.mp3$/i.test(t.file?.name||'')){
  const head=new Uint8Array(await file.slice(0,10).arrayBuffer())
  const begin=head[0]===73&&head[1]===68&&head[2]===51?10+((head[6]&127)<<21|(head[7]&127)<<14|(head[8]&127)<<7|head[9]&127):0
  const size=1<<20,total=Math.ceil((file.size-begin)/size),count=Math.min(total,24)
  let good=0
  for(let i=0;i<count;i++){
   if(document.hidden)throw LATER
   const from=begin+(total===count?i*size:Math.floor((file.size-begin-size)*i/(count-1)))
   try{const b=await decode(await file.slice(from,from+size).arrayBuffer());good++;yield copy(b,i?2400:0)}catch{}
   await new Promise(r=>setTimeout(r,20))
  }
  if(!good)throw Error('decode')
 }else{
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
window.levelOf=t=>{
 if(!cfg.auto||!t?.file)return 0
 const q=known.get(t)
 if(Number.isFinite(q?.lufs)&&Number.isFinite(q.peak)){
  const wanted=TARGET-q.lufs
  return wanted<=0?Math.max(-14,wanted):Math.max(0,Math.min(wanted,9,CEILING-q.peak))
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
 if(next?.file&&!document.hidden)analyse(next)
}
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
  if(t.file)lines.push(['Ajustare volum',cfg.auto?db1(levelOf(t))+' dB, fix pe toată piesa':'oprită'])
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
 note('Acționează numai când analiza detectează o limită sub 17,5 kHz. Armonicele sunt recreate discret din banda existentă. Detaliul pierdut la comprimare nu poate fi recuperat exact.')
 if(processing){
  title('Ascultă diferența')
  const b=act('Fără efecte',()=>{setCompare(!comparing);b.textContent=comparing?'Cu efecte':'Fără efecte';state.textContent=comparing?'Se aude: fără efecte':'Se aude: cu efecte'})
  const state=el('p','Se aude: cu efecte');state.setAttribute('role','status')
  note('Nivelul este egalat aproximativ. O variantă cu volum mai mare pare adesea mai bună.')
 }
 title('Calibrare pentru căști')
 choice('Activ',['Fără',...cfg.tunings.map(x=>x.name)],cfg.tuning||'Fără',v=>{cfg.tuning=v==='Fără'?'':v;persist();window.refreshSound?.(true)})
 note('Șase comparații oarbe, la același volum, stabilesc echilibrul preferat dintre bas și înalte. Creează o calibrare pentru fiecare pereche de căști sau boxă.')
 act('Începe calibrarea',startTest)
 cfg.tunings.forEach(x=>{const row=el('div','',panel,'qrow');el('span',x.name+' · bas '+db1(x.bass)+' · înalte '+db1(x.treble)+' dB',row);act('×',()=>{cfg.tunings=cfg.tunings.filter(y=>y!==x);if(cfg.tuning===x.name)cfg.tuning='';persist();window.refreshSound?.();show('Calitate')},row).ariaLabel='Șterge calibrarea'})
}
pages.splice(pages.indexOf('Sunet')+1,0,'Calitate')

// --- Blind A/B tuning: bass first, then treble. Each answer halves the step.
let test=null
window.tuningNow=()=>test?{bass:test.bass,treble:test.treble,reserve:3}:cfg.tunings.find(x=>x.name===cfg.tuning)||null
function startTest(){
 if(!local(current)||window.castPlayer||window.airRouting)return notify('Pornește mai întâi o piesă importată, pe acest dispozitiv.')
 test={step:0,mid:{bass:1.5,treble:0},span:2.4,bass:1.5,treble:0}
 window.refreshSound?.(true);if(a.paused)resume();ask()
}
function ask(){
 const kind=test.step<3?'bass':'treble',swap=Math.random()<.5,mid=test.mid[kind]
 const values=[mid-test.span,mid+test.span];if(swap)values.reverse()
 const hear=i=>{test[kind]=values[i];window.refreshSound?.();heard.textContent='Se aude varianta '+(i?'B':'A');[A,B].forEach((b,j)=>b.classList.toggle('on',i===j))}
 panel.replaceChildren();title('Comparația '+(test.step+1)+' din 6 · '+(kind==='bass'?'bas':'înalte'))
 note('Compară variantele, apoi alege-o pe cea preferată.')
 const pair=el('div','',panel,'qrow'),A=act('Ascultă A',()=>hear(0),pair),B=act('Ascultă B',()=>hear(1),pair)
 const heard=el('p','');heard.setAttribute('role','status')
 const answer=v=>{
  if(v!=null)test.mid[kind]=(mid+values[v])/2
  test[kind]=test.mid[kind];test.span/=2;test.step++
  if(test.step===3)test.span=2.4
  test.step<6?ask():finishTest()
 }
 const row=el('div','',panel,'qrow');act('Prefer A',()=>answer(0),row);act('Nicio diferență',()=>answer(null),row);act('Prefer B',()=>answer(1),row)
 act('Anulează',()=>show('Calitate'));hear(0)
}
function finishTest(){
 const round=v=>Math.round(v*2)/2,result={bass:round(test.mid.bass),treble:round(test.mid.treble)}
 panel.replaceChildren();title('Calibrare finalizată');note('Bas '+db1(result.bass)+' dB · Înalte '+db1(result.treble)+' dB')
 const name=field('Nume','Căștile mele')
 act('Salvează',()=>{const n=name.value.trim();if(!n||n==='Fără')return;cfg.tunings=cfg.tunings.filter(x=>x.name!==n).concat({name:n,...result});cfg.tuning=n;persist();test=null;window.refreshSound?.(true);show('Calitate')})
 act('Anulează',()=>show('Calitate'))
}
})()
