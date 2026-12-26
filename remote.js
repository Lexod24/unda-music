// One device controls the music of another. Devices of the same account find each other and
// need no consent, on any network (nearby.js). Without an account: over the direct connection
// made in Transfer, where the device that plays is asked first. Both can end it at any time.
;(()=>{
const {panel,views,show,notify,el,act,title,note,meta}=window.studioKit
const PAGE='Telecomandă',K=()=>window.transferKit,ready=()=>!!K()?.link?.ready,pageOpen=()=>$('studio').open&&window.studioPage===PAGE,redraw=()=>{if(pageOpen())show(PAGE)}
const text=(s,n)=>typeof s==='string'?s.replace(/[\u0000-\u001f]/g,' ').slice(0,n):'',num=(n,low,high)=>Number.isFinite(n)?Math.min(high,Math.max(low,n)):low
// role: 'here' plays the music, 'there' holds the remote control.
let role='',step='',want=false,far=null,got=0,said='',lock=null,cover='',coverFor='',wait=0,mute=false,ended={id:'',at:0},alive=0
// The line to the other device: direct, or through the account.
const direct_={near:true,id:'near',say:x=>K()?.say(x),get name(){return K()?.link?.name||''}};let line=direct_
async function awake(on){if(!on){lock?.release?.().catch(()=>{});lock=null;return}try{lock??=await navigator.wakeLock?.request('screen')}catch{}}
function stop(tell=true){const was=role||step;if(was){ended={id:line.id,at:Date.now()};if(tell)line.say({t:'r-end'})}role=step='';clearTimeout(wait);mute=false;far=null;coverFor='';awake(false)}
// --- The device that plays
const paused=()=>$('play').ariaLabel!=='Pauză'
async function picture(){
 const src=$('cover').src;if(src===coverFor)return;coverFor=src;cover=''
 try{const i=new Image();if(/^https?:/.test(src)&&!src.startsWith(location.origin))i.crossOrigin='anonymous';i.src=src;await i.decode();const c=document.createElement('canvas'),s=Math.min(i.naturalWidth,i.naturalHeight);c.width=c.height=280;c.getContext('2d').drawImage(i,(i.naturalWidth-s)/2,(i.naturalHeight-s)/2,s,s,0,0,280,280);const d=c.toDataURL('image/jpeg',.8);if(coverFor===src){cover=d;if(role==='here')line.say({t:'r-cover',cover})}}catch{if(coverFor===src&&role==='here')line.say({t:'r-cover',cover:''})}
}
let last=0,later=null,print='',place=[0,0],blocked=false
function tell(force){
 if(role!=='here'||line.near&&!ready())return
 // Nobody has asked for anything for a long time: nothing more is sent until then.
 if(!line.near&&Date.now()-alive>10*60e3)return stop(false)
 if(force)print=''
 // Many changes at once become one message.
 const rest=250-(Date.now()-last);if(rest>0){later??=setTimeout(()=>{later=null;tell()},rest);return}last=Date.now()
 const t=current,m=t&&meta(t),i=queue.indexOf(t),cast=window.castPlayer
 const state={t:'r-state',song:m?.name||'',artist:m?.artist||t?.source||'',paused:paused(),at:cast?cast.time():a.currentTime||0,long:Number.isFinite(a.duration)?a.duration:t?.duration||0,volume:a.volume,like:!!t?.like,next:queue.slice(i+1,i+41).filter(x=>!missing(x)).map(x=>[keyOf(x),meta(x).name.slice(0,160),(meta(x).artist||'').slice(0,120)]),...(blocked&&{blocked})},{at,...rest_}=state,mark=JSON.stringify(rest_),due=place[0]+(state.paused?0:(Date.now()-place[1])/1000*a.playbackRate)
 // The other side counts the seconds itself; only changes are sent.
 if(mark!==print||Math.abs(at-due)>1.5){print=mark;place=[at,Date.now()];line.say(state)}
 picture()
}
const DO={toggle:()=>$('play').click(),next:()=>$('next').click(),prev:()=>$('prev').click(),like:()=>$('like').click(),seek:v=>seekTo(num(v,0,1e6)),volume:v=>{if($('vol').disabled)return;a.volume=num(v,0,1);$('vol').value=a.volume;fillSlider($('vol'))},jump:k=>{const t=queue.find(x=>keyOf(x)===k);if(!t||missing(t))return;window.castPlayer?window.castPlayer.jump(t):select(t)}}
function begin(from){
 if((role||step)&&line.id!==from.id)stop();line=from;step='';role='here';coverFor='';alive=Date.now();last=0;line.say({t:'r-yes'});tell(true)
 if(pageOpen())redraw();else message(from.name+' controlează muzica.')
}
function perform(x){
 if(!Object.hasOwn(DO,x.do))return
 alive=Date.now();const start=x.do==='toggle'&&paused();DO[x.do](x.v);setTimeout(()=>tell(true),60)
 // A browser may refuse to start the sound before the first touch on that device.
 if(start||['next','prev','jump'].includes(x.do))setTimeout(()=>{const no=paused()&&navigator.userActivation?.hasBeenActive===false;if(no!==blocked){blocked=no;tell(true)}},1200)
}
function heard(x,from=direct_){
 const same=line.id===from.id
 if(x.t==='r-ask'){
  if(!from.near)return begin(from)
  if(role||step)stop(!same);line=from;step='asked';said='';if($('studio').open&&!pageOpen()&&window.studioPage!=='Transfer între dispozitive')message(from.name+' vrea să controleze muzica. Deschide Meniu → Telecomandă.');else show(PAGE);return}
 if(x.t==='r-do'||x.t==='r-hi'){
  if(role==='here'&&same){alive=Date.now();if(x.t==='r-hi')tell(true);else perform(x);return}
  // The account is the consent, so a control that was interrupted goes on by itself.
  if(from.near||role||step||ended.id===from.id&&Date.now()-ended.at<4000)return
  begin(from);if(x.t==='r-do')perform(x);return}
 if(!same||!role&&!step){if(!from.near&&/^r-(yes|state)$/.test(x.t))from.say({t:'r-end'});return}
 if(x.t==='r-yes'&&step==='asking'){clearTimeout(wait);step='';role='there';far=null;cover='';awake(true);redraw();return}
 if(x.t==='r-no'&&step==='asking'){step='';said='Cererea a fost refuzată pe celălalt dispozitiv.';redraw();return}
 if(x.t==='r-end'){const was=role;stop(false);said=was?'Telecomanda a fost oprită.':'';redraw();if(was&&!pageOpen())message(said);return}
 if(role!=='there')return
 if(x.t==='r-cover'){const c=typeof x.cover==='string'&&x.cover.length<2e5&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x.cover)?x.cover:'';cover=c;const i=$('farCover');if(i)i.src=c||'0.jpg';return}
 if(x.t==='r-state'){clearTimeout(wait);wait=0;mute=false;far={blocked:!!x.blocked,song:text(x.song,300),artist:text(x.artist,300),paused:!!x.paused,at:num(x.at,0,1e6),long:num(x.long,0,1e6),volume:num(x.volume,0,1),like:!!x.like,next:(Array.isArray(x.next)?x.next:[]).slice(0,40).filter(n=>Array.isArray(n)&&typeof n[0]==='string'&&n[0].length<80).map(n=>[n[0],text(n[1],160),text(n[2],120)])};got=Date.now();if(pageOpen()&&!$('farPlay'))redraw();else paint()}
}
const events=['play','pause','playing','seeked','loadedmetadata','volumechange','ended'];eachPlayer(p=>{for(const n of events)p.addEventListener(n,()=>{if(p===a)tell()})})
new MutationObserver(()=>tell()).observe($('song'),{childList:true,characterData:true,subtree:true})
new MutationObserver(()=>tell()).observe($('like'),{attributes:true,attributeFilter:['class']})
let hi=0;setInterval(()=>{if(role==='there'&&!line.near&&!document.hidden&&Date.now()-hi>240e3){hi=Date.now();line.say({t:'r-hi'})}if(role==='here')tell();else if(role==='there'&&pageOpen())paint(true)},1000)
// --- The remote control
const order=(name,v)=>{line.say({t:'r-do',do:name,...(v===undefined?{}:{v})});if(!line.near&&!wait)wait=setTimeout(()=>{wait=0;if(role==='there'){mute=true;paint()}},8000)}
let holding=0
const now=()=>far?Math.min(far.long||1e6,far.at+(far.paused?0:(Date.now()-got)/1000)):0
function paint(clock){
 if(!far||!$('farPlay'))return
 const at=now(),bar=$('farSeek');if(Date.now()-holding>700){bar.max=far.long||1;bar.value=at;fillSlider(bar)}bar.disabled=!far.long;$('farAt').textContent=fmt(at);$('farLong').textContent=far.long?fmt(far.long):'–:––';if(clock)return
 const n=$('farNote');n.textContent=mute?line.name+' nu răspunde. Verifică dacă Unda este deschisă acolo și dacă există internet.':far.blocked?'Browserul de acolo cere o primă atingere. Apasă o dată Redă pe '+line.name+', apoi folosește comenzile de aici.':'';n.hidden=!n.textContent
 $('farSong').textContent=far.song||tr('Nicio piesă');$('farArtist').textContent=far.artist
 const p=$('farPlay');p.innerHTML=far.paused?I.Play:I.Pause;p.ariaLabel=far.paused?'Redă':'Pauză';const l=$('farLike');l.classList.toggle('liked',far.like);l.setAttribute('aria-pressed',String(far.like))
 if(Date.now()-holding>700){$('farVolume').value=far.volume;fillSlider($('farVolume'))}
 const key=JSON.stringify(far.next),box=$('farNext');if(box.dataset.key!==key){box.dataset.key=key;box.replaceChildren();if(far.next.length)el('h3','Urmează',box);for(const [k,n,w] of far.next){const b=button(box,'',()=>order('jump',k),'farRow');el('b',n,b);if(w)el('small',w,b)}}
}
function control(){
 const n=el('p','',panel,'toneSay');n.id='farNote';n.hidden=true;n.setAttribute('role','status')
 const top=el('div','',panel,'far'),i=el('img','',top);i.id='farCover';i.alt='';i.src=cover||'0.jpg';el('b','',top).id='farSong';el('small','',top).id='farArtist'
 const line=el('div','',top,'farLine'),slider=(id,label,max,step_)=>{const s=el('input','',id==='farSeek'?line:top);s.type='range';s.id=id;s.min=0;s.max=max;s.step=step_;s.ariaLabel=label;return s}
 el('time','0:00',line).id='farAt';const seek=slider('farSeek','Poziția în piesă',1,1);el('time','',line).id='farLong'
 seek.oninput=()=>{holding=Date.now();$('farAt').textContent=fmt(+seek.value)};seek.onchange=()=>{holding=0;far.at=+seek.value;got=Date.now();order('seek',far.at)}
 const keys=el('div','',top,'farKeys');for(const [id,icon,label,job] of [['farLike','Heart','Favorite','like'],['farPrev','SkipBack','Precedenta','prev'],['farPlay','Play','Redă','toggle'],['farNextOne','SkipForward','Următoarea','next']]){const b=button(keys,'',()=>order(job));b.id=id;b.innerHTML=I[icon];b.ariaLabel=label}
 const loud=el('label','Volum pe celălalt dispozitiv',top,'farVolume'),v=slider('farVolume','Volum pe celălalt dispozitiv',1,.01);loud.append(v);let sent=0;v.oninput=()=>{holding=Date.now();if(Date.now()-sent>(line.near?120:400)){sent=Date.now();order('volume',+v.value)}};v.onchange=()=>order('volume',+v.value)
 el('div','',panel).id='farNext';paint()
}
const reach=d=>{said='';if(role||step)stop();line=d;step='asking';clearTimeout(wait);wait=setTimeout(()=>{if(step==='asking'){step='';wait=0;said=d.name+' nu răspunde. Verifică dacă Unda este deschisă acolo și dacă există internet.';redraw()}},10000);d.say({t:'r-ask'});hi=Date.now();redraw()}
function byCode(parent=panel){
 if(!window.RTCPeerConnection)return
 act('Conectează prin cod QR',()=>{want=true;said='';show('Transfer între dispozitive')},parent);el('p','Fără cont și fără internet, în aceeași rețea Wi‑Fi. Se scanează două coduri.',parent)
}
views[PAGE]=()=>{
 if(said)el('p',said,panel,'toneSay').setAttribute('role','status')
 if((role||step)&&line.near&&!ready())stop(false)
 const name=line.name
 if(step==='asked'){title(name);el('p','Vrea să controleze muzica de pe acest dispozitiv.',panel,'toneSay');act('Permite',()=>{step='';role='here';coverFor='';last=0;line.say({t:'r-yes'});tell(true);redraw()}).className='primary';act('Refuză',()=>{step='';line.say({t:'r-no'});redraw()});return}
 if(step==='asking'){title(name);note(line.near?'Se așteaptă acordul pe celălalt dispozitiv…':'Se conectează…');act('Renunță',()=>{stop();redraw()});return}
 if(role==='here'){title(name+' controlează muzica');note('Poți folosi în continuare și comenzile de aici. Păstrează Unda deschisă pe ambele dispozitive.');act('Oprește telecomanda',()=>{stop();said='';redraw()}).className='danger';return}
 if(role==='there'){if(far){control();act('Oprește telecomanda',()=>{stop();said='';redraw()})}else note('Se conectează…');return}
 if(ready()){title('Conectat cu '+K().link.name);act('Controlează muzica de acolo',()=>{said='';line=direct_;step='asking';line.say({t:'r-ask'});redraw()}).className='primary';note('Celălalt dispozitiv îți cere acordul o singură dată. Muzica se aude acolo, iar comenzile sunt aici.')}
 if(window.myDevices.on){window.deviceList(reach);const box=el('details','',panel);el('summary','Fără cont',box);if(!ready())byCode(box);else box.remove();return}
 if(ready())return
 note('Controlează muzica de pe laptop cu telefonul, sau invers.')
 if(typeof cloud==='object'&&cloud){title('Cu contul tău');note('Conectează-te cu același cont pe ambele dispozitive. Se găsesc singure, fără coduri, în orice rețea.');act('Conectează-te',()=>{$('studio').close();$('account').click()}).className='primary'}
 title('Fără cont');byCode()
}
window.remoteKit={heard,stop,get role(){return role},met(){if(!want)return false;want=false;show(PAGE);return true},gone(reason){if(!line.near||!role&&!step)return;role=step='';far=null;awake(false);said=reason?'Legătura s-a întrerupt. Reconectează dispozitivele.':'';if(pageOpen())setTimeout(redraw)}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&role==='there'){lock=null;awake(true);if(!line.near){hi=Date.now();line.say({t:'r-hi'})}}})
})()
