;(()=>{
 const canvas=$('spectrum'),pen=canvas.getContext('2d'),toggle=$('switchView')
 let analyser,output,bins,raf=0,last=0,artworkSize=0
 const area=$('artwork')
 function resize(){
  artworkSize=area.clientWidth
  if(!canvas.hidden)wake()
 }
 resize()
 if(window.ResizeObserver)new ResizeObserver(resize).observe(area)
 const count=72,levels=new Float32Array(count),peaks=new Float32Array(count)
 const low=35,high=16000,ratio=high/low
 const freq=i=>low*ratio**(i/count)
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 function render(t,prime=false){
  raf=0
  if(document.hidden||(canvas.hidden&&!prime))return
  const playing=!a.paused&&!a.ended
  if(playing&&!prime)raf=requestAnimationFrame(render)
  if(last&&playing&&t-last<(motion.matches?100:15))return
  const dt=Math.max(.016,Math.min(.1,(t-last)/1000))
  last=t
  const size=artworkSize,dpr=Math.min(devicePixelRatio||1,2),pixels=Math.round(size*dpr)
  if(!pixels)return
  if(canvas.width!==pixels||canvas.height!==pixels)canvas.width=canvas.height=pixels
  pen.setTransform(pixels/size,0,0,pixels/size,0,0)
  const w=size,pad=w*.065,step=(w-2*pad)/count,baseline=w*.65,top=w*.17
  const bg=pen.createRadialGradient(w*.42,baseline,0,w*.45,baseline,w*.72)
  bg.addColorStop(0,'#2c2219');bg.addColorStop(.58,'#151516');bg.addColorStop(1,'#0b0c0e')
  pen.fillStyle=bg;pen.fillRect(0,0,w,w)
  const text=Math.max(9,Math.min(12,size*.033))
  pen.font='370 '+text+'px "DM Sans Variable",sans-serif'
  pen.fillStyle='#cec3b1';pen.textAlign='left'
  pen.fillText('Spectru',pad,w*.098)
  pen.textAlign='right';pen.fillStyle='#c2b6a4'
  pen.fillText(playing?(analyser?analyser.context.sampleRate/1000+' kHz':'Hz'):'Pauză',w-pad,w*.098)
  const toX=f=>pad+Math.log(f/low)/Math.log(ratio)*step*count
  pen.fillStyle='#ffffff0b'
  for(let i=0;i<5;i++)pen.fillRect(pad,top+(baseline-top)*i/4,w-2*pad,.8)
  for(const f of (w<250?[60,500,4000]:[60,250,1000,4000,12000])){
   const x=toX(f)
   pen.fillStyle='#ffffff0b';pen.fillRect(x,top,.8,baseline-top)
   pen.textAlign=f>=12000?'right':'center';pen.fillStyle='#bbb4ab'
   pen.fillText(f>=1000?f/1000+'k':String(f),x,w*.79)
  }
  if(playing&&analyser)analyser.getFloatFrequencyData(bins)
  const binWidth=analyser?analyser.context.sampleRate/analyser.fftSize:1
  const fire=pen.createLinearGradient(0,baseline,0,top)
  fire.addColorStop(0,'#b4844e');fire.addColorStop(.43,'#e7c287');fire.addColorStop(1,'#fff6d8')
  const reflection=pen.createLinearGradient(0,baseline,0,w*.76)
  reflection.addColorStop(0,'#e2b67855');reflection.addColorStop(1,'#e2b67800')
  const glow=pen.createRadialGradient(w/2,baseline,0,w/2,baseline,w*.48)
  glow.addColorStop(0,'#ffdea382');glow.addColorStop(1,'#ffdea300')
  pen.fillStyle=glow;pen.fillRect(0,baseline,w,1)
  for(let i=0;i<count;i++){
   let db=-100
   const first=Math.max(1,Math.round(freq(i)/binWidth))
   const end=Math.min(bins.length,Math.max(first+1,Math.round(freq(i+1)/binWidth)))
   if(playing&&analyser)for(let k=first;k<end;k++)db=Math.max(db,bins[k])
   const v=Math.max(0,Math.min(1,(db+83)/70))
   levels[i]=playing?Math.max(v,levels[i]-dt*1.6):0
   peaks[i]=playing?Math.max(levels[i],peaks[i]-dt*.65):0
   const x=pad+(i+.23)*step,bw=Math.max(1,step*.54),h=Math.max(1.7,levels[i]*(baseline-top))
   pen.fillStyle=reflection
   pen.fillRect(x,baseline+2,bw,Math.min(w*.105,h*.22))
   pen.fillStyle=fire;pen.beginPath()
   pen.roundRect(x,baseline-h,bw,h,Math.min(bw/2,h/2));pen.fill()
   if(peaks[i]>.045){
    pen.fillStyle='#fff0c8';pen.fillRect(x,baseline-peaks[i]*(baseline-top)-3,bw,1.4)
   }
  }
 }
 function wake(){
  cancelAnimationFrame(raf);last=0
  if(!canvas.hidden&&!document.hidden)render(performance.now())
 }
 let stream,monitor,localTrack=false
 function detach(){
  if(output&&analyser)output.disconnect(analyser)
  output=null;analyser=null
  if(stream)for(const track of stream.getTracks())track.stop()
  stream=null
  levels.fill(0);peaks.fill(0)
 }
 function attach(source){
  if(output===source)return
  const node=source.context.createAnalyser()
  node.fftSize=4096
  node.smoothingTimeConstant=.24
  source.connect(node)
  analyser=node;output=source
  bins=new Float32Array(node.frequencyBinCount)
 }
 // The measurement branch has no speaker connection. Keep its sample history
 // while the cover is visible, without scheduling any canvas frames.
 function prepare(){
  if(!localTrack||document.hidden)return
  if(a===processed&&graph){
   if(output!==graph.output){detach();attach(graph.output)}
  }else if(direct.captureStream&&!direct.paused&&direct.readyState>=2){
   if(stream?.getAudioTracks().some(t=>t.readyState==='live')&&output){
    if(monitor.state==='suspended')monitor.resume().catch(()=>{})
    return
   }
   detach()
   try{
    stream=direct.captureStream()
    if(!stream.getAudioTracks().length){detach();return}
    monitor??=new AudioContext()
    attach(monitor.createMediaStreamSource(stream))
    if(monitor.state==='suspended')monitor.resume().catch(()=>{})
   }catch{detach()}
  }
 }
 function display(){
  const active=!!(visual&&localTrack)
  toggle.disabled=!localTrack||!pen
  toggle.title=localTrack?'Schimbă afișajul':'Spectrul este disponibil pentru fișiere importate și demo'
  toggle.setAttribute('aria-pressed',String(active))
  toggle.querySelector('span').textContent=active?'Copertă':'Spectru'
  $('cover').hidden=active;canvas.hidden=!active
  wake()
 }
 window.syncSpectrum=local=>{
  localTrack=local
  if(!local||a===direct)detach()
  prepare();display()
 }
 toggle.onclick=()=>{
  visual=!visual
  if(forceDirect&&visual){forceDirect=false;applyMode(mode);return}
  if(visual){
   prepare()
   if(analyser?.context.state==='suspended')analyser.context.resume().catch(()=>{})
  }
  display()
 }
 for(const player of [direct,processed]){
  player.addEventListener('playing',()=>{
   if(player!==a)return
   prepare();wake()
   if(canvas.hidden&&analyser&&canvas.width===300)render(performance.now(),true)
  })
  player.addEventListener('pause',()=>{
   if(player===direct&&monitor&&direct.paused)monitor.suspend().catch(()=>{})
   if(player===a)wake()
  })
  player.addEventListener('ended',()=>{if(player===a)wake()})
 }
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&stream){detach();monitor?.suspend().catch(()=>{})}
  else prepare()
  wake()
 })
 window.addEventListener('resize',resize)
})()
