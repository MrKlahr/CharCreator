'use strict'
// Fill one reviewed boundary in the original coordinate system.
// Keep the exact RGBA of every included source pixel. Never paint across a hole.
function trace({w,h,data},path) {
  if (!Array.isArray(path) || path.length<3 || path.length>512 ||
      path.some(p=>!Array.isArray(p)||p.length!==2||
        p.some((v,i)=>!Number.isFinite(v)||v<0||v>(i?h:w))) ||
      data.length!==w*h*4) throw Error('Invalid outline')
  const rgba=Buffer.alloc(data.length)
  for(let y=0;y<h;y++){
    const scan=y+.5,xs=[]
    for(let i=0;i<path.length;i++){
      const [x0,y0]=path[i], [x1,y1]=path[(i+1)%path.length]
      if((y0>scan)===(y1>scan)) continue
      xs.push(Math.ceil(x0+(scan-y0)*(x1-x0)/(y1-y0)-.5))
    }
    xs.sort((a,b)=>a-b)
    for(let j=0;j<xs.length;j+=2){
      const start=(y*w+xs[j])*4,end=(y*w+xs[j+1])*4
      rgba.set(data.subarray(start,end),start)
    }
  }
  return rgba
}
module.exports={trace}
