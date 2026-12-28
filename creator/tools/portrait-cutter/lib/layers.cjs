'use strict'
const {createCanvas,Path2D}=require('@napi-rs/canvas')
const {frame,round,clamp,poly}=require('./detect.cjs')
const {PNG}=require('pngjs')
const fs=require('node:fs'),path=require('node:path')
const names=['body','neck','hat','face','leftEar','rightEar','nose','mouth','leftEye','rightEye','leftBrow','rightBrow','hair','glasses','jewelry','cigarette']
const id=Object.fromEntries(names.map((s,i)=>[s,i]))
const lum=(d,i)=>(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])
function getFrame(p){
  const [ox,oy]=p.origin
  return frame(p.eyes.map(([x,y])=>[x+ox,y+oy]))
}
function mask(image,p){
 const {width:w,height:h,data}=image,[ox,oy]=p.origin,F=getFrame(p)
 const ids=new Uint8Array(w*h),m=p.masks
 const W=w,H=Math.min(h,Math.ceil(oy+p.neck[2]+.42*F.d)),c=createCanvas(W,H),g=c.getContext('2d',{willReadFrequently:true})
 g.translate(ox,oy)
 const [l,r,b]=p.neck
 const start=p.chin[1]-F.d*.63
 const neck=poly([[l,start],[r,start],[r,b],[l,b]])
 // Paint a label map. Later layers own shared boundary pixels. The alpha
 // of the source is copied once, never multiplied by antialias coverage.
 function fill(k,region){
   if(!region)return
   g.clearRect(-ox,-oy,W,H)
   g.save()
   if(k==='nose'&&p.noseShift)g.translate(...p.noseShift)
   g.fill(new Path2D(region),'evenodd')
   g.restore()
   const coverage=g.getImageData(0,0,W,H).data,code=id[k]
   for(let i=0;i<W*H;i++)if(coverage[i*4+3]>=128)ids[i]=code
 }
 fill('neck',neck);fill('hat',m.hat);fill('face',m.face)
 fill('leftEar',m.leftEar);fill('rightEar',m.rightEar)
 fill('mouth',m.mouth);fill('nose',m.nose)
 fill('leftEye',m.eyes)
 fill('hair',m.hair);fill('hair',m.leftLocks);fill('hair',m.rightLocks);fill('glasses',m.glasses);fill('jewelry',m.jewelry);fill('cigarette',m.cigarette)

 const count=new Uint32Array(names.length)
 for(let i=0;i<ids.length;i++){
    if(!data[i*4+3])continue
    let label=ids[i]
    if(label===id.leftEye){
       const [x,y]=F.local([i%w,Math.floor(i/w)])
       const split=p.browSeam??-.125
       label=y<split?(x<0?id.leftBrow:id.rightBrow):(x<0?id.leftEye:id.rightEye)
    }
    ids[i]=label;count[label]++
 }
 return {ids,count,F}
}
function quantile(a,p){return a.length?round(a[Math.floor((a.length-1)*p)]):null}
function stats(image,p,layer){
 const {data,width:w}=image,{ids,F}=layer,[ox,oy]=p.origin
 const point=q=>F.local([q[0]+ox,q[1]+oy])
 const [nx,ny]=point(p.nose),[mx,my]=point(p.mouth),[cx,cy]=point(p.chin)
 const cheeks=[],shade=[],left=[],right=[],rows=[]
 for(let i=0;i<ids.length;i++){
   const k=ids[i],s=i*4
   if((k!==id.face&&k!==id.neck)||data[s+3]<230)continue
   const [x,y]=F.local([i%w,i/w|0])
   const y8=lum(data,s)
   if(k===id.neck&&Math.abs(x)<.31&&y>cy+.03&&y<cy+.26)shade.push(y8)
   if(k===id.face&&y>.16&&y<.60&&Math.abs(x)>.22&&Math.abs(x)<.68){
     cheeks.push(y8);(x<0?left:right).push(y8)
   }
 }
 for(const v of [.25,.4,.55,.72]){
   const extents=[]
   for(const side of [-1,1]){
     let half=null
     for(let j=0;j<=110;j++){
       const [u,y]=F.point(j*.01*side,v*cy),k=ids[Math.round(y)*w+Math.round(u)]
       if([id.nose,id.mouth,id.face,id.glasses,id.leftEye,id.rightEye].includes(k))half=j
     }
     extents.push(half)
   }
   rows.push({atPct:Math.round(v*100),left:extents[0],right:extents[1]})
 }
 for(const a of [cheeks,shade,left,right])a.sort((x,y)=>x-y)
 const med=a=>quantile(a,.5),cheek=med(cheeks),dark=med(shade)
 return {eyeSpan:round(F.d),roll:round(F.angle),noseOffset:round(nx*100),mouthOffset:round(mx*100),chinOffset:round(cx*100),
 noseHeight:round(ny*100),mouthHeight:round(my*100),chinHeight:round(cy*100),templeWidth:round(100*(p.temples[1]-p.temples[0])/F.d),
 neckWidth:round(100*(p.neck[1]-p.neck[0])/F.d),cheek,cheekP10:quantile(cheeks,.1),cheekP90:quantile(cheeks,.9),leftCheek:med(left),rightCheek:med(right),underChin:dark,shadowDrop:cheek&&dark?round(100*(1-dark/cheek)):null,rows}
}
function flags(p,s,found,seed){
 const a=[]
 if(!seed)a.push('Automatic outlines need review')
 if(!found)a.push('No independent eye pair')
 else if(found.signal?.white<.22||found.signal?.margin<.28)a.push('Weak or ambiguous eye pair')
 if(found&&seed){
   const f=getFrame(p),err=Math.max(...found.eyes.map((q,i)=>Math.hypot(q[0]-p.eyes[i][0]-p.origin[0],q[1]-p.eyes[i][1]-p.origin[1])/f.d))
   if(err>.11)a.push('Detected eyes disagree with guides')
 }
 if(p.occluded)a.push('Occluded '+p.occluded.join(', '))
 if(Math.abs(s.noseOffset)>6)a.push('Nose off axis')
 if(Math.abs(s.roll)>9)a.push('Large tilt')
 if(Math.abs(s.mouthOffset)>7||Math.abs(s.chinOffset)>9)a.push('Lower face off axis')
 if(s.chinHeight<82||s.chinHeight>158||s.mouthHeight>s.chinHeight-13||s.mouthHeight<s.noseHeight+6||s.noseHeight<15)a.push('Check landmark order and spacing')
 if(s.neckWidth<55||s.neckWidth>180)a.push('Check neck opening')
 if(s.shadowDrop>33)a.push('Strong under-chin contrast')
 if(!s.cheek||!s.underChin)a.push('Insufficient skin samples')
 if(s.cheekP10&&s.cheekP10<145)a.push('Deep cheek shadows')
 return a
}
function cut(image,layer,dir){
 const {width:w,height:h,data}=image,{ids}=layer
 const bounds=names.map(()=>[w,h,0,0])
 let visible=0
 for(let i=0;i<ids.length;i++){
   if(!data[i*4+3])continue
   visible++
   const x=i%w,y=i/w|0,b=bounds[ids[i]]
   b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y)
   b[2]=Math.max(b[2],x+1);b[3]=Math.max(b[3],y+1)
 }
 fs.mkdirSync(dir,{recursive:true})
 const parts=[],check=Buffer.alloc(data.length)
 for(const [code,[x,y,r,b]] of bounds.entries()){
   if(x>=r||y>=b)continue
   const width=r-x,height=b-y,pixels=Buffer.alloc(width*height*4)
   for(let v=y;v<b;v++)for(let u=x;u<r;u++){
     const i=v*w+u
     if(ids[i]!==code||!data[i*4+3])continue
     pixels.writeUInt32LE(data.readUInt32LE(i*4),4*((v-y)*width+u-x))
   }
   const name=names[code],file=name+'.png',bytes=PNG.sync.write({width,height,data:pixels},{deflateLevel:5})
   fs.writeFileSync(path.join(dir,file),bytes)
   // Decode the exported files and composite from their saved offsets.
   const saved=PNG.sync.read(bytes).data
   for(let j=0;j<width*height;j++)if(saved[4*j+3]){
      const dst=4*((y+(j/width|0))*w+x+j%width)
      if(check[dst+3])throw Error('Overlapping cut masks')
      check.writeUInt32LE(saved.readUInt32LE(j*4),dst)
   }
   parts.push({name,file:'parts/'+file,x,y,width,height,visible:layer.count[code]})
 }
 let mismatch=0
 for(let i=0;i<data.length;i+=4)if((data[i+3]||check[i+3])&&data.readUInt32LE(i)!==check.readUInt32LE(i))mismatch++
 if(mismatch)throw Error('Pixel mismatch '+mismatch)
 return {parts,visible,mismatch}
}
module.exports={mask,stats,flags,getFrame,id,names,cut,lum}
