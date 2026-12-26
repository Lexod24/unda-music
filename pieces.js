// Long recordings, cut into short ones that a browser can decode on their own, so that a
// phone never opens the whole file. The format is recognised from the bytes, not from the
// name. Every cut falls between two frames: Safari refuses a piece that starts inside one.
;(()=>{
const u32=(b,i)=>(b[i]<<24|b[i+1]<<16|b[i+2]<<8|b[i+3])>>>0,u64=(b,i)=>u32(b,i)*4294967296+u32(b,i+4),u16=(b,i)=>b[i]<<8|b[i+1],le32=(b,i)=>(b[i]|b[i+1]<<8|b[i+2]<<16|b[i+3]<<24)>>>0
const word=(b,i)=>String.fromCharCode(b[i],b[i+1],b[i+2],b[i+3])
const read=async(file,from,to)=>new Uint8Array(await file.slice(Math.max(0,from),Math.min(file.size,to)).arrayBuffer())
const join=(...l)=>{const o=new Uint8Array(l.reduce((s,x)=>s+x.length,0));let i=0;for(const x of l){o.set(x,i);i+=x.length}return o}

// --- MP3 and AAC streams: whole frames only, damaged places are left out.
const RATES=[44100,48000,32000],B1=[0,32,64,96,128,160,192,224,256,288,320,352,384,416,448],B2=[0,32,48,56,64,80,96,112,128,160,192,224,256,320,384],B3=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320],L1=[0,32,48,56,64,80,96,112,128,144,160,176,192,224,256],L2=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160]
function mpeg(b,i){
 if(b[i]!==255||(b[i+1]&224)!==224)return 0
 const v=b[i+1]>>3&3,l=b[i+1]>>1&3,r=b[i+2]>>4,s=b[i+2]>>2&3;if(v===1||!l||!r||r===15||s===3)return 0
 const rate=RATES[s]>>(v===3?0:v===2?1:2),kbps=(v===3?[0,B3,B2,B1]:[0,L2,L2,L1])[l][r],pad=b[i+2]>>1&1
 return l===3?(Math.floor(12e3*kbps/rate)+pad)*4:Math.floor((l===1&&v!==3?72e3:144e3)*kbps/rate)+pad
}
const adts=(b,i)=>b[i]===255&&(b[i+1]&246)===240&&(b[i+2]>>2&15)<13?Math.max(0,(b[i+3]&3)<<11|b[i+4]<<3|b[i+5]>>5):0
// Three frames in a row, of the same kind, are not a coincidence.
function starts(b,i,size,last){
 const mask=(b[i+1]&254)<<8|b[i+2]&12;let n=0,at=i
 while(n<3){const len=size(b,at);if(len<8||((b[at+1]&254)<<8|b[at+2]&12)!==mask)return false;n++;at+=len;if(at+6>b.length)return n>1||last}
 return true
}
function frames(b,to,size,last){
 const out=[];let i=0,sure=false,from=0
 const keep=()=>{if(i>from)out.push(b.subarray(from,i))}
 while(i<to){
  const len=size(b,i)
  if(len>=8&&i+len<=b.length&&(sure||starts(b,i,size,last))){if(!sure){from=i;sure=true}const next=i+len;if(next+6<b.length&&!size(b,next)){keep();from=i=next;sure=false;continue}i=next}
  else{if(sure){keep();sure=false}i++;from=i;while(i<to&&b[i]!==255)i++;from=i}
 }
 if(sure)keep()
 return out
}

// --- FLAC, Ogg, WebM: the headers of the file, then whole blocks.
const crc8=(b,i,n)=>{let c=0;for(let k=0;k<n;k++){c^=b[i+k];for(let j=0;j<8;j++)c=c&128?(c<<1^7)&255:c<<1&255}return c}
function flacAt(b,i){
 if(b[i]!==255||(b[i+1]&254)!==248||i+16>b.length)return false
 const block=b[i+2]>>4,rate=b[i+2]&15;if(!block||rate===15||b[i+3]>>4>10||b[i+3]&1)return false
 let n=5;const lead=b[i+4];if(lead>=192)for(let m=64;lead&m;m>>=1)n++
 n+=block===6?1:block===7?2:0;n+=rate===12?1:rate===13||rate===14?2:0
 return crc8(b,i,n)===b[i+n]
}
const oggAt=(b,i)=>b[i]===79&&b[i+1]===103&&b[i+2]===103&&b[i+3]===83&&b[i+4]===0
const cluster=(b,i)=>b[i]===31&&b[i+1]===67&&b[i+2]===182&&b[i+3]===117
const seek=(b,from,test)=>{for(let i=from;i<b.length-4;i++)if(test(b,i))return i;return -1}

// --- MP4: the table of samples, from one index or from many fragments.
const box=(name,...parts)=>{const body=join(...parts.map(p=>Array.isArray(p)?Uint8Array.from(p):p)),h=new Uint8Array(8);new DataView(h.buffer).setUint32(0,body.length+8);for(let i=0;i<4;i++)h[i+4]=name.charCodeAt(i);return join(h,body)}
const n32=(...v)=>{const b=new Uint8Array(v.length*4),d=new DataView(b.buffer);v.forEach((x,i)=>d.setUint32(i*4,x));return b}
function* boxes(b,from=0,to=b.length){for(let i=from;i+8<=to;){let n=u32(b,i),h=8;if(n===1){n=u64(b,i+8);h=16}else if(!n)n=to-i;if(n<h)return;yield {name:word(b,i+4),at:i+h,end:Math.min(to,i+n)};i+=n}}
const child=(b,p,...path)=>{for(const name of path){p=[...boxes(b,p.at,p.end)].find(x=>x.name===name);if(!p)return null}return p}
async function mp4(file){
 let track=null,moovs=0;const offsets=[],sizes=[],times=[]
 const add=(o,s,d)=>{offsets.push(o);sizes.push(s);times.push(d)}
 for(let at=0;at+8<=file.size;){
  const h=await read(file,at,at+16);let n=u32(h,0),name=word(h,4);if(n===1)n=u64(h,8);else if(!n)n=file.size-at;if(n<8)break
  if(name==='moov'&&n<2e8&&!moovs++){
   const b=await read(file,at,at+n),all=[...boxes(b,8)]
   for(const t of all.filter(x=>x.name==='trak')){
    const m=child(b,t,'mdia'),hd=m&&child(b,m,'hdlr');if(!hd||word(b,hd.at+8)!=='soun')continue
    const st=child(b,m,'minf','stbl'),md=child(b,m,'mdhd'),tk=child(b,t,'tkhd');if(!st||!md||!tk)continue
    const sd=child(b,st,'stsd'),v1=b[md.at]===1;if(word(b,sd.at+12)==='text')continue
    track={id:u32(b,tk.at+(b[tk.at]===1?20:12)),scale:u32(b,md.at+(v1?20:12)),entry:b.slice(sd.at,sd.end),size:0,time:0}
    const sz=child(b,st,'stsz'),sc=child(b,st,'stsc'),ts=child(b,st,'stts'),co=child(b,st,'stco'),big=child(b,st,'co64'),c=co||big
    if(sz&&sc&&ts&&c){
     const count=u32(b,sz.at+8),same=u32(b,sz.at+4),chunks=u32(b,c.at+4),runs=u32(b,sc.at+4);let s=0,run=0,left=0,k=-1,delta=0
     for(let i=0;i<chunks&&s<count;i++){
      while(run+1<runs&&u32(b,sc.at+8+(run+1)*12)<=i+1)run++
      let o=co?u32(b,c.at+8+i*4):u64(b,c.at+8+i*8)
      for(let j=u32(b,sc.at+12+run*12);j&&s<count;j--,s++){
       while(!left&&k+1<u32(b,ts.at+4)){k++;left=u32(b,ts.at+8+k*8);delta=u32(b,ts.at+12+k*8)}
       if(left)left--;const z=same||u32(b,sz.at+12+s*4);add(o,z,delta);o+=z
      }
     }
    }
    break
   }
   const ex=all.find(x=>x.name==='mvex');if(track&&ex)for(const x of boxes(b,ex.at,ex.end))if(x.name==='trex'&&u32(b,x.at+4)===track.id){track.time=u32(b,x.at+12);track.size=u32(b,x.at+16)}
  }else if(name==='moof'&&track&&n<1e7){
   const b=await read(file,at,at+n)
   for(const tf of boxes(b,8))if(tf.name==='traf'){
    const hd=child(b,tf,'tfhd');if(!hd||u32(b,hd.at+4)!==track.id)continue
    const flags=u32(b,hd.at)&0xffffff;let i=hd.at+8,start=at,time=track.time,size=track.size
    if(flags&1){start=u64(b,i);i+=8}if(flags&2)i+=4;if(flags&8){time=u32(b,i);i+=4}if(flags&16)size=u32(b,i)
    let o=start
    for(const r of boxes(b,tf.at,tf.end))if(r.name==='trun'){
     const f=u32(b,r.at)&0xffffff,count=u32(b,r.at+4);let j=r.at+8;if(f&1){o=start+(u32(b,j)|0);j+=4}if(f&4)j+=4
     for(let k=0;k<count;k++){let d=time,z=size;if(f&256){d=u32(b,j);j+=4}if(f&512){z=u32(b,j);j+=4}if(f&1024)j+=4;if(f&2048)j+=4;add(o,z,d);o+=z}
    }
   }
  }
  at+=n
 }
 if(!track||!sizes.length||!track.scale)return null
 const ends=new Float64Array(sizes.length);let sum=0;for(let i=0;i<sizes.length;i++)ends[i]=sum+=times[i]
 return {seconds:sum/track.scale,async cut(from,to){
  const first=t=>{let a=0,b=ends.length;while(a<b){const c=a+b>>1;if(ends[c]<=t*sum)a=c+1;else b=c}return a},i0=first(from),i1=to>=1?sizes.length:Math.max(i0+1,first(to)),list=[]
  // Neighbours are read together.
  for(let i=i0;i<i1;){let j=i,end=offsets[i];while(j<i1&&offsets[j]===end&&end-offsets[i]<4e6)end+=sizes[j++];if(j===i)break;list.push(await read(file,offsets[i],end));i=j}
  const n=i1-i0,runs=[];for(let i=i0;i<i1;i++)if(runs.length&&runs.at(-1)[1]===times[i])runs.at(-1)[0]++;else runs.push([1,times[i]])
  const span=ends[i1-1]-(i0?ends[i0-1]:0),unit=n32(0x10000,0,0,0,0x10000,0,0,0,0x40000000),head=box('ftyp',n32(0x4d344120,0,0x4d344120,0x6d703432,0x69736f6d))
  const moov=at=>box('moov',box('mvhd',n32(0,0,0,track.scale,span,0x10000,0x1000000,0,0),unit,n32(0,0,0,0,0,0,2)),
   box('trak',box('tkhd',n32(7,0,0,1,0,span,0,0,0,0x1000000),unit,n32(0,0)),
    box('mdia',box('mdhd',n32(0,0,0,track.scale,span,0x55c40000)),box('hdlr',n32(0,0,0x736f756e,0,0,0),[0]),
     box('minf',box('smhd',n32(0,0)),box('dinf',box('dref',n32(0,1),box('url ',n32(1)))),
      box('stbl',box('stsd',track.entry),box('stts',n32(0,runs.length,...runs.flat())),box('stsc',n32(0,1,1,n,1)),box('stsz',n32(0,0,n),n32(...sizes.slice(i0,i1))),box('stco',n32(0,1,at)))))))
  return join(head,moov(head.length+moov(0).length+8),box('mdat',...list))
 }}
}

// --- One door for all. Null: the format cannot be cut, the caller may open it whole.
// seconds is the wanted length of a piece, length the known length of the recording.
async function open(file,{seconds=60,length=0}={}){
 let b=await read(file,0,65536),begin=0
 while(b[0]===73&&b[1]===68&&b[2]===51){begin+=10+((b[6]&127)<<21|(b[7]&127)<<14|(b[8]&127)<<7|b[9]&127)+(b[5]&16?10:0);b=await read(file,begin,begin+65536);if(!b.length)return null}
 const spread=(perSecond,make,kind)=>{const count=Math.max(1,Math.round((file.size-begin)/(length?(file.size-begin)/length:perSecond)/seconds)),mark=k=>k>=count?file.size:begin+Math.floor((file.size-begin)*k/count);return {kind,count,get:i=>make(mark(i),mark(i+1),i===count-1)}}
 if(word(b,4)==='ftyp'||['moov','mdat','free','wide','skip'].includes(word(b,4))){const m=await mp4(file);if(!m)return null;const count=Math.max(1,Math.round(m.seconds/seconds));return {kind:'mp4',count,seconds:m.seconds,get:i=>m.cut(i/count,(i+1)/count)}}
 if(word(b,0)==='RIFF'&&word(b,8)==='WAVE'){
  let i=12,fmt=null;while(i+8<=b.length&&word(b,i)!=='data'){if(word(b,i)==='fmt ')fmt=b.slice(i,i+8+le32(b,i+4));i+=8+le32(b,i+4)+(le32(b,i+4)&1)}
  if(!fmt||word(b,i)!=='data')return null
  const from=i+8,block=fmt[20]|fmt[21]<<8,rate=le32(fmt,16),total=Math.floor(Math.min(le32(b,i+4)||1/0,file.size-from)/block);if(!block||!rate||!total)return null
  const all=total*block/rate,count=Math.max(1,Math.round(all/seconds)),mark=k=>from+Math.floor(total*k/count)*block
  return {kind:'wav',count,seconds:all,async get(i){const data=await read(file,mark(i),mark(i+1)),h=new Uint8Array(20+fmt.length),d=new DataView(h.buffer);h.set([82,73,70,70]);d.setUint32(4,h.length-8+data.length,true);h.set([87,65,86,69],8);h.set(fmt,12);h.set([100,97,116,97],12+fmt.length);d.setUint32(16+fmt.length,data.length,true);return join(h,data)}}
 }
 if(word(b,0)==='fLaC'){
  const info=b.slice(8,42);info.fill(0,18);info[13]&=240;info.fill(0,14,18)
  let i=begin+4;for(;;){const h=await read(file,i,i+4);if(h.length<4)return null;i+=4+(h[1]<<16|h[2]<<8|h[3]);if(h[0]&128)break}
  begin=i;const head=join(Uint8Array.of(102,76,97,67,128,0,0,34),info)
  return spread(9e4,async(from,to,last)=>{const x=await read(file,from,to+1e5),a=seek(x,0,flacAt),z=last?x.length:seek(x,to-from,flacAt);return a<0||z<=a&&z>=0?null:join(head,x.subarray(a,z<0?x.length:z))},'flac')
 }
 if(oggAt(b,0)){
  // Header pages carry no time yet. A cover inside them may be large.
  let head=await read(file,0,Math.min(file.size,2e7)),i=0;while(oggAt(head,i)){let time=0;for(let k=6;k<14;k++)time|=head[i+k];const all=head.subarray(i+6,i+14).every(v=>v===255);if(time&&!all)break;let n=27+head[i+26];for(let k=0;k<head[i+26];k++)n+=head[i+27+k];i+=n}
  if(!i||!oggAt(head,i))return null;head=head.slice(0,i);begin=i
  return spread(14e3,async(from,to,last)=>{const x=await read(file,from,to+131072),a=seek(x,0,oggAt),z=last?x.length:seek(x,to-from,oggAt);return a<0||z<=a&&z>=0?null:join(head,x.subarray(a,z<0?x.length:z))},'ogg')
 }
 if(u32(b,0)===0x1a45dfa3){
  let x=await read(file,0,Math.min(file.size,4e6));const c=seek(x,0,cluster),s=seek(x,0,(d,i)=>u32(d,i)===0x18538067);if(c<0||s<0||s>c)return null
  const head=x.slice(0,c),n=Math.clz32(head[s+4])-23;head[s+4]=(1<<9-n)-1;head.fill(255,s+5,s+4+n);begin=c;x=null
  return spread(14e3,async(from,to,last)=>{const y=await read(file,from,to+4e6),a=seek(y,0,cluster),z=last?y.length:seek(y,to-from,cluster);return a<0||z<=a&&z>=0?null:join(head,y.subarray(a,z<0?y.length:z))},'webm')
 }
 for(const [kind,size,per] of [['aac',adts,16e3],['mp3',mpeg,16e3]]){
  let i=-1;for(let k=0;k<b.length-4&&i<0;k++)if(b[k]===255&&size(b,k)&&starts(b,k,size,file.size<b.length))i=k
  if(i<0)continue
  begin+=i
  // The first frame of an MP3 may hold only a summary of the whole file, wrong for a piece.
  if(kind==='mp3'){const n=mpeg(b,i),t=new TextDecoder('latin1').decode(b.subarray(i,i+Math.min(n,200)));if(/Xing|Info|VBRI/.test(t))begin+=n}
  return spread(per,async(from,to,last)=>{const x=await read(file,from,to+8192),l=frames(x,to-from,size,last);return l.length?join(...l):null},kind)
 }
 return null
}
window.openPieces=open
})()
