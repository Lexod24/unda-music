;(()=>{
// The equalizer window. Applied values live in app.js (tone) and studio.js (chain).
const {cfg,bands,persist,reconfigure}=window.studioKit
const db=v=>(v>0?'+':v<0?'−':'')+Math.abs(v)+' dB'
const dialog=$('settings'),amount=$('amount'),deep=$('deep'),cross=$('cross')
const setOut=(input,text)=>{input.parentElement.querySelector('output').value=text;fillSlider(input)}
bands.forEach((f,i)=>{
 const l=document.createElement('label'),s=document.createElement('span'),n=document.createElement('input'),o=document.createElement('output')
 s.textContent=f<1000?f:f/1000+'k';Object.assign(n,{type:'range',min:-12,max:12,step:1});n.setAttribute('aria-label',f<1000?f+' herți':f/1000+' kiloherți')
 n.oninput=()=>{cfg.eq[i]=+n.value;reconfigure()}
 l.append(s,n,o);$('bands10').append(l)
})
let tenBands=false
const [simple,full]=$('eqViews').children
function view(ten){tenBands=ten;simple.setAttribute('aria-pressed',String(!ten));full.setAttribute('aria-pressed',String(ten));$('bands').hidden=ten;$('bands10').hidden=!ten;drawDots()}
simple.onclick=()=>view(false);full.onclick=()=>view(true)
// The points on the curve are the same bands as the sliders below.
const area=$('eqArea'),dots=$('eqDots'),place=f=>Math.log(f/30)/Math.log(600)*100
const now=()=>tenBands?cfg.eq:toneValues(),at=()=>(tenBands?bands:hz).map(f=>Math.max(2.5,Math.min(97.5,place(f))))
function drawDots(){
 // With 10 bands on top of a profile, the points stay on the curve that is heard.
 const v=tenBands?bands.map(f=>Math.max(-15,Math.min(15,curveAt(f)))):now();while(dots.children.length<v.length)dots.append(document.createElement('i'))
 while(dots.children.length>v.length)dots.lastChild.remove()
 dots.className=tenBands?'ten':'';at().forEach((x,i)=>{dots.children[i].style.cssText=`left:${x}%;top:${(36-v[i]*2.25)/.76}%`})
}
let held=-1
function drag(e){
 const r=area.getBoundingClientRect(),v=Math.max(-12,Math.min(12,Math.round((36-(e.clientY-r.top)/r.height*76)/2.25)))
 if(tenBands){const n=Math.max(-12,Math.min(12,cfg.eq[held]+Math.round(v-curveAt(bands[held]))));if(n!==cfg.eq[held]){cfg.eq[held]=n;reconfigure()}return}
 if(now()[held]===v)return
 presets.Manual=toneValues();presets.Manual[held]=v;applyMode('Manual')
}
area.onpointerdown=e=>{
 if(e.button)return
 const r=area.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*100,all=at()
 held=all.reduce((n,p,i)=>Math.abs(p-x)<Math.abs(all[n]-x)?i:n,0);area.setPointerCapture(e.pointerId);drag(e)
}
area.onpointermove=e=>{if(held>=0)drag(e)}
area.onpointerup=area.onpointercancel=()=>{held=-1}
amount.oninput=()=>{eqAmount=amount.value/100;applyMode(mode)}
deep.oninput=()=>{cfg.virtualBass=+deep.value;reconfigure()}
cross.onchange=()=>{cfg.crossfeed=cross.checked;reconfigure()}
window.resetTone=()=>{Object.assign(cfg,{eq:Array(10).fill(0),bass:0,virtualBass:0,crossfeed:false,tuning:'',full:false});persist()}
// Own profiles hold the whole tone, not only the bands.
$('keepTone').onsubmit=e=>{
 e.preventDefault();const name=$('toneName').value.trim();if(!name)return
 const {amp,bass,balance,width,eq,virtualBass,crossfeed}=cfg
 cfg.saved=cfg.saved.filter(p=>p.name!==name).concat({name,amp,bass,balance,width,eq:eq.slice(),virtualBass,crossfeed,tone:toneValues()})
 persist();$('toneName').value='';drawMine()
}
function use(p){
 for(const k of ['amp','bass','balance','width'])cfg[k]=p[k]
 cfg.eq=p.eq.slice();cfg.crossfeed=p.crossfeed===true
 cfg.virtualBass=Number.isFinite(p.virtualBass)?Math.max(0,Math.min(100,p.virtualBass)):0;persist()
 if(p.tone){presets.Manual=p.tone.slice();applyMode('Manual')}else reconfigure()
}
function drawMine(){
 $('mine').replaceChildren(...cfg.saved.map(p=>{
  const s=document.createElement('span');button(s,p.name,()=>use(p))
  button(s,'×',()=>{cfg.saved=cfg.saved.filter(x=>x!==p);persist();drawMine()}).ariaLabel='Șterge profilul '+p.name;return s
 }))
}
window.drawTone=()=>{
 amount.value=Math.round(eqAmount*100);amount.disabled=mode==='Original'||mode==='Manual';setOut(amount,amount.value+'%');$('amountRow').style.opacity=amount.disabled?.45:1
 deep.value=cfg.virtualBass;setOut(deep,deep.value+'%');cross.checked=cfg.crossfeed
 ;[...$('bands10').children].forEach((l,i)=>{const n=l.querySelector('input');n.value=cfg.eq[i];n.setAttribute('aria-valuetext',db(cfg.eq[i]));setOut(n,db(cfg.eq[i]))})
 drawDots();window.keepOutput?.()
 $('hearOriginal').disabled=!(a===processed&&graph)||!!window.castPlayer||!!window.airRouting
 $('modes').querySelector('button:last-child').hidden=mode!=='Manual'&&!presets.Manual.some(Boolean)
}
// Hold to hear the track without tone changes, at the same level.
const hold=$('hearOriginal')
function original(on){if(on===window.isComparing())return;hold.classList.toggle('on',on);hold.textContent=on?'Se aude originalul':'Ține apăsat pentru original';window.setCompare(on)}
hold.addEventListener('pointerdown',e=>{if(!hold.disabled){hold.setPointerCapture?.(e.pointerId);original(true)}})
for(const n of ['pointerup','pointercancel','lostpointercapture','blur'])hold.addEventListener(n,()=>original(false))
hold.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();original(true)}})
hold.addEventListener('keyup',()=>original(false));hold.addEventListener('contextmenu',e=>e.preventDefault())
dialog.addEventListener('close',()=>original(false))
// The simple view shows six profiles. Everything else is one tap away, and what is
// already in use is named there.
const few=['Original','Bas cald','Voce','Rock','Pop','Căști']
function brief(on){
 dialog.classList.toggle('brief',on)
 for(const b of $('modes').children)b.classList.toggle('extra',!few.includes(b.dataset.mode))
 $('eqAll').textContent=cfg.eq.some(Boolean)||cfg.virtualBass||cfg.crossfeed||cfg.bass||cfg.amp||cfg.tuning?'Reglaje complete · unele sunt active':'Reglaje complete'
}
window.wholeEqualizer=()=>brief(false)
$('eqAll').onclick=()=>{brief(false);dialog.scrollTop=0;$('eqArea').focus?.()}
window.addEventListener('levelchange',()=>brief(window.undaLevel.simple))
const open=$('sound').onclick
$('sound').onclick=()=>{brief(window.undaLevel.simple);drawMine();view(cfg.eq.some(Boolean));showMode();open();dialog.scrollTop=0}
window.drawTone()
})()
// --- One sound per audio output. The browser names the outputs only after the user
// allows it. Everything stays in this browser.
;(()=>{
const {cfg,persist,adopt}=window.studioKit,md=navigator.mediaDevices,box=$('eachOutput'),info=$('outputNow')
const KEYS=['amp','bass','balance','width','virtualBass','crossfeed','tuning','full','quiet'],LIMIT=20
const possible=!!(direct.setSinkId&&md?.enumerateDevices)
let state={on:false,last:'',sounds:{}},busy=false,again=false,applying=false
try{const s=JSON.parse(localStorage.undaOutputs||'null');if(s&&typeof s.sounds==='object'&&s.sounds)state={on:s.on===true,last:String(s.last||''),sounds:s.sounds}}catch{}
const save=()=>{try{localStorage.undaOutputs=JSON.stringify(state)}catch{}}
async function find(){
 const all=(await md.enumerateDevices()).filter(d=>d.kind==='audiooutput'),real=all.filter(d=>!['default','communications'].includes(d.deviceId))
 if(window.undaSinkId)return real.find(d=>d.deviceId===window.undaSinkId)?.label||''
 const main=all.find(d=>d.deviceId==='default')
 if(!main)return real.length===1?real[0].label:''
 // The default entry repeats the name of the real one, after a translated prefix.
 return main.label&&((real.find(d=>d.label&&main.label.endsWith(d.label))||real.find(d=>d.groupId&&d.groupId===main.groupId))?.label||main.label)
}
const five=v=>Array.isArray(v)&&v.length===5&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=12)
const snapshot=()=>({mode,manual:presets.Manual.slice(),amount:eqAmount,eq:cfg.eq.slice(),...Object.fromEntries(KEYS.map(k=>[k,cfg[k]]))})
// Saved with every change the user makes, but never while playback is direct for a while.
window.keepOutput=()=>{
 if(!state.on||!state.last||applying||forceDirect||suspendedMode||window.airRouting||window.castPlayer)return
 const now=JSON.stringify(snapshot());if(JSON.stringify(state.sounds[state.last])===now)return
 delete state.sounds[state.last];state.sounds[state.last]=JSON.parse(now)
 for(const k of Object.keys(state.sounds).slice(0,-LIMIT))delete state.sounds[k]
 save()
}
function use(s){
 applying=true
 try{
  cfg.tuning='';adopt(s);persist()
  if(five(s.manual))presets.Manual=s.manual.slice()
  if(Number.isFinite(s.amount)&&s.amount>=0&&s.amount<=1.5)eqAmount=s.amount
  applyMode(Object.hasOwn(presets,s.mode)?s.mode:'Original')
 }finally{applying=false}
}
function paint(){
 $('perOutput').hidden=!possible;box.checked=state.on
 const name=window.outputName
 info.textContent=state.on?name?'Acum: '+name:'Ieșirea curentă nu are nume. Se păstrează sunetul comun.':name?'Acum: '+name+'. Unda va reține sunetul ales aici.':'Browserul va cere acces la microfon pentru a afișa numele ieșirilor. Unda nu înregistrează nimic.'
}
async function check(){
 if(!possible)return
 if(busy){again=true;return}
 busy=true
 try{
  do{
   again=false;const name=await find().catch(()=>'')
   if(window.airRouting||window.castPlayer)break
   window.outputName=name
   if(state.on&&name&&name!==state.last){
    window.keepOutput();const known=state.sounds[name],before=JSON.stringify(snapshot());state.last=name
    if(known){use(known);if(JSON.stringify(snapshot())!==before)message(name+' · '+(mode==='Manual'?'profil personalizat':mode))}
    window.keepOutput();save()
   }
  }while(again)
 }finally{busy=false}
 paint()
}
window.outputChanged=check
box.onchange=async()=>{
 if(!box.checked){state.on=false;save();return paint()}
 box.disabled=true
 try{
  if(!await find()){
   const stream=await md.getUserMedia({audio:true,video:false});stream.getTracks().forEach(t=>t.stop())
  }
  if(!await find())throw Error()
  state.on=true;await check()
 }catch{state.on=false;info.textContent='Browserul nu a oferit numele ieșirilor. Poți schimba profilul manual.';box.checked=false;box.disabled=false;return}
 box.disabled=false;paint()
}
md?.addEventListener?.('devicechange',check)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()})
eachPlayer(p=>{p.addEventListener('playing',()=>{if(p===a&&!document.hidden)check()})})
addEventListener('load',check);paint()
})()
