'use strict'
// Blend only the colour of the body under the jaw. Never move a pin or change alpha.
function blend({head,body,w,h,x0,chin,width,skin}) {
  if(head.length!==4*w*h || body.length!==4*w*h)throw Error('Mismatched join grids')
  const result={painted:0,support:0,shift:[0,0,0]}
  if(![x0,chin,width].every(Number.isFinite)||width<18||!skin||
    skin.length!==3||!Array.from(skin).every(Number.isFinite))return result
  const idx=(x,y)=>(y*w+x)*4
  const near=(a,j,c,t)=>Math.abs(a[j]-c[0])+Math.abs(a[j+1]-c[1])+Math.abs(a[j+2]-c[2])<t
  const med=s=>[0,1,2].map(ch=>s.map(p=>p[ch]).sort((a,b)=>a-b)[s.length>>1])
  const cheek=[],neck=[]
  const x1=Math.max(0,Math.floor(x0-width*.37)),x2=Math.min(w-1,Math.ceil(x0+width*.37))
  for(let y=Math.max(0,Math.ceil(chin-width*.25));y<=Math.min(h-1,Math.floor(chin+width*.28));y++){
    const v=(y-chin)/width
    for(let x=x1;x<=x2;x++){
      const d=Math.abs(x-x0)/width,k=idx(x,y)
      if(v<-.072 && d>.125 && d<.31 && head[k+3]>235 && near(head,k,skin,86))
        cheek.push([head[k],head[k+1],head[k+2]])
      if(v>.01 && d<.21 && body[k+3]>240 && near(body,k,skin,115) && head[k+3]<160)
        neck.push([body[k],body[k+1],body[k+2]])
    }
  }
  result.support=Math.min(cheek.length,neck.length)
  if(result.support<Math.max(14,.008*width*width))return result
  const target=med(cheek),base=med(neck)
  const diff=base.map((v,i)=>target[i]-v)
  if(diff.reduce((n,x)=>n+Math.abs(x),0)>106)return result
  result.shift=diff.map(x=>Math.max(-12,Math.min(12,.47*x)))
  if(result.shift.every(x=>Math.abs(x)<1))return result
  for(let y=Math.max(0,Math.ceil(chin));y<=Math.min(h-1,Math.ceil(chin+.405*width));y++){
    for(let x=x1;x<=x2;x++){
      const v=(y-chin)/width,d=Math.abs(x-x0)/width,k=idx(x,y)
      if(head[k+3]>247||body[k+3]<226||!near(body,k,base,73)||!near(body,k,skin,120))continue
      const t=Math.max(0,1-(v/.405)**2)**2*Math.max(0,1-(d/.37)**2)**2
      let touched=false
      for(let c=0;c<3;c++){
        const z=body[k+c],p=Math.min(255,Math.max(0,Math.round(z+result.shift[c]*t)))
        if(p!==z){body[k+c]=p;touched=true}
      }
      if(touched)result.painted++
    }
  }
  return result
}
function transition({m,cap,body},r){
  const w=cap.width,h=cap.height,g=body.canvas.getContext('2d')
  const head=cap.getContext('2d').getImageData(0,0,w,h).data
  const img=g.getImageData(0,0,w,h)
  const chin=m.bridge?.chin??m.pose.y+(r.mat.seat-m.pose.neck)*m.pose.scale
  const width=m.bridge?.diameter??r.mat.scale*r.ref.px*m.pose.scale
  const change=blend({head,body:img.data,w,h,x0:m.x0,chin,width,skin:r.ref.skin})
  if(change.painted)g.putImageData(img,0,0)
  return change
}
module.exports={blend,transition}
