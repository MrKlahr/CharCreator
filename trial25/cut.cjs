'use strict'
const {W,H,N,texture}=require('./vision.cjs')
const {builds,bodyVotes,probability}=require('./learn.cjs')

function lowerBody(b){
  const taper=b.count6/Math.max(1,b.count4)
  const single=b.runs6<1.6&&b.runs7<1.65
  const curl=b.legShift>W*.068||b.asym7>W*.105
  const flare=b.width7>1.3*b.width6||b.width8>1.4*b.width6
  if(b.end<H-1&&b.asym7>W*.105&&b.center7>17&&b.legShift>W*.04)return 'Asymmetric lower sweep'
  if(single&&taper<.78&&(curl||flare))return 'Tapering or curling lower body'
  if(b.legShift>W*.12&&b.center7<20)return 'Off-center lower body'
  if(b.end<H-4&&b.width7>W*.38&&b.gap7<6&&b.count6<b.count4*.6)
    return 'Single lower silhouette'
  return null
}
function choose(b,scores){
  const [standard,broad,compact,special,fur]=scores
  const notes=[]
  const lower=lowerBody(b)
  if(lower)notes.push(lower)
  if(b.level<.05*b.height&&b.signal<3.6)notes.push('Weak face location')
  if(fur>=.32)notes.push('Possible fur or plumage')
  const largeEyes=b.offset<11&&b.signal>5&&b.span/b.height>.07&&
    b.level/b.height>.2&&b.level/b.height<.34&&b.scale<4.6
  const rank=[standard,broad,compact].sort((a,b)=>b-a)
  const shape=largeEyes&&special<.49&&broad<.2
  if(!shape){
    if(special>=.28)notes.push('Check anatomy')
    else if(rank[0]<.44||rank[0]-rank[1]<.14)notes.push('Ambiguous build')
  }
  const pick=shape?'compact':builds[scores.indexOf(rank[0])]
  const body=notes.length?'hold':pick
  const look=notes.length?null:{build:body==='broad'?'stocky':'average',short:body==='compact'}
  return {body,look,notes,votes:scores.map(x=>Math.round(x*1000)/1000)}
}

function smooth(data,prior,limit){
  const horiz=new Float32Array(limit),vert=new Float32Array(limit)
  const weight=(i,j)=>{
    if(data[j*4+3]<32)return 0
    let dist=0
    for(let k=0;k<3;k++)dist+=(data[i*4+k]-data[j*4+k])**2
    return 1/(1+dist/2000)
  }
  for(let i=0;i<limit;i++)if(data[i*4+3]>=32){
    if(i%W)horiz[i]=weight(i,i-1)
    if(i>=W)vert[i]=weight(i,i-W)
  }
  let a=prior.slice(),b=new Float32Array(N)
  for(let j=0;j<10;j++){
    for(let i=0;i<limit;i++){
      if(data[i*4+3]<32)continue
      const l=horiz[i],r=horiz[i+1]||0,u=vert[i],d=vert[i+W]||0
      b[i]=(.36*prior[i]+l*(a[i-1]||0)+r*(a[i+1]||0)+u*(a[i-W]||0)+d*(a[i+W]||0))/(.36+l+r+u+d)
    }
    const tmp=a;a=b;b=tmp
  }
  return a
}
function segments(q,model){
  const pixel=texture(q),prior=new Float32Array(N)
  const limit=Math.min(H,q.top+195)*W
  for(let i=q.top*W;i<limit;i++){
    if(q.data[4*i+3]<32)continue
    prior[i]=probability(model,pixel(i%W,Math.floor(i/W)))
  }
  return smooth(q.data,prior,limit)
}

function separate(q,prob,fur){
  const {eye}=q,mask=new Uint8Array(N),seen=new Uint8Array(N)
  if(fur>=.32||(fur>=.21&&q.body?.signal<4))return {mask,reason:'Fur check'}
  const first=new Uint32Array(4096)
  const tone=i=>((q.data[4*i]>>4)<<8)+((q.data[4*i+1]>>4)<<4)+(q.data[4*i+2]>>4)
  for(let i=0;i<N;i++)if(prob[i]>.6&&Math.floor(i/W)<eye.y+.85*eye.d)first[tone(i)]++
  function supported(i){
    const y=Math.floor(i/W),u=Math.abs(i%W-eye.x)/eye.d
    if(y>eye.y+eye.d*1.1&&u>1.25){
      // A fringe below the jaw must share colour with a strong root.
      return first[tone(i)]>=3&&prob[i]>.54
    }
    return prob[i]>=.44
  }
  let size=0
  for(let i=0;i<N;i++){
    if(seen[i]||prob[i]<.7||!supported(i))continue
    const queue=[i]
    let high=0,root=0,close=0
    seen[i]=1
    for(let j=0;j<queue.length;j++){
      const n=queue[j]
      if(prob[n]>.75)high++
      if(prob[n]>.63&&Math.abs(n%W-eye.x)<eye.d*2.6&&Math.floor(n/W)<eye.y+.63*eye.d)root++
      // Isolated plumes, weapon tips and tall crowns may be textured
      // but never reach a plausible hairline or temple.
      const distance=Math.abs(n%W-eye.x)/eye.d
      const level=(Math.floor(n/W)-eye.y)/eye.d
      if(prob[n]>.54&&distance<1.85&&level>-1.55&&level<.52)close++
      for(const p of [n-W,n+W,n-1,n+1]){
        if(p<0||p>=N||seen[p]||Math.abs(n%W-p%W)>1||!supported(p))continue
        queue.push(p);seen[p]=1
      }
    }
    if(queue.length<75||high<14||root<20||close<8)continue
    for(const n of queue)mask[n]=1
    size+=queue.length
  }
  return {mask,reason:size?null:'No reliable hair region'}
}

// Decide a whole pixel at a time. Use nearby colours to refine a 4x4
// boundary and retain the original alpha at the hairline.
function layers(q,mask){
  const rest=Buffer.from(q.rgba),hair=Buffer.alloc(rest.length)
  let pixels=0
  for(let n=0;n<rest.length;n+=4){
    if(!rest[n+3])continue
    const x=(n>>2)%1024,y=Math.floor(n/4096),cx=x>>2,cy=y>>2,i=cy*W+cx
    if(!mask[i]&&!mask[i-1]&&!mask[i+1]&&!mask[i-W]&&!mask[i+W])continue
    let vote=0
    for(let j=Math.max(0,cy-1);j<=Math.min(H-1,cy+1);j++)
      for(let k=Math.max(0,cx-1);k<=Math.min(W-1,cx+1);k++){
        const p=j*W+k
        if(q.data[p*4+3]<32)continue
        const dx=x-4*k-1.5,dy=y-4*j-1.5
        let distance=0
        for(let c=0;c<3;c++)distance+=(rest[n+c]-q.data[4*p+c])**2
        vote+=(mask[p]?1:-1)/((4+dx*dx+dy*dy)*(500+distance))
      }
    if(vote>0){rest.copy(hair,n,n,n+4);rest.fill(0,n,n+4);pixels++}
  }
  return {hair,rest,pixels}
}
function infer(q,model){
  const votes=bodyVotes(model.body,q.body)
  const decision=choose(q.body,votes)
  const cut=separate(q,segments(q,model.hair),votes[4])
  return {...decision,reason:cut.reason,...layers(q,cut.mask),approved:false}
}
module.exports={lowerBody,choose,segments,separate,layers,infer}
