const fs=require('fs'),sharp=require('sharp'),Fit=require('../trial10/fit.cjs')
const {createCanvas,loadImage}=require('@napi-rs/canvas'),map=require('../wardrobe/map.json'),data=require('../sample.json')
sharp.cache(false);sharp.concurrency(1)
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h))
const {W,H,G}=Fit
function keepMain(img,w,h,cx,cy){
 const Q=new Int32Array(w*h),used=new Uint8Array(w*h)
 let len=0
 for(let y=cy-8;y<=cy+8;y++)for(let x=cx-10;x<cx+10;x++){
   let i=y*w+x;if(img[i*4+3]>43){used[i]=1;Q[len++]=i}
 }
 for(let j=0;j<len;j++){
   let i=Q[j]
   for(let p of [i+1,i-1,i-w,i+w,i-w+1,i+w-1,i-w-1,i+w+1]){
     if(p<0||p>=w*h||used[p]||img[4*p+3]<15)continue
     used[p]=1;Q[len++]=p
   }
 }
 let low=h
 for(let i=0;i<w*h;i++){
   if(!used[i]&&!used[i-1]&&!used[i+1]&&!used[i-w]&&!used[i+w])img[i*4+3]=0
   if(img[4*i+3]>128)low=Math.min(low,Math.floor(i/w))
 }
 return {low,len}
}
async function run({name,key}){
 const dir='output/'+key+'/',id='hold'+key,dest='site/collection/'+id+'/',b=map[key]
 const {guide:g,w,h,errors}=JSON.parse(fs.readFileSync(dir+'registration.json')),f=g.width
 if(errors)throw Error('round trip failed')
 const labels=await sharp(dir+'labels.png').greyscale().raw().toBuffer(),raw=await sharp('inputs/'+key+'.png').ensureAlpha().raw().toBuffer()
 // Preserve everything above the brow, including unlabelled hat brims and fine strands.
 // Follow the outer jaw, but never alter pixel coordinates inside the original face.
 const cx=Math.round(g.fx),cy=Math.round(g.cy),eye=Math.round(g.fy),height=Math.min(h,Math.round(cy+2.55*f))
 const head=Buffer.alloc(4*w*height)
 // Beard and pale hair are often classified as clothing. Detect the extent from
 // low-chroma runs below an uncertain jaw, using the same thresholds for all.
 function silver(i){const r=raw[i*4],v=raw[i*4+1],b=raw[i*4+2];return r>125&&v>110&&b>89&&Math.max(r,v,b)-Math.min(r,v,b)<80}
 let runs=0
 if(!g.land){
  for(let t=.06;t<2.5;t+=.08){
    let hits=0
    for(let j=-15;j<=15;j++)if(silver(Math.round(cy+t*f)*w+Math.round(cx+j*f*.017)))hits++
    if(hits>=11)runs=t
    else if(t-runs>.18)break
  }
 }
 const pale=runs>.21,wide=pale&&runs>1
 const freeform=!g.reliable
 
 for(let y=0;y<height;y++)for(let x=0;x<w;x++){
   const i=y*w+x,L=labels[i]
   if(raw[4*i+3]===0)continue
   const dx=Math.abs((x-cx)/f),v=(y-cy)/f
   const cap=y<eye-.07*f||y<eye+.06*f&&dx<1.6
   const jaw=v<.018-.70*dx**1.67&&dx<.66
   const hair=L===1||L===2&&(y<cy+.16*f||dx>.66)
   const outline=freeform&&v<.50-.68*dx**1.8&&dx<.94&&v<.63*Math.sqrt(Math.max(0,1-(dx/1.135)**2))
   const whisker=pale&&v<runs+.08&&dx<.66&&v>-.27&&(silver(i)||dx<.43&&v<runs-.065)
   const tuft=!g.land&&L===0&&v<1.63&&y<cy+f*(pale?1.7:.17)
   const carry=hair&&(!freeform||v<0)&&(g.land||v<.04||dx<.92)
   const mask=outline||whisker&&!freeform||tuft&&pale&&!freeform||cap||jaw||carry||(L>=3&&L<=9&&v<.48&&dx<1.03)
   if(mask){
     head.writeUInt32LE(raw.readUInt32LE(4*i),4*i)
     if(freeform&&v>.66||!g.land&&!pale&&v>.22)head[i*4+3]=0
     if(!wide&&v>1.92)head[i*4+3]*=clamp((2.55-v)/.63,0,1)
   }
 }
 const {low,len}=keepMain(head,w,height,cx,eye)
 const source=await sharp(head,{raw:{width:w,height,channels:4}}).png().toBuffer()
 fs.writeFileSync(dir+'source-head.png',source)
 const bodyH=b.h-b.y,ratio=clamp((freeform?2.45:1.97)*b.nw/bodyH,.090,freeform?.136:.116)
 const target=clamp(ratio,.126*f/(cy-low),.345*f/(cy-low))
 const depth=target*bodyH/f,overlap=Math.max(9,b.nw*.28)
 const scale=Math.min(1040/bodyH,1180/(bodyH-overlap+depth*(cy-low)),620/b.w)
 const chin=G-(bodyH-overlap)*scale,headScale=scale*depth
 const offset=G-bodyH*scale
 const pins=Object.fromEntries(['neck','shoulder','chest','waist','hips','knee','ankle'].map((k,i)=>[k,Math.round(offset+scale*bodyH*[0,.075,.175,.30,.459,.706,.93][i])]))
 const r={id,name,kind:'trial',family:'Human',natural:1,pins,top:Math.round(chin-(cy-low)*headScale),forms:['Original'],parts:[{kind:'form',id:'outfit',when:[]},{kind:'head',id:'head',when:['head']}]}
 const base=createCanvas(W,H),face=createCanvas(W,H),whole=createCanvas(W,H)
 for(const [cv,im,x,y,z] of [[base,await loadImage('wardrobe/'+key+'.png'),W/2-b.x*scale,G-b.h*scale,scale],[face,await loadImage(source),W/2-cx*headScale,chin-cy*headScale,headScale]]){
   const ctx=cv.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(im,x,y,im.width*z,im.height*z)
 }
 await sharp(face.toBuffer('image/png')).webp({quality:96}).toFile('inputs/clothes/'+key+'/head.webp')
 fs.copyFileSync(dir+'source-head.png','inputs/detector/'+key+'.png')
 fs.copyFileSync(dir+'registration.json','inputs/detector/'+key+'.json')
 fs.copyFileSync(dir+'labels.png','inputs/labels/'+key+'.png')
 return r
}
;(async()=>{
 const rows=[]
 for(const person of data)rows.push(await run(person))
 fs.writeFileSync('inputs/records.json',JSON.stringify(rows))
})().catch(err=>{console.error(err);process.exit(1)})