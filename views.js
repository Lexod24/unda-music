;(()=>{
const body=document.body,phone=matchMedia('(max-width:760px) and (orientation:portrait)')
const dock=[...$('dock').children].slice(0,4),pages=['home','library','player','lists']
let page='home'
const icons=['M3 10 12 3l9 7v11h-7v-7h-4v7H3Z','M4 4v16M9 4v16M14 4l5 16','M4 10v4m4-8v12m4-15v18m4-15v12m4-8v4','M3 5h17M3 11h10M3 17h7m8-6v10m-5-5h10']
dock.forEach((b,i)=>{
 b.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg>')
 b.onclick=()=>go(pages[i])
})
function go(next){
 const from=window.coverSpot?.()
 page=next;body.dataset.page=page
 dock.forEach((b,i)=>b.setAttribute('aria-current',pages[i]===page?'page':'false'))
 if(next==='home')home()
 if(next==='lists'||next==='library'){
  $('query').value=''
  if(next==='lists')chosen=''
  tabs[next==='lists'?4:0].click()
  document.querySelector('section').scrollTop=0
 }
 $('query').blur()
 window.dispatchEvent(new Event('resize'))
 window.moveCover?.(from)
}
function focus(on){
 body.classList.toggle('focusMode',on)
 $('expand').ariaLabel=on?'Ieși din ecran complet':'Ecran complet'
 $('expand').title=$('expand').ariaLabel
 awake()
 window.dispatchEvent(new Event('resize'))
}
$('expand').onclick=()=>focus(!body.classList.contains('focusMode'))
const shortcuts={
 ' ':()=>$('play').click(),k:()=>$('play').click(),
 '[':()=>window.stepChapter(-1),']':()=>window.stepChapter(1),
 ArrowLeft:e=>e.shiftKey?$('prev').click():jump(-10),
 ArrowRight:e=>e.shiftKey?$('next').click():jump(10),
 n:()=>$('next').click(),p:()=>$('prev').click(),
 l:()=>$('like').click(),f:()=>$('expand').click(),
 m:()=>{if(!window.castPlayer)a.muted=!a.muted},
 '/':()=>{focus(false);if(phone.matches)go('library');$('query').focus()}
}
function jump(seconds){seekTo((window.castPlayer?.time()??a.currentTime)+seconds)}
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]'))return
 if(e.key==='Escape')return focus(false)
 if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('input,textarea,select'))return
 // A focused button keeps its native Space behaviour.
 if(e.key===' '&&e.target.closest?.('button,summary'))return
 const run=shortcuts[e.key.length===1?e.key.toLowerCase():e.key]
 if(!run||(e.repeat&&!e.key.startsWith('Arrow')))return
 e.preventDefault();run(e)
})
// "Acum ascult": in full screen the controls fade out after a few idle seconds.
let idleTimer
function awake(){
 clearTimeout(idleTimer);body.classList.remove('idle')
 if(body.classList.contains('focusMode'))idleTimer=setTimeout(()=>{
  const playing=window.castPlayer||!a.paused
  if(playing&&!document.querySelector('dialog[open]'))body.classList.add('idle');else awake()
 },4500)
}
for(const name of ['pointerdown','pointermove','keydown','focusin'])document.addEventListener(name,awake,{passive:true})
$('openPlayer').onclick=()=>go('player')
$('miniPlay').onclick=()=>$('play').click()
$('miniNext').onclick=()=>$('next').click()
function mini(){
 const b=$('openPlayer')
 b.querySelector('img').src=$('cover').src
 b.querySelector('b').textContent=$('song').textContent
 b.querySelector('small').textContent=$('artist').textContent
 $('miniPlay').innerHTML=$('play').innerHTML
 $('miniPlay').ariaLabel=$('play').ariaLabel||'Redă'
 $('miniNext').disabled=$('next').disabled
 $('mini').hidden=!current
}
const observer=new MutationObserver(mini)
for(const id of ['song','artist','cover','play','next'])observer.observe($(id),{childList:true,attributes:true,attributeFilter:['src','aria-label','disabled']})
// An empty library: what to do first.
window.welcome=box=>{
 if(!document.body.dataset.library)return
 const w=document.createElement('div');w.className='welcome';w.innerHTML='<h2>Muzica ta începe aici</h2><p>Adaugă piese de pe acest dispozitiv sau primește-le direct de pe altul.</p>';box.append(w)
 button(w,'Adaugă muzică',()=>$('add').click(),'primary')
 button(w,'Primește de pe alt dispozitiv',()=>window.showStudio('Transfer între dispozitive'))
 button(w,'Caută muzică liberă',()=>window.showStudio('Caută melodii'))
 if(window.cloudOffered?.())button(w,'Muzică din cloud',()=>window.showStudio('Muzică din cloud'))
}
function home(){
 mini()
 if(!phone.matches||page!=='home')return
 const box=$('home');box.replaceChildren()
 function heading(title){const h=document.createElement('h2');h.textContent=title;box.append(h)}
 function card(parent,t,list,style){
  const b=button(parent,'',()=>{
   if(style!=='hero'){
    if(window.castPlayer)window.castPlayer.jump(t)
    else if(missing(t))return reconnect(t)
    else{queue=list.slice();resetShuffle();select(t)}
   }
   go('player')
   if(style==='hero'&&a.paused&&!window.castPlayer)resume()
  },style)
  b.innerHTML='<img alt=""><span><b></b><small></small></span><time hidden></time>'
  paintTrack(t,b)
  if(style==='hero')b.insertAdjacentHTML('beforeend',a.paused&&!window.castPlayer?I.Play:I.AudioLines)
 }
 window.homeHint?.(box)
 if(current){heading('Continuă să asculți');card(box,current,queue,'hero')}
 if(!tracks.length){window.welcome(box);return}
 window.homeWish?.(box);window.homeShortcuts?.(box)
 const recent=resolveKeys(getData('playback')?.recent)
 const liked=tracks.filter(t=>t.like)
 for(const [title,items] of [[recent.length?'Recente':'Din bibliotecă',recent.length?recent:tracks],['Favorite',liked]]){
  heading(title)
  // Adding music has its place next to the music, away from the account at the top.
  if(items.length&&title!=='Favorite'){const line=document.createElement('div');line.className='homeLine';line.append(box.lastChild);box.append(line);const b=button(line,'Adaugă muzică',()=>$('add').click(),'homeAdd');b.insertAdjacentHTML('afterbegin',I.Plus);b.disabled=!!window.castPlayer}
  const strip=document.createElement('div');strip.className='strip';box.append(strip)
  if(!items.length)button(strip,title==='Favorite'?'Marchează cu ♡ piesele preferate':'Adaugă muzică',()=>title==='Favorite'?go('library'):$('add').click())
  for(const t of items.slice(0,12))card(strip,t,items,'tile')
 }
}
window.updateViews=home
eachPlayer(player=>{player.addEventListener("playing",home);player.addEventListener("pause",()=>{if(player===a&&!a.ended)home()})})
phone.addEventListener('change',()=>{focus(false);home()})
window.trackMenu=(t,pick,remove)=>{
 const panel=$('actions'),box=$('commands')
 $('trackName').textContent=pick.querySelector('b').textContent
 box.replaceChildren()
 const extra=[],add=(text,action)=>{
  const b=button(box,text,()=>{panel.close();action()})
  b.ariaLabel=text;return b
 }
 add(missing(t)?'Reconectează':'Redă acum',()=>pick.click())
 function enqueue(first){
  const rest=queue.filter(x=>x!==t)
  rest.splice(first?rest.indexOf(current)+1:rest.length,0,t)
  queue=rest;resetShuffle();remember(false);render()
  if(phone.matches)go('library')
  $('query').value='';tabs[2].click()
 }
 if(!window.castPlayer&&!missing(t)&&t!==current){
  add('Redă următoarea',()=>enqueue(true))
  add('Redă la urmă',()=>enqueue(false))
 }
 if(t.cloud)add(t.file?'Redă din nou din '+t.source:'Descarcă pe dispozitiv',()=>t.file?window.releaseOffline(t):window.keepOffline(t))
 if(t.open)add('Vezi pe Audius',()=>window.openPage(t))
 if(fileOf(t)||t.id.startsWith('demo'))add('Piese asemănătoare',()=>window.openSimilar(t))
 add('Adaugă în listele mele',()=>editList(t))
 extra.push(add('Informații audio',()=>window.audioDetails(t)),add('Detalii și copertă',()=>window.editTags(t)))
 add(t.like?'Elimină din favorite':'Adaugă la favorite',()=>favorite(t))
 if(!window.castPlayer)add(tab===4&&activeList()?'Elimină din listă':'Elimină din bibliotecă',remove).className='danger'
 if(window.undaLevel.simple){
  for(const b of extra)b.hidden=true
  const more=button(box,'Mai multe',()=>{more.remove();for(const b of extra)b.hidden=false;extra[0].focus()});extra[0].before(more)
 }
 panel.showModal()
}
window.addEventListener('levelchange',home)
go(page);home()
})()
