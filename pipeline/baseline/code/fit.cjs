const sharp=require('sharp'),fs=require('fs'),{loadImage,createCanvas}=require('@napi-rs/canvas')
const {register,radii}=require('./normalize.cjs'),anchor=require('./anchor.cjs'),recolor=require('./recolor.cjs')
const fits=require('../source/fits.json'),routes=require('../routes.json')
const clip=(a,l,h)=>Math.max(l,Math.min(h,a))
sharp.cache(false);sharp.concurrency(1)
async function project(r,p){
 const k=r.key,f=r.ref.px,g=require('../source/output/'+k+'/registration.json').guide
 const dir='layers/'+k+'/',cut='cuts/'+k+'/'
 fs.mkdirSync(dir,{recursive:true})
 const t=JSON.parse(fs.readFileSync(cut+'data.json'))
 Object.assign(g,t.adjusted)
 const b=r.source
 if(p.reanchor){
   b.x=p.cap.x;b.y=p.cap.y;b.nw=p.cap.width;b.detected=true
   r.base={...b}
   const d=await register(b,'source/wardrobe/'+k+'.png')
   r.profile=radii(d)
   const img=await sharp(d,{raw:{width:688,height:1080,channels:4}}).png().toBuffer()
   await anchor(r,img)
   const shaded=recolor(r,d)
   await sharp(shaded,{raw:{width:688,height:1080,channels:4}}).png().toFile(dir+'study.png')
   r.edgeRisk=false
   r.jaw=clip(.835*1.97*b.nw*1000/(b.h-b.y),79,97)
 }else fs.copyFileSync('source/layers/'+k+'/study.png',dir+'study.png')
 const compact=p.route==='compact'
 // Normalize proportion using visible width and head depth rather than hair height alone.
 let body=1248-r.pins.neck
 if(compact){
   const ratio=f/Math.max(1,r.ref.shoulders)
   const width=r.profile[2][2]*2
   r.jaw=clip(width*ratio*.95,164,258)
   body=Math.round(clip(1000-325*ratio,666,810))
   const h=Math.round(Math.max(1,g.cy-t.top)*r.jaw/f/.835)
   body=Math.min(body,Math.floor(1130000/(1000+h)))
   r.compact=true
   const anchors=[0,.075,.175,.30,.459,.706,.93]
   Object.keys(r.pins).forEach((a,i)=>r.pins[a]=1248-Math.round(body*(1-anchors[i])))
 }
 const u=body/1000
 const neck=r.pins.neck
 const target=r.jaw*u/.835
 const scale=Math.min(target/g.width,(neck-10)/Math.max(1,g.cy-t.top))
 const seat=neck+Math.max(9,b.nw*.28)*body/(b.h-b.y)+(compact?18:0)
 r.eyeChin=Math.round((g.cy-g.fy)*r.jaw/g.width)
 r.top=r.headTop=Math.round(seat+(t.top-g.cy)*scale)
 if(r.bridge)r.bridge={...r.bridge,width:g.width*scale,chin:seat}
 const x=432-Math.round(g.fx)*scale,y=seat-Math.round(g.cy)*scale
 for(const layer of ['front','back']){
   const im=await loadImage(cut+layer+'.png'),c=createCanvas(864,1280),ctx=c.getContext('2d')
   ctx.imageSmoothingQuality='high';ctx.drawImage(im,x,y,im.width*scale,im.height*scale)
   await sharp(c.toBuffer('image/png')).webp({quality:98,alphaQuality:100}).toFile(dir+layer+'.webp')
 }
 r.mat={key:k,x,y,scale,seat}
 r.route=p.route
 r.ref.fx=g.fx;r.ref.cy=g.cy;r.ref.px=g.width
 return r
}
;(async()=>{
let out=[]
for(let [i,r] of fits.entries()){
 const p=routes[i]
 if(p.key!==r.key)throw Error('order')
 if(p.route==='hold')continue
 if(!fs.existsSync('cuts/'+r.key+'/data.json'))throw Error('Missing cut for '+r.key)
 const result=await project(structuredClone(r),p)
 out.push(result)
 fs.writeFileSync('layers/'+r.key+'/fit.json',JSON.stringify(result))
 console.log(r.key,result.route,result.top,result.jaw,result.throat)
 global.gc?.()
}
fs.writeFileSync('fits.json',JSON.stringify(out,null,2))
})().catch(err=>{console.error(err);process.exit(1)})


