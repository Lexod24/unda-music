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
  if(!t?.src||t.file)return null
  let u
  try{u=new URL(t.src,location.href)}catch{return null}
  if(u.protocol!=='https:'||u.username||u.password||/^(localhost|127\.|\[::1\])/.test(u.hostname))return null
  return u.href
 }
 function deviceStatus(){
  $('devices').classList.toggle('on',!!window.castPlayer||connected())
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
  $('airInfo').textContent=supportsAir?'Folosește aceeași rețea Wi-Fi. Pentru AirPlay se dezactivează temporar egalizatorul și spectrul. Dacă fișierul local nu pornește pe receptor, alege AirPlay din Centrul de control.':'Pe iPhone sau Mac poți selecta AirPlay și din Centrul de control.'
  cast.hidden=!supportsCast
  cast.disabled=busy||!urlFor(current)||connected()
  cast.textContent=ready?'Alege dispozitivul Google Cast':'Activează Google Cast'
  const allowed=queue.filter(urlFor).length
  $('castInfo').textContent=!supportsCast?'Google Cast web necesită un browser compatibil, de exemplu Chrome pe Android sau calculator. Pe iPhone folosește AirPlay.':!urlFor(current)?'Pentru Cast selectează o piesă cu link HTTPS accesibil de pe receptor. Pentru fișiere locale folosește Bluetooth sau funcția de transmitere a filei din Chrome pe calculator.':'Se pot trimite '+allowed+' din '+queue.length+' piese. Receptorul primește linkurile audio HTTPS, inclusiv parametrii lor. Alege doar un dispozitiv de încredere. Fișierele locale sunt omise. Activarea încarcă serviciul Google Cast.'
  sink.hidden=!canChoose
 }
 $('devices').onclick=()=>{refresh();panel.showModal()}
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
  if(old!==a&&src){a.src=src;a.currentTime=at;if(playing)resume()}
 }
 air.onclick=()=>{
  try{
   switchAir(true)
   direct.webkitShowPlaybackTargetPicker()
   refresh()
  }catch{switchAir(false);refresh();announce('Deschide AirPlay din Centrul de control.')}
 }
 $('routeBack').onclick=()=>{switchAir(false);refresh()}
 direct.addEventListener('webkitcurrentplaybacktargetiswirelesschanged',()=>{
  if(!connected())switchAir(false)
  refresh()
  if(connected())panel.close()
 })
 sink.onclick=async()=>{
  try{
   const result=await navigator.mediaDevices.selectAudioOutput()
   if(a===processed&&!graph.ctx.setSinkId){announce('Alege ieșirea audio în setările sistemului.');return}
   await direct.setSinkId(result.deviceId)
   if(graph?.ctx.setSinkId)await graph.ctx.setSinkId(result.deviceId)
   window.undaSinkId=result.deviceId
   announce('Ieșire audio · '+(result.label||'Dispozitiv selectat'))
  }catch{announce('Nu s-a schimbat ieșirea. Poți alege dispozitivul în setările sistemului.')}
 }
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
 const repeatType=()=>chrome.cast.media.RepeatMode[{off:'OFF',one:'SINGLE',all:'ALL'}[repeatMode]]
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
  busy=true;cast.disabled=true
  chrome.cast.requestSession(session=>{
   const items=queue.filter(urlFor),index=items.indexOf(current)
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
   step:n=>n>0?media.queueNext(noop,warn):media.queuePrev(noop,warn),
   repeat:()=>media.queueSetRepeatMode(repeatType(),noop,warn),
   jump:t=>{
    const i=items.indexOf(t)
    const item=i>=0&&media.items?.find(x=>x.media?.contentId===urlFor(t))
    if(item)return media.queueJumpToItem(item.itemId,noop,warn)
    message('Oprește Google Cast din Dispozitive pentru a schimba coada.')
   },
   stop:()=>{position=time();session.stop(finish,()=>announce('Nu am putut opri sesiunea. Încearcă din nou.'))}
  }
  if(window.airRouting)switchAir(false)
  window.syncSpectrum(false)
  for(const id of ['add','random','sound','switchView','vol'])$(id).disabled=true
  $('quality').textContent='Google Cast · '+name
  $('castStop').onclick=remote.stop
  listener=alive=>{if(!alive){finish();return}paint()}
  media.addUpdateListener(listener)
  session.addUpdateListener(alive=>{if(!alive)finish()})
  interval=setInterval(paint,750)
  deviceStatus();panel.close();paint()
  if(offset>0)seek(offset)
 }
})()
