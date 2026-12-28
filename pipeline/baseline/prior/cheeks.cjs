// Sampling test independent of the contour tracer. The width is based only on
// the measured throat span and head transform. Test each side on the head layer
// before compositing. A big body behind a hole must not make it pass.
function inspect(r,out){
 if(!r.bridge)return {tested:false,missing:null}
 const {m,cap}=out,s=m.pose.scale,d=r.bridge.width*s,c=m.pose.y+(r.bridge.chin-m.pose.neck)*s
 const reach=Math.min(.62,.397*r.bridge.ratio)*d
 const x0=Math.floor(m.x0-reach)-2,y0=Math.floor(c-.26*d)-2
 const w=Math.ceil(2*reach)+5,h=Math.ceil(d*.29)+5
 const a=cap.getContext('2d').getImageData(x0,y0,w,h).data
 let left=0,right=0,n=0
 for(let y=0;y<h;y++){
   let depth=(y+y0-c)/d
   if(depth<-.245||depth>.014)continue
   const radius=reach*(depth<-.13?.93:1)
   for(let x=0;x<w;x++){
     let dx=x+x0-m.x0
     if(Math.abs(dx)>radius)continue
     n++
     if(a[(y*w+x)*4+3]<216){if(dx<0)left++;else right++}
   }
 }
 if(!n)throw Error('Missing samples')
 return {tested:true,n,left,right,missing:left+right,retained:+(1-(left+right)/n).toFixed(4)}
}
module.exports=inspect
