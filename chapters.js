// Worker: where does a long mix change its song? Input: consecutive mono pieces at 8 kHz.
// Colour of the sound and harmony before and after every moment are compared, over a
// time long enough to tell another song from another part of the same song.
const RATE=8000,N=4096,HOP=RATE/2,BANDS=22,cos=new Float64Array(N/2),sin=new Float64Array(N/2),hann=new Float64Array(N)
for(let i=0;i<N/2;i++){cos[i]=Math.cos(2*Math.PI*i/N);sin[i]=Math.sin(2*Math.PI*i/N)}
for(let i=0;i<N;i++)hann[i]=.5-.5*Math.cos(2*Math.PI*i/N)
const bandOf=new Int16Array(N/2).fill(-1),noteOf=new Int16Array(N/2).fill(-1)
for(let k=1;k<N/2;k++){
 const f=k*RATE/N,b=Math.floor(Math.log(f/50)/Math.log(3900/50)*BANDS);if(f>=50&&b<BANDS)bandOf[k]=b
 if(f>=110&&f<=2000)noteOf[k]=(Math.round(12*Math.log2(f/440))%12+12)%12
}
let rest,colour,notes
function start(){rest=new Float32Array(0);colour=[];notes=[]}
function fft(re,im){
 for(let i=1,j=0;i<N;i++){let b=N>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
 for(let len=2;len<=N;len<<=1){
  const half=len>>1,step=N/len
  for(let i=0;i<N;i+=len)for(let k=0;k<half;k++){
   const c=cos[k*step],d=sin[k*step],a=i+k,b=a+half,x=re[b]*c+im[b]*d,y=im[b]*c-re[b]*d
   re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y
  }
 }
}
const re=new Float64Array(N),im=new Float64Array(N)
function add(data){
 const x=new Float32Array(rest.length+data.length);x.set(rest);x.set(data,rest.length)
 let at=0
 for(;at+N<=x.length;at+=HOP){
  for(let i=0;i<N;i++){re[i]=x[at+i]*hann[i];im[i]=0}
  fft(re,im)
  const b=new Float64Array(BANDS),n=new Float64Array(12)
  for(let k=1;k<N/2;k++){const p=re[k]**2+im[k]**2;if(bandOf[k]>=0)b[bandOf[k]]+=p;if(noteOf[k]>=0)n[noteOf[k]]+=Math.sqrt(p)}
  let mean=0;for(let i=0;i<BANDS;i++){b[i]=Math.log(b[i]+1e-4);mean+=b[i]/BANDS}
  for(let i=0;i<BANDS;i++)b[i]-=mean
  let sum=0;for(const v of n)sum+=v;for(let i=0;i<12;i++)n[i]=sum>1e-3?n[i]/sum-1/12:0
  colour.push(b);notes.push(n)
 }
 rest=x.slice(at)
}
// Running sums give the mean and spread of any stretch at once.
function sums(rows,size){
 const one=[new Float64Array(size)],two=[new Float64Array(size)]
 for(const r of rows){const p=one.at(-1),q=two.at(-1),a=new Float64Array(size),b=new Float64Array(size);for(let i=0;i<size;i++){a[i]=p[i]+r[i];b[i]=q[i]+r[i]*r[i]}one.push(a);two.push(b)}
 return (from,to)=>{const n=Math.max(1,to-from),m=new Float64Array(size),v=new Float64Array(size);for(let i=0;i<size;i++){m[i]=(one[to][i]-one[from][i])/n;v[i]=Math.max(0,(two[to][i]-two[from][i])/n-m[i]**2)}return [m,v]}
}
const P={long:60,gap:3,note:1.5,short:.3}
function curve(length,gap){
 const n=colour.length,L=length*2,G=gap*2,c=sums(colour,BANDS),h=sums(notes,12),out=new Float64Array(n)
 for(let t=0;t<n;t++){
  const a=Math.max(0,t-G-L),b=Math.max(0,t-G),d=Math.min(n,t+G),e=Math.min(n,t+G+L);if(b-a<20||e-d<20)continue
  const [m,v]=c(a,b),[p,q]=c(d,e);let s=0;for(let i=0;i<BANDS;i++)s+=(m[i]-p[i])**2/(v[i]+q[i]+.25)
  const [x]=h(a,b),[y]=h(d,e);let xy=0,xx=1e-9,yy=1e-9;for(let i=0;i<12;i++){xy+=x[i]*y[i];xx+=x[i]**2;yy+=y[i]**2}
  const sure=Math.min(1,Math.min(b-a,e-d)/(L*.6))
  out[t]=(Math.sqrt(s/BANDS)+P.note*(1-xy/Math.sqrt(xx*yy))/2)*sure
 }
 return out
}
function finish(){
 const n=colour.length,long=curve(P.long,P.gap),near=curve(12,1),found=[]
 const all=long.map((v,i)=>v*(1-P.short)+near[i]*P.short),smooth=all.map((_,i)=>{let s=0,w=0;for(let k=-6;k<=6;k++)if(all[i+k]!==undefined){const g=Math.exp(-k*k/18);s+=g*all[i+k];w+=g}return s/w})
 // A change must stand out from its surroundings, not only be large.
 const taken=new Uint8Array(n),order=[...smooth.keys()].filter(i=>smooth[i]>=(smooth[i-1]??0)&&smooth[i]>(smooth[i+1]??0)).sort((a,b)=>smooth[b]-smooth[a])
 for(const i of order){
  if(i<40||i>n-40||taken[i])continue
  let left=smooth[i],right=smooth[i];for(let k=1;k<=80;k++){left=Math.min(left,smooth[i-k]??left);right=Math.min(right,smooth[i+k]??right)}
  found.push({at:i/2+N/2/RATE,strength:smooth[i]*.6+(smooth[i]-Math.max(left,right))*.8})
  for(let k=Math.max(0,i-60);k<Math.min(n,i+60);k++)taken[k]=1
 }
 return {seconds:n/2,found:found.sort((a,b)=>b.strength-a.strength).slice(0,150).map(x=>({at:Math.round(x.at*10)/10,strength:Math.round(x.strength*1000)/1000}))}
}
onmessage=({data})=>{
 if(data.cmd==='start')start()
 else if(data.cmd==='add')add(data.data)
 else if(data.cmd==='end')postMessage({id:data.id,result:finish()})
}
