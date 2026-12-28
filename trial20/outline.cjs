'use strict'
// Follow the line on the original drawing in polar coordinates. Each row of
// the search is an angle, each column is a possible distance from the pivot.
function trace(src,w,h,g) {
  const {x,chin,f}=g
  const cy=chin-.43*f, n=Math.ceil(.73*f), lo=Math.floor(.15*f)
  const hi=Math.ceil(.68*f), stride=hi+1, step=1.62/n
  const strength=new Float32Array(stride*(2*n+1))
  const previous=new Int16Array(strength.length)
  let a=new Float64Array(stride),b=new Float64Array(stride)
  a.fill(-Infinity)
  const px=(u,v)=>4*(Math.round(v)*w+Math.round(u))
  function light(u,v){
    if(u<0||u>w-1||v<0||v>h-1)return 230
    const j=px(u,v)
    return src[j+3]<64?230:(src[j]+2*src[j+1]+src[j+2])/4
  }
  const span=Math.max(2,.018*f)
  for(let t=-n;t<=n;t++){
    const dx=Math.sin(t*step),dy=Math.cos(t*step)
    const p=(n+t)*stride
    b.fill(-Infinity)
    const d=Math.abs(t)/n
    const nominal=.43+.045*d
    for(let r=lo;r<=hi;r++){
      const deviation=Math.abs(r/f-nominal)
      if(deviation>.099+.26*d)continue
      const u=x+r*dx,v=cy+r*dy
      const ink=light(u,v),inside=light(u-span*dx,v-span*dy)
      const outside=light(u+span*dx,v+span*dy)
      const edge=Math.max(0,inside-ink)*.75+Math.max(0,outside-ink)*.25
      strength[p+r]=edge
      const reward=Math.min(edge,135)-deviation*(295-205*d)-.065*ink
      if(t===-n){b[r]=reward;continue}
      for(let j=Math.max(lo,r-4);j<=Math.min(hi,r+4);j++){
        const score=a[j]+reward-7*Math.abs(j-r)-2*(j-r)**2
        if(score>b[r]){b[r]=score;previous[p+r]=j}
      }
    }
    const tmp=a;a=b;b=tmp
  }
  let r=a.indexOf(Math.max(...a))
  const radius=new Float32Array(2*n+1)
  let strong=0,center=0,count=0
  for(let t=n;t>=-n;t--){
    const j=(n+t)*stride+r
    radius[n+t]=r
    if(strength[j]>32){
      strong++
      if(Math.abs(t)<.36*n)center++
    }
    if(Math.abs(t)<.36*n)count++
    r=previous[j]
  }
  return {radius,n,step,cy,center:center/count,support:strong/radius.length}
}
function separation(line,x,y){
  const u=Math.atan2(x,y-line.cy)/line.step+line.n
  if(u<0||u>2*line.n)return -Infinity
  const i=Math.floor(u),t=u-i
  return Math.hypot(x,y-line.cy)-((1-t)*line.radius[i]+t*line.radius[Math.min(i+1,2*line.n)])
}
module.exports={trace,separation}
