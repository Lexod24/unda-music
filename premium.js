// The cover lights the room, and the song is one line, like the mark of Unda.
;(()=>{
const calm=matchMedia('(prefers-reduced-motion:reduce)'),room=[...$('room').children]
// --- Light. A tiny copy of the cover, stretched: soft by itself, and cheap to show.
const lamp=document.createElement('canvas');lamp.width=lamp.height=24
let lit='',front=0
function light(){
 const cover=$('cover');if(!cover.naturalWidth||cover.src===lit)return
 try{
  lamp.getContext('2d').drawImage(cover,0,0,24,24)
  front^=1;room[front].style.backgroundImage='url('+lamp.toDataURL()+')';lit=cover.src
  room[front].classList.add('on');room[front^1].classList.remove('on')
 }catch{}
}
$('cover').addEventListener('load',light);light()
// --- The song line. Ahead it is quiet; what was played keeps the shape of the music.
const canvas=$('line'),g=canvas.getContext('2d'),seek=$('seek')
let bars=null,width=0,height=0,swell=0,frame=0,last=0,phase=0,gold='#e7c696',asked=-1e9
window.songLine=b=>{bars=b;ask()};window.redrawLine=()=>ask()
function size(){
 const d=Math.min(devicePixelRatio||1,3),w=canvas.clientWidth,h=canvas.clientHeight
 if(w===width&&h===height&&canvas.width===Math.round(w*d))return
 width=w;height=h;canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);g.setTransform(d,0,0,d,0,0)
}
const level=x=>{
 if(!bars)return .42
 const at=x/width*(bars.length-1),i=Math.floor(at),f=at-i
 return ((bars[i]||0)*(1-f)+(bars[i+1]??bars[i]??0)*f)/100
}
function stroke(from,to,strength,style,thick){
 if(to-from<.5)return
 const mid=height/2,reach=height/2-thick
 g.beginPath()
 for(let x=from;;x=Math.min(to,x+1)){
  const near=Math.min(1,(x-3)/9,(width-3-x)/9),y=mid+Math.sin(x*.62-phase)*reach*level(x)*strength(x)*Math.max(0,near)
  x===from?g.moveTo(x,y):g.lineTo(x,y);if(x>=to)break
 }
 g.lineWidth=thick;g.lineCap=g.lineJoin='round';g.strokeStyle=style;g.stroke()
}
function paint(now=0){
 frame=0
 // Thirty pictures a second are enough, and spare the battery.
 if(now-last<30&&now>last&&!urgent)return ask(false)
 urgent=false;size();if(!width)return
 if(now-asked>700){asked=now;gold=getComputedStyle(seek).getPropertyValue('--gold').trim()||gold}
 const playing=!a.paused||!!window.castPlayer,step=Math.min(50,now-last||16);last=now
 // The swell answers play and pause; the wave itself drifts slowly while music plays.
 const goal=playing?1:.55;swell+=(goal-swell)*(calm.matches?1:Math.min(1,step/170))
 if(playing&&!calm.matches)phase+=step*.0022
 const max=Number(seek.max)||1,at=Math.min(width-3,Math.max(3,Number(seek.value)/max*width))
 g.clearRect(0,0,width,height)
 stroke(at,width-3,x=>.3*Math.min(1,(x-at)/14),'#ffffff52',1.4)
 stroke(3,at,x=>swell*(.25+.75*Math.min(1,(at-x)/14)),gold,2.3)
 // A chapter begins where the line pauses.
 for(const share of window.chapterShares?.()||[]){const x=3+share*(width-6);if(Math.abs(x-at)>5)g.clearRect(x-2,0,4,height)}
 g.beginPath();g.arc(at,height/2,seek.matches(':active,:focus-visible')?7:4.5,0,7);g.fillStyle='#fff6e6';g.fill()
 if(!document.hidden&&canvas.checkVisibility?.()!==false&&!calm.matches&&(playing||Math.abs(goal-swell)>.01))ask(false)
}
let urgent=false
function ask(now){if(now!==false)urgent=true;if(!frame)frame=requestAnimationFrame(paint)}
for(const e of ['input','change','focus','blur','pointerdown','pointerup'])seek.addEventListener(e,ask)
eachPlayer(p=>{for(const e of ['play','pause','timeupdate','seeked','loadedmetadata','emptied'])p.addEventListener(e,()=>{if(p===a)ask()})})
new ResizeObserver(ask).observe(canvas)
new MutationObserver(ask).observe(seek,{attributes:true,attributeFilter:['style','max']})
document.addEventListener('visibilitychange',ask)
// --- The cover travels between the small player and the large one.
const spot=e=>{if(!e?.checkVisibility?.())return null;const r=e.getBoundingClientRect();return r.width?{r,radius:getComputedStyle(e).borderRadius,big:e.id==='artwork'}:null}
window.coverSpot=()=>spot($('artwork'))||spot($('openPlayer').querySelector('img'))
window.moveCover=from=>{
 if(!from||calm.matches||document.hidden||document.documentElement.classList.contains('night'))return
 const big=spot($('artwork')),target=big?$('artwork'):$('openPlayer').querySelector('img'),to=big||spot(target)
 if(!to||to.big===from.big||!target.animate)return
 const scale=from.r.width/to.r.width
 target.animate([{transformOrigin:'0 0',transform:'translate('+(from.r.x-to.r.x)+'px,'+(from.r.y-to.r.y)+'px) scale('+scale+')',borderRadius:'12px'},{transformOrigin:'0 0',transform:'none'}],{duration:big?380:300,easing:'cubic-bezier(.2,.85,.25,1)'})
}
// --- What follows, beside the library on wide screens.
const aside=$('next-up'),wide=matchMedia('(min-width:1360px) and (min-height:551px) and (orientation:landscape)')
let shown=''
function following(){
 aside.hidden=!wide.matches||!queue.length;if(aside.hidden){shown='';return}
 const rest=queue.slice(queue.indexOf(current)+1).filter(t=>!missing(t)).slice(0,25),key=rest.map(t=>t.id+trackInfo(t).name+trackInfo(t).art).join('|')
 if(key===shown&&$('nextRows').children.length)return
 shown=key;$('nextRows').replaceChildren()
 if(!rest.length)$('nextRows').append(Object.assign(document.createElement('p'),{textContent:'Aceasta este ultima piesă din listă.'}))
 for(const t of rest){
  const b=button($('nextRows'),'',()=>window.castPlayer?window.castPlayer.jump(t):select(t),'pick');b.innerHTML='<img alt=""><span class=title><b></b><small></small></span><time hidden></time>';paintTrack(t,b)
 }
}
$('allNext').onclick=()=>showStudio('Urmează')
wide.addEventListener('change',following);new MutationObserver(following).observe($('rows'),{childList:true})
new MutationObserver(following).observe($('song'),{childList:true})
$('studio').addEventListener('close',following)
following();ask()
})()
