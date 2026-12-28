const fs=require('fs'),sharp=require('sharp')
sharp.cache(false);sharp.concurrency(1)
async function pack(){
 const people=require('../source/sample.json'),fits=require('../balanced.json'),routes=require('../routes.json'),atlas=[]
 const url=b=>'data:image/webp;base64,'+b.toString('base64')
 const im=f=>url(fs.readFileSync(f))
 const study=async f=>url(await sharp(f+'study.png').webp({quality:95,alphaQuality:100,effort:3}).toBuffer())
 for(const [i,s] of people.entries()){
   const k=s.key,d='source/layers/'+k+'/',q='layers/'+k+'/',p=routes[i],r=fits.find(f=>f.key===k),hold=p.route==='hold'
   if((!r)!==hold||p.key!==k)throw Error('Incorrect selection')
   const {w}=require('../source/output/'+k+'/registration.json')
   let item={key:k,name:s.name,group:s.group.replace('.zip',''),route:p.route,flags:hold?p.reasons:p.checks,w,ref:im(d+'reference.webp'),r:r||null}
   if(!hold)Object.assign(item,{study:await study(q),front:im(q+'front.webp'),back:im(q+'back.webp')})
   atlas.push(item)
 }
 fs.writeFileSync('atlas.json',JSON.stringify(atlas))
}
pack().catch(e=>{console.error(e);process.exit(1)})
