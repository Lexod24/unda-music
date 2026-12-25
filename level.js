// Simple or full view. It changes only what is on screen: every function, setting and
// sound stays the same, and the menu search finds everything in both.
;(()=>{
const known=v=>v&&['simple','full'].includes(v.level)&&Number.isSafeInteger(v.at)&&v.at>=0
let view={level:'simple',at:0}
const save=()=>{try{localStorage.undaView=JSON.stringify(view)}catch{}}
try{
 const saved=JSON.parse(localStorage.undaView||'null')
 // Installations from before this choice keep everything on screen.
 if(known(saved))view=saved
 else if(Object.keys(localStorage).some(k=>/^(undaStudio|undaSound|unda\.v2\.)/.test(k)))view={level:'full',at:1}
}catch{}
save()
function use(next){
 const changed=next.level!==view.level
 view={...view,...next};save();document.documentElement.dataset.level=view.level
 if(changed)window.dispatchEvent(new Event('levelchange'))
}
document.documentElement.dataset.level=view.level
window.undaLevel={
 get simple(){return view.level==='simple'},
 get chosen(){return view.at>0},
 get seen(){return !!view.seen},
 hint(){view.seen=true;save()},
 set(level){use({level,at:Date.now()});window.sendLevel?.()},
 // The newest choice wins, between the devices of an account and in a backup.
 record:()=>view.at?{view:{level:view.level,at:view.at}}:{},
 adopt(v){if(!known(v)||v.at<=view.at)return false;use({level:v.level,at:v.at});return true}
}
})()
