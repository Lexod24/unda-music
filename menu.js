;(()=>{
const {cfg,panel,views,show,close,el,title}=window.studioKit
const paths={
 moon:'M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a6.8 6.8 0 0 0 10.7 10.7Z',queue:'M3 6h13M3 12h13M3 18h8M19 13v7m-3.5-3.5h7',mark:'M6 3h12v18l-6-4.5L6 21Z',speed:'M4 18a9 9 0 1 1 16 0M12 14l4-5',
 car:'M4 16v-4l2-6h12l2 6v4M4 12h16M4 16h16v3h-3v-3M7 16v3H4',eq:'M5 3v7m0 8v3M3 14h4M12 3v1m0 8v9M10 8h4M19 3v9m0 8v1M17 16h4',star:'m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17l-5.6 3.2 1.2-6.3L3 9.600l6.300-.800Z',
 head:'M4 18v-5a8 8 0 0 1 16 0v5M4 14h3v6H4ZM17 14h3v6h-3Z',level:'M4 10v4h4l5 4V6L8 10ZM17 9a4 4 0 0 1 0 6',blend:'M3 17c6 0 6-10 12-10h6M3 7c6 0 6 10 12 10h6',cast:'M3 9V5h18v14h-7M3 13a6 6 0 0 1 6 6M3 17a2 2 0 0 1 2 2',
 sort:'M4 6h16M7 12h10M10 18h4',check:'m4 12 5 5L20 6',plus:'M12 4v16M4 12h16',save:'M12 3v12m-5-5 5 5 5-5M4 20h16',theme:'M12 3a9 9 0 1 0 0 18c2 0 2-2 1-3s0-3 2-3h3a3 3 0 0 0 3-3c0-5-4-9-9-9Z',
 wave:'M3 12h2l2-7 4 15 4-13 2 5h4',chart:'M4 20V10m6 10V4m6 16v-7m4 7H2',person:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 6 0 0 1 16 0',awake:'M12 4V2m0 20v-2m8-8h2M2 12h2m13-5 1.500-1.500M5.500 18.500 7 17m10 0 1.500 1.500M5.500 5.500 7 7m9 5a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',lock:'M6 11h12v10H6ZM8 11V8a4 4 0 0 1 8 0v3',grid:'M4 4h6v6H4ZM14 4h6v6h-6ZM4 14h6v6H4ZM14 14h6v6h-6Z'
}
const icon=name=>'<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>'
const onOff=v=>v?'Pornit':'Oprit'
// Open a page exactly at a section, unfolded, and point at it briefly.
function at(page,section){
 show(page)
 if(!section)return
 const h=[...panel.querySelectorAll('h3,label,button,summary')].find(x=>x.textContent.startsWith(section));if(!h)return
 const fold=h.closest('details');if(fold)fold.open=true
 h.scrollIntoView({block:'center'});h.classList.add('pointed');setTimeout(()=>h.classList.remove('pointed'),1600)
}
// The next window opens first, so the page below is never uncovered under the finger.
const leave=run=>()=>{run();close()}
// One tap, one action: on phones a tap that closes a window may also reach what
// was behind it, such as the bottom bar.
let started=null,last=null
document.addEventListener('pointerdown',e=>{started=e.target},true)
document.addEventListener('click',e=>{
 if(!e.isTrusted||!e.detail)return
 const inside=x=>x?.closest?.('dialog'),now=performance.now(),windows=[...document.querySelectorAll('dialog[open]')].map(d=>d.id).join()
 const passed=inside(started)&&!inside(e.target)
 const repeated=last&&now-last.time<450&&last.windows!==windows&&last.target!==e.target&&inside(last.target)&&Math.hypot(e.clientX-last.x,e.clientY-last.y)<25
 if(passed||repeated){e.preventDefault();e.stopImmediatePropagation();return}
 last={time:now,windows,target:e.target,x:e.clientX,y:e.clientY}
},true)
const playing=()=>current?trackInfo(current).name:''
// [icon, name, description, other words for search, action, state]
const groups={
 'Ascultare':[
  ['moon','Somn','Oprește muzica după un timp','sleep temporizator noapte ora timer',leave(()=>openSleep()),()=>$('sleep').classList.contains('on')?$('sleepLabel').textContent:''],
  ['queue','Urmează','Lista pieselor următoare','coada ordine salvare urmatoarea reordonare m3u',()=>at('Urmează'),()=>{const n=queue.length-queue.indexOf(current)-1;return n>0?n+(n===1?' piesă':' piese'):''}],
  ['mark','Marcaje','Salvează momente din mixuri lungi','bookmark repetare bucla a-b sectiune',()=>at('Redare','Marcaje'),()=>{const n=current&&getData('marks_'+keyOf(current))?.length;return n?String(n):''}],
  ['speed','Viteză și salturi','Mai lent, mai rapid, ±10, 15 sau 30 s','tempo derulare inainte inapoi',()=>at('Redare','Viteză'),()=>String(cfg.speed).replace('.',',')+'×'],
  ['car','Mod auto','Butoane mari, ecran aprins','masina condus',()=>openCar()],
  ['cast','Dispozitive','Boxe, căști, AirPlay, Google Cast','bluetooth televizor iesire',leave(()=>$('devices').click())]
 ],
 'Sunet':[
  ['eq','Egalizator','Profiluri, benzi, bas, căști','bas inalte rock voce difuzor casti spatiu crossfeed intensitate profil 10 benzi',leave(()=>$('sound').click()),()=>$('profile').textContent],
  ['level','Nu se aude?','Repornește sunetul, cu efectele tale','sunet mut repara volum silentios',leave(()=>window.repairSound())],
  ['star','Calitatea piesei','Analiză și comparație cu originalul','lufs flac mp3 inalte bitrate',()=>at('Calitate')],
  ['head','Acordaj pentru căști','Găsește sunetul tău în 6 pași','casti boxa personalizat test',()=>at('Calitate','Acordaj'),()=>cfg.tuning],
  ['level','Volum uniform','Același nivel la toate piesele','uniformizare replaygain normalizare',()=>at('Sunet','Uniformizare'),()=>onOff(cfg.auto)],
  ['cast','Sunet pe fiecare ieșire','Alt profil la căști, boxe sau mașină','dispozitiv bluetooth automat difuzor casti',leave(()=>{$('sound').click();$('perOutput').hidden?message('Browserul de pe acest dispozitiv nu arată ieșirea audio. Alege profilul manual.'):$('perOutput').scrollIntoView({block:'center'})})],
  ['wave','Sunet avansat','Volum, bas, stereo, balans, tranziții','preamplificare profil',()=>at('Sunet')],
  ['blend','Tranziții','Suprapunere între piese','crossfade gapless pornire lina',()=>at('Sunet','Tranziții'),()=>cfg.overlap?cfg.overlap+' s':'']
 ],
 'Bibliotecă':[
  ['plus','Adaugă muzică','Fișiere, foldere sau linkuri','import incarca',leave(()=>$('add').click())],
  ['sort','Sortare și filtre','Artiști, albume, genuri, duplicate','organizare colectii top neascultate lossless',()=>at('Bibliotecă'),()=>collectionLabel()],
  ['check','Selectează mai multe','Playlist, ordine sau ștergere','multiplu',()=>{at('Bibliotecă');[...panel.querySelectorAll('button')].find(b=>b.textContent.startsWith('Selectează')).click()}],
  ['save','Backup','Salvează sau restaurează tot','restaurare copie export telefon nou',()=>at('Backup')]
 ],
 'Aplicație':[
  ['theme','Teme și culori','Paletă, negru OLED, mod de noapte','aspect ambient lumina',()=>at('Aspect'),()=>cfg.theme],
  ['wave','Modele de spectru','15 modele, cu previzualizare','stil vizualizare animatie vu led cascada particule stereo',leave(()=>window.openStyles()),()=>cfg.style],
  ['chart','Statistici și istoric','Ce și cât ai ascultat','top preferate',()=>at('Statistici')],
  ['awake','Ecran și repaus','Ține dispozitivul treaz la redare','laptop calculator sleep adoarme',()=>at('Redare','Ecran și repaus'),()=>onOff(cfg.awake)],
  ['lock','Ascultare privată','Nu păstrează istoricul','incognito',()=>at('Redare','Ascultare privată'),()=>onOff(cfg.private)],
  ['person','Cont','Sincronizare opțională','login',leave(()=>$('account').click())]
 ]
}
const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
views['Meniu']=()=>{
 const find=el('input','');find.type='search';find.placeholder='Caută o funcție';find.ariaLabel='Caută o funcție';find.id='menuSearch'
 const list=el('div','',panel,'menuList')
 function draw(){
  const words=plain(find.value).split(/\s+/).filter(Boolean);list.replaceChildren()
  for(const [name,items] of Object.entries(groups)){
   const hits=items.filter(i=>words.every(w=>plain(i.slice(1,4).join(' ')+' '+name).includes(w)));if(!hits.length)continue
   el('h3',name,list)
   for(const [ico,label,text,,run,state] of hits){
    const b=button(list,'',run,'menuItem');b.innerHTML=icon(ico)+'<span><b></b><small></small></span><em></em>'
    b.querySelector('b').textContent=label;b.querySelector('small').textContent=text;b.querySelector('em').textContent=state?.()||''
   }
  }
  if(!list.children.length)el('p','Nicio funcție găsită. Încearcă alt cuvânt.',list)
 }
 find.oninput=draw;find.onkeydown=e=>{if(e.key==='Enter')list.querySelector('button')?.click()};draw()
}
window.openMenu=()=>show('Meniu')
$('goMenu').onclick=$('menuTop').onclick=$('coverMenu').onclick=window.openMenu
$('studioBack').onclick=window.openMenu

// Frequent actions, visible in the player and on Home.
const quick=[['queue','Urmează',()=>at('Urmează')],['mark','Marcaj',()=>at('Redare','Marcaje')],['star','Calitate',()=>at('Calitate')],['grid','Mai multe',window.openMenu]]
for(const [ico,label,run] of quick)button($('quick'),'',run).innerHTML=icon(ico)+'<span>'+label+'</span>'
window.homeShortcuts=box=>{
 const strip=document.createElement('div');strip.className='shortcuts';box.append(strip)
 for(const [ico,label,run] of [['moon','Somn',()=>openSleep()],['eq','Egalizator',()=>$('sound').click()],['queue','Urmează',()=>at('Urmează')],['car','Mod auto',()=>openCar()],['chart','Statistici',()=>at('Statistici')],['grid','Toate',window.openMenu]])button(strip,'',run).innerHTML=icon(ico)+'<span>'+label+'</span>'
}
window.updateViews?.()

// --- Every window closes by a tap outside, and on phones by a pull down.
for(const d of document.querySelectorAll('dialog')){
 if(d.id==='car')continue
 let down=false
 const outside=e=>{const r=d.getBoundingClientRect();return e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)}
 d.addEventListener('pointerdown',e=>{down=outside(e)})
 d.addEventListener('click',e=>{if(down&&outside(e))d.close();down=false})
 let y=null,x
 d.addEventListener('touchstart',e=>{const t=e.touches[0];y=e.touches.length===1&&d.scrollTop<=0&&!e.target.closest('input,select,textarea,.groupBox,.qrow,#choices')?t.clientY:null;x=t.clientX},{passive:true})
 d.addEventListener('touchend',e=>{if(y==null)return;const t=e.changedTouches[0],dy=t.clientY-y;y=null;if(dy>110&&dy>Math.abs(t.clientX-x)*2&&d.scrollTop<=0)d.close()},{passive:true})
}
})()
