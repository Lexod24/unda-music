// Fuller sound at low volume. The ear loses bass first and then the very high notes when
// music is quiet; the equal loudness curves (ISO 226) tell by how much. About 60% of that
// is given back, so the sound stays natural. At full volume nothing changes.
;(()=>{
const {cfg,panel,views,reconfigure,el,title,note,show}=window.studioKit
const PAGE='Loudness',PART=[['lowshelf',78,.14],['lowshelf',338,.137],['highshelf',11000,.1]],MOST=30,FIXED={low:14,lower:24}
// An iPhone always answers 1: there the volume belongs to the phone.
const own=(()=>{const p=new Audio();p.volume=.5;return p.volume===.5&&!(/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)})()
const level=()=>cfg.quiet==='auto'&&!own?'low':cfg.quiet
// How far below full volume the music is heard, in dB.
const below=()=>!cfg.full?0:level()==='auto'?Math.min(MOST,Math.max(0,-20*Math.log10(Math.max(1e-3,+$('vol').value)))):FIXED[level()]
window.fullBands=()=>{const d=below();return PART.map(([type,frequency,k])=>({type,frequency,gain:Math.round(d*k*100)/100}))}
// Below full volume of Unda there is room for the added bass. With a fixed choice there is
// not, so the level is set together with the rest.
window.fullNeedsRoom=()=>cfg.full&&level()!=='auto'
let last=''
eachPlayer(p=>p.addEventListener('volumechange',()=>{
 if(p!==a||!cfg.full||level()!=='auto')return
 const now=String(below());if(now===last)return
 last=now;if(a===processed)window.tuneStudio?.()
 const o=$('fullNow');if(o)o.textContent=said()
}))
const db=v=>(Math.round(v*10)/10).toFixed(1).replace('.',',')
const said=()=>{const d=below();return !cfg.full?'Oprit. Se aude sunetul obișnuit.':d<1?'La volumul de acum nu este nevoie de completare.':'Acum: bas +'+db(d*.277)+' dB, înalte +'+db(d*.1)+' dB.'}
views[PAGE]=()=>{
 note('Când asculți încet, urechea pierde din bas și din înalte. Unda le completează discret, iar la volum mare sunetul rămâne neschimbat.')
 const l=el('label','',panel,'switchRow');el('span','Sunet plin la volum mic',l);const i=el('input','',l);i.type='checkbox';i.checked=cfg.full;i.id='fullOn'
 i.onchange=()=>{
  cfg.full=i.checked
  // On a phone the volume comes from its buttons, which a page cannot read.
  if(cfg.full&&cfg.quiet==='auto'&&matchMedia('(pointer:coarse)').matches&&+$('vol').value===1)cfg.quiet='low'
  reconfigure();show(PAGE);$('fullOn').focus()}
 if(cfg.full){
  title('Cum asculți')
  const box=el('div','',panel,'levels');box.setAttribute('role','group');box.ariaLabel='Cum asculți'
  for(const [id,name] of [own&&['auto','Automat'],['low','Încet'],['lower','Foarte încet']].filter(Boolean))button(box,name,()=>{cfg.quiet=id;reconfigure();show(PAGE);panel.querySelector('.levels [aria-pressed=true]').focus()}).setAttribute('aria-pressed',String(level()===id))
  note(level()==='auto'?'Urmează volumul din Unda. Dacă reglezi volumul din telefon, din calculator sau de la căști, alege „Încet” sau „Foarte încet”.':'Alege opțiunea potrivită volumului la care asculți. Când dai mai tare, oprește funcția.')
 }
 const o=el('p',said());o.id='fullNow';o.setAttribute('role','status')
 if(current&&(window.castPlayer||window.airRouting||!playsHere(current)))note('Procesarea se aplică pieselor locale, pe acest dispozitiv.')
}
window.fullKit={own,below}
})()
