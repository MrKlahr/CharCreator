const Volumes=require('./volume.cjs')
// The same renderer runs in the batch test, the contact sheet and the offline viewer.
const Studio=(()=>{
 const W=864,H=1280,G=1248
 function shade(proj,head,m,r){
   const grid=proj.canvas.getContext('2d'),src=head.getContext('2d')
   const h=Math.min(H,Math.ceil(m.pose.y+.52*(G-m.pose.y)))
   const a=src.getImageData(0,0,W,h).data,img=grid.getImageData(0,0,W,h),b=img.data
   const stride=W+1,sum=new Float64Array(stride*(h+1))
   let last=0
   for(let y=0;y<h;y++){
     let s=0
     for(let x=0;x<W;x++){
       const i=y*W+x,j=y*stride+x+1,alpha=a[i*4+3]
       if(alpha>10)last=y
       s+=alpha/255;sum[j+stride]=s+sum[j]
     }
   }
   function sample(x,y,radius){
     const x1=Math.max(0,x-radius),y1=Math.max(0,y-radius)*stride,x2=Math.min(W,x+radius+1),y2=Math.min(h,y+radius+1)*stride
     return (sum[y2+x2]-sum[y1+x2]-sum[y2+x1]+sum[y1+x1])/((2*radius+1)**2)
   }
   const side=r.ref.light[0]-r.ref.light[1]<-6?-1:1
   const unit=Math.max(.65,(G-m.pose.y)/1000),d=Math.round(9*unit),t=Math.round(4*unit)
   for(let y=Math.max(22,Math.floor(m.pose.y-112));y<Math.min(last+60,h);y++)for(let x=0;x<W;x++){
     const i=(y*W+x)*4
     if(!b[i+3]||a[i+3]===255)continue
     const f=(m.bridge&&Math.abs(x-m.x0)<m.bridge.diameter*m.bridge.ratio*.7?Math.max(0,Math.min(1,(m.bridge.chin-y)/(.28*m.bridge.diameter))):1)*(.205*sample(x-side*t,y-d,d)+.115*sample(x-side*2*t,y-2*d,2*d)+.148*sample(x-side,y-t,t))
     b[i]*=1-.78*f;b[i+1]*=1-f;b[i+2]*=1-1.09*f
   }
   grid.putImageData(img,0,0)
 }
 function feet(a){
   return [0,W/2].map(x0=>{
     let x1=W,x2=-1,y2=0,n=0
     for(let y=G-1;y>=G-19;y--)for(let x=x0;x<x0+W/2;x++){
       if(a[(y*W+x)*4+3]<106)continue
       if(!y2)y2=y
       if(y2-y>9)continue
       x1=Math.min(x,x1);x2=Math.max(x,x2);n++
     }
     return {x:(x1+x2)/2,y:y2,w:Math.max(0,x2-x1+1),n}
   })
 }
 function ground(ctx,soles,r){
   const sign=r.ref.light[0]-r.ref.light[1]<-6?-1:1
   function shade(x,y,rx,ry,opacity){
     ctx.save();ctx.translate(x,y);ctx.scale(rx,ry)
     const grad=ctx.createRadialGradient(0,0,0,0,0,1)
     grad.addColorStop(0,'rgba(9,8,15,'+opacity+')')
     grad.addColorStop(.52,'rgba(10,9,18,'+opacity*.47+')')
     grad.addColorStop(1,'rgba(13,10,18,0)')
     ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);ctx.restore()
   }
   if(soles.every(s=>s.n))shade((soles[0].x+soles[1].x)/2+sign*24,G-3,(soles[1].x-soles[0].x)*.74+108,27,.45)
   for(let s of soles)if(s.n){
     shade(s.x+sign*11,s.y-4,.93*s.w+12,14,.60)
     shade(s.x,s.y-1,.69*s.w,7,.90)
   }
 }
 function paint(r,source,head,opt,make,tools){
   const {Rig,Fit}=tools,m=Rig.model(Fit,r,opt),proj=Rig.project(m,source,make,!!opt.check)
   const soles=feet(proj.data),cap=Rig.headLayer(Fit,m,head,make)
   if(m.bridge){
     // The face stays completely rigid. Only fade the lower throat into opaque
     // underlying anatomy. An exposed edge must not become a floating flap.
     const y0=Math.floor(m.bridge.chin),h=Math.ceil(.52*m.bridge.diameter)
     const g=cap.getContext('2d'),img=g.getImageData(0,y0,W,h),a=img.data
     for(let j=0;j<h;j++)for(let x=0;x<W;x++){
       const i=(j*W+x)*4+3
       if(a[i]&&Math.abs(x-m.x0)<m.bridge.diameter*1.1){
         const body=proj.data[(y0*W)*4+i]/255
         const t=Rig.smooth(j/m.bridge.diameter,.043,.144)
         a[i]*=1-t*(1-body)
       }
     }
     g.putImageData(img,0,y0)
   }
   if(opt.light!==false){Volumes.paint(proj,m,r);shade(proj,cap,m,r)}
   const c=make(W,H),g=c.getContext('2d')
   if(opt.floor!==false)ground(g,soles,r)
   if(opt.back)g.drawImage(Rig.headLayer(Fit,m,opt.back,make),0,0)
   g.drawImage(proj.canvas,0,0);g.drawImage(cap,0,0)
   return {art:c,body:proj,cap,m,soles}
 }
 return {paint,ground,feet,shade}
})()
if(typeof module!=='undefined')module.exports=Studio

