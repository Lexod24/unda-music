;(()=>{
const {cfg,panel,views,show,close,el,title,note,notify,persist}=window.studioKit
const paths={
 moon:'M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a6.8 6.8 0 0 0 10.7 10.7Z',queue:'M3 6h13M3 12h13M3 18h8M19 13v7m-3.5-3.5h7',mark:'M6 3h12v18l-6-4.5L6 21Z',speed:'M4 18a9 9 0 1 1 16 0M12 14l4-5',
 car:'M4 16v-4l2-6h12l2 6v4M4 12h16M4 16h16v3h-3v-3M7 16v3H4',eq:'M5 3v7m0 8v3M3 14h4M12 3v1m0 8v9M10 8h4M19 3v9m0 8v1M17 16h4',star:'m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17l-5.6 3.2 1.2-6.3L3 9.600l6.300-.800Z',
 head:'M4 18v-5a8 8 0 0 1 16 0v5M4 14h3v6H4ZM17 14h3v6h-3Z',level:'M4 10v4h4l5 4V6L8 10ZM17 9a4 4 0 0 1 0 6',blend:'M3 17c6 0 6-10 12-10h6M3 7c6 0 6 10 12 10h6',cast:'M3 9V5h18v14h-7M3 13a6 6 0 0 1 6 6M3 17a2 2 0 0 1 2 2',
 sort:'M4 6h16M7 12h10M10 18h4',check:'m4 12 5 5L20 6',plus:'M12 4v16M4 12h16',save:'M12 3v12m-5-5 5 5 5-5M4 20h16',theme:'M12 3a9 9 0 1 0 0 18c2 0 2-2 1-3s0-3 2-3h3a3 3 0 0 0 3-3c0-5-4-9-9-9Z',
 image:'M4 5h16v14H4ZM4 16l5-5 5 5 2-2 4 4M15.500 9.500h.01',star:'M12 3l2.700 5.900 6.300.700-4.700 4.300 1.300 6.300L12 17l-5.600 3.200 1.300-6.300L3 9.600l6.300-.700Z',
 search:'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13ZM15.200 15.200 20.500 20.500',remote:'M8 2.500h8a1.500 1.500 0 0 1 1.500 1.500v16a1.500 1.500 0 0 1-1.500 1.500H8A1.500 1.500 0 0 1 6.500 20V4A1.500 1.500 0 0 1 8 2.500ZM12 10.500a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400ZM10 14.500h.01M14 14.500h.01M10 17.500h.01M14 17.500h.01',
 delete:'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
 wave:'M3 12h2l2-7 4 15 4-13 2 5h4',chart:'M4 20V10m6 10V4m6 16v-7m4 7H2',person:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 6 0 0 1 16 0',awake:'M12 4V2m0 20v-2m8-8h2M2 12h2m13-5 1.500-1.500M5.500 18.500 7 17m10 0 1.500 1.500M5.500 5.500 7 7m9 5a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',lock:'M6 11h12v10H6ZM8 11V8a4 4 0 0 1 8 0v3',spark:'M12 3l1.900 5.600L19.500 10.500l-5.600 1.900L12 18l-1.900-5.600L4.500 10.500l5.600-1.900ZM19 16v5M16.500 18.500h5',cloud:'M7 18a4.500 4.500 0 0 1-.500-8.970A6 6 0 0 1 18 10.500a3.800 3.800 0 0 1-.500 7.500Z',send:'M7 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM10 12h11m-3.500-3.500L21 12l-3.500 3.500',near:'M9 12a5 5 0 1 0 0 .01M15 7a5 5 0 1 1 0 10',list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h7',text:'M4 5h16v11H11l-5 4v-4H4ZM8 9h8M8 12h5',grid:'M4 4h6v6H4ZM14 4h6v6h-6ZM4 14h6v6H4ZM14 14h6v6h-6Z'
}
const icon=name=>'<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>'
const onOff=v=>v?'Pornit':'Oprit'
// Open a page with only the parts that belong to the chosen option, under its name.
const is=(e,...t)=>t.some(x=>e.textContent.startsWith(x)||e.textContent.startsWith(tr(x)))
// A section goes from its title to the next one; a setting, from its label over its explanations.
function part(kids,...starts){
 const out=[];for(const s of starts){
  const i=kids.findIndex(e=>/^(H3|DETAILS)$/.test(e.tagName)&&is(e,s));if(i>=0){out.push(kids[i]);if(kids[i].tagName==='H3')for(let j=i+1;j<kids.length&&!/^(H3|DETAILS)$/.test(kids[j].tagName);j++)out.push(kids[j]);continue}
  const k=kids.findIndex(e=>/^(LABEL|BUTTON)$/.test(e.tagName)&&is(e,s));if(k<0)continue;out.push(kids[k]);for(let j=k+1;j<kids.length&&kids[j].tagName==='P';j++)out.push(kids[j])
 }return out
}
const without=(kids,...starts)=>{const no=new Set(part(kids,...starts));return kids.filter(e=>!no.has(e))}
const at=(page,name,pick=k=>k)=>show(page,{name,pick,about:item(name)?.[2]})
// The same for a window that is not a page: only one part of it, until it is closed.
window.onlyIn=(dialog,e)=>{
 const hid=[];for(let x=e;x!==dialog;x=x.parentElement)for(const y of x.parentElement.children)if(y!==x&&!y.hidden&&!y.matches('.line:first-child,script,style')){y.hidden=true;hid.push(y)}
 dialog.addEventListener('close',()=>hid.forEach(y=>y.hidden=false),{once:true})
}
{const b=button($('stylesWindow'),'Reglajele spectrului',()=>{at('Aspect','Reglajele spectrului',k=>part(k,'Spectru'));$('stylesWindow').close()},'styleSettings')}
// The next window opens first, so the page below is never uncovered under the finger.
const leave=run=>()=>{run();close()}
// One tap, one action: on phones a tap that closes a window may also reach what
// was behind it, such as the bottom bar.
let started=null,last=null
document.addEventListener('pointerdown',e=>{started=e.target},true)
// Typing between two taps means the second one is intended.
document.addEventListener('input',()=>{last=null},true)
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
  ['spark','Mixul meu','Scrii ce ai chef să asculți și primești o listă din piesele tale','generator playlist automat ai inteligent dorinta atmosfera energie sport drum relaxare',()=>show('Mixul meu')],
  ['moon','Temporizator','Muzica se oprește singură, de exemplu când adormi','sleep temporizator noapte ora timer',leave(()=>openSleep()),()=>$('sleep').classList.contains('on')?$('sleepLabel').textContent:''],
  ['queue','Urmează','Vezi și schimbi ordinea pieselor care vin','coada ordine salvare urmatoarea reordonare m3u',()=>at('Urmează','Urmează'),()=>{const n=queue.length-queue.indexOf(current)-1;return n>0?n+(n===1?' piesă':' piese'):''}],
  ['mark','Marcaje','Reții un moment din piesă și revii la el cu o atingere','bookmark repetare bucla a-b sectiune',()=>at('Redare','Marcaje',k=>without(part(k,'Marcaje'),'Mod auto')),()=>{const n=current&&getData('marks_'+keyOf(current))?.length;return n?String(n):''}],
  ['list','Capitole','Într-un mix lung, găsești fiecare piesă și sari la ea','mix cue tracklist detectare schimbare piesa sari sectiuni',()=>show('Capitole'),()=>current&&window.chaptersOf(current).length?String(window.chaptersOf(current).length):''],
  ['text','Versuri','Textul piesei, în ritmul muzicii','lyrics lrc karaoke cuvinte text',()=>show('Versuri'),()=>window.lyricsReady?.()?'Disponibile':''],
  ['speed','Viteză și salturi','Redai mai încet sau mai repede, ori sari câteva secunde','tempo derulare inainte inapoi',()=>at('Redare','Viteză și salturi',k=>[...part(k,'Viteză'),...k.filter(e=>e.className==='jumps')]),()=>String(cfg.speed).replace('.',',')+'×'],
  ['car','Mod auto','Butoane mari, ușor de folosit în mașină','masina condus',()=>openCar()],
  ['remote','Telecomandă','Telefonul controlează muzica de pe laptop, sau invers','telefon laptop calculator distanta comanda volum',()=>show('Telecomandă'),()=>window.remoteKit?.role?'Activă':''],
  ['cast','Dispozitive','Trimiți sunetul la boxe, căști sau televizor','bluetooth televizor iesire',leave(()=>$('devices').click())]
 ],
 'Sunet':[
  ['spark','Sunet inteligent','Unda ascultă piesa și îi echilibrează sunetul','ai automat egalizare adaptiv corectare echilibru',()=>show('Sunet inteligent'),()=>cfg.smart?'Pornit':''],
  ['eq','Egalizator','Mai mult bas, voci mai clare sau un profil gata făcut','bas inalte rock voce difuzor casti spatiu crossfeed intensitate profil 10 benzi',leave(()=>$('sound').click()),()=>$('profile').textContent],
  ['level','Restabilește sunetul','Dacă nu se aude, repornește sunetul fără să pierzi setările','sunet mut repara volum silentios',leave(()=>window.repairSound())],
  ['star','Calitatea piesei','Afli cât de bun este fișierul și asculți diferența','lufs flac mp3 inalte bitrate',()=>at('Calitate','Calitatea piesei',k=>without(k,'Calibrare pentru căști'))],
  ['head','Calibrare pentru căști','Un test scurt, apoi Unda reține sunetul potrivit ție','casti boxa personalizat test',()=>at('Calitate','Calibrare pentru căști',k=>part(k,'Calibrare pentru căști')),()=>cfg.tuning],
  ['level','Volum uniform','Toate piesele se aud la fel de tare','uniformizare replaygain normalizare',()=>at('Sunet','Volum uniform',k=>part(k,'Uniformizare automată')),()=>onOff(cfg.auto)],
  ['level','Loudness','Bas și înalte clare și când asculți încet','sunet plin volum mic incet noapte discret bas inalte slab',()=>show('Loudness'),()=>cfg.full?'Pornit':''],
  ['cast','Profil pentru fiecare ieșire','Un sunet pentru căști, altul pentru boxe sau mașină','dispozitiv bluetooth automat difuzor casti',leave(()=>{$('sound').click();window.wholeEqualizer();$('perOutput').hidden?message('Browserul de pe acest dispozitiv nu indică ieșirea audio. Alege profilul manual.'):window.onlyIn($('settings'),$('perOutput'))})],
  ['wave','Sunet avansat','Balans, stereo, amplificare și traseul sunetului','preamplificare profil',()=>at('Sunet','Sunet avansat')],
  ['blend','Tranziții','O piesă se leagă lin de următoarea, fără pauză','crossfade gapless pornire lina',()=>at('Sunet','Tranziții',k=>part(k,'Tranziții locale')),()=>cfg.overlap?cfg.overlap+' s':'']
 ],
 'Bibliotecă':[
  ['plus','Adaugă muzică','Alegi fișiere, un folder sau linkuri','import incarca',leave(()=>$('add').click())],
  ['search','Caută melodii','Muzică gratuită de la artiști independenți','audius online streaming gratuit descopera nou cauta piese artisti',()=>show('Caută melodii')],
  ['cloud','Muzică din cloud',window.cloudNames?.()+', cu redare directă','google drive dropbox icloud onedrive online streaming nor',()=>show('Muzică din cloud')],
  ['sort','Sortare și filtre','Alegi ordinea și ce piese se văd','organizare colectii top neascultate lossless',()=>at('Bibliotecă','Sortare și filtre',k=>without(k,'Duplicate','Golește biblioteca')),()=>collectionLabel()],
  ['list','Foldere','Actualizezi folderele și alegi ce stă separat','director sincronizare reimport actualizare calculator',()=>show('Foldere'),()=>folders.length?String(folders.length):''],
  ['queue','Duplicate','Găsești piesele care apar de două ori','dubluri dublate duplicari identice curata',()=>show('Duplicate')],
  ['delete','Golește biblioteca','Scoți toate piesele din Unda; fișierele tale rămân','elimina sterge lista tot toate piesele goleste curata reset',leave(()=>window.clearLibrary())],
  ['check','Selectează mai multe','Bifezi mai multe piese și le muți, le editezi sau le elimini','multiplu',()=>{show('Bibliotecă');[...panel.querySelectorAll('button')].find(b=>[...b.childNodes].some(n=>/^(Selectează|Select )/.test(n.data||''))).click()}],
  ['theme','Editează piesele','Corectezi titlul, artistul, albumul sau coperta','taguri etichete metadata modifica redenumeste selectie grup tag',()=>show('Editează piesele')],
  ['near','Piese asemănătoare','Piese din biblioteca ta care sună ca aceasta','similar radio recomandari la fel',()=>window.openSimilar(current)],
  ['send','Transfer între dispozitive','Trimiți piese de pe telefon pe laptop, sau invers','playlist trimite primeste telefon calculator qr airdrop sincronizare nou wifi',()=>show('Transfer între dispozitive'),()=>window.transferKit?.view==='ready'?'Conectat':''],
  ['image','Coperți lipsă','Unda caută imaginile albumelor','coperta album poza imagine artwork musicbrainz cauta',()=>show('Coperți lipsă')],
  ['text','Detalii lipsă','Unda completează albumul, anul și genul','taguri etichete metadata completare automata musicbrainz cauta informatii',()=>show('Detalii lipsă')],
  ['save','Backup','Salvezi tot ce ai în Unda și poți reveni oricând','restaurare copie export telefon nou',()=>at('Backup','Backup')]
 ],
 'Aplicație':[
  ['theme','Teme și culori','Culoarea aplicației, fundal negru, mod de noapte','aspect ambient lumina',()=>at('Aspect','Teme și culori',k=>without(k,'Limba aplicației','Spectru')),()=>cfg.theme],
  ['text','Limba','Română sau engleză','language english engleza romana limba',()=>at('Aspect','Limba',k=>part(k,'Limba aplicației')),()=>undaLang.now==='en'?'English':'Română'],
  ['wave','Modele de spectru','Animația care se mișcă după muzică','stil vizualizare animatie vu led cascada particule stereo',leave(()=>window.openStyles()),()=>cfg.style],
  ['chart','Statistici și istoric','Cât ai ascultat, ce artiști și ce piese','top preferate recente',()=>at('Statistici','Statistici și istoric')],
  ['star','Rezumatul anului','Anul tău în muzică, într-o imagine de distribuit','wrapped recap an top recapitulare',()=>show('Rezumatul anului')],
  ['awake','Ecran și repaus','Ecranul rămâne aprins cât timp se redă muzica','laptop calculator sleep adoarme',()=>at('Redare','Ecran și repaus',k=>part(k,'Ecran și repaus')),()=>onOff(cfg.awake)],
  ['lock','Ascultare privată','Ce asculți acum nu apare în istoric','incognito',()=>at('Redare','Ascultare privată',k=>part(k,'Ascultare privată')),()=>onOff(cfg.private)],
  ['grid','Scurtături','Alegi butoanele de pe Acasă și din Player','personalizare butoane favorite fixare',()=>show('Scurtături')],
  ['person','Cont','Listele și favoritele tale, pe toate dispozitivele','login',leave(()=>$('account').click())]
 ]
}
const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
// The functions of the simple view. The others appear by search or with one tap.
const basic=['Mixul meu','Temporizator','Urmează','Mod auto','Dispozitive','Egalizator','Restabilește sunetul','Adaugă muzică','Backup','Teme și culori','Cont']
if(!window.cloudOffered?.())groups['Bibliotecă']=groups['Bibliotecă'].filter(i=>i[1]!=='Muzică din cloud')
const all=Object.values(groups).flat(),level=window.undaLevel,item=name=>all.find(i=>i[1]===name)
// What people want to do, each with a few functions. The last list holds the finer settings.
const kinds=[
 ['spark','Ascultă','Mixuri, muzică nouă, oprire automată',['Mixul meu','Caută melodii','Urmează','Piese asemănătoare','Temporizator','Mod auto']],
 ['eq','Sunet mai bun','Bas, voci clare, volum egal',['Egalizator','Sunet inteligent','Loudness','Volum uniform','Tranziții','Restabilește sunetul'],['Calibrare pentru căști','Profil pentru fiecare ieșire','Calitatea piesei','Sunet avansat']],
 ['text','Piesa curentă','Versuri, capitole, viteză',['Versuri','Capitole','Marcaje','Viteză și salturi']],
 ['plus','Muzica mea','Adaugă, foldere, copie de siguranță',['Adaugă muzică','Muzică din cloud','Foldere','Sortare și filtre','Selectează mai multe','Backup']],
 ['check','Ordine în bibliotecă','Duplicate, coperți, titluri',['Duplicate','Coperți lipsă','Detalii lipsă','Editează piesele','Golește biblioteca']],
 ['cast','Alte dispozitive','Boxe, telecomandă, transfer',['Dispozitive','Telecomandă','Transfer între dispozitive']],
 ['chart','Ascultările mele','Statistici, istoric, rezumat',['Statistici și istoric','Rezumatul anului','Ascultare privată']],
 ['theme','Aspect și setări','Culori, limbă, cont',['Teme și culori','Modele de spectru','Limba','Ecran și repaus','Scurtături','Cont']]
].map(([ico,name,text,main,fine=[]])=>({ico,name,text,main:main.map(item).filter(Boolean),fine:fine.map(item).filter(Boolean)}))
// How often each function was opened here, for the row at the top.
const used=()=>{try{const x=JSON.parse(localStorage.undaUsed||'{}');return x&&typeof x==='object'?x:{}}catch{return {}}}
const often=()=>{const u=used();return all.filter(i=>u[i[1]]>1).sort((x,y)=>u[y[1]]-u[x[1]]).slice(0,4)}
let trail=null
const start=(i,kind=null)=>()=>{trail=kind;const u=used();u[i[1]]=(u[i[1]]||0)+1;try{localStorage.undaUsed=JSON.stringify(u)}catch{}i[4]()}
function entry(box,i,kind){
 const [ico,label,text,,,state]=i,b=button(box,'',start(i,kind),'menuItem');b.innerHTML=icon(ico)+'<span><b></b><small></small></span><em></em>'
 b.querySelector('b').textContent=label;b.querySelector('small').textContent=text;b.querySelector('em').textContent=state?.()||''
}
function tiles(box){
 const top=often();if(top.length>1){el('h3','Folosite des',box);const row=el('div','',box,'menuOften');for(const i of top)button(row,'',start(i)).innerHTML=icon(i[0])+'<span>'+(short[i[1]]||i[1])+'</span>'}
 if(top.length>1)el('h3','Ce vrei să faci?',box)
 const grid=el('div','',box,'menuTiles');for(const k of kinds){const b=button(grid,'',()=>openKind(k),'menuTile');b.innerHTML=icon(k.ico)+'<b></b><small></small>';b.querySelector('b').textContent=k.name;b.querySelector('small').textContent=k.text}
 button(box,'Toate funcțiile · '+all.length,()=>show('Toate funcțiile')).id='menuAll'
}
let kind=kinds[0]
const openKind=k=>{kind=k;show('Funcții',{name:k.name,pick:x=>x})}
views['Funcții']=()=>{
 const list=el('div','',panel,'menuList');for(const i of kind.main)entry(list,i,kind)
 if(kind.fine.length){el('h3','Reglaje fine',list);for(const i of kind.fine)entry(list,i,kind)}
}
views['Toate funcțiile']=()=>{const list=el('div','',panel,'menuList');for(const k of kinds){el('h3',k.name,list);for(const i of [...k.main,...k.fine])entry(list,i)}}
function levelSwitch(){
 const box=el('div','',panel,'levels');if(level.simple)el('p','Funcțiile esențiale, la îndemână. Pe celelalte le găsești prin căutare.',panel,'levelInfo');box.setAttribute('role','group');box.ariaLabel='Modul de afișare'
 for(const [id,label] of [['simple','Esențial'],['full','Avansat']])button(box,label,()=>{if(id===(level.simple?'simple':'full'))return;level.set(id);show('Meniu');panel.querySelector('.levels [aria-pressed=true]').focus()}).setAttribute('aria-pressed',String(level.simple===(id==='simple')))
}
views['Meniu']=()=>{
 trail=null;levelSwitch();let whole=!level.simple
 const find=el('input','');find.type='search';find.placeholder='Caută: somn, bas, versuri…';find.ariaLabel='Caută o funcție';find.id='menuSearch'
 const list=el('div','',panel,'menuList')
 function draw(){
  const words=plain(find.value).split(/\s+/).filter(Boolean);list.replaceChildren()
  if(!words.length){
   if(whole)return tiles(list)
   for(const name of basic)entry(list,item(name))
   button(list,'Mai multe funcții',()=>{whole=true;draw();list.querySelector('button').focus({preventScroll:true})},'accent').id='menuMore';return
  }
  for(const k of kinds)for(const i of [...k.main,...k.fine])if(words.every(w=>plain(i.slice(1,4).join(' ')+' '+k.name+' '+tr(i[1])+' '+tr(i[2])).includes(w)))entry(list,i)
  if(!list.children.length)el('p','Nicio funcție găsită. Încearcă alt cuvânt.',list)
 }
 find.oninput=draw;find.onkeydown=e=>{if(e.key==='Enter')list.querySelector('.menuItem')?.click()};draw()
}
window.openMenu=()=>show('Meniu')
$('goMenu').onclick=$('menuTop').onclick=$('coverMenu').onclick=window.openMenu
// Back to where the function was chosen from.
$('studioBack').onclick=()=>trail&&window.studioPage!=='Funcții'?openKind(trail):window.openMenu()
$('studio').addEventListener('close',()=>{trail=null})

// Frequent actions, visible in the player and on Home. The user can choose them.
const short={'Temporizator':'Timer','Sunet inteligent':'Reglaj','Piese asemănătoare':'Similare','Transfer între dispozitive':'Transfer','Muzică din cloud':'Cloud','Coperți lipsă':'Coperți','Detalii lipsă':'Detalii','Editează piesele':'Editare','Rezumatul anului':'Rezumat','Viteză și salturi':'Viteză','Calitatea piesei':'Calitate','Calibrare pentru căști':'Calibrare','Volum uniform':'Volum','Profil pentru fiecare ieșire':'Ieșiri','Sunet avansat':'Sunet','Adaugă muzică':'Adaugă','Sortare și filtre':'Sortare','Selectează mai multe':'Selecție','Teme și culori':'Teme','Modele de spectru':'Spectru','Statistici și istoric':'Statistici','Ecran și repaus':'Ecran','Ascultare privată':'Privat'}
const usual={home:['Temporizator','Egalizator','Urmează','Mod auto','Statistici și istoric'],player:['Urmează','Marcaje','Calitatea piesei']}
const chosenFor=k=>(cfg[k]||(level.simple?k==='home'?['Temporizator','Egalizator','Mod auto']:[]:usual[k])).map(name=>all.find(i=>i[1]===name)).filter(Boolean)
function strip(box,k,last){
 box.replaceChildren();const items=chosenFor(k)
 for(const [ico,label,,,run] of items)button(box,'',run).innerHTML=icon(ico)+'<span>'+(short[label]||label)+'</span>'
 if(items.length&&(!level.simple||cfg[k]))button(box,'',window.openMenu).innerHTML=icon('grid')+'<span>'+last+'</span>'
}
window.homeShortcuts=box=>{const s=document.createElement('div');s.className='shortcuts';strip(s,'home','Toate');if(s.children.length)box.append(s)}
window.homeHint=box=>{
 if(!level.simple||level.chosen||level.seen)return
 const card=el('div','',box,'levelHint');el('p','Unda pornește în modul Esențial. Pentru acces direct la toate funcțiile, alege Avansat, acum sau oricând din Meniu.',card)
 button(card,'Continuă',()=>{level.hint();window.updateViews()});button(card,'Avansat',()=>level.set('full'),'accent')
}
const drawQuick=()=>strip($('quick'),'player','Mai multe')
views['Scurtături']=()=>{
 for(const [k,name,most] of [['home','Acasă',5],['player','Player',3]]){
  title(name+' · maximum '+most)
  const box=el('div','',panel,'pickList')
  const draw=()=>{
   box.replaceChildren();const now=chosenFor(k).map(i=>i[1])
   for(const [ico,label] of all){
    if(label==='Scurtături')continue
    const at=now.indexOf(label),b=button(box,'',()=>{
     if(at<0&&now.length>=most)return notify('Ai atins limita de '+most+'. Elimină o scurtătură pentru a adăuga alta.')
     cfg[k]=at<0?[...now,label]:now.filter(x=>x!==label);persist();notify('');draw();drawQuick();window.updateViews()
     ;[...box.children].find(x=>x.dataset.name===label)?.focus()
    })
    b.dataset.name=label;b.innerHTML=icon(ico)+'<span>'+(short[label]||label)+'</span> <em>'+(at<0?'':at+1)+'</em>';b.ariaLabel=tr(short[label]||label)+(at<0?'':' '+(at+1))+(short[label]?' · '+tr(label):'');b.setAttribute('aria-pressed',String(at>=0))
   }
  }
  draw()
 }
 note('Numerele indică ordinea de afișare.')
 button(panel,'Restabilește scurtăturile implicite',()=>{cfg.home=cfg.player=null;persist();drawQuick();window.updateViews();show('Scurtături')})
}
window.addEventListener('levelchange',drawQuick);drawQuick()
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
