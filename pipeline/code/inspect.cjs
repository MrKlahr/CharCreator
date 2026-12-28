// Measurements in the source coordinate system. Names, visual grades and IDs are not classifier inputs.
const fs=require('node:fs'),sharp=require('sharp'),crypto=require('node:crypto')
const roster=require('../source/sample.json'),original=require('../source/output/detections.json')
const previous=require('../baseline/routes.json'),visual=require('../baseline/metrics.json')
const ends=require('./whole.cjs')
const num=a=>Math.round(a*10000)/10000
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
sharp.cache(false);sharp.concurrency(1)
async function inspect(k){
 const {w,h,guide:g}=require('../source/output/'+k+'/registration.json'),crop=require('../baseline/crop.json')[k],p='cuts/'+k+'/'
 const registered=fs.existsSync(p+'data.json'),data=registered?require('../'+p+'data.json'):null
 const a={...g,...data?.adjusted},W=512,H=Math.round(W*h/w),s=W/w,F=a.width*s,fx=a.fx*s,eye=g.fy*s,chin=a.cy*s
 const mask=f=>sharp(f).resize(W,H,{fit:'fill'}).ensureAlpha().extractChannel(3).raw().toBuffer()
 const folder='source/inputs/'+k+'.png'
 if(sha(folder)!==original[k].input_sha256)throw Error('Source changed '+k)
 const src=await mask(folder)
 const label=await sharp('source/output/'+k+'/labels.png').greyscale().resize(W,H,{fit:'fill',kernel:'nearest'}).raw().toBuffer()
 const cw=Math.round(crop.width*s),ch=Math.round(crop.height*s),l=Math.round(crop.left*s),t=Math.round(crop.top*s)
 const close=await sharp('baseline/output/'+k+'/labels.png').flop().greyscale().resize(cw,ch,{fit:'fill',kernel:'nearest'}).raw().toBuffer()
 const zone=await ends(k),route=previous.find(v=>v.key===k),foot=visual.find(v=>v.key===k)
 let count=0,x0=W,x1=-1,y0=H,y1=-1
 const labels=Array(20).fill(0)
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   let i=y*W+x;if(src[i]<128)continue
   count++;labels[label[i]]++;x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
 }
 const meta={sha:original[k].input_sha256,prior:route.route,holds:route.reasons,anchors:foot,eyes:!!g.land,reliable:g.reliable,score:g.faceScore,headScore:original[k].head_peak,w,h,fx:a.fx,chin:a.cy,fy:a.fy,face:a.width,head:g.head,full:zone,closed:y1<H-2,extent:[x0/s,y0/s,x1/s,y1/s],pixelCount:count,labels:labels.map(n=>num(n/count))}
 if(!registered)return {meta,cut:null}
 const u=await mask(p+'front.png'),b=await mask(p+'back.png')
 let maskA=Buffer.alloc(src.length),n=0,apparel=0,prop=0,exterior=0,throat=0,total=0,lost=0,core=0,gap=0,low=0,mid=0
 let jaws=0,jawGap=0,far=0,flank=0,side=0,L=W,R=0,top=H,bottom=0
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   let i=y*W+x;if(src[i]<125)continue
   const cut=Math.max(u[i],b[i])>=125?1:0,A=label[i],B=x>=l&&x<l+cw&&y>=t&&y<t+ch?close[(y-t)*cw+x-l]:A
   const D=Math.abs(x-fx)/F,V=(y-chin)/F
   maskA[i]=cut
   if(D<.30&&y>=eye-.17*F&&V<-.12){core++;if(!cut)gap++}
   if(D<.156&&V>=-.19&&V<-.036){jaws++;if(!cut)jawGap++}
   if(D<.18&&V>=-.42&&V<-.17){mid++;if(!cut)low++}
   if(A>=3&&A<=9&&B>=3&&B<=9&&D<.66&&y<chin+.2*F){total++;if(!cut)lost++}
   if(!cut)continue
   n++;L=Math.min(L,x);R=Math.max(R,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
   if(A>=11&&B>=11)apparel++
   if(A===19||B===19)prop++
   if(D>1.16&&y>eye-.42*F)exterior++
   if(V>.24&&D<.35)throat++
   if(V>.07&&D>.70)flank++
   if(D>1.45&&V>-.8)far++
   if(V>.06&&D>.56&&(A>=10||B>=10))side++
 }
 // Long straight seams inside opaque source artwork indicate a guillotine cut.
 function edges(vertical,sign){
  const limit=vertical?W:H,count=vertical?H:W,st=vertical?1:W,vec=vertical?W:1
  let best=[0,0,0]
  for(let cross=3;cross<limit-3;cross++){
   let run=0
   for(let j=0;j<count;j++){
    const i=st*cross+j*vec,x=vertical?cross:j,y=vertical?j:cross
    if(y>=eye-.17*F&&maskA[i]&&!maskA[i+sign*st]&&src[i+sign*st*2]>145){
     run++
     if(run>best[0])best=[run,x,y]
    }else run=0
   }
  }
  return [num(best[0]/F),Math.round(best[1]/s),Math.round(best[2]/s),Math.round(best[0]/s)]
 }
 const ratio=(n,d=F*F)=>num(n/Math.max(1,d))
 return {meta,cut:{bounds:[L/s,top/s,R/s,bottom/s],width:ratio(R-L,F),span:ratio(bottom-chin,F),area:ratio(n),clothes:ratio(apparel),prop:ratio(prop),throat:ratio(throat),sides:ratio(side),flank:ratio(flank),far:ratio(far),ext:ratio(exterior),core:ratio(gap,core),jaw:ratio(jawGap,jaws),mouth:ratio(low,mid),lost:ratio(lost,total),faceSupport:ratio(total),horizontal:edges(false,1),vertical:[edges(true,-1),edges(true,1)].sort((a,b)=>b[0]-a[0])[0]}}
}
;(async()=>{
let res={}
for(let item of roster){res[item.key]=await inspect(item.key)}
if(Object.keys(res).length!==50||new Set(Object.values(res).map(v=>v.meta.sha)).size!==50)throw Error('Roster mismatch')
fs.writeFileSync('evidence.json',JSON.stringify(res,null,1))
})().catch(e=>{console.error(e);process.exit(1)})
