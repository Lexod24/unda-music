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
 const session=navigator.audioSession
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
  bypassEffects('Procesare audio suspendată de sistem. Efectele revin la următoarea pornire din aplicație.',true)
 }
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
