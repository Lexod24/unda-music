;(()=>{
 const panel=$('outputs'),air=$('air'),cast=$('castGo'),sink=$('sink')
 const supportsAir=typeof direct.webkitShowPlaybackTargetPicker==='function'
 const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const supportsCast=!ios&&!!window.chrome&&window.isSecureContext
 const canChoose=!!(navigator.mediaDevices?.selectAudioOutput&&direct.setSinkId)
 const announce=s=>{$('outState').textContent=s}
 const connected=()=>!!direct.webkitCurrentPlaybackTargetIsWireless
 let ready=false,busy=false,previous,listener
 function urlFor(t){
  if(!t?.src||t.file||t.cloud)return null
  let u
  try{u=new URL(t.src,location.href)}catch{return null}
  if(u.protocol!=='https:'||u.username||u.password||/^(localhost|127\.|\[::1\])/.test(u.hostname))return null
  if(/(^|\.)(icloud\.com|drive\.google\.com|1drv\.ms|onedrive\.live\.com|dropbox\.com)$/i.test(u.hostname)&&!u.searchParams.has('raw')&&u.searchParams.get('dl')!=='1'&&/^\/(iclouddrive|drive|file|s|scl|:|redir|open|$)/i.test(u.pathname))return null
  return u.href
 }
 function deviceStatus(){
  $('devices').classList.toggle('on',!!window.castPlayer||connected()||!!window.undaSinkId)
  $('devices').title=window.castPlayer?'Google Cast':connected()?'AirPlay':'Dispozitive'
 }
 function refresh(){
  deviceStatus()
  $('targets').hidden=!!window.castPlayer
  $('castStop').hidden=!window.castPlayer
  if(window.castPlayer){announce('Google Cast · '+window.castPlayer.name);return}
  announce(connected()?'AirPlay conectat':window.airRouting?'Ieșire directă pentru AirPlay':'Alege unde asculți muzica')
  air.hidden=!supportsAir
  air.disabled=!current||missing(current)
  air.textContent=connected()?'Schimbă dispozitivul AirPlay':'AirPlay'
  $('routeBack').hidden=!window.airRouting||connected()
  $('airInfo').textContent=supportsAir?'Folosește aceeași rețea Wi-Fi. Pentru AirPlay se dezactivează temporar egalizatorul și spectrul. Dacă fișierul local nu pornește pe receptor, alege AirPlay din Centrul de control.':(ios||/Mac/.test(navigator.platform))?'AirPlay · În Centrul de control, deschide Sunet și alege receptorul. Pentru selectorul din Unda, folosește Safari.':''
  $('airInfo').hidden=!$('airInfo').textContent
  cast.hidden=!supportsCast||!urlFor(current)
  $('playScope').disabled=busy
  cast.disabled=busy||!urlFor(current)||connected()
  cast.textContent=ready?'Alege dispozitivul Google Cast':'Activează Google Cast'
  const allowed=window.singleTrack?1:queue.filter(urlFor).length
  const mobile=/Android/i.test(navigator.userAgent)
  const guide=ios?'Pe iPhone și iPad, Google Cast nu este disponibil în aplicația web. Folosește AirPlay sau Bluetooth.':mobile?'Pe Android, alege receptorul în Google Home și transmite sunetul sau ecranul dispozitivului.':'Pe calculator deschide Unda în Chrome. În meniul ⋮ alege Transmite, salvează și distribuie → Transmite → Surse → Transmite fila. Alege televizorul din aceeași rețea Wi-Fi.'
  $('castInfo').textContent=!current?'Selectează o piesă.':!urlFor(current)?(playsHere(current)?'Fișier importat, inclusiv din cloud. ':'Este necesar un link audio direct. ')+guide:!supportsCast?guide:(window.singleTrack?'Se trimite doar linkul piesei curente.':'Se pot trimite '+allowed+' din '+queue.length+' linkuri HTTPS.')+' Linkurile includ parametrii lor. Alege un receptor de încredere, cu acces direct la fișiere. Activarea încarcă Google Cast.'
  sink.hidden=!canChoose||connected()
  scan()
 }
 $('devices').onclick=()=>{panel.showModal();refresh()}
 function switchAir(enable){
  if(enable===!!window.airRouting)return
  const src=a.src,at=a.currentTime,playing=!a.paused,old=a
  if(enable){
   previous={mode,visual,forceDirect}
   mode='Original';visual=false;forceDirect=true
  }else if(previous){
   mode=previous.mode;visual=previous.visual;forceDirect=previous.forceDirect
  }
  window.airRouting=enable;route()
  $('sound').disabled=enable
  if(old!==a&&src){sharing(a,current);a.src=src;a.currentTime=at;if(playing)resume()}
 }
 air.onclick=()=>{
  try{
   switchAir(true)
   direct.webkitShowPlaybackTargetPicker()
   refresh()
  }catch{switchAir(false);refresh();announce('Deschide AirPlay din Centrul de control.')}
 }
 $('routeBack').onclick=()=>{switchAir(false);refresh()}
 function applyScope(){
  window.singleTrack=$('playScope').value==='one'
  $('repeat').disabled=window.singleTrack
  updateRepeat()
 }
 $('playScope').onchange=()=>{applyScope();refresh()}
 direct.addEventListener('webkitcurrentplaybacktargetiswirelesschanged',()=>{
  if(!connected())switchAir(false)
  refresh()
  if(connected())panel.close()
 })
 const md=navigator.mediaDevices,list=$('audioList'),reveal=$('revealOutputs')
 let scanning=0,routing=false,lastLabel=''
 async function scan(){
  const rev=++scanning
  if(!panel.open||window.castPlayer)return
  const usable=!!(direct.setSinkId&&md?.enumerateDevices&&!connected()&&(graph?graph.ctx.setSinkId:window.AudioContext?.prototype.setSinkId))
  let entries=[]
  try{if(usable)entries=(await md.enumerateDevices()).filter(d=>d.kind==='audiooutput'&&d.deviceId&&d.deviceId!=='default')}catch{}
  if(rev!==scanning||!panel.open)return
  list.replaceChildren()
  reveal.hidden=$('permissionNote').hidden=!usable||canChoose||!md?.getUserMedia||!window.chrome||entries.some(d=>d.label)
  if(!usable)return
  const selected=window.undaSinkId||''
  const names=new Map([['','Ieșirea sistemului']])
  for(const d of entries)names.set(d.deviceId,d.label||'Ieșire audio '+names.size)
  if(selected&&!names.has(selected))names.set(selected,lastLabel||'Ieșire aleasă')
  for(const [id,label] of names){
   const b=document.createElement('button')
   b.textContent=label;b.setAttribute('aria-pressed',String(selected===id))
   b.onclick=()=>choose(id,label)
   list.append(b)
  }
  if(selected)announce('Ieșire audio · '+names.get(selected))
 }
 async function choose(id,label){
  if(routing||connected()||window.castPlayer)return
  routing=true
  const previousId=window.undaSinkId||''
  try{
   if(graph&&!graph.ctx.setSinkId)throw Error()
   await direct.setSinkId(id)
   if(graph)await graph.ctx.setSinkId(id)
   window.undaSinkId=id;lastLabel=label
   deviceStatus();scan();window.outputChanged?.()
   announce('Ieșire audio · '+label)
  }catch{
   if(direct.sinkId!==previousId)await direct.setSinkId(previousId).catch(()=>{})
   announce('Ieșire indisponibilă. Verifică dispozitivul în setările audio.')
  }finally{routing=false}
 }
 sink.onclick=async()=>{
  try{
   const result=await md.selectAudioOutput()
   await choose(result.deviceId,result.label||'Dispozitiv selectat')
  }catch{announce('Ieșirea audio a rămas neschimbată.')}
 }
 reveal.onclick=async()=>{
  reveal.disabled=true
  try{
   const stream=await md.getUserMedia({audio:true,video:false})
   stream.getTracks().forEach(t=>t.stop())
   await scan()
   announce(list.children.length>1?'Alege o ieșire audio':'Browserul oferă doar ieșirea sistemului.')
  }catch{announce('Acces indisponibil. Alege ieșirea în setările sistemului.')}
  finally{reveal.disabled=false}
 }
 md?.addEventListener?.('devicechange',async()=>{
  const id=window.undaSinkId
  if(id&&md.enumerateDevices){
   const all=await md.enumerateDevices().catch(()=>null)
   if(all&&id===window.undaSinkId&&!all.some(d=>d.deviceId===id&&d.kind==='audiooutput')){
    if(!a.paused)a.pause()
    await choose('','Ieșirea sistemului')
    message('Ieșirea audio s-a deconectat. Verifică volumul înainte de redare.')
    return
   }
  }
  scan()
 })
 function activate(){
  busy=true;cast.disabled=true
  announce('Se pregătește Google Cast…')
  let settled=false
  const finish=ok=>{
   if(settled)return
   settled=true;clearTimeout(timer);busy=false;ready=ok;refresh()
   announce(ok?'Apasă pentru a alege receptorul.':'Google Cast indisponibil. Verifică rețeaua și browserul.')
  }
  const timer=setTimeout(()=>finish(false),12000)
  function setup(ok){
   if(!ok||!window.chrome?.cast?.isAvailable)return finish(false)
   try{
    const c=chrome.cast
    const config=new c.ApiConfig(new c.SessionRequest(c.media.DEFAULT_MEDIA_RECEIVER_APP_ID),()=>{},()=>{})
    c.initialize(config,()=>finish(true),()=>finish(false))
   }catch{finish(false)}
  }
  if(window.chrome?.cast?.isAvailable)return setup(true)
  window.__onGCastApiAvailable=setup
  const script=document.createElement('script')
  script.src='https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1'
  script.onerror=()=>{script.remove();finish(false)}
  document.head.append(script)
 }
 const repeatType=()=>chrome.cast.media.RepeatMode[{off:'OFF',one:'SINGLE',all:'ALL'}[window.singleTrack?'off':repeatMode]]
 function requestQueue(items,index){
  const m=chrome.cast.media
  const types={mp3:'audio/mpeg',flac:'audio/flac',m4a:'audio/mp4',aac:'audio/aac',wav:'audio/wav',ogg:'audio/ogg',opus:'audio/ogg',webm:'audio/webm',m3u8:'application/x-mpegURL'}
  const entries=items.map((t,i)=>{
   const link=urlFor(t),ext=new URL(link).pathname.split('.').pop().toLowerCase()
   const info=new m.MediaInfo(link,types[ext]||'audio/mpeg')
   info.metadata=new m.MusicTrackMediaMetadata()
   info.metadata.title=t.name;info.metadata.artist=t.source
   info.customData={undaIndex:i}
   const item=new m.QueueItem(info);item.autoplay=true
   return item
  })
  const req=new m.QueueLoadRequest(entries)
  req.startIndex=index;req.repeatMode=repeatType()
  return req
 }
 function failure(){
  busy=false;refresh()
  const msg='Nu s-a putut porni Google Cast. Verifică receptorul, formatul și accesul la link.'
  if(panel.open)announce(msg);else message(msg)
 }
 cast.onclick=()=>{
  if(!ready)return activate()
  if(!urlFor(current)||busy)return
  busy=true;cast.disabled=true;$('playScope').disabled=true
  chrome.cast.requestSession(session=>{
   const items=window.singleTrack?[current]:queue.filter(urlFor),index=items.indexOf(current)
   if(index<0)return failure()
   const at=a.currentTime,playing=!a.paused
   const failed=()=>{failure();if(playing&&current===items[index])resume()}
   try{
    const req=requestQueue(items,index)
    a.pause()
    session.queueLoad(req,media=>begin(session,media,items,index,at),failed)
   }catch{failed()}
  },err=>{busy=false;refresh();if(err?.code!=='cancel')failure()})
 }
 function begin(session,media,items,index,offset){
  busy=false
  const savedQueue=queue.slice(),name=session.receiver?.friendlyName||'Google Cast'
  let active=true,position=offset,shown=null,interval
  const noop=()=>{}
  const warn=()=>message('Comanda nu a fost acceptată de receptor.')
  const time=()=>Number(media.getEstimatedTime?.()??media.currentTime)||0
  const paused=()=>media.playerState==='PAUSED'||media.playerState==='IDLE'
  function seek(v){
   const req=new chrome.cast.media.SeekRequest()
   req.currentTime=Math.max(0,Number(v)||0);media.seek(req,noop,warn)
  }
  function finish(){
   if(!active)return
   active=false;clearInterval(interval)
   media.removeUpdateListener?.(listener)
   document.body.classList.remove('playing')
   window.castPlayer=null
   queue=savedQueue.filter(t=>tracks.includes(t))
   if(!queue.includes(current))queue=tracks.slice()
   for(const id of ['add','random','sound','switchView','vol'])$(id).disabled=false
   $('next').disabled=$('prev').disabled=false
   $('play').innerHTML=I.Play;$('play').ariaLabel='Redă'
   remember(false,position)
   select(queue.includes(current)?current:queue[0],false,position)
   if(ms)ms.playbackState='paused'
   deviceStatus();panel.close()
  }
  function paint(){
   if(!active)return
   const info=media.media
   const candidate=items[info?.customData?.undaIndex]||items.find(t=>urlFor(t)===info?.contentId)
   if(candidate)index=items.indexOf(candidate)
   const t=items[index];position=time()
   if(shown!==t){
    shown=current=t
    paintTrack(t);render()
    if(ms&&window.MediaMetadata)ms.metadata=new MediaMetadata({title:t.name,artist:t.source,album:'Unda'})
    remember(true,position)
   }
   const duration=info?.duration||t.duration
   $('elapsed').textContent=fmt(position);$('duration').textContent=fmt(duration)
   $('seek').max=Number.isFinite(duration)?duration:0;$('seek').value=position;fillSlider($('seek'))
   $('play').innerHTML=paused()?I.Play:I.Pause;$('play').ariaLabel=paused()?'Redă':'Pauză'
   document.body.classList.toggle('playing',!paused())
   if(ms?.setPositionState&&Number.isFinite(duration)&&duration>0)ms.setPositionState({duration,position:Math.max(0,Math.min(position,duration)),playbackRate:1})
   if(ms)ms.playbackState=paused()?'paused':'playing'
  }
  queue=items
  const remote=window.castPlayer={
   name,time,savedQueue,seek,play:()=>media.play(null,noop,warn),pause:()=>media.pause(null,noop,warn),
   toggle:()=>paused()?remote.play():remote.pause(),
   step:n=>window.singleTrack?undefined:n>0?media.queueNext(noop,warn):media.queuePrev(noop,warn),
   repeat:()=>media.queueSetRepeatMode(repeatType(),noop,warn),
   jump:t=>{
    const i=items.indexOf(t)
    const item=i>=0&&media.items?.find(x=>x.media?.contentId===urlFor(t))
    if(item)return media.queueJumpToItem(item.itemId,noop,warn)
    message('Oprește Google Cast din Dispozitive pentru a schimba piesele care urmează.')
   },
   stop:()=>{position=time();session.stop(finish,()=>announce('Nu am putut opri sesiunea. Încearcă din nou.'))}
  }
  if(window.airRouting)switchAir(false)
  window.syncSpectrum(false)
  for(const id of ['add','random','sound','switchView','vol'])$(id).disabled=true
  $('quality').textContent='Google Cast · '+name
  $('next').disabled=$('prev').disabled=!!window.singleTrack
  $('castStop').onclick=remote.stop
  listener=alive=>{if(!alive){finish();return}paint()}
  media.addUpdateListener(listener)
  session.addUpdateListener(alive=>{if(!alive)finish()})
  interval=setInterval(paint,750)
  deviceStatus();panel.close();paint()
  if(offset>0)seek(offset)
 }
})()
