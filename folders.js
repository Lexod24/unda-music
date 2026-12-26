// The folders music comes from: all of them kept, looked through together or one at a time.
;(()=>{
const {panel,views,show,notify,el,act,title,note}=window.studioKit,PAGE='Foldere'
let busy=false
const here=()=>window.studioPage===PAGE&&$('studio').open
async function look(list){
 if(busy)return;busy=true;$('msg').textContent='';notify('Se caută piese noi…')
 let text='';try{text=await refreshFolders(list)}catch{text='Folderele nu s-au putut citi.'}
 busy=false;if(!here())return;show(PAGE);notify(text||$('msg').textContent)
}
const count=n=>n+(n===1?' piesă':n%100>0&&n%100<20||!n?' piese':' de piese')
views[PAGE]=()=>{
 const S=window.shelfKit,known=new Map(folders.map(f=>[f.handle.name,f])),all=S.roots(),names=[...new Set([...known.keys(),...all.keys()])].sort(new Intl.Collator('ro',{numeric:true}).compare)
 if(!names.length)note(window.showDirectoryPicker?'Adaugă folderele în care ții muzica. Unda le reține și găsește piesele noi din toate, cu o singură apăsare.':'Adaugă folderele în care ții muzica.')
 else{
  if(folders.length>1)act('Actualizează toate folderele',()=>look(folders)).className='primary'
  for(const name of names){
   const f=known.get(name),list=all.get(name)||[],where=[...new Set(list.map(t=>t.shelf||''))],row=el('div','',panel,'folderRow'),s=el('span','',row,'title');el('b',name,s);el('small',count(list.length)+(where.some(Boolean)?' · '+(where.length===1?'bibliotecă separată':'mai multe biblioteci'):''),s)
   if(f)act('Actualizează',()=>look([f]),row).ariaLabel='Actualizează '+name
   if(list.length){const apart=where.some(Boolean),b=act(apart?'Unește':'Separă',async()=>{if(busy)return;busy=true;notify('Se salvează…');await S.move(list,apart?'':S.clean(name)||'Folder');busy=false;if(here()){show(PAGE);notify(apart?'„'+name+'” face parte din biblioteca principală.':'„'+name+'” are acum propria bibliotecă.')}},row);b.ariaLabel=(apart?'Unește cu biblioteca principală: ':'Separă într-o bibliotecă proprie: ')+name}
   if(f)act('Uită',async()=>{if(!confirm('Unda nu va mai urmări folderul „'+name+'”. Piesele rămân în bibliotecă.'))return;await forgetFolder(f);show(PAGE)},row).ariaLabel='Uită '+name
  }
 }
 if(!window.showDirectoryPicker){note('Browserul de pe acest dispozitiv nu păstrează accesul la foldere. Adaugă din nou folderul când are piese noi: cele aflate deja în bibliotecă nu se dublează.');act('Adaugă muzică',()=>{studioKit.close();$('add').click()}).className='primary';return}
 const add=act('Adaugă un folder',async()=>{if(busy)return;$('error').textContent='';$('msg').textContent='';await scan();if(!here())return;show(PAGE);notify($('error').textContent||$('msg').textContent)});add.className=folders.length?'accent':'primary'
 if(folders.length)note('Browserul poate cere din nou acordul pentru fiecare folder. Alege „Permite la fiecare vizită”, dacă apare.')
}
})()
