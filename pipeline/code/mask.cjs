// Source coordinates are used all the way through. Shadows in the renderer cannot plug a hole.
const sharp=require('sharp')
sharp.cache(false);sharp.concurrency(1)
async function region(k,{meta:m,cut:c},boxes={}){
 if(!c)return null
 const {fx,chin,face:F,w,h,fy}=m
 const {bounds:[l,t,r,b]}=c
 const a=await sharp('cuts/'+k+'/front.png').extractChannel(3).raw().toBuffer()
 const back=await sharp('cuts/'+k+'/back.png').extractChannel(3).raw().toBuffer()
 const exists=(x,y)=>Math.max(a[y*w+x],back[y*w+x])>127
 let trough=0,streak=0,edge=0
 const start=Math.floor(chin-.08*F),end=Math.min(h,b,Math.round(chin+.77*F))
 const inRow=(y,from,to)=>{
  let n=0
  for(let x=Math.round(fx+from*F);x<=Math.round(fx+to*F);x++)if(x>=0&&x<w&&exists(x,y))n++
  return n
 }
 for(let y=start;y<=end;y++){
  const empty=inRow(y,-.12,.12)<.02*F
  const flanks=Math.min(inRow(y,-.51,-.17),inRow(y,.17,.51))>.044*F
  if(empty&&flanks)trough=Math.max(trough,++streak);else streak=0
 }
 const round=n=>Math.round(n*1000)/1000
 const overlaps={}
 for(const tag of ['club','weapon','hand','sword','scarf','collar','beard','mouth','face','chin','arm','shoulder','jacket','hair']){
  const box=boxes[tag]
  if(!box||box[4]<.16)continue
  let [x1,y1,x2,y2,score]=box
  const bw=x2-x1,bh=y2-y1,area=Math.max(1,bw*bh)
  let hit=0,far=0,above=0
  for(let y=Math.max(0,Math.round(y1),t);y<=Math.min(h-1,b,y2);y+=2){
    for(let x=Math.max(0,l,Math.round(x1));x<=Math.min(w-1,r,x2);x+=2){
      if(!exists(x,y))continue
      hit+=4
      if(Math.abs(x-fx)>.6*F)far+=4
      if(y<chin)above+=4
    }
  }
  overlaps[tag]={score,hit:round(hit/(F*F)),fill:round(hit/area),far:round(far/(F*F)),above:round(above/(F*F)),height:round(bh/F),bottom:round((y2-chin)/F),top:round((y1-chin)/F),below:round((y2-b)/F),dx:round(((x1+x2)/2-fx)/F),width:round(bw/F)}
 }
 // Find horizontal ledges that cut into either cheek. Include edges that face upwards.
 const src=await sharp('source/inputs/'+k+'.png').extractChannel(3).raw().toBuffer()
 for(let y=Math.max(2,Math.round(fy-.26*F));y<Math.min(h-2,chin-.08*F);y++){
  for(let sign of [1,-1]){
   let run=0
   for(let x=Math.max(0,Math.round(fx-.82*F));x<Math.min(w,fx+.82*F);x++){
    if(exists(x,y)&&!exists(x,y+sign)&&src[(y+2*sign)*w+x]>145)edge=Math.max(edge,++run);else run=0
   }
  }
 }
 return {trough:round(trough/F),step:round(edge/F),overlaps}
}
module.exports=region
if(require.main===module)(async()=>{
 const fs=require('fs'),all=require('../evidence.json'),res={}
 for(const [k,e] of Object.entries(all)){
   const d=process.argv.includes('--shape')?{}:require('../detections/'+k+'-parts.json')
   if(!process.argv.includes('--shape')&&d.sha256!==e.meta.sha)throw Error('Incorrect detection '+k)
   res[k]=await region(k,e,d)
 }
 fs.writeFileSync(process.argv.includes('--shape')?'logs/silhouette.json':'regions.json',JSON.stringify(res,null,1))
})()
