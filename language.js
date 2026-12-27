// Romanian and English. The app is written in Romanian; in English every text is changed
// on its way to the screen, so names of pages and settings stay the same inside. Names of
// songs, artists and playlists are never translated.
;(()=>{
const LANGS=['ro','en']
let lang='ro'
try{
 const old=Object.keys(localStorage).some(k=>/^(undaStudio|undaSound|undaView|undaJoined|unda\.v2\.)/.test(k))
 // Read by studio.js too, before anything else is stored here.
 window.undaBefore=old
 lang=LANGS.includes(localStorage.undaLang)?localStorage.undaLang:old?'ro':'en'
 // Kept from the first start, so that later settings do not make a new installation look old.
 localStorage.undaLang=lang
}catch{}
window.undaLang={get now(){return lang},locale:lang==='en'?'en-GB':'ro-RO',set(v){if(!LANGS.includes(v)||v===lang)return;try{localStorage.undaLang=v}catch{}location.reload()}}
window.tr=s=>s
if(lang!=='en')return
document.documentElement.lang='en'

let exact,rules,cache
const pattern=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\\\{\\\}/g,'(.+?)')
function prepare(){
 exact=new Map();rules=[];cache=new Map();for(const [a,b] of window.undaEnglish||[])if(a.includes('{}'))rules.push([new RegExp('^'+pattern(a)+'$','s'),b,a.length-(a.match(/\{\}/g).length*6),a]);else exact.set(a,b)
 rules.sort((x,y)=>y[2]-x[2]);const plain=[...exact];for(const [a,b] of plain){const low=a[0].toLowerCase()+a.slice(1);if(!exact.has(low))exact.set(low,b[0].toLowerCase()+b.slice(1));const up=a[0].toUpperCase()+a.slice(1);if(!exact.has(up))exact.set(up,b[0].toUpperCase()+b.slice(1))}
}
const amount=s=>s.replace(/(\d),(\d+)(?=\s?(dB|kHz|Hz|MB|GB|KB|s|LUFS|×|\/|%|$))/g,'$1.$2')
function text(s,deep=0){
 const inner=s.trim();if(!inner||!/[a-zA-ZăâîșțĂÂÎȘȚ]/.test(inner))return amount(s)
 if(!exact)prepare()
 if(cache.has(inner))return s.replace(inner,()=>cache.get(inner))
 let out=exact.get(inner)
 if(out===undefined&&deep<5){
  for(const split of [' · ',' • '])if(out===undefined&&inner.includes(split)&&!rules.some(r=>r[3].includes(split.trim())&&r[0].test(inner)))out=inner.split(split).map(x=>text(x,deep+1)).join(split)
  if(out===undefined&&/^[·•›‹] /.test(inner))out=inner.slice(0,2)+text(inner.slice(2),deep+1)
  // „Mai mult bas”: the same rule, at the start of a sentence.
  if(out===undefined&&/^[A-ZĂÂÎȘȚ][a-zăâîșț]/.test(inner)&&!rules.some(r=>r[0].test(inner))&&!inner.includes(', ')){const low=inner[0].toLowerCase()+inner.slice(1);if(rules.some(r=>r[0].test(low))){const t=text(low,deep+1);out=t[0].toUpperCase()+t.slice(1)}}
  if(out===undefined)for(const [r,b] of rules){const m=inner.match(r);if(m){let i=1;out=b.replace(/\{\}/g,()=>text(m[i++],deep+1));break}}
  if(out===undefined&&inner.includes(', ')){const l=inner.split(', '),t=l.map(x=>text(x,deep+1));if(l.every((x,i)=>t[i]!==x||/^[\d\s.,:]+$/.test(x)))out=t.join(', ')}
  if(out===undefined&&/[.!?] [A-ZĂÂÎȘȚ]/.test(inner)){const l=inner.match(/[^.!?]+[.!?]+(\s|$)|.+$/g),t=l.map(x=>exact.get(x.trim()));if(t.every(Boolean))out=t.join(' ')}
 }
 out=amount(out??inner);if(cache.size>3000)cache.clear();cache.set(inner,out);return s.replace(inner,()=>out)
}
window.tr=s=>typeof s==='string'?text(s):s

// Names that belong to the listener.
const NAMES='.title b,#song,#carSong,#trackName,#transferName,.cloudList,.cloudPath,.qrow>span,#mini b,.tile b,.hero b,.lyrics,#words,#farSong,#farArtist,#farNext button,.wordsText,.yearLine b,#missingName,script,style,textarea',SMALL='#identity,.title small,#artist,#carArtist,.tile small,.hero small,#mini small'
const own=e=>!!e?.closest?.(NAMES),known=/^(Bibliotecă pe acest dispozitiv|Cont Unda|Unda • Demo|Import local|Transfer|Reconectează|De reconectat|Link (salvat|reconectat)|Dropbox|Google Drive|.* · (Online|Dropbox|Google Drive))$/
const ATTR=['aria-valuetext','aria-label','title','placeholder','alt','label']
function node(n){
 if(n.nodeType===3){const e=n.parentElement;if(!e||own(e)||e.closest(SMALL)&&!known.test(n.data.trim())&&!/^\s*(· )?\d+ BPM$/.test(n.data))return;const t=text(n.data);if(t!==n.data)n.data=t;return}
 if(n.nodeType!==1||n.closest('script,style'))return
 if(!own(n)||n.tagName==='TEXTAREA'||n.id==='words')for(const a of ATTR){const v=n.getAttribute(a);if(v){const t=text(v);if(t!==v)n.setAttribute(a,t)}}
 for(const c of n.childNodes)node(c)
}
new MutationObserver(list=>{for(const m of list)if(m.type==='childList')m.addedNodes.forEach(node);else node(m.type==='characterData'?m.target:Object.assign(m.target))}).observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTR})
for(const f of ['confirm','alert','prompt']){const was=window[f].bind(window);window[f]=(s,...r)=>was(text(String(s)),...r)}
})()
