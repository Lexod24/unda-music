// One device controls the music of another, over the direct connection made in Transfer.
// The device that plays is asked first, and can end it at any time.
;(()=>{
const {panel,views,show,notify,el,act,title,note,meta}=window.studioKit
const PAGE='Telecomandă',K=()=>window.transferKit,ready=()=>!!K()?.link?.ready,pageOpen=()=>$('studio').open&&window.studioPage===PAGE,redraw=()=>{if(pageOpen())show(PAGE)}
const text=(s,n)=>typeof s==='string'?s.replace(/[\u0000-\u001f]/g,' ').slice(0,n):'',num=(n,low,high)=>Number.isFinite(n)?Math.min(high,Math.max(low,n)):low
// role: 'here' plays the music, 'there' holds the remote control.
let role='',step='',want=false,far=null,got=0,said='',lock=null,cover='',coverFor=''
async function awake(on){if(!on){lock?.release?.().catch(()=>{});lock=null;return}try{lock??=await navigator.wakeLock?.request('screen')}catch{}}
function stop(tell=true){const was=role||step;if(tell&&was)K()?.say({t:'r-end'});role=step='';far=null;coverFor='';awake(false)}
// --- The device that plays
const paused=()=>$('play').ariaLabel!=='Pauză'
async function picture(){
 const src=$('cover').src;if(src===coverFor)return;coverFor=src;cover=''
 try{const i=new Image();if(/^https?:/.test(src)&&!src.startsWith(location.origin))i.crossOrigin='anonymous';i.src=src;await i.decode();const c=document.createElement('canvas'),s=Math.min(i.naturalWidth,i.naturalHeight);c.width=c.height=280;c.getContext('2d').drawImage(i,(i.naturalWidth-s)/2,(i.naturalHeight-s)/2,s,s,0,0,280,280);const d=c.toDataURL('image/jpeg',.8);if(coverFor===src){cover=d;if(role==='here')K().say({t:'r-cover',cover})}}catch{if(coverFor===src&&role==='here')K().say({t:'r-cover',cover:''})}
}
let last=0,later=null
function tell(){
 if(role!=='here'||!ready())return
 // Many changes at once become one message.
 const rest=250-(Date.now()-last);if(rest>0){later??=setTimeout(()=>{later=null;tell()},rest);return}last=Date.now()
 const t=current,m=t&&meta(t),i=queue.indexOf(t),cast=window.castPlayer
 K().say({t:'r-state',song:m?.name||'',artist:m?.artist||t?.source||'',paused:paused(),at:cast?cast.time():a.currentTime||0,long:Number.isFinite(a.duration)?a.duration:t?.duration||0,volume:a.volume,like:!!t?.like,next:queue.slice(i+1,i+41).filter(x=>!missing(x)).map(x=>[keyOf(x),meta(x).name.slice(0,160),(meta(x).artist||'').slice(0,120)])});picture()
}
const DO={toggle:()=>$('play').click(),next:()=>$('next').click(),prev:()=>$('prev').click(),like:()=>$('like').click(),seek:v=>seekTo(num(v,0,1e6)),volume:v=>{if($('vol').disabled)return;a.volume=num(v,0,1);$('vol').value=a.volume;fillSlider($('vol'))},jump:k=>{const t=queue.find(x=>keyOf(x)===k);if(!t||missing(t))return;window.castPlayer?window.castPlayer.jump(t):select(t)}}
function heard(x){
 if(x.t==='r-ask'){if(role||step)stop(false);step='asked';said='';if($('studio').open&&!pageOpen()&&window.studioPage!=='Transfer între dispozitive')message(K().link.name+' vrea să controleze muzica. Deschide Meniu → Telecomandă.');else show(PAGE);return}
 if(x.t==='r-yes'&&step==='asking'){step='';role='there';far=null;awake(true);if(pageOpen())redraw();return}
 if(x.t==='r-no'&&step==='asking'){step='';said='Cererea a fost refuzată pe celălalt dispozitiv.';redraw();return}
 if(x.t==='r-end'){const was=role;stop(false);said=was?'Telecomanda a fost oprită.':'';redraw();if(was&&!pageOpen())message(said);return}
 if(x.t==='r-do'){if(role==='here'&&Object.hasOwn(DO,x.do)){DO[x.do](x.v);setTimeout(tell,60)}return}
 if(role!=='there')return
 if(x.t==='r-cover'){const c=typeof x.cover==='string'&&x.cover.length<2e5&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x.cover)?x.cover:'';cover=c;const i=$('farCover');if(i)i.src=c||'0.jpg';return}
 if(x.t==='r-state'){far={song:text(x.song,300),artist:text(x.artist,300),paused:!!x.paused,at:num(x.at,0,1e6),long:num(x.long,0,1e6),volume:num(x.volume,0,1),like:!!x.like,next:(Array.isArray(x.next)?x.next:[]).slice(0,40).filter(n=>Array.isArray(n)&&typeof n[0]==='string'&&n[0].length<80).map(n=>[n[0],text(n[1],160),text(n[2],120)])};got=Date.now();if(pageOpen()&&!$('farPlay'))redraw();else paint()}
}
const events=['play','pause','playing','seeked','loadedmetadata','volumechange','ended'];eachPlayer(p=>{for(const n of events)p.addEventListener(n,()=>{if(p===a)tell()})})
new MutationObserver(tell).observe($('song'),{childList:true,characterData:true,subtree:true})
new MutationObserver(tell).observe($('like'),{attributes:true,attributeFilter:['class']})
setInterval(()=>{if(role==='here')tell();else if(role==='there'&&pageOpen())paint(true)},1000)
// --- The remote control
const order=(name,v)=>K().say({t:'r-do',do:name,...(v===undefined?{}:{v})})
let holding=0
const now=()=>far?Math.min(far.long||1e6,far.at+(far.paused?0:(Date.now()-got)/1000)):0
function paint(clock){
 if(!far||!$('farPlay'))return
 const at=now(),bar=$('farSeek');if(Date.now()-holding>700){bar.max=far.long||1;bar.value=at;fillSlider(bar)}bar.disabled=!far.long;$('farAt').textContent=fmt(at);$('farLong').textContent=far.long?fmt(far.long):'–:––';if(clock)return
 $('farSong').textContent=far.song||'Nicio piesă';$('farArtist').textContent=far.artist
 const p=$('farPlay');p.innerHTML=far.paused?I.Play:I.Pause;p.ariaLabel=far.paused?'Redă':'Pauză';const l=$('farLike');l.classList.toggle('liked',far.like);l.setAttribute('aria-pressed',String(far.like))
 if(Date.now()-holding>700){$('farVolume').value=far.volume;fillSlider($('farVolume'))}
 const key=JSON.stringify(far.next),box=$('farNext');if(box.dataset.key!==key){box.dataset.key=key;box.replaceChildren();if(far.next.length)el('h3','Urmează',box);for(const [k,n,w] of far.next){const b=button(box,'',()=>order('jump',k),'farRow');el('b',n,b);if(w)el('small',w,b)}}
}
function control(){
 const top=el('div','',panel,'far'),i=el('img','',top);i.id='farCover';i.alt='';i.src=cover||'0.jpg';el('b','',top).id='farSong';el('small','',top).id='farArtist'
 const line=el('div','',top,'farLine'),slider=(id,label,max,step_)=>{const s=el('input','',id==='farSeek'?line:top);s.type='range';s.id=id;s.min=0;s.max=max;s.step=step_;s.ariaLabel=label;return s}
 el('time','0:00',line).id='farAt';const seek=slider('farSeek','Poziția în piesă',1,1);el('time','',line).id='farLong'
 seek.oninput=()=>{holding=Date.now();$('farAt').textContent=fmt(+seek.value)};seek.onchange=()=>{holding=0;far.at=+seek.value;got=Date.now();order('seek',far.at)}
 const keys=el('div','',top,'farKeys');for(const [id,icon,label,job] of [['farLike','Heart','Favorite','like'],['farPrev','SkipBack','Precedenta','prev'],['farPlay','Play','Redă','toggle'],['farNextOne','SkipForward','Următoarea','next']]){const b=button(keys,'',()=>order(job));b.id=id;b.innerHTML=I[icon];b.ariaLabel=label}
 const loud=el('label','Volum pe celălalt dispozitiv',top,'farVolume'),v=slider('farVolume','Volum pe celălalt dispozitiv',1,.01);loud.append(v);let sent=0;v.oninput=()=>{holding=Date.now();if(Date.now()-sent>120){sent=Date.now();order('volume',+v.value)}};v.onchange=()=>order('volume',+v.value)
 el('div','',panel).id='farNext';paint()
}
views[PAGE]=()=>{
 if(!window.RTCPeerConnection)return note('Browserul de pe acest dispozitiv nu permite legătura directă necesară telecomenzii.')
 if(said)el('p',said,panel,'toneSay').setAttribute('role','status')
 if(!ready()){if(role||step)stop(false);note('Controlează muzica de pe laptop cu telefonul, sau invers. Dispozitivele se leagă direct, prin aceeași rețea Wi‑Fi, fără internet și fără cont.');act('Conectează dispozitivele',()=>{want=true;said='';show('Transfer între dispozitive')}).className='primary';return note('Conectarea se face o dată, cu două coduri QR, și ține cât timp Unda rămâne deschisă pe ambele.')}
 const name=K().link.name
 if(step==='asked'){title(name);el('p','Vrea să controleze muzica de pe acest dispozitiv.',panel,'toneSay');act('Permite',()=>{step='';role='here';coverFor='';last=0;K().say({t:'r-yes'});tell();redraw()}).className='primary';act('Refuză',()=>{step='';K().say({t:'r-no'});redraw()});return}
 if(step==='asking'){title(name);note('Se așteaptă acordul pe celălalt dispozitiv…');act('Renunță',()=>{stop();redraw()});return}
 if(role==='here'){title(name+' controlează muzica');note('Poți folosi în continuare și comenzile de aici. Păstrează Unda deschisă pe ambele dispozitive.');act('Oprește telecomanda',()=>{stop();said='';redraw()}).className='danger';return}
 if(role==='there'){if(far){control();act('Oprește telecomanda',()=>{stop();said='';redraw()})}else note('Se conectează…');return}
 title('Conectat cu '+name);act('Controlează muzica de acolo',()=>{said='';step='asking';K().say({t:'r-ask'});redraw()}).className='primary';note('Celălalt dispozitiv îți cere acordul o singură dată. Muzica se aude acolo, iar comenzile sunt aici.')
}
window.remoteKit={heard,get role(){return role},met(){if(!want)return false;want=false;show(PAGE);return true},gone(reason){if(!role&&!step)return;role=step='';far=null;awake(false);said=reason?'Legătura s-a întrerupt. Reconectează dispozitivele.':'';if(pageOpen())setTimeout(redraw)}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&role==='there'){lock=null;awake(true)}})
})()
