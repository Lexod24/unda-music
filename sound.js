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
const [simple,full]=$('eqViews').children
function view(ten){simple.setAttribute('aria-pressed',String(!ten));full.setAttribute('aria-pressed',String(ten));$('bands').hidden=ten;$('bands10').hidden=!ten}
simple.onclick=()=>view(false);full.onclick=()=>view(true)
amount.oninput=()=>{eqAmount=amount.value/100;applyMode(mode)}
deep.oninput=()=>{cfg.virtualBass=+deep.value;reconfigure()}
cross.onchange=()=>{cfg.crossfeed=cross.checked;reconfigure()}
window.resetTone=()=>{Object.assign(cfg,{eq:Array(10).fill(0),bass:0,virtualBass:0,crossfeed:false,tuning:''});persist()}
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
 $('hearOriginal').disabled=!(a===processed&&graph)||!!window.castPlayer||!!window.airRouting
 $('modes').querySelector('button:last-child').hidden=mode!=='Manual'&&!presets.Manual.some(Boolean)
}
// Hold to hear the track without tone changes, at the same level.
const hold=$('hearOriginal')
function original(on){if(on===window.isComparing())return;hold.classList.toggle('on',on);hold.textContent=on?'Auzi sunetul original':'Ține apăsat: sunetul original';window.setCompare(on)}
hold.addEventListener('pointerdown',e=>{if(!hold.disabled){hold.setPointerCapture?.(e.pointerId);original(true)}})
for(const n of ['pointerup','pointercancel','lostpointercapture','blur'])hold.addEventListener(n,()=>original(false))
hold.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();original(true)}})
hold.addEventListener('keyup',()=>original(false));hold.addEventListener('contextmenu',e=>e.preventDefault())
dialog.addEventListener('close',()=>original(false))
const open=$('sound').onclick
$('sound').onclick=()=>{drawMine();view(cfg.eq.some(Boolean));showMode();open();dialog.scrollTop=0}
window.drawTone()
})()
