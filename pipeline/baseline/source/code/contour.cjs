// Follow ink along the lower face. High-resolution analysis only changes alpha.
// All projected heads use one rigid transform. Never move eyes, mouth or hair separately.
const sharp=require('sharp'),fs=require('fs'),{loadImage,createCanvas}=require('@napi-rs/canvas')
const restore=require('./bridge.cjs')
const {clamp,W,H,G}=require('./rig.cjs')
sharp.cache(false);sharp.concurrency(1)
function track(sign,src,L,w,h,cx,cy,f){
 const N=97,R=72,step=.0048*f
 const cost=new Float64Array(R*N),back=new Int32Array(R*N)
 const center=cy-.51*f
 function at(angle,r){
   const u=angle*Math.PI*.51/(N-1),s=Math.sin(u)*sign,c=Math.cos(u)
   return Math.round(center+r*c)*w+Math.round(cx+r*s)
 }
 const intensity=j=>src[4*j]*.28+src[4*j+1]*.55+src[4*j+2]*.17
 const radius=i=>f*.36+i*step
 for(let t=0;t<N;t++)for(let i=0;i<R;i++){
   const k=t*R+i,r=radius(i),p=at(t,r),prev=at(t,r-.035*f),next=at(t,r+.025*f)
   const target=.496+.012*Math.cos(t*Math.PI/44)
   const tone=intensity(p),a=intensity(prev),b=intensity(next)
   const err=(r/f-target)/(.072-.046*Math.max(0,1-t/21))
   const ink=clamp(.65*(a-tone)+.35*(b-tone),-48,104)
   const label=(L[p]===3?10:0)+(L[next]===10&&L[prev]===3?22:0)
   let add=err*err*24-ink*.96-label+.19*tone+Math.max(0,(r/f-.54)*320)
   if(t===0){cost[k]=add;continue}
   let best=Infinity,index=0
   for(let j=Math.max(0,i-3);j<=Math.min(R-1,i+3);j++){
     const v=cost[k-R+j-i]+(i-j)**2*4.6
     if(v<best){best=v;index=j}
   }
   cost[k]=best+add;back[k]=index
 }
 let i=0
 for(let k=1;k<R;k++)if(cost[(N-1)*R+k]<cost[(N-1)*R+i])i=k
 const route=[]
 for(let t=N-1;t>=0;t--){route[t]=radius(i);i=back[t*R+i]}
 return route
}
function mainComponent(a,w,h,cx,eye){
 const n=w*h,seen=new Uint8Array(n),q=new Int32Array(n)
 let size=0
 for(let x=cx-10;x<=cx+10;x++)for(let y=eye-9;y<=eye+9;y++){
   let p=y*w+x;if(a[4*p+3]>35){seen[p]=1;q[size++]=p}
 }
 for(let i=0;i<size;i++){
   let p=q[i]
   for(let j of [p-1,p+1,p-w,p+w,p-w-1,p-w+1,p+w-1,p+w+1]){
     if(j<0||j>=n||seen[j]||Math.abs(j%w-p%w)>1||a[4*j+3]<10)continue
     seen[j]=1;q[size++]=j
   }
 }
 for(let i=0;i<n;i++)if(!seen[i]&&!seen[i+1]&&!seen[i-1]&&!seen[i+w]&&!seen[i-w])a[i*4+3]=0
}
async function run(r){
 const k=r.key,{w,h,guide:g}=require('../inputs/detector/'+k+'.json'),d='layers/'+k+'/'
 fs.mkdirSync(d,{recursive:true})
 const [src,cut,L]=await Promise.all([sharp('inputs/expressions/'+k+'.png').ensureAlpha().raw().toBuffer(),sharp('inputs/detector/'+k+'.png').ensureAlpha().raw().toBuffer(),sharp('inputs/labels/'+k+'.png').greyscale().raw().toBuffer()])
 const f=g.width,cx=Math.round(g.fx),cy=Math.round(g.cy),eye=Math.round(g.fy),height=cut.length/(4*w)
 const old=Buffer.from(cut),low=Math.floor(cut.findIndex((a,i)=>i%4===3&&a>128)/(w*4))
 const path=[-1,1].map(side=>track(side,src,L,w,h,cx,cy,f))
 let total=0,before=0,after=0,faceCount=0,neckCount=0
 for(let y=eye;y<cy;y++)for(let x=Math.round(cx-f*.40);x<cx+f*.4;x++){
   const p=y*w+x
   if(L[p]===3)faceCount++
   if(L[p]===10)neckCount++
 }
 const neckError=neckCount>faceCount*.4
 const beard=(!g.land&&cut[4*((cy+Math.round(.31*f))*w+cx)+3]>100)
 
 for(let y=0;y<height;y++)for(let x=0;x<w;x++){
   const p=y*w+x,j=p*4+3
   if(!cut[j])continue
   total++
   const dx=Math.abs(x-cx)/f,dy=(y-cy)/f,label=L[p]
   if(label===10||label>=11&&label<=16)before++
   if(!g.reliable||dy< -1.32)continue
   const c=dy+.51,theta=Math.atan2(dx,c)/(.51*Math.PI),rad=Math.hypot(dx,c)*f
   const route=path[x>=cx?1:0],pos=clamp(theta*96,0,95.999),i=Math.floor(pos),outline=route[i]+(pos-i)*(route[i+1]-route[i])
   const outside=rad-outline
   const hair=label===1||label===2,accessory=label>=4&&label<=9
   const pale=cut[j-3]>103&&cut[j-2]>90&&Math.abs(cut[j-3]-cut[j-1])<70
   const whisker=!g.land&&dy>-.11&&dx<.37&&pale
   const collar=(label>=12&&label<=16||label===11)
   if(neckError&&dx>.47&&y>eye-.32*f&&(collar||label===0&&dx>.58))cut[j]=0
   if(beard&&dy>.035&&dx>.21&&(collar||label===0)&&dy<.74&&dx<.98&&L[(cy+Math.round(.24*f))*w+cx]===10)cut[j]=0
   if(dx>.5&&dx<.78&&dy>-.46&&dy<-.07&&(label===0||label===10||collar)){
     let found=false
     for(let k=3;k<f*.33;k++)if(L[p-k*w]===6){found=true;break}
     if(found&&L[p-w]!==6&&L[p-w*2]!==6)cut[j]=0
   }
   if(dy>-.395&&dy<.02&&dx>.46&&dx<.76&&(collar||label===0)&&!beard&&(L[p-3]===10||L[p+3]===10||L[p+3*w]===10||L[p+7*w]===10||L[p-7*w]===10||L[p-11]===10||L[p+11]===10))cut[j]=0
   if(collar&&dx>.43&&dy>-.13&&!beard)cut[j]=0
   if(whisker||hair||accessory)continue
   if(label===10&&!neckError&&dy>-.38&&dx>.52&&outside>.036*f)cut[j]=0
   if(label===10&&dy>.08&&!whisker)cut[j]=0
   const spillage=label===10||collar&&!beard&&dy>-.24||label===0&&dy>-.29&&!beard&&L[p+w*3]===10
   if(dy>-.55&&theta<.956&&spillage&&outside>1){
     const keep=clamp((.015*f+1.6-outside)/1.8)
     cut[j]=Math.round(cut[j]*keep)
   }
   if(neckError&&y>eye-.27*f&&dx>.4&&(label===10||label===0||collar)){
     const limit=.49-.24*clamp((dy+.63)/.65)**1.48+.065*Math.exp(-((dy+.77)**2)/.022)
     cut[j]=Math.min(cut[j],Math.round(255*clamp((limit-dx)*f+1)))
   }
 }
 // Remove outward flares that terminate in the exact horizontal boundary
 // of the old head mask, such as a coat classified as a hair tuft.
 if(g.reliable)for(const side of [-1,1]){
    // Identify short isolated wings below the plane of the ears, ending on a common row.
    const bottom=[]
    for(let i=Math.ceil(.72*f);i<Math.min(1.63*f,w/2);i++){
      for(let y=cy+Math.floor(.4*f);y>cy-.27*f;y--){
        if(old[4*(y*w+cx+side*i)+3]>115){bottom.push({i,y});break}
      }
    }
    const freq=new Map()
    for(const {y} of bottom)freq.set(y,(freq.get(y)||0)+1)
    for(const [row,len] of freq){
      if(len<.26*f||row<cy+.02*f||row>cy+.2*f)continue
      // Only a detached side tab with a gap to the cheek. Keep continuous curls intact.
      let gap=0,far=0
      for(let q=Math.floor(.45*f);q<.89*f;q++)if(old[4*((row-2)*w+cx+side*q)+3]<32)gap++
      for(let q=Math.floor(.65*f);q<1.6*f;q++)if(old[4*((row+Math.round(.09*f))*w+cx+side*q)+3]>80)far++
      if(gap<.15*f||far>.06*f)continue
      const end=Math.max(...bottom.filter(t=>t.y===row).map(t=>t.i))
      for(let y=cy-Math.round(.31*f);y<=row;y++)for(let i=Math.floor(.7*f);i<=end+3;i++){
        const j=4*(y*w+cx+side*i)+3
        if(i/f>.8-.79*clamp((y-cy)/f+.12,-.24,.22))cut[j]=0
      }
    }
 }
 // Unassigned pixels under a hair mass may belong to a stray shoulder.
 // Stop the run only at a sustained colour break following a warm column.
 if(g.reliable)for(let x=0;x<w;x++){
   if(Math.abs(x-cx)<f*.65)continue
   let warm=0,cold=0
   const gap=Math.max(4,Math.round(f*.038))
   for(let y=cy;y<height;y++){
     const p=y*w+x,j=p*4,d=cut[j]-cut[j+2]
     if(L[p]!==0||cut[j+3]<110){cold=0;continue}
     if(d>27)warm++
     cold=d<16?cold+1:0
     if(cold>=gap&&warm>f*.12){
       for(let s=y-cold+1;s<height;s++){
         const q=s*w+x
         if(L[q]===0)cut[4*q+3]=0
       }
       break
     }
   }
 }
 mainComponent(cut,w,height,cx,eye)
 let removed=0
 for(let p=0;p<cut.length/4;p++){
   if(!cut[4*p+3]&&old[4*p+3])removed++
   if(cut[4*p+3]&&(L[p]===10||L[p]>=11&&L[p]<=16))after++
 }
 if(removed>total*.25){old.copy(cut);r.hold='Large change to head'}
 const s=r.source,span=s.h-s.y,guess=clamp((g.reliable?1.97:2.45)*s.nw/span,.090,g.reliable?.116:.136)
 const distance=clamp(guess,.126*f/(cy-low),.345*f/(cy-low))*span/f,overlap=Math.max(9,s.nw*.28)
 const scale=Math.min(1040/span,1180/(span-overlap+distance*(cy-low)),620/s.w)
 const chin=G-(span-overlap)*scale,headScale=scale*distance
 const prior=Buffer.from(cut)
 const {bridge,stats}=await restore({src,cut,L,w,guide:g,key:k,d,headScale,chin})
 r.bridge=bridge
 async function writeHead(cut,path){
 const cv=createCanvas(W,H),ctx=cv.getContext('2d')
 const im=await loadImage(await sharp(cut,{raw:{width:w,height,channels:4}}).png().toBuffer())
 ctx.imageSmoothingQuality='high';ctx.drawImage(im,W/2-cx*headScale,chin-cy*headScale,im.width*headScale,im.height*headScale)
 await sharp(cv.toBuffer('image/png')).webp({quality:97,alphaQuality:100}).toFile(path)
 }
 fs.mkdirSync('old',{recursive:true})
 await writeHead(prior,'old/'+k+'.webp')
 await writeHead(cut,d+'head.webp')
 if(Math.abs(chin-(cy-low)*headScale-r.top)>1.1)r.hold='Verify head placement'
 const t={key:k,name:r.name,stats}
 console.log(k,r.name,stats.active,stats.throatRatio,stats.previous.missing,stats.current.missing,bridge?.radius)
 return t
}
;(async()=>{
 const rows=[],people=require('../measurements.json')
 for(let r of people)rows.push(await run(r))
 fs.writeFileSync('fits.json',JSON.stringify(people,null,2))
 fs.writeFileSync('contours.json',JSON.stringify(rows,null,2))
})().catch(err=>{console.error(err);process.exit(1)})
