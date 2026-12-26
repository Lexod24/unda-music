// Look-ahead true-peak limiter, linked for stereo. Below the ceiling the signal
// passes unchanged, only delayed. No compression and no make-up gain.
const TAPS=12,PHASES=[1,2,3].map(p=>Float32Array.from({length:TAPS},(_,i)=>{
 const x=i-TAPS/2+1-p/4,w=.5+.5*Math.cos(Math.PI*x/(TAPS/2))
 return Math.sin(Math.PI*x)/(Math.PI*x)*Math.max(0,w)
}))
class Limiter extends AudioWorkletProcessor{
 constructor(){
  super()
  this.n=Math.round(sampleRate*.003);this.size=1024
  this.delay=[new Float32Array(this.size),new Float32Array(this.size)]
  this.want=new Float32Array(this.n).fill(1);this.box=new Float32Array(this.n).fill(1)
  this.sum=this.n;this.env=1;this.at=0;this.hold=0
  this.release=1-Math.exp(-1/(sampleRate*.12));this.still=Math.round(sampleRate*.03);this.wait=0;this.ceiling=10**(-1/20)
  this.lowest=1;this.report=0
 }
 process([input],[output]){
  const L=input[0],R=input[1]||L,frames=output[0].length,mask=this.size-1,[dl,dr]=this.delay
  for(let i=0;i<frames;i++){
   const at=this.at,w=at&mask
   dl[w]=L?L[i]:0;dr[w]=R?R[i]:0
   // Peak around the sample that sits in the middle of the interpolator.
   const mid=at-TAPS/2
   let peak=Math.max(Math.abs(dl[mid&mask]),Math.abs(dr[mid&mask]))
   if(peak>this.ceiling*.55)for(let p=0;p<3;p++){
    const f=PHASES[p];let a=0,b=0
    for(let k=0;k<TAPS;k++){const x=(mid+k-TAPS/2+1)&mask;a+=f[k]*dl[x];b+=f[k]*dr[x]}
    peak=Math.max(peak,Math.abs(a),Math.abs(b))
   }
   const slot=at%this.n
   this.want[slot]=peak>this.ceiling?this.ceiling/peak:1
   if(this.want[slot]<1)this.hold=this.n
   let low=1
   if(this.hold>0){this.hold--;for(let k=0;k<this.n;k++)if(this.want[k]<low)low=this.want[k]}
   // The gain rests between the waves of a bass note: following each wave would distort it.
   if(low<this.env||low<1&&low<=this.env+1e-6){this.env=Math.min(this.env,low);this.wait=this.still}
   else if(this.wait>0)this.wait--
   else this.env=Math.min(low,this.env+(1-this.env)*this.release)
   if(this.env>.99999)this.env=1
   this.sum+=this.env-this.box[slot];this.box[slot]=this.env
   const gain=this.env===1&&this.sum>this.n-1e-3?1:Math.min(1,this.sum/this.n)
   const r=(mid-this.n+1)&mask
   output[0][i]=dl[r]*gain;if(output[1])output[1][i]=dr[r]*gain
   if(gain<this.lowest)this.lowest=gain
   this.at=at+1
  }
  if((this.report+=frames)>sampleRate/2){this.port.postMessage(20*Math.log10(this.lowest));this.lowest=1;this.report=0}
  return true
 }
}
registerProcessor('unda-limiter',Limiter)
