const fs=require('fs'),sharp=require('sharp'),{createCanvas,loadImage}=require('@napi-rs/canvas')
const Fit=require('../engine/fit.cjs'),studio=require('../engine/render.cjs'),old=require('../prior/rig.cjs'),now=require('../engine/rig.cjs')
const dev=process.argv.includes('--development'),dir=dev?'cal/':'',src=dev?'../v14/':''
const list=JSON.parse(fs.readFileSync(dev?'cal/fits.json':'balanced.json'))
const med=a=>a.length?a.sort((x,y)=>x-y)[a.length>>1]:0
sharp.cache(false);sharp.concurrency(1)
async function check(r){
 const k=r.key,f=src+'layers/'+k+'/'
 const grid={data:await sharp(f+'study.png').ensureAlpha().raw().toBuffer()}
 const head=await loadImage(f+'front.webp'),back=await loadImage(f+'back.webp')
 const records=[]
 for(let Rig of [old,now]){
    const p=studio.paint(r,grid,head,{back,floor:true},createCanvas,{Fit,Rig})
    const {m,body:{data:b},art}=p
    const unit=m.units,x0=m.x0,y0=m.plan.dst[0],proportion=m.plan.dst[4]
    function span(lo,hi) {
      let widths=[],offsets=[]
      for(let y=Math.round(y0+unit*lo);y<y0+unit*hi;y++){
        let x=0,x2=863
        while(x<864&&b[4*(y*864+x)+3]<128)x++
        while(x2>=0&&b[4*(y*864+x2)+3]<128)x2--
        if(x<x2){widths.push(x2-x+1);offsets.push(Math.abs((x+x2+1)*.5-x0))}
      }
      return [med(widths),med(offsets)]
    }
    const [frame,err]=span(89,149),[neck]=span(18,34),[hips]=span(384,432)
    const face=m.pose.scale*r.mat.scale*r.ref.px
    const entry={face,neck,frame,hips,centre:err,relative:err/Math.max(1,frame)*100,widthRatio:frame/Math.max(1,face),shoulderDrop:m.plan.dst[1]-m.pose.y,leg:1248-proportion,headY:m.pose.y,headX:x0}
    records.push(Object.fromEntries(Object.entries(entry).map(([k,v])=>[k,+v.toFixed(2)])))
    if(Rig===old)await sharp(art.toBuffer('image/png')).webp({quality:94,alphaQuality:100}).toFile(dir+'old/'+k+'.webp')
 }
 return {key:k,name:r.name,before:records[0],after:records[1]}
}
;(async()=>{
 fs.mkdirSync(dir+'old',{recursive:true})
 let entries=[]
 for(let r of list){
   if(dev&&!require('../cal/report.json').items.some(a=>a.key===r.key))continue
   entries.push(await check(r));global.gc?.()
 }
 fs.writeFileSync(dir+'comparison.json',JSON.stringify(entries,null,2))
 for(let i of ['before','after'])console.log(i,'median offset in pixels',med(entries.map(r=>r[i].centre)),'median offset as % of span',med(entries.map(r=>r[i].relative)))
})().catch(err=>{console.error(err);process.exit(1)})
