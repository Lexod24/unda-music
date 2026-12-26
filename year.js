// A look back at the year, from what this device remembers. Nothing is sent anywhere.
;(()=>{
const {panel,views,show,notify,el,act,title,note,meta,stat}=window.studioKit
const PAGE='Rezumatul anului',DAY=864e5
// Plays of each song, year by year. Before this was counted, the history and the totals help.
window.logYear=t=>{const id='year_'+new Date().getFullYear(),all={...getData(id)};all[keyOf(t)]=(all[keyOf(t)]||0)+1;put(id,all,false)}
const years=()=>{const s=new Set([new Date().getFullYear()]);for(const k of Object.keys(getData('days')||{}))s.add(+k.slice(0,4));for(const k of Object.keys(state))if(/^year_\d{4}$/.test(k)&&getData(k))s.add(+k.slice(5));return [...s].filter(y=>y>2000).sort((a,b)=>b-a)}
function facts(year){
 const days=Object.entries(getData('days')||{}).filter(([k,v])=>k.startsWith(year+'-')&&v>0).sort((a,b)=>a[0]<b[0]?-1:1),seconds=days.reduce((s,x)=>s+x[1],0),counts=new Map()
 for(const h of getData('history')||[])if(new Date(h.at).getFullYear()===year)counts.set(h.k,(counts.get(h.k)||0)+1)
 for(const [k,n] of Object.entries(getData('year_'+year)||{}))counts.set(k,Math.max(n,counts.get(k)||0))
 // The first year: everything heard so far belongs to it.
 if(years().at(-1)===year)for(const t of tracks){const n=stat(t).plays||0;if(n>(counts.get(keyOf(t))||0))counts.set(keyOf(t),n)}
 const songs=[...counts].map(([k,n])=>[findTrack(k),n]).filter(x=>x[0]).sort((a,b)=>b[1]-a[1]),group=k=>{const m=new Map();for(const [t,n] of songs){const v=meta(t)[k];if(v)m.set(v,(m.get(v)||0)+n)}return [...m].sort((a,b)=>b[1]-a[1])}
 const months=Array(12).fill(0),week=Array(7).fill(0);let run=0,best=0,last=0;for(const [k,v] of days){const [y,m,d]=k.split('-').map(Number),at=Date.UTC(y,m-1,d);months[m-1]+=v;week[new Date(at).getUTCDay()]+=v;run=at-last===DAY?run+1:1;last=at;best=Math.max(best,run)}
 return {year,seconds,days:days.length,plays:songs.reduce((s,x)=>s+x[1],0),songs,artists:group('artist'),genres:group('genre'),months,week,best,top:days.slice().sort((a,b)=>b[1]-a[1])[0]}
}
const span=s=>s<5400?Math.max(1,Math.round(s/60))+' min':Math.round(s/3600)+' ore',monthName=i=>new Date(Date.UTC(2024,i,15)).toLocaleDateString(undaLang.locale,{month:'long',timeZone:'UTC'}),dayName=i=>new Date(Date.UTC(2024,8,1+i)).toLocaleDateString(undaLang.locale,{weekday:'long',timeZone:'UTC'}),biggest=l=>l.indexOf(Math.max(...l)),times=n=>n+(n===1?' redare':n%100>0&&n%100<20?' redări':' de redări')
let year=0
views[PAGE]=()=>{
 const all=years();if(!all.includes(year))year=new Date().getMonth()===0&&all.length>1?all[1]:all[0]
 if(all.length>1){const row=el('div','',panel,'versions');for(const y of all.slice(0,3)){const b=act(String(y),()=>{year=y;show(PAGE)},row);b.setAttribute('aria-pressed',String(y===year))}}
 const f=facts(year);if(f.seconds<600||f.songs.length<3){note('Sunt încă puține date pentru '+year+'. Rezumatul apare după ce asculți mai multă muzică.');return}
 const big=el('div','',panel,'yearBig');el('b',span(f.seconds),big);el('small','de muzică în '+year,big)
 const grid=el('div','',panel,'yearGrid'),cell=(v,k)=>{const c=el('div','',grid);el('b',v,c);el('small',k,c)};cell(String(f.days),f.days===1?'zi cu muzică':'zile cu muzică');cell(String(f.songs.length),'piese diferite');cell(String(f.best),f.best===1?'zi la rând':'zile la rând');cell(monthName(biggest(f.months)),'luna cu cea mai multă muzică')
 title('Piesele anului');f.songs.slice(0,5).forEach(([t,n],i)=>{const b=button(panel,'',()=>{if(missing(t))return;queue=f.songs.map(x=>x[0]).filter(x=>!missing(x)).slice(0,50);resetShuffle();select(t);render()},'pick yearSong');b.innerHTML='<em></em><img alt=""><span class=title><b></b><small></small></span><time hidden></time>';b.querySelector('em').textContent=i+1;paintTrack(t,b);b.append(times(n))})
 if(f.artists.length>1){title('Artiștii anului');f.artists.slice(0,5).forEach(([a,n],i)=>{const p=el('p','',panel,'yearLine');el('b',i+1+'. '+a,p);el('span',times(n),p)})}
 title('Lună de lună');const chart=el('div','',panel,'week year'),max=Math.max(...f.months);f.months.forEach((v,i)=>{const c=el('div','',chart);c.title=monthName(i)+' · '+span(v);el('i','',c).style.height=Math.round(v/max*90)+'px';el('small',monthName(i).slice(0,3),c)})
 note('Asculți cel mai mult în ziua de '+dayName(biggest(f.week))+'.');if(f.genres.length)note('Genul anului · '+f.genres[0][0])
 act('Salvează în listele mele',()=>{window.studioKit.newList(tr('Piesele anului '+year),f.songs.slice(0,50).map(x=>x[0]));render();window.updateViews?.();notify('Lista a fost salvată.')})
 act('Distribuie imaginea',()=>share(f)).className='primary'
 note('Rezumatul este calculat pe acest dispozitiv, din ce ai ascultat aici.')
}
// --- A picture to share, drawn here.
async function picture(f){
 const c=document.createElement('canvas');c.width=1080;c.height=1350;const g=c.getContext('2d'),font=(n,w=400)=>g.font=w+' '+n+'px "DM Sans Variable",sans-serif';await document.fonts?.ready
 const back=g.createLinearGradient(0,0,1080,1350);back.addColorStop(0,'#2a2118');back.addColorStop(.45,'#121215');back.addColorStop(1,'#0a0b0d');g.fillStyle=back;g.fillRect(0,0,1080,1350)
 for(let k=0;k<26;k++){g.beginPath();g.strokeStyle='rgba(239,208,157,'+(.05+.012*k)+')';g.lineWidth=2;for(let x=0;x<=1080;x+=12){const y=330+Math.sin(x/170+k*.09)*(60+k*4)+Math.sin(x/61+k*.05)*14;x?g.lineTo(x,y):g.moveTo(x,y)}g.stroke()}
 const fit=(s,w)=>{if(g.measureText(s).width<=w)return s;while(s.length>1&&g.measureText(s+'…').width>w)s=s.slice(0,-1);return s.trimEnd()+'…'},line=(s,x,y,w,color)=>{g.fillStyle=color;g.fillText(fit(s,w),x,y)}
 font(34);line('Unda',72,104,400,'#efd09d');font(46);line(tr('Anul meu în muzică')+' '+f.year,72,560,936,'#f4efe6');font(150,500);line(tr(span(f.seconds)),66,712,950,'#efd09d')
 font(30);line(tr('Piesele anului'),72,810,440,'#a9a49a');line(tr('Artiștii anului'),580,810,430,'#a9a49a');font(35);f.songs.slice(0,5).forEach(([t],i)=>line(i+1+'  '+meta(t).name,72,872+i*62,460,'#f4efe6'));f.artists.slice(0,5).forEach(([a],i)=>line(i+1+'  '+a,580,872+i*62,430,'#f4efe6'))
 font(30);line([tr(f.songs.length+' piese diferite'),tr(f.best+(f.best===1?' zi la rând':' zile la rând')),monthName(biggest(f.months))].join('   ·   '),72,1258,936,'#a9a49a')
 return new Promise(ok=>c.toBlob(ok,'image/png'))
}
async function share(f){
 try{
  const b=await picture(f),file=new File([b],'Unda '+f.year+'.png',{type:'image/png'})
  if(navigator.canShare?.({files:[file]})&&matchMedia('(pointer:coarse)').matches)await navigator.share({files:[file]});else window.studioKit.download(file.name,file)
 }catch(e){if(e?.name!=='AbortError')notify('Imaginea nu a putut fi creată.')}
}
window.yearKit={facts,picture,years}
})()
