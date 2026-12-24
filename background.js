;(()=>{
 // Request media playback semantics, without keeping the display illuminated.
 function playbackSession(){
  try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
 }
 for(const player of [direct,processed,spare]){
  player.setAttribute('playsinline','')
  player.addEventListener('play',playbackSession)
  player.addEventListener('play',()=>{if(player===a&&interrupted())interruption()})
 }
 const session=navigator.audioSession,STOPPED='Procesare audio suspendată de sistem. Efectele revin la următoarea pornire din aplicație.'
 let pending=null,recovery
 const interrupted=()=>session?.state==='interrupted'||(a===processed&&graph?.ctx.state==='interrupted')
 window.audioInterrupted=interrupted
 function interruption(){
  if(window.castPlayer){pending=null;return}
  if(interrupted()){
   clearTimeout(recovery)
   if(!a.paused&&!a.ended){
    pending={track:current,player:a,src:a.src,time:a.currentTime}
    a.pause()
    remember(false,pending.time)
   }
   recovery=setTimeout(leaveContext,900)
   return
  }
  if(!pending||session?.state==='inactive')return
  const was=pending
  pending=null
  if(current!==was.track||a!==was.player||a.src!==was.src||!a.paused||a.ended||Math.abs(a.currentTime-was.time)>.5)return
  resume()
 }
 session?.addEventListener?.('statechange',interruption)
 function contextChanged(){
  interruption()
  if(graph?.ctx.state==='suspended'&&!interrupted()){
   clearTimeout(recovery)
   recovery=setTimeout(recoverEffects,600)
  }
 }
 function recoverEffects(){
  if(interrupted()||pending)return
  if(!document.hidden||a!==processed||a.paused||a.ended||graph?.ctx.state!=='suspended')return
  // Only react to a suspended processing graph. Never restart a paused player.
  bypassEffects(STOPPED,true)
 }
 // Only the processing was stopped, not the audio of the phone: go on without it.
 function leaveContext(){
  if(!pending||!document.hidden||session?.state!=='active'||graph?.ctx.state!=='interrupted'||a!==processed)return
  if(current!==pending.track||a.src!==pending.src)return
  pending=null;bypassEffects(STOPPED,true);resume()
 }
 // A context can also stop while it still reports that it is running. The player
 // moves on, in silence. Seen by its clock: wake it once, then leave it.
 let clock=-1,since=0,played=0,woken=false
 function watchClock(player){
  if(player!==a||a!==processed||!graph||a.paused||a.seeking||interrupted()||pending){clock=-1;return}
  const now=performance.now(),time=graph.ctx.currentTime
  if(time!==clock){clock=time;since=now;played=a.currentTime;woken=false;return}
  if(now-since<1500||a.currentTime-played<.8)return
  since=now;played=a.currentTime
  if(!woken){woken=true;graph.ctx.resume().catch(()=>{});return}
  clock=-1;bypassEffects(STOPPED,true)
 }
 for(const player of [processed,spare])player.addEventListener('timeupdate',()=>watchClock(player))
 window.watchAudioContext=ctx=>ctx.addEventListener('statechange',contextChanged)
 if(graph)window.watchAudioContext(graph.ctx)
 for(const fxPlayer of [processed,spare])fxPlayer.addEventListener('playing',()=>{
  if(!graph)return
  recoverEffects()
 })
 document.addEventListener('visibilitychange',recoverEffects)
 if(location.hostname!=='127.0.0.1')return
 const id=crypto.randomUUID()
 let enabled=false,last=0,held=false
 function notify(play){
  if(!enabled||(!play&&!held))return
  last=Date.now();held=play
  fetch('/_unda/play',{method:'POST',headers:{'X-Unda':'playback'},body:id+':'+(play?'play':'stop'),keepalive:true}).catch(()=>{})
 }
 function update(){
  if(!a.paused&&!a.ended&&a.readyState>=2){
   if(!held||Date.now()-last>15000)notify(true)
  }else if(a.paused||a.ended)notify(false)
 }
 for(const player of [direct,processed,spare]){
  for(const event of ['playing','pause','ended','timeupdate','error'])player.addEventListener(event,update)
 }
 window.addEventListener('pagehide',()=>notify(false))
 window.addEventListener('pageshow',update)
 fetch('/_unda/desktop',{cache:'no-store'}).then(res=>{enabled=res.status===204;update()}).catch(()=>{})
})()
