const fs=require('fs'),{loadImage,createCanvas:make}=require('@napi-rs/canvas'),sharp=require('sharp')
const Fit=require('../engine/fit.cjs'),Rig=require('../engine/rig.cjs'),Studio=require('../engine/render.cjs')
const {W,H,G}=Rig,inspect=require('../engine/cheeks.cjs')
sharp.cache(false);sharp.concurrency(1)
function check(out){
 const {m,soles,art,cap,body}=out
 const a=art.getContext('2d').getImageData(0,0,W,H).data,b=body.data
 let top=H,bottom=-1,left=W,right=-1,empty=0
 for(let y=0;y<H;y++){
   let row=false
   for(let x=0;x<W;x++){
     const i=(y*W+x)*4
     if(a[i+3]<96)continue
     row=true;left=Math.min(left,x);right=Math.max(right,x)
   }
   if(!row)continue
   if(bottom>=0)empty+=y-bottom-1
   top=Math.min(y,top);bottom=y
 }
 const x0=Math.round(m.x0)-22,y0=Math.round(m.pose.y)-31,h=cap.getContext('2d').getImageData(x0,y0,45,65).data
 let overlap=0,best=0,center=0
 for(let y=0;y<65;y++){
   let line=0,yes=0
   for(let x=0;x<45;x++){
     const i=((y0+y)*W+x+x0)*4
     if(h[(y*45+x)*4+3]>127&&b[i+3]>127){overlap++;line++;best=Math.max(best,line)}else line=0
     if(x>=17&&x<=27&&a[i+3]>127)yes++
   }
   if(yes<4)center++
 }
 const edge=Math.min(left,W-right-1),frame=top>2&&G-bottom<=4&&G>=bottom&&edge>2&&!empty
 const join=best>=9&&overlap>=72&&!center
 const plant=soles.every(f=>f.n>18&&G-f.y<=5)
 return {top,bottom,edge,empty,overlap,best,center,left:soles[0].y,right:soles[1].y,frame,join,plant,minStep:+body.minStep.toFixed(3),pass:frame&&join&&plant&&body.minStep>0}
}

const dev=!!process.env.DEV,root=dev?'../v14/':'',outDir=dev?'cal/':''
const people=JSON.parse(fs.readFileSync(dev?'cal/fits.json':'balanced.json'))
const slot=process.argv[2]===undefined?null:Number(process.argv[2])
const tests=[]
for(let build of [1,0,2,3])for(let short of [false,true])tests.push({build,short,neck:'natural',neckWidth:'natural'})
tests.push({build:0,short:false,neck:'longer',neckWidth:'narrow'},{build:3,short:true,neck:'shorter',neckWidth:'wide'})
const save=async(c,f)=>sharp(Buffer.from(c.getContext('2d').getImageData(0,0,W,H).data.buffer),{raw:{width:W,height:H,channels:4}}).webp({quality:94,alphaQuality:100}).toFile(f+'.webp')
async function run(){
 const all=[],items=[]
 fs.mkdirSync(outDir+'renders',{recursive:true})
 for(const [id,r] of people.entries()){
   if(dev&&process.env.PICKS&&!process.env.PICKS.split(',').includes(r.key))continue
   if(slot!==null && id%3!==slot)continue
   const {key:k,name}=r,d=root+'layers/'+k+'/',prefix=outDir+'renders/'+k+'-'
   const study={data:await sharp(d+'study.png').ensureAlpha().raw().toBuffer()},head=await loadImage(d+'front.webp'),back=await loadImage(d+'back.webp')
   const rows=[]
   let trace
   for(const [idx,opt] of tests.entries()){
     if(idx&&dev&&process.env.QUICK)break
     const out=Studio.paint(r,study,head,{...opt,back,check:true,floor:false,light:idx===0},make,{Fit,Rig})
     const c=inspect(r,out),t={key:k,name,index:idx,...opt,...check(out),jawTest:c.tested,gaps:c.missing??'',samples:c.n??''}
     t.pass=t.pass&&(!c.tested||c.missing===0)
     rows.push(t);all.push(t)
     if(!idx){
       const m=out.m
       const a=make(W,H),g=a.getContext('2d')
       Studio.ground(g,out.soles,r);g.drawImage(out.art,0,0)
       await save(a,prefix+'after')
       trace={x:Math.round(m.x0),y:Math.round(m.pose.y)}
     }
   }
   const ok=rows.filter(t=>t.pass).length
   items.push({key:k,name,...trace,ok,defaultOK:rows[0].pass,hold:r.hold||null,eyes:r.ref.eyes,reference:r.ref.reliable,bridge:!!r.bridge})
   console.log(k,name,ok,rows[0].pass,r.hold||'')
   global.gc?.()
 }
 if(slot!==null){
   fs.writeFileSync('logs/part'+slot+'.json',JSON.stringify({all,items}));return
 }
 finish(all,items)
}
function finish(all,items){
 const summarize=a=>Object.fromEntries(['pass','frame','join','plant','jawTest','gaps','monotone','n'].map(k=>[k,a.filter(t=>k==='n'||(k==='gaps'?t.gaps>0:k==='monotone'?t.minStep>0:t[k])).length]))
 const stats={defaults:summarize(all.filter(r=>!r.index)),builds:summarize(all.filter(r=>r.index<8)),stress:summarize(all.filter(r=>r.index>=8)),overall:summarize(all),perfect:items.filter(i=>i.ok===10).length}
 fs.writeFileSync(outDir+'report.json',JSON.stringify({stats,items},null,2))
 fs.writeFileSync(outDir+'checks.csv',Object.keys(all[0]).join(',')+'\n'+all.map(t=>Object.values(t).map(x=>JSON.stringify(x)).join(',')).join('\n')+'\n')
 console.log(stats)
}
if(process.argv[2]==='merge'){
 const shards=[0,1,2].map(n=>JSON.parse(fs.readFileSync('logs/part'+n+'.json')))
 const sort=(a,b)=>a.key.localeCompare(b.key)||a.index-b.index
 const all=shards.flatMap(r=>r.all).sort(sort),items=shards.flatMap(r=>r.items).sort(sort)
 if(all.length!==people.length*10||items.length!==people.length)throw Error('Missing variants')
 finish(all,items)
}else run().catch(e=>{console.error(e);process.exit(1)})



