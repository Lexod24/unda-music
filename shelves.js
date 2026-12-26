// Separate libraries. A folder may join the library or become one of its own; the person is
// asked when a folder is added, and may change it later in „Foldere”. A song belongs to one
// library: t.shelf, empty for the main one. t.dir is the folder it came from.
;(()=>{
const MAIN='*',AUDIO=/\.(mp3|wav|m4a|aac|flac|ogg|opus|webm|aiff)$/i,clean=s=>typeof s==='string'?s.replace(/[\u0000-\u001f]/g,' ').trim().slice(0,120):''
const songs=n=>n+(n===1?' piesă':n%100>0&&n%100<20||!n?' piese':' de piese')
let shown='',read=false
const names=()=>[...new Set(tracks.map(t=>t.shelf).filter(Boolean))].sort(new Intl.Collator('ro',{numeric:true}).compare)
const label=s=>s===MAIN||!s?'Principală':s
function now(){
 if(!read&&prefix){read=true;try{shown=localStorage.getItem('undaShelf.'+(userId||'guest'))||''}catch{}}
 if(shown&&(shown===MAIN?!names().length:!tracks.some(t=>t.shelf===shown)))shown=''
 return shown
}
function choose(s){now();shown=s;try{localStorage.setItem('undaShelf.'+(userId||'guest'),s)}catch{}$('shelves')?.remove();render();$('shelves')?.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'center'})}
window.onShelf=list=>{const s=now();return s?list.filter(t=>(t.shelf||'')===(s===MAIN?'':s)):list}
// Where single files go: to the library on the screen.
const here=()=>{const s=now();return s===MAIN?'':s}
const top=d=>d.split('/')[0],sub=d=>d.split('/')[1]||''
const pathIn=new WeakMap()
window.placePath=(f,dir)=>pathIn.set(f,dir)
window.dirOf=f=>(pathIn.get(f)||(f.webkitRelativePath||'').split('/').slice(0,-1).join('/')).slice(0,300)
const GENERAL=/^(Import local|Transfer|Link reconectat|De reconectat|Audius|Dropbox|Google Drive)$/
// Songs added before this version know their folder from the import.
const rootOf=t=>t.dir?top(t.dir):t.file?(/^file:([^/]+)\//.exec(t.id)?.[1]||(GENERAL.test(t.source||'')?'':t.source||'')):''
// New songs of a folder that is already here follow the others from it.
window.knownPlace=()=>{
 const by=new Map();for(const t of tracks){const r=rootOf(t);if(!r)continue;const o=by.get(r)||by.set(r,{subs:new Map(),all:new Map(),own:0}).get(r),s=t.shelf||'',k=sub(t.dir||'');if(k)o.subs.set(k,s);o.all.set(s,(o.all.get(s)||0)+1);if(k&&s===k)o.own++}
 return f=>{const d=window.dirOf(f),o=d&&by.get(top(d));if(!o)return here();const k=sub(d);if(k&&o.subs.has(k))return o.subs.get(k);if(k&&o.own&&o.subs.size>1)return k;return [...o.all].sort((x,y)=>y[1]-x[1])[0][0]}
}
// --- The question. Resolves to a place for each file, or null when the person changed their mind.
let box
function ask(name,options,head='Unde adaugi muzica?'){
 box??=(()=>{const d=document.createElement('dialog');d.id='where';d.setAttribute('aria-labelledby','whereTitle');d.innerHTML='<div class=line><h2 id=whereTitle></h2></div><p></p><div class=whereList></div>';document.body.append(d);return d})()
 $('whereTitle').textContent=head;box.querySelector('p').textContent=name
 return new Promise(ok=>{
  const list=box.querySelector('.whereList');list.replaceChildren();let answer=null
  for(const [title,text,place] of options){const b=button(list,'',()=>{answer=place;box.close()},'whereChoice');for(const [tag,s] of [['b',title],['small',text]]){const e=document.createElement(tag);e.textContent=s;b.append(e)}}
  button(list,'Renunță',()=>box.close());box.onclose=()=>ok(answer);box.showModal()
 })
}
// Removing: with an account, first where from. Resolves to 'here', 'all' or null.
window.askRemoval=(list,text)=>{
 if(!userId)return Promise.resolve(confirm(text)?'all':null)
 const [head,...rest]=text.split('\n\n')
 return ask(rest.join(' ')||'Fișierele originale nu sunt afectate. Poți anula imediat după ștergere.',[['Numai de pe acest dispozitiv','Rămân în cont, în liste și pe celelalte dispozitive','here'],['De pe toate dispozitivele','Dispar din cont, din liste și de pe toate dispozitivele conectate','all']],head)
}
window.whereTo=async files=>{
 const dirs=files.filter(f=>AUDIO.test(f.name)||f.type.startsWith('audio/')).map(window.dirOf).filter(Boolean);if(!dirs.length)return ()=>here()
 const root=clean(top(dirs[0]))||'Folder',subs=[...new Set(dirs.map(sub).filter(Boolean))].sort(),to=here(),options=[]
 if(tracks.length){options.push(['În biblioteca actuală','Împreună cu celelalte piese'+(names().length?' din „'+label(to)+'”':''),()=>to]);if(root!==to)options.push(['Separat','O bibliotecă nouă: „'+root+'”',()=>root])}
 else options.push(['Împreună','O singură bibliotecă',()=>''])
 if(subs.length>1&&subs.length<13)options.push([tracks.length?'Separat, pe foldere':'Separat',subs.length+' biblioteci: '+subs.slice(0,4).join(', ')+(subs.length>4?'…':''),f=>clean(sub(window.dirOf(f)))||root])
 return options.length<2?options[0][2]:ask('„'+root+'” · '+songs(dirs.length),options)
}
// --- The row of libraries, only when there is more than one.
window.shelfRow=()=>{
 const list=names();let row=$('shelves');if(tab!==0||!list.length||document.body.classList.contains('selecting')){row?.remove();return}
 const s=now(),main=tracks.some(t=>!t.shelf),items=[['','Toate'],...(main?[[MAIN,'Principală']]:[]),...list.map(x=>[x,x])],key=JSON.stringify([s,items]);if(row?.dataset.key===key)return
 const at=row?.scrollLeft||0,held=row?.contains(document.activeElement);row?.remove();row=document.createElement('div');row.id='shelves';row.dataset.key=key;row.setAttribute('role','group');row.ariaLabel='Biblioteci';$('toolbar').before(row)
 for(const [v,t] of items){const b=button(row,t,()=>choose(v));b.setAttribute('aria-pressed',String(v===s));if(held&&v===s)b.focus({preventScroll:true})}
 row.scrollLeft=at
}
window.shelfTools=box=>{
 const s=now();if(!s||s===MAIN)return
 button(box,'Redenumește',()=>{const n=clean(prompt('Numele bibliotecii',s));if(!n||n===s||n===MAIN)return;move(tracks.filter(t=>t.shelf===s),n).then(()=>choose(n))})
 button(box,'Unește cu principala',()=>{if(confirm('Unești „'+s+'” cu biblioteca principală? Nicio piesă nu se șterge.'))move(tracks.filter(t=>t.shelf===s),'').then(()=>choose(''))})
}
async function move(list,to){
 try{for(const t of list){const next={...t,shelf:to};await write(t.id,next);t.shelf=to;publishTrack(t)}}catch{message('Nu am putut salva modificările local.')}
 render()
}
// All folders the songs came from, for the page „Foldere”.
const roots=()=>{const m=new Map();for(const t of tracks){const r=rootOf(t);if(r)(m.get(r)||m.set(r,[]).get(r)).push(t)}return m}
window.shelfKit={names,now,choose,move,roots,rootOf,label,here,MAIN,clean}
})()
