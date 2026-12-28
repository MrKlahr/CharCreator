// Source-space head registration. Never fit the cranium to a hairstyle.
const fs=require('node:fs'),sharp=require('sharp'),{createCanvas,loadImage}=require('@napi-rs/canvas')
const crypto=require('node:crypto'),assert=require('node:assert/strict')
sharp.cache(false);sharp.concurrency(1)
const read=p=>JSON.parse(fs.readFileSync(p)),write=(p,o)=>fs.writeFileSync(p,JSON.stringify(o,null,2))
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h)), mix=(a,b,t)=>a+(b-a)*t
const q=(xs,t,def)=>xs.length?xs.sort((a,b)=>a-b)[Math.floor(t*(xs.length-1))]:def
const scanAlpha=(a,w,h,x,y)=>x>=0&&y>=0&&x<w&&y<h&&a[4*(y*w+x)+3]>115
function route(scores,g){
 const get=k=>.69*scores.full[k]+.31*scores.upper[k]
 // Scores are cosine similarities x100. Use gaps between groups, never as probabilities.
 const animal=get('animal')-get('person'),other=get('other')-get('person'),wide=get('wide')-get('standard'),small=get('short')-get('standard'),beard=get('beard')-get('otherhair')
 const native=animal>-.75||other>.45||(!g.reliable&&animal>-1.6)
 const kind=native?'Native':small>.3&&small>wide?'Compact':wide>1.1?'Broad':'Regular'
 return {kind,animal,other,wide,small,beard}
}
function straightEdges(buf,w,h){
 let vertical=0,horizontal=0,edge=0
 const line=(n,len,xy)=>{
  let best=0
  for(let i=0;i<n;i++){
   let count=0,last=-1000
   for(let j=0;j<len;j++){
    const [x,y,a,b]=xy(i,j)
    if(!scanAlpha(buf,w,h,x,y)||scanAlpha(buf,w,h,a,b))continue
    if(a<0||b<0||a>=w||b>=h)edge++
    count=j-last<=2?count+1:1;last=j;best=Math.max(best,count)
   }
  }
  return best
 }
 for(const s of [-1,1]){
  vertical=Math.max(vertical,line(w,h,(x,y)=>[x,y,x+s,y]))
  horizontal=Math.max(horizontal,line(h,w,(y,x)=>[x,y,x,y+s]))
 }
 return {vertical,horizontal,edge}
}
function geometry(r,L,data,w,h,family){
 const g=r.guide,{fx,fy,width:face,head}=g
 let chin=g.cy,roll=g.land?clamp(g.roll,-.095,.095):0
 let hw=head?head[2]-head[0]:face*2,hh=head?head[3]-head[1]:face*1.95
 const cx=g.land?mix(fx,g.jaw[0],.4):fx
 const issues=[],jawCloud=[],eyeRows=[],mouthRows=[],browRows=[]
 const lo=Math.max(0,Math.floor(cx-.28*face)),hi=Math.min(w,Math.ceil(cx+.28*face))
 const bottom=Math.min(h,Math.round(fy+1.44*face))
 for(let y=Math.max(0,Math.floor(fy-.65*face));y<bottom;y+=2)for(let x=lo;x<hi;x+=2){
    let i=y*w+x,v=L[i]
    if(data[i*4+3]<120)continue
    if(v===3&&y>fy)jawCloud.push(y)
    if(v===4||v===5)eyeRows.push(y)
    if(v===9)mouthRows.push(y)
    if(v===3&&y<fy)browRows.push(y)
 }
 const jaw=q(jawCloud,.994,chin),mouth=q(mouthRows,.58,0)
 const boxChin=head?head[3]-.087*face:chin
 const yEye=g.land?fy:q(eyeRows,.52,fy)
 if(jawCloud.length>80&&jaw>chin&&jaw<chin+.35*face)chin=mix(chin,jaw,.66)
 if((!g.land||chin-yEye<.44*face)&&head&&boxChin>chin+.17*face&&boxChin<yEye+1.18*face&&jaw<=chin+.11*face){
   issues.push('jaw disagreement')
   chin=mix(chin,boxChin,.78)
 }
 if(mouth&&mouth>fy&&mouth<fy+1.1*face)chin=Math.max(chin,mouth+.106*face)
 if(chin-yEye<.44*face||chin-yEye>1.04*face)issues.push('atypical jaw depth')
 if(Math.abs(jaw-chin)>.25*face)issues.push('weak jaw boundary')
 const size=Math.max(24,face),viewScale=clamp(43/size,21/Math.max(1,chin-yEye),33/Math.max(1,chin-yEye))
 const scale=viewScale*(family.kind==='Compact'?1.16:family.kind==='Broad'?1.075:1)
 return {cx,cy:chin,fy:yEye,roll,face,hw,hh,boxChin,maskChin:jaw,mouth,scale,issues}
}
function separate(data,L,w,h,r,geom,family){
 const {cx,cy,fy,face:f}=geom,head=r.guide.head,bev=family.beard>4
 const low=Math.min(h,Math.round(cy+5.9*f)),parts=Buffer.alloc(w*low),vis=new Uint8Array(parts.length),queue=new Int32Array(parts.length)
 const cx0=head?(head[2]+head[0])/2:cx
 const half=head?Math.max(f*.88,(head[2]-head[0])*.65):1.55*f
 // The upper silhouette keeps painted highlights that are unclassified. Below the eyes,
 // only predicted hair or an attachment may extend past the cheek.
 for(let y=0,i=0;y<low;y++)for(let x=0;x<w;x++,i++){
   if(!data[i*4+3])continue
   const c=L[i],dx=Math.abs(x-cx)/f,dy=(y-cy)/f,top=y<fy,inside=Math.abs(x-cx0)<half
   const depth=(y-fy)/Math.max(1,cy-fy)
   const cheek=.44-.25*clamp((depth-.51)/.51,0,1)**1.37
   const full=(inside&&y<fy-.13*f&&c!==19&&c!==18&&c!==17&&c!==12&&c!==11)
   let kind=0
   if(c===1&&(dy<0||dx<1.6+Math.max(0,dy)*.26||dy<2.8)&&dy<5.7)kind=y>fy&&dx>.49&&dy<0?1:6
   if((c===2||c===7)&&y<cy+.1*f&&(inside||top))kind=c===2?9:7
   if(c===6&&dx<.92&&dy<.14)kind=2
   if(c===5&&dx<.92&&dy<.02)kind=8
   if([3,4,8,9].includes(c)&&dx<.93&&y<=cy+.12*f)kind=c===3?4:5
   if(!kind&&full)kind=y<fy-.55*f?6:3
   if(!kind&&inside&&top&&c!==19&&c!==18&&c!==17&&y<fy-.22*f)kind=6
   if(!kind&&inside&&dx>.47&&y<fy+.30*f&&[0,1,2,6,7,11,12].includes(c))kind=6
   if(!kind&&dx<.50&&y<=fy&&c!==19)kind=3
   if(!kind&&dx<cheek&&depth>=0&&depth<.998&&c!==19){
      if(![11,12,13].includes(c)||depth<.75)kind=3
   }
   if(!kind&&bev&&dy>=0&&dy<.50&&dx<.43-.45*dy&&[0,1,3].includes(c))kind=6
   parts[i]=kind
 }
 // Flood-fill selected anatomy. A second shoulder, detached emblem or staff cannot
 // travel with the head simply because it shares a predicted class.
 let kept=0,drop=0,n=0
 let x0=w,x1=-1,y0=h,y1=-1,faceMass=0,missing=0,total=0
 for(let i=0;i<parts.length;i++){
    if(!parts[i]||vis[i]||data[i*4+3]<27)continue
    queue[0]=i;vis[i]=1;let size=1,core=false,attachment=false,sx=0
    for(let j=0;j<size;j++){
       const p=queue[j],x=p%w,y=Math.floor(p/w),dist=Math.abs(x-cx)
       if(dist<f*.45&&y>fy-.7*f&&y<=cy)core=true
       if(dist<f*.81&&y>fy-1.6*f&&y<cy+.07*f&&[2,7,9].includes(parts[p]))attachment=true
       sx+=x
       for(let u=p-w;u<=p+w;u+=w)for(let a=u-1;a<=u+1;a++){
          if(!parts[a]||vis[a]||data[a*4+3]<27||Math.abs(x-a%w)>1)continue
          queue[size++]=a;vis[a]=1
       }
    }
    const include=core||attachment&&size>=15&&Math.abs(sx/size-cx)<f*1.25
    if(!include){drop+=size;continue}
    n++;kept+=size
    for(let j=0;j<size;j++){
       const p=queue[j],x=p%w,y=Math.floor(p/w)
       vis[p]=2;x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
    }
 }
 for(let i=0;i<parts.length;i++){
    if(vis[i]!==2)parts[i]=0
    if(parts[i]===3||parts[i]===4||parts[i]===5)faceMass++
    const x=i%w,y=Math.floor(i/w)
    if(y>=fy&&y<=cy-.03*f&&Math.abs(x-cx)<f*.215*(1-.38*(y-fy)/Math.max(1,cy-fy))){
       total++
       if(!parts[i])missing++
    }
 }
 return {x0,y0,x1,y1,kept,drop,n,faceMass,missing,total,parts}
}


const names=['','rear','ears','support','face','features','fringe','jewelry','glasses','hat']
const inputRoot=process.argv[2]||'.',dst=process.argv[3]||'trial',scoreFile=process.argv[4]||'output/scores.json'
async function main(){
 const sample=read(inputRoot+'/sample.json'),scores=read(scoreFile)
 for(const {key} of sample){
 const source=inputRoot+'/inputs/'+key+'.png',old=inputRoot+'/output/'+key,dir=dst+'/'+key
 fs.mkdirSync(dir+'/head',{recursive:true})
 const r=read(old+'/registration.json'),{w,h}=r
 const buf=fs.readFileSync(source)
 assert.equal(crypto.createHash('sha256').update(buf).digest('hex'),scores[key].sha256)
 const data=await sharp(buf).ensureAlpha().raw().toBuffer(),L=await sharp(old+'/labels.png').greyscale().raw().toBuffer()
 const family=route(scores[key],r.guide),geo=geometry(r,L,data,w,h,family)
 const {parts,...bounds}=separate(data,L,w,h,r,geo,family)
 const {cx,cy,fy,roll,face,scale}=geo,{x0,y0,x1,y1}=bounds
 let issues=[...geo.issues],hard=[]
 const prior=await sharp(old+'/head/composite.png').ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const before=straightEdges(prior.data,prior.info.width,prior.info.height)
 const rates={frame:family.kind,px:bounds.kept,drop:bounds.drop,sourceFace:bounds.faceMass}
 let images={},quality={}
 if(family.kind==='Native')hard.push('special anatomy')
 if(bounds.kept<.035*face*face||!r.guide.reliable&&!r.guide.land)hard.push('no usable head')
 if(bounds.kept>0){
   const tw=x1-x0+1,th=y1-y0+1
   const destScale=Math.min(150/face,405/(Math.max(Math.abs(x0-cx),Math.abs(x1-cx))*2+Math.abs(roll)*th*2),325/Math.max(1,cy-y0),222/Math.max(1,y1-cy))
   const W=480,H=604,ox=240,oy=352
   const stack=createCanvas(W,H),c=stack.getContext('2d')
   const draw=(name,input)=>{
     let a=createCanvas(W,H),g=a.getContext('2d')
     g.translate(ox,oy);g.rotate(-roll);g.scale(destScale,destScale)
     g.drawImage(input,x0-cx,y0-cy)
     c.drawImage(a,0,0)
     fs.writeFileSync(dir+'/head/'+name+'.png',a.toBuffer('image/png'));images[name]=name+'.png'
   }
   for(let j=1;j<names.length;j++){
     let raster=Buffer.alloc(tw*th*4),n=0
     for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const i=y*w+x
        if(parts[i]!==j)continue
        raster.writeUInt32LE(data.readUInt32LE(i*4),4*((y-y0)*tw+x-x0));n++
     }
     if(n<3)continue
     const im=await loadImage(await sharp(raster,{raw:{width:tw,height:th,channels:4}}).png({compressionLevel:1}).toBuffer())
     draw(names[j],im)
   }
   // Retain a separate scalp underlay only for inspection with hair switched off.
   // It must never protrude behind a fitted hat or an unusual hairstyle.
   if(fs.existsSync(old+'/head/scalp.png')){
      const s=createCanvas(W,H),p=s.getContext('2d'),a=r.portrait
      p.translate(ox,oy);p.rotate(a.roll-roll);p.scale(destScale/a.scale,destScale/a.scale)
      p.drawImage(await loadImage(old+'/head/scalp.png'),-a.midX+(a.faceX-cx)*a.scale,-a.chinY+(a.faceY-cy)*a.scale)
      fs.writeFileSync(dir+'/head/scalp.png',s.toBuffer('image/png'));images.scalp='scalp.png'
   }
   const pix=c.getImageData(0,0,W,H).data
   let edges=straightEdges(pix,W,H),unit=destScale*face
   let under=0,underArea=0
   for(let y=Math.max(0,Math.round(oy-unit*.29));y<oy;y++)for(let x=0;x<W;x++){
     if(Math.abs(x-ox)>unit*.2)continue
     underArea++;if(!scanAlpha(pix,W,H,x,y))under++
   }
   const depth=(cy-fy)/face
   const dangling=edges.horizontal/Math.max(1,unit),sides=edges.vertical/Math.max(1,unit)
   if(under/Math.max(1,underArea)>.21)hard.push('missing lower face')
   else if(under/Math.max(1,underArea)>.065)issues.push('narrow jaw contact')
   if(edges.edge>4||dangling>.46||sides>.44)hard.push('straight crop edge')
   else if(dangling>.26||sides>.22)issues.push('flat cut boundary')
   if((x1-x0)/face>4||(cy-y0)/face>3.1)issues.push('oversize silhouette')
   if((y1-cy)*scale>95)issues.push('long hair or beard')
   if(family.beard>4.0)issues.push('beard separation')
   if(Math.abs(r.guide.roll)>.11)issues.push('head angle')
   if(r.guide.head&&geo.boxChin-cy>.23*face)issues.push('chin above head box')
   if(bounds.drop>face*face*.62)issues.push('detached detail')
   if(!r.guide.land)issues.push('mask-based alignment')
   if(Math.abs(fy-r.guide.fy)>face*.16)issues.push('eye disagreement')
   if(family.other>-.3||family.animal>-1.6)issues.push('anatomy uncertain')
   if(!r.guide.head)issues.push('no independent head box')
   if((y1-cy)>face*4.85)hard.push('hair overlaps lower body')
   if(family.kind==='Broad'&&!r.guide.land&&bounds.drop>face*face*.35)issues.push('accessory or shoulder')
   if(!images.face||bounds.faceMass<.11*face*face)hard.push('face not isolated')
   if(r.counts[5]>face*face*.025)issues.push('eyewear underlay')
   if(family.kind==='Compact'||family.kind==='Broad')issues.push('body proportions')
   if(depth<.32||depth>1.3)hard.push('unusual head depth')
   if((y1-y0)*scale>260)issues.push('long attachment')
   const fitScale=Math.min(scale,145/Math.max(1,cy-y0),136/Math.max(1,cx-x0,x1-cx))
   if(fitScale<.84*scale)issues.push('scaled for headroom')
   quality={edges,jawGap:under/Math.max(1,underArea),depth,destScale,fitScale,relative:fitScale/destScale,unit}
   fs.writeFileSync(dir+'/head/composite.png',stack.toBuffer('image/png'))
 }else fs.writeFileSync(dir+'/head/composite.png',createCanvas(480,604).toBuffer('image/png'))
 const summary={key,family,geo,bounds,before,rates,images,quality,issues:[...new Set(issues)],hard:[...new Set(hard)]}
 write(dir+'/head.json',summary)
 console.log(key,family.kind,before.vertical,before.horizontal,quality.edges?.vertical,quality.edges?.horizontal,summary.hard.join(', '),summary.issues.join(', '))
 }
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})
module.exports={route,straightEdges}

