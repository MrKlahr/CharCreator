// Normalize both tracks around one neck anchor and the ground line. Never resize heads.
const fs=require('fs'),sharp=require('sharp'),{createCanvas,loadImage}=require('@napi-rs/canvas')
sharp.cache(false);sharp.concurrency(1)
const W=688,H=1080,C=W/2,neck=80
const png=(data,path)=>sharp(data,{raw:{width:W,height:H,channels:4}}).png({compressionLevel:4}).toFile(path)
async function register(b,path) {
 const cv=createCanvas(W,H),g=cv.getContext('2d'),s=1000/(b.h-b.y),x=C-b.x*s,y=neck-b.y*s
 const im=await loadImage(path)
 if(im.width!==b.w||im.height!==b.h)throw Error('registration '+path)
 g.imageSmoothingQuality='high';g.drawImage(im,x,y,s*b.w,s*b.h)
 return Buffer.from(g.getImageData(0,0,W,H).data.buffer)
}
function radii(a){
 // Torso radius uses the first sustained gap to the arm. Outer radius spans the limbs.
 const bands=[5,70,135,205,285,355,430,480,575,705,830,925,978]
 return bands.map((y,i)=>{
   let sums=[0,0],n=0
   for(let dy=-6;dy<=6;dy+=2)for(let sign of [1,-1]){
     let first=0,last=0,space=0,prev=0
     for(let j=0;j<C;j++){
       if(a[4*(W*(neck+y+dy)+C+j*sign)+3]>135){
         if(space>=5&&prev>12&&!first)first=prev
         last=prev=j;space=0
       }else space++
     }
     if(last<10)continue
     sums[0]+=first&&y>=135&&y<=480?first:last;sums[1]+=last;n++
   }
   if(!n)return [y,1,1]
   return [y,...sums.map(v=>Math.round(v/n))]
 })
}

module.exports={register,radii}
