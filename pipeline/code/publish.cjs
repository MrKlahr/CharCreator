const fs=require('fs'),sharp=require('sharp'),read=p=>fs.readFileSync(p,'utf8')
const results=require('../review/results.json'),totals=require('../review/totals.json'),original=require('../baseline/balanced.json'),fits=require('../balanced.json')
sharp.cache(false);sharp.concurrency(1)
const url=b=>'data:image/webp;base64,'+b.toString('base64'),im=p=>url(fs.readFileSync(p))
;(async()=>{
 const lib=[]
 for(const t of results){
   const k=t.key,f='layers/'+k+'/',hold=t.plan.hold
   const prev=original.find(v=>v.key===k),r=fits.find(v=>v.key===k)
   const {w}=require('../source/output/'+k+'/registration.json')
   let item={...t,w,route:hold?'hold':'fit',ref:im('source/layers/'+k+'/reference.webp')}
   if(!hold)Object.assign(item,{r,prev,front:im(f+'front.webp'),back:im(f+'back.webp'),study:url(await sharp(f+'study.png').webp({quality:95,alphaQuality:100,effort:3}).toBuffer())})
   else if(prev)item.legacy=im('baseline/renders/'+k+'-after.webp')
   lib.push(item)
 }
 const code=['engine/fit.cjs','engine/volume.cjs','engine/rig.cjs','engine/render.cjs'].map(read).join('\n').replace("require('./volume.cjs')","Volume")
 const recap=['Body held','Cut held','Review','No flag'].map(k=>k+' '+(totals.action[k]||0)).join('  ·  ')
 const data='const library='+JSON.stringify(lib).replace(/</g,'\\u003c')+';const reviewSummary='+JSON.stringify(recap)
 fs.writeFileSync('Formwright-Trial-16.html',read('code/reader.html').replace('/*ENGINE*/',()=>code).replace('/*DATA*/',()=>data).replace('/*READER*/',()=>read('code/reader.js')))
})().catch(e=>{console.error(e);process.exit(1)})
