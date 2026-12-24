;(()=>{
 const canvas=$('spectrum'),pen=canvas.getContext('2d'),toggle=$('switchView')
 let analyser,sides,output,bins,wave,needles=[0,0],raf=0,last=0,artworkSize=0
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
  // Keep the caption between the two corner buttons.
  const inset=w>=130?Math.max(pad,62):pad
  pen.globalAlpha=w<230?0:1;pen.fillText('Spectru',inset,w*.098);pen.globalAlpha=1
  pen.textAlign='right';pen.fillStyle='#c2b6a4'
  const caption=playing?sourceRateLabel:'Pauză'
  if(caption)pen.fillText(caption,w-inset,w*.098)
  const {style='Classic',sensitivity=1,decay=1,glow:light=1}=window.undaStyle||{}
  const gold=getComputedStyle(document.documentElement).getPropertyValue('--gold').trim()||'#efd09e'
  if(style==='VU')return meters(w,gold,playing,dt,sensitivity)
  if(!['Orbită','Undă','Mătase'].includes(style)){
  const toX=f=>pad+Math.log(f/low)/Math.log(ratio)*step*count
  pen.fillStyle='#ffffff0b'
  for(let i=0;i<5;i++)pen.fillRect(pad,top+(baseline-top)*i/4,w-2*pad,.8)
  for(const f of (w<250?[60,500,4000]:[60,250,1000,4000,12000])){
   const x=toX(f)
   pen.fillStyle='#ffffff0b';pen.fillRect(x,top,.8,baseline-top)
   pen.textAlign=f>=12000?'right':'center';pen.fillStyle='#bbb4ab'
   pen.fillText(f>=1000?f/1000+'k':String(f),x,w*.79)
  }
  }
  if(playing&&analyser)analyser.getFloatFrequencyData(bins)
  const binWidth=analyser?analyser.context.sampleRate/analyser.fftSize:1
  const fire=pen.createLinearGradient(0,baseline,0,top)
  fire.addColorStop(0,'#b4844e');fire.addColorStop(.43,'#e7c287');fire.addColorStop(1,'#fff6d8')
  const reflection=pen.createLinearGradient(0,baseline,0,w*.76)
  reflection.addColorStop(0,'#e2b67855');reflection.addColorStop(1,'#e2b67800')
  const glow=pen.createRadialGradient(w/2,baseline,0,w/2,baseline,w*.48)
  glow.addColorStop(0,'#ffdea382');glow.addColorStop(1,'#ffdea300')
  if(style!=='Mătase'){pen.globalAlpha=Math.min(1,light*.8);pen.fillStyle=glow;pen.fillRect(0,baseline,w,1);pen.globalAlpha=1}
  for(let i=0;i<count;i++){
   let db=-100
   const first=Math.max(1,Math.round(freq(i)/binWidth))
   const end=Math.min(bins?.length||0,Math.max(first+1,Math.round(freq(i+1)/binWidth)))
   if(playing&&analyser)for(let k=first;k<end;k++)db=Math.max(db,bins[k])
   const v=Math.max(0,Math.min(1,(db+83)*sensitivity/70))
   levels[i]=playing?Math.max(v,levels[i]-dt*1.6*decay):0
   peaks[i]=playing?Math.max(levels[i],peaks[i]-dt*.65*decay):0
   const x=pad+(i+.23)*step,bw=Math.max(1,step*.54),h=Math.max(1.7,levels[i]*(baseline-top))
   if(style!=='Classic'){
    pen.fillStyle=gold
    const mid=(top+baseline)/2
    if(style==='Oglindă')pen.fillRect(x,mid-h/2,bw,h)
    if(style==='Puncte')for(let j=0;j<h;j+=step)pen.fillRect(x,baseline-j,bw,bw)
    if(style==='Minimal')pen.fillRect(x,baseline-h,bw,2)
    if(style==='Orbită'){
     pen.save();pen.translate(w/2,mid);pen.rotate(i*2*Math.PI/count)
     pen.fillRect(0,w*.11,bw,2+h*.32);pen.restore()
    }
    continue
   }
   pen.fillStyle=reflection
   pen.fillRect(x,baseline+2,bw,Math.min(w*.12,h*.22*light))
   pen.fillStyle=fire;pen.beginPath()
   pen.roundRect(x,baseline-h,bw,h,Math.min(bw/2,h/2));pen.fill()
   if(peaks[i]>.045){
    pen.fillStyle='#fff0c8';pen.fillRect(x,baseline-peaks[i]*(baseline-top)-3,bw,1.4)
   }
  }
  if(style==='Mătase')silk(w,pad,(top+baseline)/2,baseline-top,gold,motion.matches?0:t/1000)
  if(style==='Undă'||style==='Contur'){
   const live=style==='Undă',size=analyser?.fftSize||128
   if(live&&wave?.length!==size)wave=new Uint8Array(size)
   const data=live?wave:levels
   if(live){data.fill(128);if(playing&&analyser)analyser.getByteTimeDomainData(data)}
   pen.beginPath();pen.lineWidth=1.8;pen.strokeStyle=gold
   for(let i=0;i<data.length;i++){
    const v=live?Math.max(0,Math.min(1,.5+(data[i]-128)*sensitivity/256)):data[i]
    pen.lineTo(pad+(w-2*pad)*i/(data.length-1),baseline-(baseline-top)*v)
   }
   pen.stroke()
  }
 }
 // Layered ribbons, driven by smoothed bands from bass (left) to treble (right).
 function silk(w,pad,mid,range,gold,time){
  const points=13,shape=[]
  for(let i=0;i<points;i++){
   let sum=0;const from=Math.floor(i*count/points),to=Math.floor((i+1)*count/points)
   for(let k=from;k<to;k++)sum+=levels[k]
   shape.push(sum/(to-from)*Math.sin(Math.PI*(i+.5)/points)**.5)
  }
  pen.save();pen.fillStyle=pen.strokeStyle=gold
  for(let layer=0;layer<4;layer++){
   const line=side=>shape.map((v,i)=>[pad+(w-2*pad)*i/(points-1),mid+side*range*(.02+v*(.62-layer*.12))+Math.sin(time*.9+i*.75+layer*1.3)*range*.03])
   const upper=line(-1),lower=line(1).reverse()
   const curve=p=>{for(let i=1;i<p.length-1;i++)pen.quadraticCurveTo(...p[i],(p[i][0]+p[i+1][0])/2,(p[i][1]+p[i+1][1])/2);pen.lineTo(...p.at(-1))}
   pen.beginPath();pen.moveTo(...upper[0]);curve(upper);pen.lineTo(...lower[0]);curve(lower);pen.closePath()
   pen.globalAlpha=.1+layer*.05;pen.fill()
   pen.globalAlpha=.35+layer*.12;pen.lineWidth=1;pen.stroke()
  }
  pen.restore()
 }
 // Two analogue meters. 0 VU is set at -12 dBFS RMS, a usual level for music.
 const samples=new Float32Array(1024)
 function meters(w,gold,playing,dt,sensitivity){
  const marks=[-20,-10,-7,-5,-3,0,3],place=vu=>Math.max(0,Math.min(1.04,(10**(vu/20)-.08)/(10**.15-.08)))
  const angle=p=>-Math.PI/2+(p-.5)*1.7
  for(let side=0;side<2;side++){
   let rms=0
   if(playing&&sides){sides[side].getFloatTimeDomainData(samples);for(const v of samples)rms+=v*v;rms=Math.sqrt(rms/samples.length)*sensitivity}
   const target=rms>1e-5?place(20*Math.log10(rms)+12):0
   needles[side]+=(target-needles[side])*(motion.matches?1:1-Math.exp(-dt/.11))
   const x=w*.065,y=w*(.19+side*.295),bw=w*.87,bh=w*.275,cx=w/2,cy=y+bh*1.22,r=bh*1.0
   pen.save();pen.beginPath();pen.roundRect(x,y,bw,bh,w*.03);pen.clip()
   const face=pen.createLinearGradient(0,y,0,y+bh);face.addColorStop(0,'#2b241b');face.addColorStop(1,'#15130f')
   pen.fillStyle=face;pen.fillRect(x,y,bw,bh)
   const light=pen.createRadialGradient(cx,y+bh,0,cx,y+bh,bw*.55)
   light.addColorStop(0,gold+'40');light.addColorStop(1,gold+'00');pen.fillStyle=light;pen.fillRect(x,y,bw,bh)
   pen.lineWidth=1.4;pen.strokeStyle=gold;pen.beginPath();pen.arc(cx,cy,r,angle(0),angle(place(0)));pen.stroke()
   pen.lineWidth=3;pen.strokeStyle='#e0785f';pen.beginPath();pen.arc(cx,cy,r,angle(place(0)),angle(1));pen.stroke()
   pen.textAlign='center'
   for(const vu of marks){
    const g=angle(place(vu)),c=Math.cos(g),s=Math.sin(g)
    pen.lineWidth=1.2;pen.strokeStyle=pen.fillStyle=vu>0?'#e0785f':'#e8dcc8'
    pen.beginPath();pen.moveTo(cx+c*r,cy+s*r);pen.lineTo(cx+c*(r-bh*.06),cy+s*(r-bh*.06));pen.stroke()
    if(w>=200||[-20,0,3].includes(vu))pen.fillText(vu>0?'+'+vu:String(vu),cx+c*(r+bh*.07),cy+s*(r+bh*.07))
   }
   pen.fillStyle='#c2b6a4';pen.fillText('VU',cx,y+bh*.62)
   pen.textAlign='left';pen.fillText(side?'D':'S',x+bw*.04,y+bh*.9)
   const g=angle(needles[side]);pen.strokeStyle='#fff4dd';pen.lineWidth=1.6
   pen.beginPath();pen.moveTo(cx,cy);pen.lineTo(cx+Math.cos(g)*r*.97,cy+Math.sin(g)*r*.97);pen.stroke()
   pen.restore()
   pen.strokeStyle='#ffffff1c';pen.lineWidth=1;pen.beginPath();pen.roundRect(x,y,bw,bh,w*.03);pen.stroke()
  }
 }
 window.repaintSpectrum=wake
 function wake(){
  cancelAnimationFrame(raf);last=0
  if(!canvas.hidden&&!document.hidden)render(performance.now())
 }
 let stream,monitor,localTrack=false
 function detach(){
  if(output&&analyser){output.disconnect(analyser);output.disconnect(sides.input)}
  output=null;analyser=null;sides=null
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
  // Upmix mono, so that both meters move.
  const pair=source.context.createGain(),split=source.context.createChannelSplitter(2)
  pair.channelCount=2;pair.channelCountMode='explicit'
  source.connect(pair).connect(split)
  sides=[0,1].map(i=>{const n=source.context.createAnalyser();n.fftSize=1024;split.connect(n,i);return n})
  sides.input=pair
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
 for(const player of [direct,processed,spare]){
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
