// Chapters of a mix, and the words of a song.
;(()=>{
const {panel,views,show,close,notify,el,act,title,note,range,meta,finite}=window.studioKit
const clean=s=>String(s??'').replace(/[\u0000-\u001f]+/g,' ').trim().slice(0,160)
const lengthOf=t=>finite(t===current?a.duration:0)||finite(meta(t).duration)||0
const clock=()=>window.castPlayer?.time()??a.currentTime

// --- Reading. Files say their own chapters and words; .cue and .lrc files add them.
const seconds=(m,s)=>Number(m)*60+Number(String(s).replace(',','.').replace(':','.'))
function parseLyrics(text){
 const lines=[],plain=[];let shift=0
 for(const row of String(text).replace(/\r\n?/g,'\n').split('\n')){
  const tag=row.match(/^\s*\[([a-z]+):(.*)\]\s*$/i);if(tag){if(tag[1].toLowerCase()==='offset')shift=(Number(tag[2])||0)/1000;continue}
  const times=[...row.matchAll(/\[(\d{1,3}):(\d{1,2}(?:[.,:]\d{1,3})?)\]/g)],words=row.replace(/\[\d{1,3}:\d{1,2}(?:[.,:]\d{1,3})?\]|<\d{1,3}:\d{1,2}(?:[.,:]\d{1,3})?>/g,'').replace(/\s+/g,' ').trim().slice(0,400)
  if(times.length)for(const [,m,s] of times)lines.push({at:Math.max(0,seconds(m,s)-shift),text:words});else plain.push(words)
 }
 if(lines.length>1)return {lines:lines.sort((x,y)=>x.at-y.at).slice(0,3000)}
 const rest=plain.join('\n').trim().slice(0,60000);return rest?{text:rest}:null
}
function parseCue(text){
 const files=[];let file=null,track=null
 for(const row of String(text).split(/\r?\n/)){
  const [,word,rest]=row.match(/^\s*(\w+)\s*(.*)$/)||[],value=rest?.match(/^"(.*)"/)?.[1]??rest
  if(word==='FILE')files.push(file={name:rest.match(/^"(.*)"/)?.[1]||rest.replace(/\s+\w+$/,''),list:[]}),track=null
  else if(!file)continue
  else if(word==='TRACK')file.list.push(track={at:NaN,title:'',by:''})
  else if(track&&word==='TITLE')track.title=value;else if(track&&word==='PERFORMER')track.by=value
  else if(track&&word==='INDEX'&&/^0?1\s/.test(rest)){const p=rest.match(/(\d+):(\d+):(\d+)/);if(p)track.at=p[1]*60+ +p[2]+p[3]/75}
 }
 return files.map(f=>({name:f.name,list:tidy(f.list.map(x=>({at:x.at,name:[x.by,x.title].filter(Boolean).join(' – ')})))}))
}
const tidy=list=>list.filter(c=>Number.isFinite(c.at)&&c.at>=0).map(c=>({at:Math.round(c.at*10)/10,name:clean(c.name)})).sort((x,y)=>x.at-y.at).filter((c,i,l)=>!i||c.at-l[i-1].at>=1).slice(0,300)
// Old companion files are often not in UTF-8.
async function textOf(file){const b=await file.arrayBuffer();try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{return new TextDecoder('windows-1250').decode(b)}}
const base=n=>String(n).split(/[\\/]/).pop().replace(/\.[^.]+$/,'').normalize('NFC').toLowerCase()
window.importBeside=async files=>{
 let n=0
 for(const f of files){
  try{
   const text=await textOf(f),match=name=>{const l=tracks.filter(t=>base(t.file?.name||t.name)===base(name));return l.length===1?l[0]:null}
   if(/\.lrc$/i.test(f.name)){const t=match(f.name),l=parseLyrics(text);if(t&&l){await setLyrics(t,l);n++}}
   else{const parts=parseCue(text);let used=false;for(const p of parts){const t=match(p.name)||parts.length===1&&match(f.name);if(t&&p.list.length>1){setChapters(t,{from:'cue',list:p.list});used=true}}if(used)n++}
  }catch{}
 }
 refresh();return n
}
const read=new WeakMap()
async function details(t){
 if(!fileOf(t))return null
 if(read.has(t))return read.get(t)
 const id='x1_'+keyOf(t),mark=stamp(fileOf(t))
 try{const saved=await tagCache('readonly',s=>s.get(id));if(saved?.id===mark){read.set(t,saved.value);return saved.value}}catch{}
 let value={chapters:[],lyrics:null}
 try{
  const d=await window.readDetails(fileOf(t)),timed=d.lyrics.find(l=>l.lines.length>1),words=d.lyrics.map(l=>l.text).find(x=>x.trim())
  // A timed text may also be kept as one plain field.
  const own=words&&parseLyrics(words)
  value={chapters:tidy(d.chapters),lyrics:own?.lines?own:timed?{lines:timed.lines.map(x=>({at:x.at,text:clean(x.text)}))}:own||null}
 }catch{}
 read.set(t,value);tagCache('readwrite',s=>s.put({id:mark,value},id)).catch(()=>{})
 return value
}

// --- Chapters
const LIMIT=.75
window.checkChapters=c=>c&&typeof c==='object'&&Array.isArray(c.list)?{from:['file','cue','auto','own'].includes(c.from)?c.from:'own',list:tidy(c.list.filter(x=>x&&typeof x==='object')),...(Array.isArray(c.found)?{found:c.found.filter(x=>Number.isFinite(x?.at)&&Number.isFinite(x.strength)).slice(0,80).map(({at,strength})=>({at,strength}))}:{})}:undefined
const recordOf=t=>getData('chapters_'+keyOf(t))
window.chaptersOf=t=>{const own=recordOf(t)?.list??read.get(t)?.chapters??[];return own.length>1?own:[]}
function setChapters(t,record){put('chapters_'+keyOf(t),record,false);if(t===current)refresh()}
const nameOf=(c,i)=>c.name||'Capitolul '+(i+1)
const indexAt=(list,s)=>{let i=-1;while(i+1<list.length&&list[i+1].at<=s+.05)i++;return i}
window.chapterShares=()=>{const d=current&&lengthOf(current);return d?chaptersOf(current).filter(c=>c.at>0&&c.at<d).map(c=>c.at/d):[]}
window.stepChapter=step=>{
 const list=current?chaptersOf(current):[];if(!list.length)return
 const s=clock(),i=indexAt(list,s)
 seekTo(step>0?list[i+1]?.at??s:i<0?0:s-list[i].at>4?list[i].at:list[Math.max(0,i-1)].at);drawBar()
}
const long=t=>!!fileOf(t)&&lengthOf(t)>=600
let search=null,shownBar=''
function drawBar(){
 const t=current,list=t?chaptersOf(t):[],bar=$('chapterBar'),mine=!!search&&search.track===t,offer=!list.length&&(mine||long(t)&&!recordOf(t)&&!window.castPlayer)
 bar.hidden=!list.length&&!offer
 const i=indexAt(list,clock()),n=Math.max(0,i),text=list.length?list[n].name?(n+1)+' din '+list.length+' · '+list[n].name:'Capitolul '+(n+1)+' din '+list.length:mine?'Se caută capitolele · '+search.done+'%':'Detectează capitolele'
 const key=[bar.hidden,text,list.length].join();if(key===shownBar)return;shownBar=key
 $('chapPrev').hidden=$('chapNext').hidden=!list.length;$('chapName').textContent=text;$('chapName').ariaLabel=list.length?'Capitole, '+text:text
 $('chapNext').disabled=i>=list.length-1
}
$('chapPrev').onclick=()=>window.stepChapter(-1);$('chapNext').onclick=()=>window.stepChapter(1)
$('chapName').onclick=()=>chaptersOf(current).length||search?show('Capitole'):detect(current)
// The recording comes in pieces of a minute. A locked screen pauses the work.
async function* pieces(t){
 const decode=async b=>{const x=await new OfflineAudioContext(1,1,8000).decodeAudioData(b),n=x.numberOfChannels,y=x.getChannelData(0).slice();if(n>1){const z=x.getChannelData(1);for(let i=0;i<y.length;i++)y[i]=(y[i]+z[i])/2}return y}
 const file=fileOf(t),cut=await window.openPieces(file,{seconds:60,length:lengthOf(t)}).catch(()=>null)
 if(cut){
  // A damaged minute is counted as silence, so that the later chapters keep their place.
  const each=(cut.seconds||lengthOf(t)||60*cut.count)/cut.count,most=Math.max(1,cut.count*.2);let bad=0
  for(let i=0;i<cut.count;i++){
   while(document.hidden)await new Promise(r=>document.addEventListener('visibilitychange',r,{once:true}))
   let data=null
   try{const x=await cut.get(i);if(x)data=await decode(x.buffer)}catch{}
   if(!data&&++bad>most)break
   yield [data||new Float32Array(Math.round(each*8000)),(i+1)/cut.count]
   await new Promise(r=>setTimeout(r,15))
  }
  if(bad<=most)return
  if(bad<cut.count&&cut.count>3)throw Error('decode')
 }
 // The whole recording is in memory here, so a phone gets a lower limit.
 if(lengthOf(t)>(direct.captureStream?10800:4500)||file.size>4e8)throw Error('size')
 yield [await decode(await file.arrayBuffer()),1,true]
}
function listFrom(t,found,count){
 const old=chaptersOf(t),picked=found.slice(0,count).map(x=>x.at).sort((x,y)=>x-y)
 return [0,...picked].map(at=>({at,name:old.find(o=>Math.abs(o.at-at)<2)?.name||''}))
}
async function detect(t){
 if(search)return notify('Se analizează deja o piesă.')
 if(!fileOf(t))return notify(t?.cloud?'Alege „Descarcă pe dispozitiv” din meniul piesei, apoi detectează capitolele.':'Detectarea funcționează pentru fișierele de pe acest dispozitiv.')
 const job=search={track:t,done:0},worker=new Worker('chapters.js');drawBar();if(pageOpen('Capitole'))show('Capitole')
 try{
  worker.postMessage({cmd:'start'})
  for await(const [data,done,whole] of pieces(t)){
   if(!tracks.includes(t))throw Error('gone')
   if(whole)worker.postMessage({cmd:'start'})
   worker.postMessage({cmd:'add',data},[data.buffer]);job.done=Math.min(99,Math.round(done*100));drawBar()
   const o=$('chapterProgress');if(o)o.textContent='Se analizează · '+job.done+'%'
  }
  const {seconds:heard,found}=await new Promise((ok,no)=>{worker.onmessage=e=>ok(e.data.result);worker.onerror=no;worker.postMessage({cmd:'end',id:1})})
  // Slices lose a few hundredths of a second each; the known length puts them back.
  const d=lengthOf(t),k=d&&Math.abs(d/heard-1)<.04?d/heard:1,fixed=found.slice(0,80).map(x=>({at:Math.round(x.at*k*10)/10,strength:x.strength})),count=fixed.filter(x=>x.strength>=LIMIT).length
  setChapters(t,{from:'auto',found:fixed,list:listFrom(t,fixed,count)})
  message(count?'Capitole găsite: '+(count+1):'Nu am găsit schimbări clare. Poți adăuga capitole manual.')
 }catch(e){message(e.message==='size'?'Formatul acestui fișier nu poate fi citit pe bucăți, iar întreg este prea mare pentru acest dispozitiv.':e.message==='gone'?'':'Dispozitivul nu poate citi acest fișier'+(/\.\w+$/.test(fileOf(t).name)?' '+fileOf(t).name.split('.').pop().toUpperCase():'')+'. Capitolele se pot adăuga manual.')}
 finally{worker.terminate();search=null;drawBar();if(pageOpen('Capitole'))show('Capitole')}
}
// A plain button: the file field of a browser speaks its own language.
function chooser(label,accept,change){
 const file=el('input','',panel);file.type='file';file.accept=accept;file.ariaLabel=label;file.hidden=true;file.onchange=()=>file.files[0]&&change(file.files[0])
 act(label,()=>file.click())
}
const pageOpen=name=>$('studio').open&&window.studioPage===name
views['Capitole']=()=>{
 const t=current;if(!t)return note('Pornește o piesă pentru a vedea capitolele.')
 const own=recordOf(t),list=(own?.list||read.get(t)?.chapters||[]).map(c=>({...c})),save=next=>{setChapters(t,{...own,from:own?.from||'own',list:tidy(next)})},again=()=>show('Capitole')
 title(meta(t).name)
 if(search?.track===t)el('p','Se analizează · '+search.done+'%',panel).id='chapterProgress'
 else if(list.length<2)note(t.file?'Unda ascultă piesa și găsește momentele în care se schimbă melodia. Analiza rulează pe acest dispozitiv.':'Pentru piesele online poți adăuga capitolele manual.')
 const now=indexAt(list,clock())
 if(list.length>1||own?.list.length===1&&own.list[0].at>0)list.forEach((c,i)=>{
  const row=el('div','',panel,'chapter'+(i===now?' now':''))
  act(fmt(c.at),()=>{if(t===current)seekTo(c.at);close()},row).ariaLabel='Redă '+nameOf(c,i)
  const name=el('input','',row);name.value=c.name;name.placeholder='Capitolul '+(i+1);name.maxLength=160;name.ariaLabel='Denumirea capitolului '+(i+1)
  name.onchange=()=>{list[i].name=name.value;save(list)}
  act('×',()=>{save(list.filter(x=>x!==c));again()},row).ariaLabel='Șterge '+nameOf(c,i)
 })
 if(own?.found?.length&&!search)range('Număr de capitole',1,own.found.length+1,Math.min(own.list.length,own.found.length+1),v=>{setChapters(t,{...own,list:listFrom(t,own.found,v-1)});clearTimeout(wait);wait=setTimeout(()=>{if(pageOpen('Capitole')&&t===current){const y=$('studio').scrollTop;again();$('studio').scrollTop=y}},450)})
 if(t===current&&!window.castPlayer)act('Adaugă capitol la '+fmt(clock()),()=>{const at=clock();if(t!==current)return;save([...(list.length||at<1?list:[{at:0,name:''}]),{at,name:''}]);again()})
 if((fileOf(t)||t.cloud)&&!search)act(own?.found?'Detectează din nou':'Detectează capitolele',()=>detect(t),panel).className=list.length<2?'primary':''
 chooser('Importă dintr-un fișier CUE','.cue',async f=>{
  try{const parts=parseCue(await textOf(f)),part=parts.find(p=>base(p.name)===base(t.file?.name||''))||parts[0];if(!(part?.list.length>1))throw 0;setChapters(t,{from:'cue',list:part.list});again();notify('Capitole importate: '+part.list.length)}catch{notify('Fișierul CUE nu conține capitole valide.')}
 })
 if(list.length>1)act('Șterge capitolele',()=>{if(!confirm('Ștergi toate capitolele acestei piese?'))return;setChapters(t,{from:'own',list:[]});again()}).classList.add('danger')
 panel.querySelector('.now')?.scrollIntoView({block:'nearest'})
}
let wait

// --- Words
let words=null,wordsFor=null,active=-1,touched=-1e9
const lyricsKey=t=>'lyrics_'+(typeof t==='string'?t:keyOf(t))
const stored=t=>db?request(db.transaction('data').objectStore('data').get(lyricsKey(t))):Promise.resolve()
window.checkLyrics=l=>{
 if(!l||typeof l!=='object')return
 const shift=Number.isFinite(l.shift)?Math.max(-30,Math.min(30,l.shift)):0
 if(Array.isArray(l.lines)){const lines=l.lines.filter(x=>Number.isFinite(x?.at)&&typeof x.text==='string').slice(0,3000).map(x=>({at:x.at,text:x.text.slice(0,400)}));if(lines.length>1)return {lines,shift}}
 if(typeof l.text==='string'&&l.text.trim())return {text:l.text.slice(0,60000)}
}
window.keepLyrics=async(key,l)=>{if(!await stored(key))await write(lyricsKey(key),l)}
window.allLyrics=async()=>{const all=new Map();for(const t of tracks){const l=window.checkLyrics(await stored(t).catch(()=>{}));if(l)all.set(keyOf(t),l)}return all}
async function setLyrics(t,l){await write(lyricsKey(t),l||{none:true});if(t===current){wordsFor=null;await load()}}
window.lyricsReady=()=>wordsFor===current&&!!words
let turn=0
async function load(){
 const t=current;if(wordsFor===t)return
 // Only the last reading counts: words may be added while the file is still read.
 const mine=++turn
 wordsFor=t;words=null;active=-1;drawWords()
 if(!t)return drawBar()
 try{
  const own=await stored(t),inside=await details(t);if(current!==t||mine!==turn)return
  words=own?window.checkLyrics(own)||null:inside?.lyrics||null
 }catch{}
 if(mine!==turn)return
 drawWords();refresh()
}
const box=$('words'),toggle=$('wordsView')
function drawWords(){
 const usable=!!words;toggle.hidden=!usable
 if(!usable&&!box.hidden)open(false)
 box.replaceChildren();box.classList.toggle('timed',!!words?.lines);active=-1
 if(!usable)return
 if(words.lines)words.lines.forEach((l,i)=>{const b=document.createElement('button');b.textContent=l.text||'♪';b.onclick=e=>{e.stopPropagation();touched=-1e9;seekTo(Math.max(0,l.at+(words.shift||0)));active=-1;follow()};box.append(b)})
 else for(const p of words.text.split(/\n{2,}/)){const e=document.createElement('p');e.textContent=p;box.append(e)}
 box.scrollTop=0;follow()
}
function open(on){
 if(on&&!$('spectrum').hidden)$('switchView').click()
 box.hidden=!on;toggle.setAttribute('aria-pressed',String(on));toggle.textContent=on?'Copertă':'Versuri';$('artwork').classList.toggle('words',on);active=-1;touched=-1e9;if(on)follow(true)
}
toggle.onclick=()=>open(box.hidden)
new MutationObserver(()=>{if(!$('spectrum').hidden&&!box.hidden)open(false)}).observe($('spectrum'),{attributes:true,attributeFilter:['hidden']})
const still=matchMedia('(prefers-reduced-motion:reduce)')
function follow(at){
 if(box.hidden||!words?.lines)return
 const s=clock()-(words.shift||0)+.15;let i=-1;while(i+1<words.lines.length&&words.lines[i+1].at<=s)i++
 if(i===active)return
 box.children[active]?.classList.remove('on');active=i;const line=box.children[Math.max(0,i)];if(i>=0)line.classList.add('on')
 // Somebody who reads ahead is not pulled back at once.
 if(performance.now()-touched<4000)return
 box.scrollTo({top:line.offsetTop-box.clientHeight*.42+line.offsetHeight/2,behavior:at||still.matches?'auto':'smooth'})
}
for(const e of ['touchstart','touchend','wheel','pointerdown'])box.addEventListener(e,x=>{if(e!=='pointerdown')x.stopPropagation();touched=performance.now()},{passive:true})
views['Versuri']=()=>{
 const t=current;if(!t)return note('Pornește o piesă pentru a adăuga versuri.')
 title(meta(t).name)
 if(!window.lyricsReady())note('Piesa nu are versuri. Adaugă un fișier LRC, sincronizat cu muzica, sau lipește textul.')
 else{
  note(words.lines?'Versuri sincronizate. Atinge un vers pentru a asculta de acolo.':'Versuri fără sincronizare.')
  if($('artwork').offsetWidth>150||$('goPlayer').offsetWidth)act('Afișează în Player',()=>{close();if($('goPlayer').offsetWidth)$('goPlayer').click();if(box.hidden)open(true)}).className='primary'
  if(words.lines){
   const row=el('div','',panel,'shift'),say=()=>{const v=words.shift||0;out.textContent=v?(v>0?'+':'−')+Math.abs(v).toFixed(1).replace('.',',')+' s':'La timp'},move=async v=>{const l={...words,shift:Math.max(-30,Math.min(30,Math.round(((words.shift||0)+v)*10)/10))};words=l;say();active=-1;follow();await write(lyricsKey(t),l)}
   act('Mai devreme',()=>move(-.5),row);const out=el('output','',row);act('Mai târziu',()=>move(.5),row);say()
  }
  const text=el('div','',panel,'wordsText')
  if(words.lines)words.lines.forEach(l=>{if(l.text)act(l.text,()=>{if(t===current)seekTo(Math.max(0,l.at+(words.shift||0)))},text)});else el('p',words.text,text)
 }
 chooser('Alege un fișier LRC sau text','.lrc,.txt',async f=>{const v=parseLyrics(await textOf(f).catch(()=>''));if(!v)return notify('Fișierul nu conține versuri.');await setLyrics(t,v);show('Versuri');notify(v.lines?'Versuri sincronizate adăugate.':'Versuri adăugate, fără sincronizare.')})
 const area=el('textarea','',panel);area.rows=5;area.placeholder='Lipește versurile aici';area.ariaLabel='Lipește versurile'
 act('Salvează textul',async()=>{const v=parseLyrics(area.value);if(!v)return notify('Adaugă mai întâi textul.');await setLyrics(t,v);show('Versuri')})
 if(window.lyricsReady())act('Elimină versurile',async()=>{if(!confirm('Elimini versurile acestei piese?'))return;await setLyrics(t,null);show('Versuri')}).classList.add('danger')
}
function refresh(){shownBar='';drawBar();window.redrawLine?.()}
eachPlayer(p=>{for(const e of ['timeupdate','seeked','loadedmetadata'])p.addEventListener(e,()=>{if(p===a){drawBar();follow();if(e==='loadedmetadata')window.redrawLine?.()}})})
setInterval(()=>{if(window.castPlayer&&!document.hidden){drawBar();follow()}},700)
new MutationObserver(()=>{if(wordsFor!==current)load();else drawBar()}).observe($('song'),{childList:true})
load()
})()
