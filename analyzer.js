// Worker: integrated loudness (ITU-R BS.1770 gating), true peak and the upper
// limit of the audio band. Input: consecutive 48 kHz stereo pieces of a track.
const RATE=48000,HOP=RATE/10
// Reference K-weighting coefficients at 48 kHz: head shelf, then high-pass.
const STAGES=[[1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,.73248077421585],[1,-2,1,-1.99004745483398,.99007225036621]]
const TAPS=12,phases=[1,2,3].map(p=>Float64Array.from({length:TAPS},(_,i)=>{
 const x=i-TAPS/2+1-p/4,w=.5+.5*Math.cos(Math.PI*x/(TAPS/2))
 return (Math.abs(x)<1e-9?1:Math.sin(Math.PI*x)/(Math.PI*x))*Math.max(0,w)
}))
const N=4096,cos=new Float64Array(N/2),sin=new Float64Array(N/2),hann=new Float64Array(N)
for(let i=0;i<N/2;i++){cos[i]=Math.cos(2*Math.PI*i/N);sin[i]=Math.sin(2*Math.PI*i/N)}
for(let i=0;i<N;i++)hann[i]=.5-.5*Math.cos(2*Math.PI*i/N)
let s
function start(){s={hops:[],peak:0,power:new Float64Array(N/2),frames:0,seconds:0,energy:0,count:0,state:[0,1].map(()=>new Float64Array(8))}}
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
function add(channels){
 const n=channels[0].length,sum=new Float64Array(n)
 channels.forEach((x,c)=>{
  const z=s.state[c]
  for(let i=0;i<n;i++){
   let v=x[i]
   for(let k=0;k<2;k++){
    const [b0,b1,b2,a1,a2]=STAGES[k],o=k*2,y=b0*v+z[o]
    z[o]=b1*v-a1*y+z[o+1];z[o+1]=b2*v-a2*y;v=y
   }
   sum[i]+=v*v
  }
  // Interpolate only where a new maximum is possible.
  for(let i=0;i<n;i++){
   const v=Math.abs(x[i]);if(v>s.peak)s.peak=v
   if(v>s.peak*.6&&i>=TAPS&&i<n-TAPS)for(const f of phases){let y=0;for(let k=0;k<TAPS;k++)y+=f[k]*x[i+k-TAPS/2+1];y=Math.abs(y);if(y>s.peak)s.peak=y}
  }
 })
 for(let i=0;i<n;i++){s.energy+=sum[i];if(++s.count===HOP){s.hops.push(s.energy/HOP);s.energy=0;s.count=0}}
 const jump=Math.max(N,Math.floor(n/24)),re=new Float64Array(N),im=new Float64Array(N)
 for(let at=0;at+N<=n;at+=jump){
  for(let i=0;i<N;i++){re[i]=channels[0][at+i]*hann[i];im[i]=(channels[1]||channels[0])[at+i]*hann[i]}
  fft(re,im)
  // Two real channels in one transform: the sum of both spectra is enough here.
  for(let k=1;k<N/2;k++)s.power[k]+=(re[k]**2+im[k]**2+re[N-k]**2+im[N-k]**2)/2
  s.frames++
 }
 s.seconds+=n/RATE
}
// Energy of the track in the 96 steps that quality.js uses for a tone curve, in dB.
function spectrum(){
 const at=x=>{const k=Math.max(1,Math.min(N/2-2,Math.floor(x))),r=Math.max(0,Math.min(1,x-k));return s.power[k]*(1-r)+s.power[k+1]*r}
 return Array.from({length:96},(_,i)=>{
  const f=25*720**(i/95),half=720**(.5/95),from=f/half/RATE*N,to=f*half/RATE*N
  let p=0,n=0;for(let k=Math.ceil(from);k<to;k++){p+=s.power[k];n++}
  return Math.round(100*Math.log10((n>2?p/n:at(f/RATE*N))*f/s.frames+1e-14))/10
 })
}
function finish(){
 const blocks=[];for(let i=3;i<s.hops.length;i++)blocks.push((s.hops[i]+s.hops[i-1]+s.hops[i-2]+s.hops[i-3])/4)
 const level=p=>-.691+10*Math.log10(p),mean=a=>a.reduce((x,y)=>x+y,0)/a.length
 let kept=blocks.filter(p=>p>0&&level(p)>-70),lufs=null
 if(kept.length){const gate=level(mean(kept))-10;kept=kept.filter(p=>level(p)>gate);lufs=level(mean(kept))}
 // A codec low-pass leaves a steep, lasting fall. Music decays gradually.
 let cutoff=RATE/2
 if(s.frames){
  const width=22,bands=[]
  for(let k=Math.round(9000/RATE*N);k+width<=N/2*.925;k+=width){let p=0;for(let i=0;i<width;i++)p+=s.power[k+i];bands.push([k*RATE/N,10*Math.log10(p/width/s.frames+1e-14)])}
  for(let j=1;j<bands.length-2;j++){let rest=-Infinity;for(let i=j+1;i<bands.length;i++)rest=Math.max(rest,bands[i][1]);if(bands[j-1][1]-rest>14){cutoff=bands[j][0];break}}
 }
 return {lufs,spectrum:lufs===null?null:spectrum(),peak:s.peak>0?20*Math.log10(s.peak):null,cutoff,seconds:s.seconds}
}
onmessage=({data})=>{
 if(data.cmd==='start')start()
 else if(data.cmd==='add')add(data.channels)
 else if(data.cmd==='end')postMessage({id:data.id,result:finish()})
}
