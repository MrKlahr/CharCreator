'use strict'
// Input and output have the resolution of the original neutral image.
// Never inspect the sample key, file name, roster or expected decision here.
const hair = l => l===1 || l===2
const face = l => l>=3 && l<=9
const fabric = l => l>=11 && l<=16
const inside = (b,x,y,min) => b && b[4]>=min && b[0]<=x && x<=b[2] && b[1]<=y && y<=b[3]
const clamp = (x,l,h) => Math.min(h,Math.max(l,x))
const dist = (a,i,b,j) => Math.abs(a[i]-b[j])+Math.abs(a[i+1]-b[j+1])+Math.abs(a[i+2]-b[j+2])
function refine({w,h,src,front,back,a,b,meta:m,parts={},inferred}) {
  const N=w*h, F=m.face, X=m.fx, Y=m.chin, eye=m.fy
  if (![w,h].every(Number.isInteger) || w!==m.w || h!==m.h ||
      ![X,Y,eye,F].every(Number.isFinite) || F<12 || F>w || X<0 || X>=w ||
      eye<0 || eye>=Y || Y>=h || [a,b].some(r=>r.length!==N) ||
      [src,front,back].some(r=>r.length!==N*4) || (inferred && inferred.length!==N))
    throw Error('Incompatible registration or layers')
  const edits=new Uint8Array(N),roles=new Uint8Array(N),locks=new Uint8Array(N)
  const fg=new Uint8Array(front),bg=new Uint8Array(back)
  const alpha=i=>Math.max(front[4*i+3],back[4*i+3])
  const color=i=>front[4*i+3]>=back[4*i+3]?front:back
  const apparel=['collar','scarf','jacket','shirt','coat','bow tie']
  const gear=['weapon','sword','club','hand','arm']
  const report={removed:0,restored:0,estimated:0,protected:0,protectedLoss:0,
    unresolvedEdges:0,held:false,review:false,reasons:[]}
  const reason=s=>{if(!report.reasons.includes(s))report.reasons.push(s);report.review=true}
  const limit=Math.max(1,Math.round(.8*F)),lo=Math.max(1,Math.floor(eye-.48*F))
  const hi=Math.min(h-2,Math.ceil(Y+1.4*F))
  const cloth=new Uint8Array(N),foreign=new Uint8Array(N)
  // 0 empty, 1 other, 2 hair/fur, 3 beard, 4 neck. Locks override garment votes.
  for(let y=lo;y<=hi;y++) for(let x=1;x<w-1;x++){
    const i=y*w+x,d=Math.abs(x-X)/F,v=(y-Y)/F
    if(!alpha(i) && src[i*4+3]<32)continue
    const strands=hair(a[i])||hair(b[i])
    const faceVote=face(a[i])||face(b[i])
    const facialHair=(inside(parts.beard,x,y,.36) && d<.78 && v>-.39) ||
       (inside(parts.mustache,x,y,.42) && d<.68 && v>-.52 && v<.24)
    const core=(d<.60 && v<.065) || (d<.36 && v<.18) ||
       (d<.71 && v<.16 && inside(parts.face,x,y,.28)) || inside(parts.mouth,x,y,.40)
    const cap=(inside(parts.hat,x,y,.30)||inside(parts.helmet,x,y,.30)) && v<.18
    const neck=d<.33 && v>.02 && v<.58 && (a[i]===10||b[i]===10)
    const shield=core || facialHair || neck || cap || faceVote || !!inferred?.[i]
    if(shield){locks[i]=1;if(alpha(i)>0)report.protected++}
    if(alpha(i))roles[i]=facialHair?3:strands?2:neck?4:1
    const object=gear.some(tag=>inside(parts[tag],x,y,tag==='hand'||tag==='arm'?.44:.32))
    if(object||a[i]===19||b[i]===19)foreign[i]=1
    if(shield || !alpha(i) || strands || v<-.16 || d>1.9 || d<.30)continue
    if(fabric(a[i])&&fabric(b[i])&&apparel.some(tag=>inside(parts[tag],x,y,.28)))cloth[i]=1
    if(object && (a[i]===19||b[i]===19) && !faceVote && d>.68)cloth[i]=1
  }
  // Reject ambiguous registrations. Missing geometry cannot be repaired by clipping.
  if(!m.eyes&&!m.reliable){
    reason('Uncertain face location, retained input')
    return {front:fg,back:bg,roles,edits,report}
  }
  const visible=i=>alpha(i)>84
  const queue=new Int32Array(N),seen=new Uint8Array(N)
  const minPatch=Math.max(3,Math.round(.0008*F*F))
  const neighbors=[-1,1,-w,w]
  // Trim only connected material reaching an outer edge. Never carve an internal hole.
  for(let start=lo*w;start<(hi+1)*w;start++){
    if(!cloth[start]||seen[start])continue
    let size=1,border=0,touches=false
    queue[0]=start;seen[start]=1
    for(let n=0;n<size;n++){
      const i=queue[n]
      let edge=false
      for(const delta of neighbors){
        const j=i+delta
        if(!visible(j))edge=true
        if(locks[j] && visible(j))touches=true
        if(cloth[j]&&!seen[j]){seen[j]=1;queue[size++]=j}
      }
      if(edge)border++
    }
    if(size<minPatch||border<2)continue
    if(size>F*F*.19 || (touches && size>F*F*.045)){
      reason('Large or ambiguous attachment left intact'); continue
    }
    for(let n=0;n<size;n++){
      const i=queue[n]
      fg.fill(0,i*4,i*4+4);bg.fill(0,i*4,i*4+4)
      edits[i]=1;roles[i]=0;report.removed++
    }
  }
  // A horizontal run inside an opaque source must have hair immediately above.
  // Search down each column once. The original, never a new pixel, seeds the search.
  const length=Math.max(4,Math.round(.068*F))
  const reach=clamp(Math.round(.14*F),2,64)
  const edge=(x,y)=>{
    const i=y*w+x
    if(!visible(i)||edits[i]||alpha(i+w)>24||src[(i+w)*4+3]<128||foreign[i])return false
    if(roles[i]!==2&&roles[i]!==3)return false
    if(Math.abs(x-X)<.52*F && (roles[i]!==3||y<Y+.09*F))return false
    return y>=2 && visible(i-w) && visible(i-2*w) &&
      (roles[i-w]===roles[i]||hair(a[i-w])||hair(b[i-w]))
  }
  for(let y=Math.max(3,Math.floor(Y-.12*F));y<=hi;y++){
    let left=1
    while(left<w-1){
      if(!edge(left,y)){left++;continue}
      let right=left+1
      while(right<w-1&&edge(right,y))right++
      if(right-left>=length){
        let changed=0
        for(let x=left;x<right;x++){
          const base=y*w+x,old=color(base),out=old===front?fg:bg
          let restored=0
          for(let t=1;t<=reach && y+t<=hi;t++){
            const i=base+t*w,j=4*i
            if(alpha(i)>24||edits[i]||foreign[i]||src[j+3]<160||inferred?.[i])break
            if(locks[i]&&!(roles[base]===3&&inside(parts.beard,x,y+t,.36)&&
              !face(a[i])&&!face(b[i])&&y+t>Y+.12*F))break
            if(!(hair(a[i])&&hair(b[i]))||dist(src,j,src,j-4*w)>94||
               dist(src,j,old,4*base)>144)break
            out.set(src.subarray(j,j+4),j);roles[i]=roles[base];edits[i]=2
            restored++;report.restored++;changed++
          }
          if(restored)continue
          // Where an occluding garment obscures the continuation, taper a short
          // strand inside the reference silhouette. No skin or prop synthesis.
          const span=right-left,u=(x-left+.5)/span
          const len=Math.min(limit,Math.round(F*.055*Math.sin(Math.PI*u)*
             (.72+.28*Math.cos((x-left)*Math.PI*6/span))))
          if(len<2||!hair(a[base])||!hair(b[base]))continue
          for(let t=1;t<=len && y+t<=hi;t++){
            const i=base+t*w,j=i*4,from=base-(t-1)*w,k=from*4
            if(from<0 || locks[i]||foreign[i]||edits[i]||alpha(i)>0||
               src[j+3]<180 || old[k+3]<168 || roles[from]!==roles[base]||
               !fabric(a[i]) || !fabric(b[i]) || !hair(a[from]) || !hair(b[from]))break
            out.set(old.subarray(k,k+3),j)
            out[j+3]=Math.round(old[k+3]*(1-(t/(len+1))**1.45))
            edits[i]=3;roles[i]=roles[base];report.estimated++;changed++
          }
        }
        if(!changed){report.unresolvedEdges++;reason('Abrupt edge remains')}
      }
      left=right
    }
  }
  // Fail closed on excessive changes. Check both layers, including the rear silhouette.
  for(let i=0;i<N;i++) if(locks[i] &&
    (fg[4*i+3]<front[4*i+3]||bg[4*i+3]<back[4*i+3]))report.protectedLoss++
  if(report.protectedLoss || (report.removed+report.restored+report.estimated)>.32*F*F){
    report.held=true;reason('Edit exceeded safety limits, retained input')
    report.rejected={removed:report.removed,restored:report.restored,estimated:report.estimated}
    report.removed=report.restored=report.estimated=0
    edits.fill(0)
    // Original roles in rejected regions are not published as inferred measurements.
    roles.fill(0)
    return {front:new Uint8Array(front),back:new Uint8Array(back),edits,roles,report}
  }
  if(report.estimated)reason('Estimated tips need inspection')
  if(report.restored)reason('Restored source strands need inspection')
  if(report.removed)reason('Attachment trim needs inspection')
  return {front:fg,back:bg,roles,edits,report}
}
module.exports={refine}
