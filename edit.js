// Details of many songs at once. Only fields that were changed are written, the files stay
// as they are, and one tap takes everything back.
;(()=>{
const {panel,views,show,close,notify,el,act,title,note,field,meta,squareCover}=window.studioKit
const PAGE='Editează piesele',KEYS={artist:'Artist',album:'Album',genre:'Gen',year:'An'}
const amount=n=>n+(n===1?' piesă':n%100>0&&n%100<20?' piese':' de piese'),blank=()=>({name:'',artist:'',album:'',genre:''})
let songs=[]
// Writes a part of the details, for each song its own. All or nothing.
window.changeDetails=async(changes,said)=>{
 const before=changes.filter(([t])=>tracks.includes(t)).map(([t,part])=>[t,t.meta,part]),done=[]
 const redraw=()=>{render();if(current)paintTrack(current);window.updateViews?.()}
 try{for(const [t,old,part] of before){const next={...blank(),...old,...part};await write(t.id,{...t,meta:next});done.push([t,old]);t.meta=next}}
 catch(e){for(const [t,old] of done){t.meta=old;await write(t.id,{...t,meta:old}).catch(()=>{})}redraw();throw e}
 redraw()
 if(before.length)await window.offerUndo(said(before.length),async()=>{for(const [t,old] of before)if(tracks.includes(t)){t.meta=old;await save(t)}redraw();message('Detaliile de dinainte au revenit.')})
 return before.length
}
window.editSongs=list=>{if(list.length===1)return window.editTags(list[0]);songs=list;show(PAGE)}
views[PAGE]=()=>{
 songs=songs.filter(t=>tracks.includes(t))
 if(!songs.length){note('Alege piesele, apoi apasă Editează. Poți schimba artistul, albumul, genul, anul și coperta pentru toate odată.');const b=act('Selectează mai multe piese',()=>{close();tabs[0].click();if($('goLibrary').offsetWidth)$('goLibrary').click();window.startSelection()});b.className='primary';b.disabled=!tracks.length||!!window.castPlayer;return}
 title(amount(songs.length));note('Completează numai ce vrei să schimbi. Celelalte detalii rămân neschimbate, la fel și fișierele tale.')
 const known=songs.map(meta),fields={}
 for(const k in KEYS){
  const all=new Set(known.map(m=>m[k])),same=all.size===1,i=field(KEYS[k],same?[...all][0]:'');i.dataset.key=k;if(!same)i.placeholder='Valori diferite'
  if(k==='year'){i.inputMode='numeric';i.maxLength=4}else{const d=document.createElement('datalist');d.id='known-'+k;for(const v of [...new Set(tracks.map(t=>meta(t)[k]).filter(Boolean))].sort(new Intl.Collator('ro').compare).slice(0,400))d.append(new Option(v));panel.append(d);i.setAttribute('list',d.id)}
  fields[k]={i,same,was:i.value}
 }
 let cover;const image=field('Copertă');image.removeAttribute('maxlength');image.type='file';image.accept='image/jpeg,image/png,image/webp'
 const seen=el('img','',panel,'editCover');seen.alt='';seen.hidden=true
 image.onchange=async()=>{if(!image.files[0]){cover=undefined;seen.hidden=true;return}try{cover=await squareCover(image.files[0],512);seen.src=cover;seen.hidden=false;notify('Copertă pregătită.')}catch{cover=undefined;seen.hidden=true;notify('Imagine indisponibilă.')}}
 const go=act('Salvează pentru '+amount(songs.length),async()=>{
  const part={};for(const [k,{i,same,was}] of Object.entries(fields)){const v=i.value.trim();if(v!==was.trim()&&(v||same))part[k]=v}
  if(part.year&&!/^[12]\d{3}$/.test(part.year)){fields.year.i.focus();return notify('Anul are patru cifre.')}
  if(cover)part.cover=cover
  if(!Object.keys(part).length)return notify('Nu ai schimbat nimic.')
  go.disabled=true;notify('Se salvează…')
  try{await window.changeDetails(songs.map(t=>[t,part]),n=>'Detalii schimbate la '+amount(n));songs=[];close();window.leaveSelection()}
  catch{go.disabled=false;notify('Spațiu insuficient. Nicio piesă nu a fost schimbată.')}
 });go.className='primary'
 const lack=window.detailKit?.wanted(songs).length;if(lack)act('Completează automat ce lipsește',()=>window.detailKit.open(songs)).className='accent'
}
})()
