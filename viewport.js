;(()=>{
 const root=document.documentElement
 const meta=document.querySelector('meta[name=viewport]')
 const original=meta.content
 const modes=['standalone','minimal-ui','window-controls-overlay'].map(x=>matchMedia('(display-mode: '+x+')'))
 let installed=false
 function resize(){
  const view=window.visualViewport
  const editing=document.activeElement?.matches('input:not([type=range]),textarea')
  const keyboard=installed&&editing&&view&&view.height<window.innerHeight-80
  root.classList.toggle('keyboard',!!keyboard)
  if(keyboard)root.style.setProperty('--visible',view.height+'px')
  else root.style.removeProperty('--visible')
 }
 function sync(){
  installed=!!navigator.standalone||modes.some(m=>m.matches)
  root.classList.toggle('installed',installed)
  const value=installed?original+', minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover':original
  if(meta.content!==value)meta.content=value
  resize()
 }
 for(const m of modes)m.addEventListener?.('change',sync)
 for(const name of ['gesturestart','gesturechange','gestureend','touchmove','touchstart','wheel']){
  document.addEventListener(name,e=>{
   if(!installed||!e.cancelable)return
   if(e.type.startsWith('gesture')||e.touches?.length>1||(e.type==='wheel'&&e.ctrlKey))e.preventDefault()
  },{passive:false,capture:true})
 }
 window.addEventListener('keydown',e=>{
  if(installed&&(e.ctrlKey||e.metaKey)&&['+','=','-','0'].includes(e.key))e.preventDefault()
 })
 window.addEventListener('pageshow',sync)
 window.visualViewport?.addEventListener('resize',resize)
 window.addEventListener('resize',resize)
 document.addEventListener('focusin',resize)
 document.addEventListener('focusout',()=>requestAnimationFrame(resize))
 sync()
})()
