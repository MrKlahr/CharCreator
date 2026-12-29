'use strict'
const {W,H,polygon}=require('./measure.cjs')
const {predict,generator,train}=require('./forest.cjs')
const N=W*H

// Local contrast, position, palette and existing cutter geometry all vote.
// Histograms are specific to this source. Nothing persists between portraits.
function features({data,eye,top,rows,baseline}) {
  const tones=new Uint16Array(N),light=new Float32Array(N)
  const hist=Array.from({length:6},()=>new Uint32Array(4096))
  for(let i=0;i<N;i++){
    const [r,g,b,a]=[data[4*i],data[4*i+1],data[4*i+2],data[4*i+3]]
    if(a<32)continue
    light[i]=.25*r+.6*g+.15*b
    const t=tones[i]=(r>>4)*256+(g>>4)*16+(b>>4)
    const x=Math.abs((i%W-eye.x)/eye.d),y=(Math.floor(i/W)-eye.y)/eye.d
    hist[0][t]++
    if(y<-.6)hist[1][t]++
    if(x<.65&&y>-.5&&y<1)hist[2][t]++
    if(x>.96&&x<1.6&&y>-.6&&y<1)hist[3][t]++
    if(y>2)hist[4][t]++
    if(y<1.3)hist[5][t]++
  }
  return function pixel(x,y) {
    const i=y*W+x,r=data[4*i],g=data[4*i+1],b=data[4*i+2]
    const u=Math.abs((x-eye.x)/eye.d),v=(y-eye.y)/eye.d
    const row=rows[y],edge=Math.min(x-row.left,row.right-x)
    const tone=tones[i],count=hist[0][tone]
    const out=[Math.abs(x-W/2),y-top,u,v,u*u+v*v,edge,row.width,edge/(row.width||1),
      Math.abs(x-W/2)/(y-top+20),
      light[i],r,g,b,r-g,g-b,r-b,Math.max(r,g,b)-Math.min(r,g,b),
      count,...hist.slice(1).map(h=>h[tone]/count),+baseline(x,y)]
    for(const step of [2,6]){
      let n=0,s=0,ss=0,sr=0,sb=0
      for(let j=y-step;j<=y+step;j+=step)for(let k=x-step;k<=x+step;k+=step){
        const p=j*W+k
        if(k<0||j<0||k>=W||j>=H||data[p*4+3]<32)continue
        n++
        s+=light[p];ss+=light[p]**2
        sr+=data[p*4]-data[p*4+1];sb+=data[p*4+1]-data[p*4+2]
      }
      out.push(n,s/n,ss/n-(s/n)**2,sr/n,sb/n)
    }
    return out
  }
}

function sample(q,polygons,seed){
  const rand=generator(seed),pixel=features(q),result=[]
  const label=(x,y)=>polygons.some(p=>polygon(p,x,y))
  for(let y=q.top;y<Math.min(q.top+190,H);y++)for(let x=0;x<W;x++){
    if(q.data[4*(y*W+x)+3]<64||rand()>.033)continue
    const hair=label(x,y)
    // The development traces are approximate. Skip their uncertain border.
    if([[-3,0],[3,0],[0,-3],[0,3]].some(([u,v])=>label(x+u,y+v)!==hair))continue
    result.push({x:pixel(x,y),y:+hair})
  }
  return result
}
function trainHair(rows){
  return train(rows,2,{trees:36,depth:13,tries:18,leaf:8,seed:2402,rate:.38})
}

// Diffuse evidence along similar colours without crossing transparent gaps.
function smooth({data},prior){
  const h=new Float32Array(N),v=new Float32Array(N)
  function weight(i,j) {
    if(data[4*i+3]<32||data[4*j+3]<32)return 0
    let dist=0
    for(let k=0;k<3;k++)dist+=(data[4*i+k]-data[4*j+k])**2
    return 1/(1+dist/3300)
  }
  for(let i=0;i<N;i++){
    if(i%W)h[i]=weight(i,i-1)
    if(i>=W)v[i]=weight(i,i-W)
  }
  let a=prior.slice(),b=new Float32Array(N)
  for(let k=0;k<16;k++){
    for(let i=0;i<N;i++){
      if(data[4*i+3]<32)continue
      const l=h[i],r=h[i+1]||0,t=v[i],d=v[i+W]||0
      b[i]=(.21*prior[i]+l*(a[i-1]||0)+r*(a[i+1]||0)+t*(a[i-W]||0)+d*(a[i+W]||0))/(.21+l+r+t+d)
    }
    ;[a,b]=[b,a]
  }
  return a
}

function segment(q,model){
  const pixel=features(q),prior=new Float32Array(N)
  for(let y=q.top;y<Math.min(q.top+205,H);y++)for(let x=0;x<W;x++){
    const i=y*W+x
    if(q.data[i*4+3]>=32)prior[i]=predict(model,pixel(x,y),2)[1]
  }
  const scores=smooth(q,prior),mask=new Uint8Array(N),seen=new Uint8Array(N)
  let pixels=0,peak=0
  for(let i=0;i<N;i++){
    if(seen[i]||scores[i]<.55)continue
    const queue=[i]
    seen[i]=1
    let strong=0,near=0
    for(let k=0;k<queue.length;k++){
      const n=queue[k]
      if(scores[n]>.57)strong++
      if(Math.abs(n%W-q.eye.x)<=2.8*q.eye.d&&Math.floor(n/W)<=q.eye.y+.68*q.eye.d)near++
      for(const j of [n-1,n+1,n-W,n+W]){
        if(seen[j]||!(scores[j]>=.41)||Math.abs(n%W-j%W)>1)continue
        queue.push(j);seen[j]=1
      }
    }
    if(strong<6||queue.length<110||near<10)continue
    for(const j of queue){
      peak=Math.max(peak,scores[j])
      mask[j]=1
    }
    pixels+=queue.length
  }
  return {mask,pixels,peak}
}

// Map to the source grid using nearby colours, then partition whole RGBA
// tuples. Never invent backing skin or discard partly transparent strands.
function partition(q,mask){
  const rest=Buffer.from(q.rgba),hair=Buffer.alloc(rest.length)
  let pixels=0
  for(let i=0;i<rest.length;i+=4){
    if(!rest[i+3])continue
    const x=((i/4%1024)+.5)*W/1024-.5,y=(Math.floor(i/4096)+.5)*H/1536-.5
    const cx=Math.round(x),cy=Math.round(y),p=cy*W+cx
    if(!mask[p]&&!mask[p-1]&&!mask[p+1]&&!mask[p-W]&&!mask[p+W])continue
    let vote=0
    for(let r=Math.max(0,cy-1);r<=Math.min(H-1,cy+1);r++){
      for(let c=Math.max(0,cx-1);c<=Math.min(W-1,cx+1);c++){
        const j=r*W+c
        if(q.data[4*j+3]<32)continue
        let delta=0
        for(let k=0;k<3;k++)delta+=(q.data[4*j+k]-rest[i+k])**2
        vote+=(mask[j]?1:-1)/((.28+(r-y)**2+(c-x)**2)*(500+delta))
      }
    }
    if(vote<=0)continue
    rest.copy(hair,i,i,i+4)
    rest.fill(0,i,i+4)
    pixels++
  }
  return {hair,rest,pixels}
}
module.exports={sample,trainHair,segment,partition}
