;(()=>{
 // Request media playback semantics, without keeping the display illuminated.
 function playbackSession(){
  try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
 }
 playbackSession()
 eachPlayer(player=>{
  player.setAttribute('playsinline','')
  player.addEventListener('play',playbackSession)
  player.addEventListener('play',()=>{if(player===a&&interrupted()&&(session?.state==='interrupted'||window.tapped()))interruption()})
 })
 const session=navigator.audioSession,STOPPED='Procesare audio suspendată de sistem. Efectele revin la următoarea pornire din aplicație.'
 let pending=null,recovery,doubted=null,returned=-1e9
 const interrupted=()=>session?.state==='interrupted'||(a===processed&&graph?.ctx.state==='interrupted')
 window.audioInterrupted=interrupted
 function interruption(){
  if(window.castPlayer){pending=null;return}
  if(interrupted()){
   if(Date.now()<stuck)return
   // Only the engine reports it, not the audio of the phone. Either iOS stopped the engine
   // of a page in the background, or another app wants the sound: judge() tells which.
   if(session?.state==='active'&&!a.paused&&!a.ended){
    if(!doubted){clearTimeout(recovery);doubted={track:current,player:a,src:a.src,time:a.currentTime};setTimeout(judge,900)}
    return
   }
   clearTimeout(recovery)
   if(!a.paused&&!a.ended){
    hold(a.currentTime)
    a.pause()
    remember(false,a.currentTime)
   }
   recovery=setTimeout(leaveContext,900)
   return
  }
  if(!pending||session?.state==='inactive')return
  const was=pending
  pending=null
  if(current!==was.track||a!==was.player||a.src!==was.src||!a.paused||a.ended||Math.abs(a.currentTime-was.time)>.5)return
  returned=Date.now();resume(true)
 }
 // Music that has just come back by itself and is stopped again belongs to somebody who is
 // using another app, video after video. It then waits for Play.
 function hold(time){pending=document.hidden&&Date.now()-returned<20000?null:{track:current,player:a,src:a.src,time}}
 // Another app that takes the sound also stops our player. If the player still moves on,
 // only the engine was stopped: the music goes on without it, from the same place.
 function judge(){
  const was=doubted;doubted=null
  if(!was||window.castPlayer||current!==was.track||a!==was.player||a.src!==was.src||a.ended)return
  if(session.state!=='active')return interruption()
  if(!interrupted())return
  if(a.paused){if(!ourPause(1200))hold(a.currentTime);return}
  if(a.currentTime-was.time<.3){hold(a.currentTime);a.pause();remember(false,a.currentTime);return}
  pending=null;broken=true;bypassEffects(STOPPED,true);a.currentTime=was.time;if(a.paused)resume(true)
 }
 session?.addEventListener?.('statechange',interruption)
 function contextChanged(){
  interruption()
  if(graph?.ctx.state==='suspended'&&!interrupted()){
   clearTimeout(recovery)
   recovery=setTimeout(()=>{
    if(document.hidden)return recoverEffects()
    // In the open app: ask once more, then build a new engine.
    const engine=graph,asleep=()=>graph===engine&&graph?.ctx.state==='suspended'&&a===processed&&!a.paused&&!a.ended&&!interrupted()&&!pending
    if(!asleep())return
    engine.ctx.resume().catch(()=>{});recovery=setTimeout(()=>{if(asleep())engineStopped()},900)
   },600)
  }
 }
 function recoverEffects(){
  if(interrupted()||pending)return
  if(!document.hidden||a!==processed||a.paused||a.ended||graph?.ctx.state!=='suspended')return
  // Only react to a suspended processing graph. Never restart a paused player.
  broken=true
  bypassEffects(STOPPED,true)
 }
 // Only the processing was stopped, not the audio of the phone: go on without it.
 function leaveContext(){
  if(!pending||!document.hidden||session?.state!=='active'||graph?.ctx.state!=='interrupted'||a!==processed)return
  if(current!==pending.track||a.src!==pending.src)return
  pending=null;broken=true;returned=Date.now();bypassEffects(STOPPED,true);resume(true)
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
  engineStopped()
 }
 eachPlayer(player=>{player.addEventListener('timeupdate',()=>watchClock(player))},false)
 // The same, when the player does not even start to move.
 eachPlayer(player=>player.addEventListener('play',()=>{
  if(!graph)return
  const engine=graph,time=graph.ctx.currentTime,at=player.currentTime
  setTimeout(()=>{
   if(player!==a||engine!==graph||a!==processed||a.paused||a.seeking||a.readyState<3||interrupted()||pending)return
   if(graph.ctx.currentTime-time<.3&&Math.abs(a.currentTime-at)<.3)engineStopped()
  },2500)
 }),false)
 // --- Rebuilding the sound engine, with all effects.
 let broken=false,fresh=true,automatic=-1e9,repaired=-1e9
 window.soundStopped=peek=>{const was=broken;if(!peek)broken=false;return was}
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&a.paused)fresh=true})
 function rebuild(playing){
  const old=a,src=a.src,at=a.currentTime
  broken=false;clock=-1;pending=null
  dropEngine()
  if(old===direct){
   for(const k of ['volume','muted','loop'])processed[k]=old[k]
   old.pause();old.removeAttribute('src');old.load();a=processed
  }
  if(src){sharing(a,current);a.src=src;if(at>0)a.currentTime=at}
  route()
  if(!playing)return Promise.resolve()
  graph?.ctx.resume().catch(()=>{})
  return a.play().catch(e=>{if(e.name!=='AbortError'){broken=true;bypassEffects(STOPPED,true);if(a.paused&&current)a.play().catch(()=>message('Apasă Redă.'))}})
 }
 // The engine is rebuilt at once where that is allowed. An iPhone needs a tap for a new
 // one: the music goes on without it, and it returns with the next tap or start.
 function engineStopped(){
  if(!document.hidden&&window.tapped()&&performance.now()-automatic>12000){automatic=performance.now();return rebuild(true)}
  broken=true;clock=-1;bypassEffects(STOPPED,true)
 }
 window.addEventListener('click',e=>{
  if(!e.isTrusted||!broken||!suspendedMode||a!==direct||a.paused||a.ended||document.hidden||window.castPlayer||performance.now()-automatic<30000)return
  automatic=performance.now();mode=suspendedMode;suspendedMode='';forceDirect=false;rebuild(true)
 })
 // A pause that the app did not ask for: the car or the headphones left, a call, or
 // another app took over. The engine often dies with it, while it still reports that it
 // is running, so what it says is trusted only after a pause of our own.
 let own=0,ownTrack=null,stop=null,doubt=0
 const ourPause=most=>Date.now()-own<most
 const away=()=>(Date.now()-stop.at)/1000
 const alive=most=>stop.ours&&away()<most&&graph?.ctx.state==='running'&&graph.ctx.currentTime-stop.clock>away()*.7-.2
 eachPlayer(player=>{
  const pause=player.pause;player.pause=function(){own=Date.now();ownTrack=current;return pause.call(this)}
  player.addEventListener('pause',()=>{
   if(player!==a||a.ended)return
   const ours=Date.now()-own<400&&!pending
   stop={ours,at:Date.now(),clock:graph?.ctx.currentTime||0,track:ours?ownTrack:current};if(!ours)fresh=true
  })
  player.addEventListener('play',()=>{if(player===a)leaveEngine()})
  player.addEventListener('playing',()=>{if(player===a)stop=null})
 })
 // Another output, without a pause: from here one pause and play is enough for a new start.
 navigator.mediaDevices?.addEventListener?.('devicechange',()=>{if(!direct.captureStream){fresh=true;doubt=Date.now()+120000}})
 // Pausing and starting the same song again and again is what people do in silence.
 function silent(){
  if(!stop?.ours||stop.track!==current||away()>10)return false
  const again=Date.now()<doubt;doubt=Date.now()+15000;return again
 }
 // A start without a tap in the app: lock screen, headphones, steering wheel, or by itself.
 // No new engine can be made there. Unless the old one is surely alive, the music goes on
 // without effects, and they return with the first tap in the app.
 function leaveEngine(suspect=false){
  if(!stop||window.tapped()||direct.captureStream||window.castPlayer)return
  if(a===processed&&graph){
   if(!suspect&&alive(10)){stop=null;return}
   stop=null;clearTimeout(recovery);pending=null;broken=true;clock=-1;bypassEffects(STOPPED,true)
  }else if(a===direct&&(suspect||!stop.ours)){stop=null;reload()}
 }
 const reload=()=>{if(!a.src)return;const at=a.currentTime,playing=!a.paused;a.src=a.src;if(at>0)a.currentTime=at;if(playing)a.play().catch(()=>{})}
 // Every start passes here. A start that somebody asked for also goes ahead when the
 // phone never reported the end of an interruption.
 let stuck=0,suspect=false
 window.beforeStart=automatic=>{
  if(automatic){if(interrupted())return false;leaveEngine();return true}
  stuck=session?.state==='interrupted'?Date.now()+3000:0;suspect=silent()||interrupted()
  if(interrupted()&&!stop)stop={ours:false,at:Date.now(),clock:0,track:current}
  pending=null;clearTimeout(recovery);leaveEngine(suspect)
  const player=a,src=a.src,at=a.currentTime
  if(!direct.captureStream)setTimeout(()=>{
   if(player===a&&a===direct&&a.src===src&&!a.paused&&!a.seeking&&a.readyState>2&&a.currentTime===at&&!window.castPlayer)reload()
  },3500)
  return true
 }
 // Before a start in the open app. iOS can leave players silent after the app was closed
 // or left, with no error: there the engine is new for the first start.
 window.renewSound=()=>{
  if(!window.tapped())return
  const again=(fresh||suspect||stop&&!alive(1e9))&&!direct.captureStream,back=!!suspendedMode
  fresh=suspect=false;stop=null
  if(!again&&!broken){if(back)applyMode(suspendedMode);return}
  if(back){mode=suspendedMode;suspendedMode='';forceDirect=false}
  if(graph&&(back||a===processed)){rebuild(false);return}
  const at=a.currentTime;if(a.src){a.src=a.src;if(at>0)a.currentTime=at}
 }
 // For the listener. A second press within half a minute leaves the effects out.
 window.repairSound=()=>{
  if(!current||missing(current)||window.castPlayer)return message('Selectează mai întâi o piesă.')
  const twice=performance.now()-repaired<30000;repaired=twice?-1e9:performance.now()
  for(const p of [direct,processed,spare])p.muted=false
  a.volume=1;$('vol').value=1;pending=null
  if(twice){bypassEffects('Redare fără efecte. Verifică volumul și modul silențios al telefonului.');const at=a.currentTime;a.src=a.src;a.currentTime=at;a.play().catch(()=>message('Apasă Redă.'));return}
  if(suspendedMode)restoreEffects()
  message('Sunetul a fost restabilit, cu efectele păstrate. Dacă problema persistă, verifică volumul și modul silențios, apoi încearcă din nou.')
  if(graph)rebuild(true);else{const at=a.currentTime;a.src=a.src;a.currentTime=at;a.play().catch(()=>message('Apasă Redă.'))}
 }
 window.watchAudioContext=ctx=>ctx.addEventListener('statechange',contextChanged)
 if(graph)window.watchAudioContext(graph.ctx)
 eachPlayer(fxPlayer=>fxPlayer.addEventListener('playing',()=>{
  if(!graph)return
  recoverEffects()
 }),false)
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
 eachPlayer(player=>{
  for(const event of ['playing','pause','ended','timeupdate','error'])player.addEventListener(event,update)
 })
 window.addEventListener('pagehide',()=>notify(false))
 window.addEventListener('pageshow',update)
 fetch('/_unda/desktop',{cache:'no-store'}).then(res=>{enabled=res.status===204;update()}).catch(()=>{})
})()
