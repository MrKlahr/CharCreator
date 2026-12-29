'use strict'
const {analyze}=require('../creator/tools/portrait-cutter/lib/detect.cjs')
const {support}=require('./signal.cjs')

// A weak pair on a hat can dominate the original search. Move the search
// below it at several scales. The output is advice, never a replacement cut.
function recheck(pic,votes) {
  const {w,h,data}=pic
  const [a,b]=votes[0].eyes
  const d=Math.hypot(a[0]-b[0],a[1]-b[1])
  const cx=(a[0]+b[0])/2, cy=(a[1]+b[1])/2
  if(support(pic,[a,b])>=.5) return null
  const candidates=votes.slice(1).map(v=>v.eyes)
  const top=Math.max(0,Math.floor(cy+.48*d))
  for (const factor of [4,5.5,7.5,10]){
    const width=Math.min(w,Math.ceil(d*factor)), height=Math.min(h-top,Math.round(width*1.6))
    if(height<width || width<64)continue
    const left=Math.max(0,Math.min(w-width,Math.round(cx-width/2)))
    const slice=Buffer.alloc(width*height*4)
    for (let y=0;y<height;y++){
      const i=((top+y)*w+left)*4
      data.copy(slice,y*width*4,i,i+4*width)
    }
    const result=analyze({width,height,data:slice})
    if(result)candidates.push(result.eyes.map(([x,y])=>[x+left,y+top]))
  }
  const eligible=candidates.filter(([l,r])=>{
    const span=r[0]-l[0],x=(l[0]+r[0])/2,y=(l[1]+r[1])/2
    return span>.78*d && span<2.1*d && Math.abs(x-cx)<.65*d &&
      y>cy+.6*d && y<cy+3*d && y<.38*h && Math.abs(l[1]-r[1])<.15*span
  }).map(eyes=>({eyes,signal:support(pic,eyes)})).filter(c=>c.signal>=.56)
  return eligible.sort((p,q)=>q.signal-p.signal)[0]??null
}
module.exports={recheck}
