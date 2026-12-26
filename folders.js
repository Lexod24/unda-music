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
views[PAGE]=()=>{
 if(!window.showDirectoryPicker){note('Browserul de pe acest dispozitiv nu păstrează accesul la foldere. Adaugă din nou folderul când are piese noi: cele aflate deja în bibliotecă nu se dublează.');act('Adaugă muzică',()=>{studioKit.close();$('add').click()}).className='primary';return}
 if(!folders.length)note('Adaugă folderele în care ții muzica. Unda le reține și găsește piesele noi din toate, cu o singură apăsare.')
 else{
  if(folders.length>1)act('Actualizează toate folderele',()=>look(folders)).className='primary'
  for(const f of folders){
   const n=tracks.filter(t=>t.source===f.handle.name).length,row=el('div','',panel,'folderRow'),s=el('span','',row,'title');el('b',f.handle.name,s);el('small',n+(n===1?' piesă':n%100>0&&n%100<20||!n?' piese':' de piese'),s)
   act('Actualizează',()=>look([f]),row).ariaLabel='Actualizează '+f.handle.name
   act('Uită',async()=>{if(!confirm('Unda nu va mai urmări folderul „'+f.handle.name+'”. Piesele rămân în bibliotecă.'))return;await forgetFolder(f);show(PAGE)},row).ariaLabel='Uită '+f.handle.name
  }
 }
 const add=act('Adaugă un folder',async()=>{if(busy)return;$('error').textContent='';$('msg').textContent='';await scan();if(!here())return;show(PAGE);notify($('error').textContent||$('msg').textContent)});add.className=folders.length?'accent':'primary'
 if(folders.length)note('Browserul poate cere din nou acordul pentru fiecare folder. Alege „Permite la fiecare vizită”, dacă apare.')
}
})()
