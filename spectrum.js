;(()=>{
 const canvas=$('spectrum'),screen=canvas.getContext('2d'),toggle=$('switchView')
 // The same painters draw the large view and the small previews.
 let pen=screen,state={}
 let analyser,sides,output,bins,wave,needles=[0,0],raf=0,last=0,artworkSize=0
 const area=$('artwork')
 function resize(){
  artworkSize=area.clientWidth
  if(!canvas.hidden)wake()
 }
 resize()
 if(window.ResizeObserver)new ResizeObserver(resize).observe(area)
 const count=72,live=new Float32Array(count),top1=new Float32Array(count)
 let levels=live,peaks=top1,sample=false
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
  const {style='Classic',sensitivity=1,decay=1}=window.undaStyle||{}
  measure(playing,dt,sensitivity,decay)
  pen=screen;levels=live;peaks=top1;sample=false
  pen.setTransform(pixels/size,0,0,pixels/size,0,0)
  paint(style,size,t,dt,playing,size>=130)
 }
 function measure(playing,dt,sensitivity,decay){
  if(playing&&analyser)analyser.getFloatFrequencyData(bins)
  const binWidth=analyser?analyser.context.sampleRate/analyser.fftSize:1
  for(let i=0;i<count;i++){
   let db=-100
   const first=Math.max(1,Math.round(freq(i)/binWidth))
   const end=Math.min(bins?.length||0,Math.max(first+1,Math.round(freq(i+1)/binWidth)))
   if(playing&&analyser)for(let k=first;k<end;k++)db=Math.max(db,bins[k])
   const v=Math.max(0,Math.min(1,(db+83)*sensitivity/70))
   live[i]=playing?Math.max(v,live[i]-dt*1.6*decay):0
   top1[i]=playing?Math.max(live[i],top1[i]-dt*.65*decay):0
  }
 }
 function paint(style,w,t,dt,playing,captions){
  const pad=w*.065,step=(w-2*pad)/count,baseline=w*.65,top=w*.17,mid=(top+baseline)/2,tall=baseline-top
  const {sensitivity=1,glow:light=1}=window.undaStyle||{}
  const gold=getComputedStyle(document.documentElement).getPropertyValue('--gold').trim()||'#efd09e'
  const bg=pen.createRadialGradient(w*.42,baseline,0,w*.45,baseline,w*.72)
  bg.addColorStop(0,'#2c2219');bg.addColorStop(.58,'#151516');bg.addColorStop(1,'#0b0c0e')
  pen.fillStyle=bg;pen.fillRect(0,0,w,w)
  const text=Math.max(9,Math.min(12,w*.033))
  pen.font='370 '+text+'px "DM Sans Variable",sans-serif'
  if(captions){
   // Keep the caption between the two corner buttons.
   const inset=Math.max(pad,62)
   pen.fillStyle='#cec3b1';pen.textAlign='left'
   if(w>=230)pen.fillText('Spectru',inset,w*.098)
   pen.textAlign='right';pen.fillStyle='#c2b6a4'
   const caption=playing?sourceRateLabel:'Pauză'
   if(caption)pen.fillText(caption,w-inset,w*.098)
  }
  if(style==='VU')return meters(w,gold,playing,dt,sensitivity)
  if(['Classic','Oglindă','Contur','Puncte','Minimal','LED','Curcubeu'].includes(style)&&captions){
   const toX=f=>pad+Math.log(f/low)/Math.log(ratio)*step*count
   pen.fillStyle='#ffffff0b'
   for(let i=0;i<5;i++)pen.fillRect(pad,top+tall*i/4,w-2*pad,.8)
   for(const f of (w<250?[60,500,4000]:[60,250,1000,4000,12000])){
    const x=toX(f)
    pen.fillStyle='#ffffff0b';pen.fillRect(x,top,.8,tall)
    pen.textAlign=f>=12000?'right':'center';pen.fillStyle='#bbb4ab'
    pen.fillText(f>=1000?f/1000+'k':String(f),x,w*.79)
   }
  }
  const still=motion.matches
  if(style==='Mătase')return silk(w,pad,mid,tall,gold,still?0:t/1000)
  if(style==='LED')return led(w,pad,baseline,tall,gold)
  if(style==='Cascadă')return cascade(w,pad,dt,gold,playing)
  if(style==='Pulsație')return pulse(w,gold,light)
  if(style==='Particule')return sparks(w,pad,dt,gold,playing,still)
  if(style==='Stereo')return scope(w,gold,playing,sensitivity,t)
  if(style!=='Curcubeu'){
   const glow=pen.createRadialGradient(w/2,baseline,0,w/2,baseline,w*.48)
   glow.addColorStop(0,'#ffdea382');glow.addColorStop(1,'#ffdea300')
   pen.globalAlpha=Math.min(1,light*.8);pen.fillStyle=glow;pen.fillRect(0,baseline,w,1);pen.globalAlpha=1
  }
  const fire=pen.createLinearGradient(0,baseline,0,top)
  fire.addColorStop(0,'#b4844e');fire.addColorStop(.43,'#e7c287');fire.addColorStop(1,'#fff6d8')
  const reflection=pen.createLinearGradient(0,baseline,0,w*.76)
  reflection.addColorStop(0,'#e2b67855');reflection.addColorStop(1,'#e2b67800')
  for(let i=0;i<count;i++){
   const x=pad+(i+.23)*step,bw=Math.max(1,step*.54),h=Math.max(1.7,levels[i]*tall)
   if(style!=='Classic'&&style!=='Curcubeu'){
    pen.fillStyle=gold
    if(style==='Oglindă')pen.fillRect(x,mid-h/2,bw,h)
    if(style==='Puncte')for(let j=0;j<h;j+=step)pen.fillRect(x,baseline-j,bw,bw)
    if(style==='Minimal')pen.fillRect(x,baseline-h,bw,2)
    if(style==='Orbită'){
     pen.save();pen.translate(w/2,mid);pen.rotate(i*2*Math.PI/count)
     pen.fillRect(0,w*.11,bw,2+h*.32);pen.restore()
    }
    continue
   }
   const hue=style==='Curcubeu'?'hsl('+(8+i/count*285)+' 78% 66%':''
   pen.fillStyle=hue?hue+' / .28)':reflection
   pen.fillRect(x,baseline+2,bw,Math.min(w*.12,h*.22*light))
   pen.fillStyle=hue?hue+')':fire;pen.beginPath()
   pen.roundRect(x,baseline-h,bw,h,Math.min(bw/2,h/2));pen.fill()
   if(peaks[i]>.045){
    pen.fillStyle=hue?hue+')':'#fff0c8';pen.fillRect(x,baseline-peaks[i]*tall-3,bw,1.4)
   }
  }
  if(style==='Undă'||style==='Contur'){
   const raw=style==='Undă',size=analyser?.fftSize||128
   if(raw&&wave?.length!==size)wave=new Uint8Array(size)
   const data=raw?wave:levels
   if(raw){
    data.fill(128)
    if(sample)for(let i=0;i<size;i++)data[i]=128+70*Math.sin(i/size*19+t/300)*Math.sin(i/size*5)
    else if(playing&&analyser)analyser.getByteTimeDomainData(data)
   }
   pen.beginPath();pen.lineWidth=1.8;pen.strokeStyle=gold
   for(let i=0;i<data.length;i++){
    const v=raw?Math.max(0,Math.min(1,.5+(data[i]-128)*sensitivity/256)):data[i]
    pen.lineTo(pad+(w-2*pad)*i/(data.length-1),baseline-tall*v)
   }
   pen.stroke()
  }
 }
 const band=(from,to)=>{let sum=0;for(let k=from;k<to;k++)sum+=levels[k];return sum/(to-from)}
 function led(w,pad,baseline,tall,gold){
  const columns=24,rows=16,cw=(w-2*pad)/columns,rh=tall/rows
  for(let i=0;i<columns;i++){
   const v=Math.round(Math.max(...levels.subarray(i*3,i*3+3))*rows),peak=Math.round(Math.max(...peaks.subarray(i*3,i*3+3))*rows)
   for(let j=0;j<rows;j++){
    pen.globalAlpha=j<v||j===peak-1?1:.09
    pen.fillStyle=j>=rows-2?'#e0785f':j>=rows-5?'#f3ead6':gold
    pen.fillRect(pad+i*cw+cw*.12,baseline-(j+1)*rh+rh*.18,cw*.76,rh*.64)
   }
  }
  pen.globalAlpha=1
 }
 // Time runs downwards: the newest sound is the bright line at the top.
 function cascade(w,pad,dt,gold,playing){
  const rows=110
  if(!state.map){state.map=document.createElement('canvas');state.map.width=count;state.map.height=rows;state.wait=0}
  const map=state.map,c=map.getContext('2d');state.wait+=dt
  const row=(y,n,at)=>{for(let i=0;i<count;i++){const v=at(i);c.globalAlpha=Math.min(1,v**1.5*1.2);c.fillStyle=v>.72?'#fff6d8':gold;c.fillRect(i,y,1,n)}}
  if(sample&&!state.full){state.full=true;for(let y=0;y<rows;y++)row(y,1,i=>levels[i]*(.55+.45*Math.sin(y*.31+i*.2)**2))}
  if(playing&&state.wait>=.032){
   const n=Math.min(3,Math.floor(state.wait/.032));state.wait=0
   c.globalAlpha=1;c.globalCompositeOperation='copy';c.drawImage(map,0,n);c.globalCompositeOperation='source-over'
   row(0,n,i=>levels[i])
  }
  pen.imageSmoothingEnabled=true;pen.drawImage(map,pad,w*.15,w-2*pad,w*.66)
  const fade=pen.createLinearGradient(0,w*.45,0,w*.82);fade.addColorStop(0,'#0f0f1000');fade.addColorStop(1,'#0f0f10');pen.fillStyle=fade;pen.fillRect(0,w*.45,w,w*.38)
 }
 function pulse(w,gold,light){
  const cx=w/2,cy=w*.46,bass=band(0,18),smooth=k=>band(Math.max(0,k-3),Math.min(count,k+4)),r=w*(.13+bass*.09),n=64
  const halo=pen.createRadialGradient(cx,cy,r*.4,cx,cy,r*2.3);halo.addColorStop(0,gold+'66');halo.addColorStop(1,gold+'00')
  pen.globalAlpha=Math.min(1,(.25+bass)*light);pen.fillStyle=halo;pen.fillRect(0,0,w,w)
  for(let ring=0;ring<3;ring++){
   pen.beginPath()
   for(let i=0;i<=n;i++){
    // Mirrored, so that the outline closes without a step.
    const half=i%n<=n/2?i%n:n-i%n,v=smooth(Math.round(half/(n/2)*(count-8)))
    const angle=i/n*2*Math.PI+Math.PI/2,d=r*(1+ring*.3)+v*w*(.1+ring*.045)
    pen.lineTo(cx+Math.cos(angle)*d,cy+Math.sin(angle)*d)
   }
   pen.closePath();pen.strokeStyle=gold;pen.lineWidth=ring?1:2;pen.globalAlpha=[1,.5,.25][ring];pen.stroke()
   if(!ring){pen.fillStyle=gold;pen.globalAlpha=.14+bass*.2;pen.fill()}
  }
  pen.globalAlpha=1
 }
 function sparks(w,pad,dt,gold,playing,still){
  state.dots??=Array.from({length:110},(_,i)=>({x:(i*.618)%1,y:(i*.377)%1,s:.4+(i*.271)%1}))
  pen.fillStyle=gold
  for(const d of state.dots){
   const v=levels[Math.min(count-1,Math.floor(d.x*count))]
   if(playing&&!still){d.y-=dt*(.04+v*.75)*d.s;if(d.y<0){d.y=1;d.x=(d.x+.618)%1}}
   const size=Math.max(.8,w*(.003+v*.013)*d.s)
   pen.globalAlpha=Math.min(1,.12+v*1.1)*Math.min(1,d.y*3,(1-d.y)*8)
   pen.beginPath();pen.arc(pad+d.x*(w-2*pad),w*(.14+d.y*.66),size,0,7);pen.fill()
  }
  pen.globalAlpha=1
 }
 // Left and right against each other: a line is mono, a cloud is wide stereo.
 const right=new Float32Array(1024)
 function scope(w,gold,playing,sensitivity,t){
  const cx=w/2,cy=w*.46,r=w*.3
  pen.strokeStyle='#ffffff1a';pen.lineWidth=1;pen.beginPath();pen.moveTo(cx,cy-r);pen.lineTo(cx+r,cy);pen.lineTo(cx,cy+r);pen.lineTo(cx-r,cy);pen.closePath();pen.moveTo(cx,cy-r);pen.lineTo(cx,cy+r);pen.moveTo(cx-r,cy);pen.lineTo(cx+r,cy);pen.stroke()
  if(sample)for(let i=0;i<1024;i++){const q=i/163;samples[i]=.5*Math.sin(q*6.28+t/900);right[i]=.5*Math.sin(q*6.28*1.5+t/700)}
  else if(playing&&sides){sides[0].getFloatTimeDomainData(samples);sides[1].getFloatTimeDomainData(right)}
  else{samples.fill(0);right.fill(0)}
  const scale=r*1.15*sensitivity,limit=v=>Math.max(-r,Math.min(r,v))
  pen.strokeStyle=gold;pen.lineWidth=1.1;pen.globalAlpha=.75;pen.beginPath()
  for(let i=0;i<1024;i+=2)pen.lineTo(cx+limit((right[i]-samples[i])*scale),cy-limit((samples[i]+right[i])*scale))
  pen.stroke();pen.globalAlpha=1
  if(w>=130){pen.fillStyle='#bbb4ab';pen.textAlign='center';pen.fillText('S',cx-r-w*.035,cy+w*.012);pen.fillText('D',cx+r+w*.035,cy+w*.012)}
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
   if(sample)rms=.22+.06*levels[side*20+6]
   else if(playing&&sides){sides[side].getFloatTimeDomainData(samples);for(const v of samples)rms+=v*v;rms=Math.sqrt(rms/samples.length)*sensitivity}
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
    if(w>=200||w>=130&&[-20,0,3].includes(vu))pen.fillText(vu>0?'+'+vu:String(vu),cx+c*(r+bh*.07),cy+s*(r+bh*.07))
   }
   pen.fillStyle='#c2b6a4';if(w>=130)pen.fillText('VU',cx,y+bh*.62)
   pen.textAlign='left';if(w>=130)pen.fillText(side?'D':'S',x+bw*.04,y+bh*.9)
   const g=angle(needles[side]);pen.strokeStyle='#fff4dd';pen.lineWidth=1.6
   pen.beginPath();pen.moveTo(cx,cy);pen.lineTo(cx+Math.cos(g)*r*.97,cy+Math.sin(g)*r*.97);pen.stroke()
   pen.restore()
   pen.strokeStyle='#ffffff1c';pen.lineWidth=1;pen.beginPath();pen.roundRect(x,y,bw,bh,w*.03);pen.stroke()
  }
 }
 window.repaintSpectrum=()=>{label();wake()}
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
  live.fill(0);top1.fill(0)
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
  $('cover').hidden=active;canvas.hidden=$('styleView').hidden=!active;label()
  wake()
 }
 // --- Styles: a button with the current name, a tap on the picture for the next
 // one, and a window where every style moves with the music.
 const pick=$('styleView'),dialog=$('stylesWindow'),grid=$('styleGrid'),list=()=>window.spectrumStyles||[]
 function label(){pick.querySelector('span').textContent=window.undaStyle?.style||'Classic'}
 window.addEventListener('spectrumstyle',()=>{state={};label();mark()})
 let wasIdle=false
 canvas.addEventListener('pointerdown',()=>{wasIdle=document.body.classList.contains('idle')})
 canvas.addEventListener('click',()=>{if(wasIdle)return;const all=list();window.setSpectrumStyle(all[(all.indexOf(window.undaStyle.style)+1)%all.length])})
 let previews=[],timer=0
 function mark(){for(const v of previews)v.button.setAttribute('aria-pressed',String(v.style===window.undaStyle?.style))}
 function small(t){
  timer=0;if(!dialog.open||document.hidden)return
  const playing=!a.paused&&!a.ended&&!!analyser,keep=[pen,state,needles],dt=motion.matches?0:.066
  if(playing&&canvas.hidden)measure(true,.066,window.undaStyle.sensitivity,window.undaStyle.decay)
  for(const v of previews){
   pen=v.pen;state=v.state;needles=v.needles;sample=!playing
   // Without music, a quiet example shows the shape of each style.
   if(sample){const time=motion.matches?0:t/600;for(let i=0;i<count;i++){demo[i]=Math.max(.04,(.62-.35*i/count)*(.7+.3*Math.sin(time*1.7+i*.45)*Math.sin(time+i*.13)));demoPeaks[i]=Math.min(1,demo[i]+.07)}levels=demo;peaks=demoPeaks}
   else{levels=live;peaks=top1}
   pen.setTransform(v.scale,0,0,v.scale,0,0);paint(v.style,v.size,t,dt||.016,true,false)
  }
  [pen,state,needles]=keep;levels=live;peaks=top1;sample=false
  timer=setTimeout(()=>requestAnimationFrame(small),motion.matches?500:50)
 }
 const demo=new Float32Array(count),demoPeaks=new Float32Array(count)
 window.openStyles=()=>{
  if(!dialog.open)dialog.showModal()
  grid.replaceChildren();previews=list().map(style=>{
   const b=document.createElement('button'),c=document.createElement('canvas'),n=document.createElement('span');n.textContent=style;c.setAttribute('aria-hidden','true')
   b.append(c,n);b.onclick=()=>{window.setSpectrumStyle(style);dialog.close();reveal()};grid.append(b)
   return {style,button:b,canvas:c,pen:c.getContext('2d'),state:{},needles:[0,0]}
  })
  const dpr=Math.min(devicePixelRatio||1,2)
  for(const v of previews){v.size=v.canvas.clientWidth||96;v.canvas.width=v.canvas.height=Math.round(v.size*dpr);v.scale=v.canvas.width/v.size}
  mark();dialog.scrollTop=0;clearTimeout(timer);small(performance.now())
 }
 // After a choice, show it.
 function reveal(){
  if($('goPlayer').offsetWidth&&document.body.dataset.page!=='player')$('goPlayer').click()
  if(canvas.hidden&&!toggle.disabled)toggle.click()
 }
 pick.onclick=window.openStyles
 dialog.addEventListener('close',()=>{clearTimeout(timer);previews=[];grid.replaceChildren();wake()})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&dialog.open){clearTimeout(timer);small(performance.now())}})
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
