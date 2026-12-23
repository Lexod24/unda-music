;(()=>{
 const installed=document.documentElement.dataset.version
 const badge=$('versionButton')
 badge.textContent='v'+installed
 badge.setAttribute('aria-label','Unda '+installed+' • Verifică actualizările')
 badge.onclick=()=>{$('profileBox').showModal();$('checkUpdates').click()}
 const panel=$('upgrade'),checkButton=$('checkUpdates'),apply=$('applyUpdate')
 const status=text=>$('checkState').textContent='Unda '+installed+' · '+text
 let reg,pending,ignored,busy=false,applying=false
 status('Versiunea instalată')
 if(!('serviceWorker' in navigator)){
  checkButton.disabled=true;status('Actualizările necesită HTTPS sau localhost.');return
 }
 const sw=navigator.serviceWorker
 function ask(worker,type,version){
  return new Promise((resolve,reject)=>{
   const ch=new MessageChannel()
   const timer=setTimeout(()=>{ch.port1.close();reject(Error('timeout'))},4000)
   ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data)}
   worker.postMessage({type,version},[ch.port2])
  })
 }
 async function inspect(manual=false){
  if(!reg?.active||applying)return
  try{
   const info=await ask(reg.active,'info')
   const v=info.version.split('.').map(Number),local=installed.split('.').map(Number)
   const diff=v.findIndex((n,i)=>n!==local[i])
   if(diff<0||v[diff]<local[diff]){
    pending=null;panel.hidden=true;badge.classList.remove('available')
    status(navigator.onLine?'Versiunea este la zi.':'Offline. Verificarea se reia la conectare.')
    return
   }
   pending=info
   badge.classList.add('available')
   $('later').textContent='Mai târziu'
   $('updateHint').textContent='Actualizarea reîncarcă playerul. Poziția se salvează.'
   apply.hidden=false
   status('Disponibilă versiunea '+info.version)
   if(ignored===info.version&&!manual)return
   if(manual&&$('profileBox').open)$('profileBox').close()
   $('updateTitle').textContent='Unda '+info.version+' este disponibilă'
   $('releaseNotes').textContent=info.notes
   panel.hidden=false
  }catch{status('Verificarea nu a reușit. Încearcă din nou.')}
 }
 function watch(){
  const worker=reg.installing
  if(!worker)return
  status('Se pregătește actualizarea…')
  worker.addEventListener('statechange',()=>{
   if(worker.state==='activated')inspect()
   if(worker.state==='redundant')status('Actualizare incompletă. Versiunea curentă rămâne disponibilă.')
  })
 }
 async function check(manual=false){
  if(busy||applying)return
  busy=true;checkButton.disabled=true
  try{
   if(!reg){
    reg=await sw.register('./sw.js',{updateViaCache:'none'})
    reg.addEventListener('updatefound',watch)
    watch()
   }else if(!reg.installing&&navigator.onLine){
    status('Se verifică…');await reg.update()
   }
   if(!reg.installing)await inspect(manual)
   else if(manual)$('profileBox').close()
  }catch{
   if(reg?.active)await inspect(manual)
   status('Verificare indisponibilă. Reîncercăm automat.')
  }finally{busy=false;checkButton.disabled=false}
 }
 $('later').onclick=()=>{ignored=pending?.version;panel.hidden=true}
 apply.onclick=async()=>{
  if(applying||!pending)return
  applying=true;apply.disabled=$('later').disabled=true
  try{
   const result=await ask(reg.active,'apply',pending.version)
   if(result.active!==pending.version)throw Error('version')
   checkpoint()
   location.reload()
  }catch{
   $('updateHint').textContent='Actualizarea nu a reușit. Încearcă din nou.'
   applying=false;apply.disabled=$('later').disabled=false
   inspect()
  }
 }
 checkButton.onclick=()=>check(true)
 sw.addEventListener('message',e=>{if(e.data?.type==='unda-ready')inspect()})
 sw.addEventListener('controllerchange',()=>inspect())
 window.addEventListener('online',()=>check())
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()})
 setInterval(()=>{if(!document.hidden)check()},60000)
 check()
})()
