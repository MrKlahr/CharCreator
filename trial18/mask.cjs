'use strict'
// Re-estimate two mattes from different views. No learned segmenter or previous
// segmentation maps are available. These label numbers describe proxy regions.
const sharp = require('sharp')
const {spawnSync} = require('node:child_process')
const clamp = (x,l,h)=>Math.max(l,Math.min(x,h))
const inside = (b,x,y)=>b && x>=b[0] && y>=b[1] && x<b[2] && y<b[3]
function guides(meta,parts,cut,bridge) {
  const {fx:x,fy:y,head}=meta
  const p=parts.face, c=parts.chin
  const narrow=p&&head&&p[4]>.34&&head[2]-head[0]<meta.face&&p[2]-p[0]<meta.face*.62
  const f=narrow?Math.max(p[2]-p[0],.67*(head[2]-head[0])):meta.face
  const agrees=b=>b && b[4]>.18 && Math.abs((b[0]+b[2])/2-x)<.48*f
  // Extend long jaws only when two detectors agree. A beard reaching the
  // chest is a separate attachment and must not lower the neck anchor.
  const long=agrees(p)&&agrees(c)&&Math.abs(p[3]-c[3])<.15*f&&c[1]>y&&
    p[3]>meta.chin+.095*f && p[3]<meta.chin+1.12*f
  const chin=narrow?Math.min(meta.chin,p[3]):long?Math.min(meta.h-1,Math.round((p[3]+c[3])*.5)):meta.chin
  const box=head||cut.bounds
  const hair=parts.hair?.[4]>.245&&parts.hair[1]<y+.25*f ? parts.hair:null
  const hat=parts.hat?.[4]>.26&&parts.hat[1]<y&&parts.hat[3]<chin+.19*f?parts.hat:null
  const beard=agrees(parts.beard)&&parts.beard[4]>.275&&parts.beard[3]>chin+.075*f&&
    parts.beard[1]<chin+.14*f ? parts.beard:null
  const limit=cut.bounds
  return {x,y:narrow?(p[1]+p[3])*.5:y,f,chin,box,hair,hat,beard,limit,
    broad:bridge?.ratio||0,narrow:!!narrow,long:!!long}
}
function bin(data,i) {
  const r=data[i],g=data[i+1],b=data[i+2]
  return (clamp((r-g+128)>>4,0,15)<<9)+(clamp((b-g+128)>>4,0,15)<<5)+((r+2*g+b)>>5)
}
function solve(flow,w,h,terms) {
  if(w>1800||h>2000||terms.length!==3*w*h)throw Error('Invalid graph size')
  const input=Buffer.concat([Buffer.from(Int32Array.of(w,h).buffer),Buffer.from(terms.buffer)])
  const p=spawnSync(flow,[],{input,maxBuffer:w*h+4096,timeout:25000})
  if(p.error||p.status!==0||p.stdout.length!==w*h)throw Error('Mask solver failed '+JSON.stringify([p.error?.code,p.status,p.signal,p.stdout?.length,w*h]))
  return p.stdout
}
function connected(mask,w,h,cx,cy,radius) {
  const q=new Int32Array(w*h),used=new Uint8Array(w*h)
  let n=0
  for(let y=Math.max(0,Math.floor(cy-radius));y<=Math.min(h-1,cy+radius);y++)
    for(let x=Math.max(0,Math.floor(cx-radius));x<=Math.min(w-1,cx+radius);x++){
      const i=y*w+x
      if(mask[i]){used[i]=1;q[n++]=i}
    }
  for(let j=0;j<n;j++){
    const i=q[j]
    for(const k of [i-1,i+1,i-w,i+w]){
      if(!mask[k]||used[k]||Math.abs(k%w-i%w)>1)continue
      q[n++]=k;used[k]=1
    }
  }
  for(let i=0;i<mask.length;i++)if(!used[i])mask[i]=0
  return n
}
async function classify(src,meta,parts,g,crop,mirror,flow) {
  const {x:X,y:Y,chin:C,f:F,hair,hat,beard,box,limit:L}=g
  const s=Math.min(1,(mirror?448:416)/Math.max(crop.width,crop.height*.67))
  const w=Math.round(crop.width*s),h=Math.round(crop.height*s)
  let pipe=sharp(src,{raw:{width:meta.w,height:meta.h,channels:4}}).extract(crop).resize(w,h,{fit:'fill'})
  if(mirror)pipe=pipe.flop()
  const a=await pipe.raw().toBuffer()
  const xx=col=>crop.left+((mirror?w-1-col:col)+.5)*crop.width/w
  const yy=row=>crop.top+(row+.5)*crop.height/h
  const pos=new Uint32Array(8192),neg=new Uint32Array(8192)
  let yes=0,no=0
  for(let i=0;i<w*h;i++){
    if(a[4*i+3]<160)continue
    const x=xx(i%w),y=yy(i/w|0),d=Math.abs(x-X)/F
    if((y<Y-F*.31||d>.58&&y<Y+.09*F)&&
        (inside(hair,x,y)||inside(box,x,y))&&!inside(hat,x,y)){
      pos[bin(a,i*4)]++;yes++
    }else if(y>C+.21*F && y<C+2.35*F && (d<.54||!inside(hair,x,y))){
      neg[bin(a,i*4)]++;no++
    }
  }
  const cue=new Float32Array(pos.length)
  for(let j=0;j<cue.length;j++)cue[j]=clamp(Math.log((pos[j]+3)/(neg[j]*(yes+80)/(no+80)+3)),-2,2)
  // Detect light facial hair that continues below a moustache detector.
  // Require a continuous narrow column. A shirt separated by a neck fails.
  const pale=(i)=>a[i+3]>185&&a[i+1]>136&&a[i]-a[i+2]<57&&Math.abs(a[i+1]-a[i+2])<36
  const midX=(mirror?crop.left+crop.width-X:X-crop.left)*w/crop.width
  const whiteRow=v=>{
    const row=Math.floor((C+v*F-crop.top)*h/crop.height)
    let good=0,total=0
    for(let x=Math.round(midX-.29*s*F);x<=midX+.29*s*F;x++){
      total++;if(pale(4*(row*w+x)))good++
    }
    return good/total
  }
  let whiskers=0
  if(parts.beard?.[4]>.3&&whiteRow(-.19)>.38&&whiteRow(.18)>.43){
    for(let v=.2;v<2.8&&whiteRow(v)>.11;v+=.04)whiskers=v
  }
  const terms=new Int32Array(3*w*h),roles=Buffer.alloc(w*h)
  const gear=['hand','sword','club','weapon','arm'].map(t=>parts[t]).filter(b=>b&&b[4]>.37)
  function edge(i,j){
    if(a[j+3]<22)return 0
    const diff=(a[i]-a[j])**2+(a[i+1]-a[j+1])**2+(a[i+2]-a[j+2])**2
    return Math.round(5+460/(1+diff/530))
  }
  for(let i=0;i<w*h;i++){
    const j=i*4,t=3*i
    if(a[j+3]<22){terms[t]=-1500;continue}
    const x=xx(i%w),y=yy(i/w|0),d=Math.abs(x-X)/F,v=(y-C)/F
    const hairHere=inside(hair,x,y),cap=inside(hat,x,y),fur=inside(beard,x,y)
    const prop=d>.59&&gear.some(b=>inside(b,x,y))
    const color=cue[bin(a,j)],inHead=inside(box,x,y)
    const within=x>=L[0]-F*.04&&x<L[2]+F*.04&&y>=L[1]-F*.14&&y<L[3]+F*.11
    const jaw=.037-.39*(d/.55)**2.4
    let score=-2.2
    if(y<Y+.05*F && within && (inHead||hairHere||cap||d<1.04))score=3
    if(!hair&&!hat&&y<box[1]-.02*F&&meta.eyes&&F<.15*meta.w)score=-3
    if(inHead&&y<Y+.22*F && v<-.05)score=2.3
    if(hairHere&&within&&d>.45&&v<.05)score=Math.max(score,1.22+color)
    if(v>.01&&d>.47&&hairHere&&within){
      const ext=clamp((y-C)/(hair[3]-C+1),0,1)
      score=color*1.45-.67-.3*ext
      if(d>1.3&&color>.15)score+=1.2
    }
    if(cap&&v<-.04&&within)score=Math.max(score,2.4)
    if(fur&&d<.95){
      const taper=1-((x-(beard[0]+beard[2])/2)/(.53*(beard[2]-beard[0])))**2
      const end=beard[3]-(1-taper)*.32*F
      score=y<end&&a[j]<=100?2.45:Math.min(score,-1.7)
    }
    if(whiskers&&d<.46-.18*Math.max(0,v/whiskers)&&v>-.18&&v<whiskers+.14)
      score=pale(j)?5.2:d<.22&&v<whiskers?.12:score
    if(hairHere&&!within&&d>.53&&v<2.35&&color>1.12&&y<Y+F*3.1)
      score=1.6
    // Strongly coloured locks may pass the shoulders. Do not retain a
    // similarly placed sleeve just because it falls inside a hair rectangle.
    if(hairHere&&v>-.12&&d>.55&&!cap&&!fur&&color<-.56)score=-2.6
    if(g.narrow){
      // An oversized guide can include a weapon crossing behind the crown.
      // Let the hair evidence end the matte along a curved upper boundary.
      const ceiling=box[1]+F*(.055+.42*d*d)
      if(d>.88||y<ceiling)score=-6
    }
    const darkLock=hairHere&&a[j]<85&&a[j+1]<68&&a[j+2]<65
    if(!meta.eyes&&!meta.reliable&&hairHere&&y>Y-.6*F&&d>.45&&!darkLock&&!cap)score=-4
    if(fur&&v>.075&&a[j]>95&&d<.68&&beard[4]<.36)
      score=v<.39-.35*(d/.66)**2?2:-2
    if(hairHere&&v>.1&&d>.48&&color<.23&&a[j]-a[j+1]>52&&a[j+2]-a[j+1]>8)score=-4
    if(y>Y&&v<.35&&d<.65&&!fur&&!whiskers&&v>jaw+.04&&
        (!hairHere||color<.4))score=Math.min(-1.6,score)
    if(prop&&!cap)score=-6
    if(d<.6&&y>Y&&v<jaw)score=Math.max(score,1.8)
    if(d<.42&&v<-.045&&y>=Y-.40*F)score=11
    if(d<.63&&y<=Y&&inHead)score=12
    if(d<.27&&v>=-.045&&v<.022)score=4
    if(!within&&d>.78&&!fur&&!(hairHere&&color>1.12))score=-4
    if(v>.15 && !fur && d<.44&&!whiskers)score=-8
    roles[i]=score>0?(fur||d>.55||y<Y-.34*F?1:3):prop?19:d<.34&&v<.43?10:12
    terms[t]=Math.round(20*score)
    if(i%w<w-1)terms[t+1]=edge(j,j+4)
    if(i<w*(h-1))terms[t+2]=edge(j,j+4*w)
  }
  const mask=solve(flow,w,h,terms)
  connected(mask,w,h,(mirror?crop.left+crop.width-X:X-crop.left)*w/crop.width,
    (Y-crop.top)*h/crop.height,Math.max(3,F*s*.27))
  for(let i=0;i<w*h;i++){
    if(mask[i]){if(roles[i]>9)roles[i]=1}
    else if(roles[i]&&roles[i]<10)roles[i]=12
  }
  return {w,h,data:roles}
}
function project(map,crop,w,h,mirror) {
  const grid=Buffer.alloc(w*h)
  for(let y=0;y<crop.height;y++){
    const line=Math.floor((y+.5)*map.h/crop.height)*map.w
    for(let x=0;x<crop.width;x++){
      const col=Math.floor((x+.5)*map.w/crop.width)
      grid[(crop.top+y)*w+crop.left+x]=map.data[line+(mirror?map.w-1-col:col)]
    }
  }
  return grid
}
const head=label=>label>0&&label<=9
function reconstruct(src,w,h,g,a,b) {
  const {x:X,chin:C,f:F,beard}=g,n=w*h
  const mask=Buffer.alloc(n),front=Buffer.alloc(n*4),back=Buffer.alloc(n*4)
  const edits=Buffer.alloc(n),inferred=Buffer.alloc(n)
  const counts={removed:0,recovered:0,estimated:0,front:0,back:0,disputed:0}
  for(let i=0;i<n;i++){
    if(src[4*i+3]<16)continue
    const x=i%w,y=i/w|0,d=Math.abs(x-X)/F,v=(y-C)/F
    const one=head(a[i]),two=head(b[i])
    let accept=one
    if(b[i]&&one!==two){
      counts.disputed++
      accept=two&&b[i]!==19||one&&b[i]!==19&&(v<-.12||a[i]===1&&d>.52&&v<.2)
    }
    // Complete cheeks and the rounded jaw with real source pixels.
    if(d<.57&&v<.028-.31*(d/.56)**2.6 && y>=g.y-.26*F)accept=true
    if(g.broad){
      const half=Math.min(.70,g.broad*.45+.02)
      const bottom=.112-.068*(d/half)**2
      if(v>-.32&&v<bottom&&d<half-.055*Math.max(v,0))accept=true
    }
    if(accept)mask[i]=255
  }
  connected(mask,w,h,X,g.y,F*.24)
  for(let i=0;i<n;i++){
    const j=4*i,x=i%w,y=i/w|0,d=Math.abs(x-X)/F,v=(y-C)/F
    if(!mask[i]){
      if(head(a[i])&&src[j+3]>15){edits[i]=1;counts.removed++}
      continue
    }
    const rear=d>Math.max(.47,g.broad*.44)&&v>.12&&!inside(beard,x,y)
    const layer=rear?back:front
    layer[j]=src[j];layer[j+1]=src[j+1];layer[j+2]=src[j+2];layer[j+3]=src[j+3]
    counts[rear?'back':'front']++
    if(!head(a[i])){edits[i]=2;counts.recovered++}
  }
  // Estimate only short enclosed gaps. Neither the source nor a previous
  // estimate may be silently substituted for a missing supporting edge.
  const span=clamp(Math.round(.035*F),2,12)
  for(let y=Math.max(0,Math.floor(g.y-.22*F));y<Math.min(h,C-.02*F);y++){
    for(let x=Math.max(1,Math.floor(X-.41*F));x<Math.min(w-span-1,X+.41*F);x++){
      const i=y*w+x
      if(mask[i]||!mask[i-1]||!mask[i-w]||!mask[i+w])continue
      let length=1
      while(length<=span&&!mask[i+length])length++
      if(length>span||front[4*i-1]<220||front[4*(i+length)+3]<220)continue
      for(let k=0;k<length;k++){
        const p=4*(i+k),t=(k+1)/(length+1)
        if(src[p+3]>100)continue
        for(let ch=0;ch<3;ch++)front[p+ch]=Math.round((1-t)*front[4*i-4+ch]+t*front[4*(i+length)+ch])
        front[p+3]=255;edits[i+k]=3;inferred[i+k]=255;counts.estimated++
      }
    }
  }
  return {front,back,inferred,edits,counts}
}
module.exports={guides,classify,project,reconstruct,connected,head}
