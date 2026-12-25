// Worker: how a song sounds. Input: stretches of mono music at 8 kHz, each on its own.
// Output: tempo, energy, brightness, mode and a short vector for comparing songs.
const RATE=8000,tables={}
function table(n){
 if(tables[n])return tables[n]
 const cos=new Float64Array(n/2),sin=new Float64Array(n/2),win=new Float64Array(n)
 for(let i=0;i<n/2;i++){cos[i]=Math.cos(2*Math.PI*i/n);sin[i]=Math.sin(2*Math.PI*i/n)}
 for(let i=0;i<n;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/n)
 return tables[n]={cos,sin,win}
}
function power(x,at,n,out){
 const {cos,sin,win}=table(n),re=new Float64Array(n),im=new Float64Array(n);for(let i=0;i<n;i++)re[i]=x[at+i]*win[i]
 for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){const t=re[i];re[i]=re[j];re[j]=t}}
 for(let len=2;len<=n;len<<=1){const half=len>>1,step=n/len;for(let i=0;i<n;i+=len)for(let k=0;k<half;k++){const c=cos[k*step],d=sin[k*step],a=i+k,b=a+half,p=re[b]*c+im[b]*d,q=im[b]*c-re[b]*d;re[b]=re[a]-p;im[b]=im[a]-q;re[a]+=p;im[a]+=q}}
 for(let k=0;k<n/2;k++)out[k]=re[k]**2+im[k]**2
}
const N=512,HOP=80,FPS=RATE/HOP,B=18,edges=Array.from({length:B+1},(_,i)=>40*(3950/40)**(i/B)),bandOf=Int8Array.from({length:N/2},(_,k)=>{const f=k*RATE/N;return f<40||f>=3950?-1:edges.findIndex((e,i)=>f>=e&&f<edges[i+1])})
const mean=a=>a.reduce((s,v)=>s+v,0)/Math.max(1,a.length),spread=a=>{const m=mean(a);return Math.sqrt(mean(a.map(v=>(v-m)**2)))}
const MAJOR=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],MINOR=[6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17]
let parts
function add(x){
 let rms=0;for(const v of x)rms+=v*v;rms=Math.sqrt(rms/x.length);if(!(rms>1e-5)||x.length<RATE*8)return
 for(let i=0;i<x.length;i++)x[i]*=.1/rms
 const n=Math.floor((x.length-N)/HOP),onset=new Float64Array(n),level=[],rows=[],p=new Float64Array(N/2);let old=null,low=0,all=0,centre=0,last=null,rise=0,size=0;const logs=new Float64Array(N/2),sums=new Float64Array(N/2),kick=[],floor=2.5e-7*.01*N*3/16*N
 for(let t=0;t<n;t++){
  power(x,t*HOP,N,p);const size1=p.map(Math.sqrt);let up=0,upLow=0,sum=0
  for(let k=0;k<N/2;k++){sum+=size1[k];logs[k]+=Math.log(p[k]+floor);sums[k]+=p[k];if(last){const d=size1[k]-last[k];if(d>0){up+=d;if(k<16)upLow+=d}}}
  if(last){rise+=up;kick.push(upLow)}last=size1;size+=sum
  const b=new Float64Array(B);let e=0,c=0
  for(let k=1;k<N/2;k++){e+=p[k];c+=p[k]*k;if(bandOf[k]>=0)b[bandOf[k]]+=p[k]}
  const l=b.map(v=>Math.log10(v+.02));if(old)for(let i=0;i<B;i++)onset[t]+=Math.max(0,l[i]-old[i])/B
  old=l;level.push(Math.log10(e+.02));centre+=c/(e+1e-9);all+=e;for(let i=0;i<B;i++)if(edges[i]<150)low+=b[i]
  if(t%10===0)rows.push(Array.from(l))
 }
 // Tempo: how well the attacks repeat at each distance, near the usual human range.
 const local=new Float64Array(n);for(let t=0;t<n;t++){let s=0,c=0;for(let k=Math.max(0,t-40);k<Math.min(n,t+40);k++){s+=onset[k];c++}local[t]=Math.max(0,onset[t]-s/c)}
 const m=mean(Array.from(local)),z=local.map(v=>v-m);let zero=1e-9;for(const v of z)zero+=v*v
 const most=Math.ceil(FPS*60/50*4),ac=new Float64Array(most+2);for(let lag=20;lag<=most;lag++){let s=0;for(let t=lag;t<n;t++)s+=z[t]*z[t-lag];ac[lag]=s/zero*n/(n-lag)}
 const near=l=>{const i=Math.floor(l),f=l-i;return Math.max(ac[i]*(1-f)+ac[i+1]*f,ac[Math.round(l)]||0)}
 let best=0,tempo=0,clear=0;for(let bpm=62;bpm<=186;bpm+=.5){const lag=FPS*60/bpm,s=(near(lag)+.6*near(lag*2)+.4*near(lag*4)+.3*near(lag/2))/2.3,v=Math.max(0,s)*Math.exp(-.5*(Math.log2(bpm/118)/.75)**2);if(v>best){best=v;tempo=bpm;clear=near(lag)}}
 const notes=new Float64Array(12),q=new Float64Array(2048);for(let at=0;at+4096<=x.length;at+=4096){power(x,at,4096,q);for(let k=56;k<1024;k++)notes[(Math.round(12*Math.log2(k*RATE/4096/440))%12+12)%12]+=Math.sqrt(q[k])}
 const colour=[],moving=[];for(let i=0;i<B;i++){const c=rows.map(r=>r[i]);colour.push(mean(c));moving.push(spread(c))}
 const cm=mean(colour);parts.push({tempo,clear,attack:mean(Array.from(onset)),punch:spread(Array.from(onset)),bright:Math.log(centre/n*RATE/N+1),flux:rise/size,flat:Math.log(logs.reduce((a,v)=>a+Math.exp(v/n),0)/(sums.reduce((a,v)=>a+v,0)/n)),beat:spread(kick)/(size/n),low:low/all,swing:spread(level),notes:Array.from(notes),colour:colour.map(v=>v-cm),moving})
}
function mode(notes){
 const m=mean(notes),fit=(key,k)=>{const km=mean(key);let a=0,b=0,c=0;for(let i=0;i<12;i++){const u=notes[(i+k)%12]-m,v=key[i]-km;a+=u*v;b+=u*u;c+=v*v}return a/Math.sqrt(b*c+1e-12)}
 let major=-1,minor=-1;for(let k=0;k<12;k++){major=Math.max(major,fit(MAJOR,k));minor=Math.max(minor,fit(MINOR,k))}return major-minor
}
function finish(){
 if(!parts.length)return null
 const get=k=>mean(parts.map(p=>p[k])),list=k=>parts[0][k].map((_,i)=>mean(parts.map(p=>p[k][i]))),best=parts.reduce((a,b)=>b.clear>a.clear?b:a)
 const attack=get('attack'),clear=get('clear'),bright=get('bright'),low=get('low'),swing=get('swing'),notes=list('notes'),pace=best.tempo
 // Busy, dense, bright and strongly beating music is heard as energetic. Checked on pairs
 // of calm and tense versions of the same themes. The app ranks songs within the library.
 const energy=(get('flux')-E.flux[0])/E.flux[1]+(get('flat')-E.flat[0])/E.flat[1]+.5*(bright-E.bright[0])/E.bright[1]+(get('beat')-E.beat[0])/E.beat[1]
 const r=v=>Math.round(v*1000)/1000
 return {tempo:Math.round(pace),steady:r(clear),energy:r(energy/3.5),bright:r(bright),low:r(low),major:r(mode(notes)),raw:[get('flux'),get('flat'),bright,get('beat')].map(r),vector:[...list('colour').map(v=>v*1.1),...list('moving').map(v=>v*1.6),attack*9,clear*1.2,Math.log2(pace/118)*.35,swing].map(r)}
}
const E={flux:[.12,.02],flat:[-1.54,.44],bright:[5.8,.38],beat:[.05,.024]}
onmessage=({data})=>{
 if(data.cmd==='start')parts=[]
 else if(data.cmd==='add')add(data.data)
 else if(data.cmd==='end')postMessage({id:data.id,result:finish()})
}
