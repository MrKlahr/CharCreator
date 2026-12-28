'use strict'
const fs=require('node:fs'),path=require('node:path'),{createCanvas,ImageData}=require('@napi-rs/canvas')
const {id,names}=require('./layers.cjs')
const palette=['#b5bbc2','#f9ca75','#fb7d54','#fee4a8','#a78aff','#a78aff','#69daeb','#ff8c90','#82e6c6','#82e6c6','#d5ed98','#d5ed98','#8bb7ff','#f9cc7d','#fda3d2','#ffcd88']
const color=i=>palette[i].match(/[\da-f]{2}/gi).map(s=>parseInt(s,16))
const colors=palette.map((s,i)=>color(i))
function canvas(image){
 const c=createCanvas(image.width,image.height)
 c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(image.data.buffer,image.data.byteOffset,image.data.length),image.width,image.height),0,0)
 return c
}
function overlay(img,layer){
 const {width:w,height:h,data}=img,{ids}=layer
 const out=Buffer.alloc(w*h*4)
 for(let i=0;i<ids.length;i++){
   const k=ids[i],s=i*4
   if(!data[s+3]||!k)continue
   const edge=ids[i-1]!==k||ids[i+1]!==k||ids[i-w]!==k||ids[i+w]!==k
   const c=colors[k]
   out[s]=c[0];out[s+1]=c[1];out[s+2]=c[2];out[s+3]=Math.min(data[s+3],edge?255:37)
 }
 return canvas({width:w,height:h,data:out})
}
function preview(dir,img,p,l,mode){
 const {width:w,height:h}=img,side=680,c=createCanvas(side,side),g=c.getContext('2d')
 const F=l.F,k=side/(F.d*4.85),mid=side*.57,[ox,oy]=p.origin
 const bg=g.createRadialGradient(side*.5,mid,10,side*.5,mid,side*.74)
 bg.addColorStop(0,'#445672');bg.addColorStop(1,'#172436')
 g.fillStyle=bg;g.fillRect(0,0,side,side)
 g.save();g.translate(side/2,mid);g.rotate(-F.angle*Math.PI/180);g.scale(k,k);g.translate(-F.cx,-F.cy)
 g.imageSmoothingQuality='high';g.drawImage(canvas(img),0,0)
 if(mode==='cuts')g.drawImage(overlay(img,l),0,0)
 g.restore()
 if(mode==='guides'||mode==='aligned'){
   function ln(x,y,X,Y,col,dash=[]){
     g.strokeStyle=col;g.lineWidth=1.7;g.setLineDash(dash);g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()
   }
   const pos=q=>{const [u,v]=F.local([q[0]+ox,q[1]+oy]);return [side/2+u*k*F.d,mid+v*k*F.d]}
   ln(side/2,28,side/2,side-24,'#f8cb7f',[8,5])
   ln(36,mid,side-36,mid,'#65ffda')
   const marks=[...p.eyes,p.nose,p.mouth,p.chin]
   for(const [i,q] of marks.entries()){
     const [x,y]=pos(q),col=i<2?'#65ffda':i===2?'#85d6ff':i===3?'#fc9eae':'#f8cb7f'
     if(i>=2)ln(143,y,side-143,y,col,[4,5])
     g.setLineDash([]);g.beginPath();g.arc(x,y,5.6,0,Math.PI*2);g.fillStyle=col;g.fill();g.strokeStyle='#131b28';g.lineWidth=2;g.stroke()
   }
 }
 fs.writeFileSync(path.join(dir,mode+'.png'),c.toBuffer('image/png'))
}
module.exports={preview,palette}
