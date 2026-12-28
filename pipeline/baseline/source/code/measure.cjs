// Derive proportions from the actual neutral. All coordinates in a body grid with a span of 1000.
const fs=require('fs'),sharp=require('sharp'),Fit=require('../trial10/fit.cjs'),{createCanvas,loadImage}=require('@napi-rs/canvas')
sharp.cache(false);sharp.concurrency(1)
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h))
const q=(v,t=.5,alt=0)=>v.length?v.sort((a,b)=>a-b)[Math.round((v.length-1)*t)]:alt
const rgbMean=(p)=>[0,1,2].map(j=>q(p.map(v=>v[j]),.61))
const people=require('../inputs/rigs.json'),records=require('../inputs/records.json')
const {W,H,G}=Fit
function span(a,w,y,x0,cut=128,ch=4,valid=null){
 let L=0,R=0
 for(let x=0;x<w;x++){
   const j=y*w+x
   if(a[j*ch+ch-1]<=cut||valid&&!valid(j)) continue
   L=Math.max(L,x0-x);R=Math.max(R,x-x0)
 }
 return [L,R]
}
function measure(a,w,h,L,g){
 const cx=g.fx,f=g.width,y0=g.cy
 let runs=[],center=[],arms=[]
 for(let k=.22;k<2.75;k+=.065){
   const y=Math.round(y0+f*k)
   if(y>=h)break
   const outer=span(a,w,y,cx,122,4,i=>[10,11,12,13,14,15,0].includes(L[i]))
   const inner=span(a,w,y,cx,122,4,i=>[10,11,12,14].includes(L[i]))
   const raw=span(a,w,y,cx)
   runs.push({k,y,inner,outer,raw})
 }
 const widths=(lo,hi,label,p=.5)=>q(runs.filter(t=>t.k>=lo&&t.k<=hi&&Math.min(...t[label])>.45*f).map(t=>2*Math.min(...t[label])+.32*Math.abs(t[label][0]-t[label][1])),p)
 const shoulders=widths(.46,1.15,'outer',.78)||widths(.46,1.25,'raw')
 const torso=widths(1.33,1.95,'inner')||widths(1.33,1.95,'outer')
 let necks=[]
 for(let i=0;i<.41*f;i++){
   const y=Math.round(y0+i),p=y*w+Math.round(cx)
   if(L[p]!==10)continue
   let count=0
   for(let j=p-Math.floor(f*.7);j<=p+Math.floor(f*.7);j++)if(L[j]===10&&a[4*j+3]>=150)count++
   if(count>.15*f&&count<.95*f)necks.push(count)
 }
 const nw=q(necks,.35)
 let vis=0
 for(let k=0;k<.6*f;k++){
   let p=(Math.round(y0)+k)*w+Math.round(cx)
   if(L[p]===10)vis=k
 }
 return {shoulders:Math.round(shoulders),torso:Math.round(torso),nw,vis}
}
async function run(b,i){
 const {key:k,name}=b,r=records[i],dir='inputs/clothes/'+k+'/'
 if(r.name!==name||r.id!==b.id||r.kind!=='trial')throw Error('wrong row')
 const {w,h,guide:g}=require('../inputs/detector/'+k+'.json')
 const a=await sharp('inputs/expressions/'+k+'.png').ensureAlpha().raw().toBuffer(),l=await sharp('inputs/labels/'+k+'.png').greyscale().raw().toBuffer()
 if(l.length!==w*h||a.length!==w*h*4)throw Error('mismatch')
 const m=measure(a,w,h,l,g)
 const head=await loadImage(dir+'head.webp'),image=createCanvas(W,H),ctx=image.getContext('2d')
 ctx.drawImage(head,0,0)
 const data=ctx.getImageData(0,0,W,H).data
 let top=H
 for(let p=3;p<data.length;p+=4)if(data[p]>99){top=(p/4/W)|0;break}
 const n=r.pins.neck,body=G-n,v=Fit.headPose(r),factor=v.scale*1000/body
 const src=b.source,anchor=src.h-src.y,overlap=Math.max(9,src.nw*.28)*body/anchor
 const distance=await sharp('inputs/detector/'+k+'.png').extractChannel('alpha').raw().toBuffer()
 const originalTop=Math.floor(distance.findIndex(a=>a>120)/w)
 const limit=clamp((g.reliable?1.97:2.45)*src.nw/anchor,.090,g.reliable?.116:.136)
 const placed=clamp(limit,.126*g.width/(g.cy-originalTop),.345*g.width/(g.cy-originalTop))
 const fw=Math.round(placed*v.scale*1000)
 const pivot=Math.round((g.cy-g.fy)*fw/g.width)
 const base=await sharp(dir+'base.png').ensureAlpha().raw().toBuffer()
 const skin=await sharp(dir+'exposed.png').ensureAlpha().raw().toBuffer()
 const refColor=g.shade,modelColors=[],skinColors=[]
 for(const [d,bucket] of [[base,modelColors],[skin,skinColors]]){
   for(let j=80*688;j<1080*688;j+=3){
     const x=Math.abs(j%688-344),y=Math.floor(j/688)-80,i=4*j
     if(d[i+3]<196||d[i]-d[i+2]<57||d[i]<115||d[i+1]<65||d[i+1]-d[i+2]<6)continue
     if(x<=14&&y<42||x>93&&y>130&&y<510||y>570)bucket.push(d.slice(i,i+3))
   }
 }
 const light=[-1,1].map(side=>{const values=[]
 for(let y=Math.round(g.fy-.14*g.width);y<g.cy-.16*g.width;y+=2)for(let x=0;x<g.width*.55;x++){
   const j=y*w+Math.round(g.fx+side*x)
   if(l[j]===3&&a[j*4+3]>205)values.push(a[j*4]+a[j*4+1]+a[j*4+2])
 }
 return q(values,.60)/3})
 const posture=[];for(let t=.9;t<3.7;t+=.1){let y=Math.round(g.cy+g.width*t);if(y>=h)break;let [left,right]=span(a,w,y,g.fx,135,4,i=>[12,13,14,15,10,11].includes(l[i]));if(left>g.width*.4&&right>g.width*.4)posture.push((right-left)/g.width)}
 const calc={lean:q(posture),...b,kind:r.kind,top:r.top,ref:{...m,px:Math.round(g.width),fx:g.fx,fy:g.fy,cy:g.cy,roll:g.roll,reliable:g.reliable,eyes:g.land,refColor,base:rgbMean(modelColors),skin:rgbMean(skinColors),light},jaw:fw,eyeChin:pivot,offset:overlap,headTop:top}
 console.log([k,name.padEnd(19),fw,pivot,Math.round(m.shoulders*fw/g.width),Math.round(2*b.profile[2][2]),Math.round(m.torso*fw/g.width),Math.round(m.nw*fw/g.width),Math.round(src.nw*1000/anchor),Math.round(m.vis*fw/g.width),g.land,Math.round(light[0]-light[1])].join(' '))
 return calc
}
;(async()=>{
let out=[]
for(let i=0;i<people.length;i++)out.push(await run(people[i],i))
fs.writeFileSync('measurements.json',JSON.stringify(out,null,2))
})().catch(err=>{console.error(err);process.exit(1)})
