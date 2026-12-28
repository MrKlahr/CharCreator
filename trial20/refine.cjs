'use strict'
const {trace,separation}=require('./outline.cjs')
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v))
const inside=(b,x,y)=>b&&x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3]
// A change is always a subset of the source image, apart from documented
// inherited repairs. The identity guard is independent of the contour fit.
function refine({src,front,back,inferred,w,h,g,parts={},reliable=true}) {
  const N=w*h
  if(![w,h].every(Number.isSafeInteger)||w<1||h<1||w>6000||h>6000||N>16000000||
    ![src,front,back].every(a=>a?.length===4*N)||inferred?.length!==N)
    throw Error('Expected source-sized RGBA layers and the inferred mask')
  const {x:X,y:Y,chin:C,f:F,hair,beard,broad}=g
  if(![X,Y,C,F].every(Number.isFinite)||F<12||F>Math.min(w,1200)||X<0||X>=w||Y<0||C<=Y||C>=h)
    throw Error('Invalid registration')
  const fg=Buffer.from(front),bg=Buffer.from(back),edits=Buffer.alloc(N)
  const report={removed:0,restored:0,estimated:0,protected:0,protectedLoss:0,
    reasons:[],effects:{},review:false}
  const result={front:fg,back:bg,edits,report}
  const caution=s=>{report.review=true;if(!report.reasons.includes(s))report.reasons.push(s)}
  if(!reliable){caution('Uncertain registration. Original retained.');return result}
  const guard=Buffer.alloc(N),tags=new Map()
  const old=i=>front[i*4+3]||back[i*4+3]
  const at=(d,v)=>{
    const x=Math.round(X+d*F),y=Math.round(C+v*F)
    return x>=0&&x<w&&y>=0&&y<h?y*w+x:-1
  }
  const line=trace(src,w,h,g)
  const rounded=broad&&beard&&beard[4]<.36&&parts.face?.[3]>C+.15*F&&
    parts.chin?.[1]>C+.08*F&&parts.chin?.[3]>parts.face[3]
  const tail=beard||parts.beard?.[4]>.39&&parts.beard[3]>C+.09*F
  const sideHair=hair&&hair[3]>C-.26*F
  const pale=j=>src[j+3]>180&&src[j+1]>136&&src[j]-src[j+2]<57&&Math.abs(src[j+1]-src[j+2])<36
  const whiskers=parts.beard?.[4]>.38&&[-.15,.17,.45,.75].every(v=>
    [-.12,0,.12].filter(d=>pale(4*at(d,v))&&old(at(d,v))).length>=2)
  const arc=!broad&&!tail&&!whiskers&&line.center>.84&&line.support>.79&&
    (C-Y)/F>.52&&!g.narrow
  report.outline={support:line.support,center:line.center,used:!!arc}
  // Establish a dominant cool-coloured hair palette from the sides of
  // the head only. Reject the test if both sides do not support it.
  function cool(side) {
    let count=0,yes=0
    for(let d=.61;d<1.6;d+=.025)for(let v=-.95;v<-.3;v+=.025){
      const x=Math.round(X+side*d*F),y=Math.round(C+v*F),i=y*w+x,j=4*i
      if(x<0||x>=w||y<0||!old(i)||!inside(hair,x,y))continue
      count++
      if(src[j+1]-src[j]>16&&src[j+2]-src[j]>9)yes++
    }
    return count>180&&yes/count>.68
  }
  const dyed=sideHair&&hair[3]>C+.55*F&&cool(-1)&&cool(1)
  const crop={left:clamp(Math.floor(X-3.6*F),0,w),right:clamp(Math.ceil(X+3.6*F),0,w),
    top:Math.max(0,Math.floor(C-.62*F)),bottom:Math.min(h,Math.ceil(C+Math.max(3.2*F,(hair?.[3]||0)-C)))}
  const lateral=g.hat?.[3]>C-.36*F
  const avoid=['weapon','sword','club','hand','arm'].map(t=>parts[t]).filter(b=>b&&b[4]>.32)
  function change(i,add,reason,rear=false){
    const j=i*4
    if(!!old(i)===add||edits[i])return
    if(add){
      if(src[j+3]<100||avoid.some(b=>inside(b,i%w,i/w|0)))return
      ;(rear?bg:fg).set(src.subarray(j,j+4),j)
      edits[i]=2;report.restored++
    }else{
      fg.fill(0,j,j+4);bg.fill(0,j,j+4)
      edits[i]=1;report.removed++
    }
    if(add)tags.set(i,reason)
    report.effects[reason]=(report.effects[reason]||0)+1
  }
  // With a long light beard the edge of the shirt can share its colour.
  // Find the separating dark line growing out from the central tuft.
  const beardRows=new Map()
  if(whiskers)for(let y=Math.round(C+.12*F);y<Math.min(h,C+3*F);y++){
    const sides=[]
    for(const sign of [-1,1]){
      let dark=0,last=0
      for(let d=0;d<.53*F;d++){
        const i=y*w+Math.round(X)+sign*d
        if(pale(i*4)){last=d;dark=0}else if(++dark>=Math.max(2,.012*F))break
      }
      sides.push(last+1)
    }
    if(Math.min(...sides)>F*.035)beardRows.set(y,sides)
  }
  // Median-filter the two borders independently so a single thin crease
  // in the shirt cannot attach an entire row to the beard.
  const typical=new Map()
  for(const [y] of beardRows){
    const sample=[]
    for(let i=y-9;i<=y+9;i++)if(beardRows.has(i))sample.push(beardRows.get(i))
    typical.set(y,[0,1].map(side=>sample.map(t=>t[side]).sort((a,b)=>a-b)[sample.length>>1]))
  }
  // Estimate the width of the exposed neck just under the face. Stop at
  // the first non-skin boundary, before the hair and earrings.
  const neck=[-1,1].map(sign=>{
    const rows=[]
    for(let v=.025;v<=.095;v+=.01){
      let d=0
      for(;d<.48;d+=.005){
        const j=4*at(d*sign,v)
        if(src[j+3]<120||src[j]-src[j+1]<24||src[j+1]-src[j+2]<6)break
      }
      rows.push(d)
    }
    return rows.sort((a,b)=>a-b)[rows.length>>1]
  })
  const pinkLocks=sideHair&&[-1,1].every(sign=>{
    let yes=0,total=0
    for(let d=.54;d<.82;d+=.01)for(let v=-.36;v<-.08;v+=.01){
      const i=at(d*sign,v),j=i*4
      if(!old(i))continue
      total++
      if(src[j+2]>src[j+1]&&src[j]-src[j+1]>21)yes++
    }
    return total>80&&yes/total>.36
  })
  const lowHat=lateral&&(C-Y)/F<.55&&!sideHair
  const neckStop=sideHair?neck.map(n=>clamp(n,.29,.37)):[.73,.73]
  const wide=arc&&(C-Y)/F<.94&&!sideHair&&!lateral
  for(let y=crop.top;y<crop.bottom;y++)for(let x=crop.left;x<crop.right;x++){
    const i=y*w+x,j=i*4,d=Math.abs(x-X)/F,v=(y-C)/F
    if(!old(i)&&!src[j+3])continue
    const shield=inferred[i]||v<-.14&&d<.29||v<-.085&&Math.abs(y-Y)<.2*F&&d<.51||
      (parts.mouth?.[4]>.3&&inside(parts.mouth,x,y)&&v<-.075)||
      broad&&v<.023&&d<Math.min(.63,broad*.405+.015)
    if(shield){guard[i]=1;if(old(i))report.protected++;continue}
    const r=src[j],green=src[j+1],b=src[j+2]
    if(whiskers){
      const edges=typical.get(y)
      if(edges&&v>.16&&d*F>Math.min(edges[+(x>X)]+.5,F*(.35-.089*Math.min(2.4,v))))change(i,false,'beard edge')
      continue
    }
    if(rounded){
      // A low chin below a stubbled face can extend beyond the saved guide.
      // Continue only to the turning point of the cheek and within skin.
      const ry=clamp((beard[3]-C)/F*.84,.28,.47)
      const width=clamp(broad*.525,.54,.67)
      const half=width*Math.sqrt(Math.max(0,1-((v+.04)/(v>-.04?ry+.04:.66))**2))
      if(v>-.6&&v<ry&&d>.30){
        if(d>Math.max(.502,half-.02)&&v<-.06)change(i,false,'shoulder')
        else if(d<half&&v>-.34&&r-green>15&&green>=b)change(i,true,'cheek')
      }
      continue
    }
    if(dyed&&d>.47&&v>.015&&inside(hair,x,y)&&r>green+15&&r>b+4){
      change(i,false,'sleeve')
      continue
    }
    if(!tail&&sideHair&&!broad&&v>-.12&&d<.6&&g.hat&&
      (C-Y)/F<.5&&parts.scarf?.[4]>.58&&r>127&&r-b<61&&green-b<28){
      change(i,false,'scarf')
      continue
    }
    if(lowHat&&v>-.24&&v<.05&&d<.49){
      // A low brim can suppress the centre line. Check for coloured trim
      // along the lower boundary, preserving the shaded cheek.
      if(b-green>5||green-b>30||v>-.004-.45*d*d)change(i,false,'robe trim')
      continue
    }
    if(pinkLocks&&v>-.086&&d>.49&&d<1.38&&green-b>5&&r-green>12){
      change(i,false,'cape')
      continue
    }
    if(arc){
      const gap=separation(line,x-X,y)
      const width=neckStop[+(x>X)]
      const end=sideHair?width+.03:width
      const angular=(C-Y)/F>1.10&&!g.long&&!sideHair
      if(angular&&v>-.44&&v<.04&&d>.105&&d<.435){
        const guess=(.15-.34*v)*F,sign=Math.sign(x-X)
        let cost=Infinity,end=0
        for(let t=Math.round(guess-.082*F);t<=guess+.082*F;t++){
          const p=Math.round(X+sign*t),a=(y*w+p)*4
          if(p<0||p>=w)continue
          const ink=src[a+1]+4*Math.abs(t-guess)
          if(ink<cost){end=t;cost=ink}
        }
        if(cost<103&&d*F>end+1){
          change(i,false,'collar')
          continue
        }
      }
      const flesh=r-green>51&&green-b>16
      const protect=wide&&v<-.08&&d<.66&&flesh
      const shoulder=wide&&v<-.32&&d>.52&&line.radius[line.n]>.485*F
      const cap=sideHair&&d>.288&&!(r-green>19&&green-b>5&&green-b<r-green)&&v>-.24
      const thick=wide&&line.radius[line.n]>.485*F
      if(!sideHair&&v>-.105&&d<.52&&green-b>52&&r-green<65&&gap>-.028*F){
        change(i,false,'scarf')
      }else if(thick&&d<.55&&v>-.20&&v<.04&&flesh&&r>119&&gap<.13*F&&!old(i)){
        change(i,true,'lower cheek')
      }else if(gap>1.1&&d<end&&v>-.44&&v<.19&&!protect&&!shoulder&&!cap){
        change(i,false,'jaw edge')
      }else if(gap<.6&&gap>-.16*F&&d<Math.min(.52,end)&&v>-.26&&v<.045&&
        r>green+22&&green>b+8&&r-green>green-b&&!old(i)){
        change(i,true,'jaw edge')
      }
    }
    // Restore only connected strands matching the pixels above. Reject
    // warm collars and skin. Never extrapolate a strand through an object.
    if(sideHair&&d>.32&&v>-.12&&v<.32&&inside(hair,x,y)&&!old(i)&&
      (r<71&&b>=r||dyed&&green>r+18&&b>r+9)){
      let ok=false
      for(let t=1;t<=Math.min(y,.19*F);t++){
        const k=i-t*w,a=4*k
        if(src[a+3]<128||Math.abs(r-src[a])+Math.abs(green-src[a+1])+Math.abs(b-src[a+2])>86||
           src[a]>src[a+2]+13||edits[k]===1)break
        if(old(k)){ok=true;break}
      }
      if(ok)change(i,true,'strand',v>.12)
    }
  }
  // Do not keep flecks disconnected by a trim. New islands are rolled
  // back. Large disconnected locks are retained for manual inspection.
  const seen=new Uint8Array(N),queue=new Int32Array(N)
  const visible=i=>fg[i*4+3]||bg[i*4+3]
  for(let start=0;start<N;start++){
    if(seen[start]||!visible(start))continue
    let size=1,added=0,touched=false,locked=false
    queue[0]=start;seen[start]=1
    for(let t=0;t<size;t++){
      const i=queue[t]
      if(edits[i]===2)added++
      if(guard[i]||inferred[i]||(i/w|0)<crop.top)locked=true
      for(const j of [i-1,i+1,i-w,i+w]){
        if(j<0||j>=N||Math.abs(j%w-i%w)>1)continue
        if(edits[j]===1)touched=true
        if(!seen[j]&&visible(j)){queue[size++]=j;seen[j]=1}
      }
    }
    if(!locked&&(added===size||touched&&size<.018*F*F)){
      for(let t=0;t<size;t++){
        const i=queue[t]
        if(edits[i]===2){
          fg.fill(0,4*i,4*i+4);bg.fill(0,4*i,4*i+4);edits[i]=0;report.restored--;report.effects[tags.get(i)]--
        }else change(i,false,'loose edge')
      }
    }
  }
  for(let i=0;i<N;i++)if(guard[i]&&edits[i])report.protectedLoss++
  if(report.protectedLoss)throw Error('Protected material changed')
  if(report.removed||report.restored)caution('Check the new outline against the source.')
  if(!arc&&!whiskers&&!rounded)caution('The jaw line needs manual inspection.')
  if(tail||whiskers)caution('Inspect the facial hair and collar separately.')
  return result
}
module.exports={refine}
