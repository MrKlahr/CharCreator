const fs=require('fs'),sharp=require('sharp')
sharp.cache(false);sharp.concurrency(1)
async function run(){
let m=[]
for(let r of require('../source/fits.json')){
 const k=r.key,{w,h,guide:g}=require('../source/output/'+k+'/registration.json')
 const d=await sharp('source/inputs/'+k+'.png').ensureAlpha().extractChannel('alpha').raw().toBuffer(),b=r.base
 const M=await sharp('source/wardrobe/'+k+'.png').ensureAlpha().extractChannel('alpha').raw().toBuffer()
 function runs(a,y,w){
   let count=0,x0=w,x1=0,runs=[],start=-1
   for(let x=0;x<w;x++){
     if(a[w*y+x]>125){x0=Math.min(x,x0);x1=x;count++;if(start===-1)start=x}
     else if(start!==-1){if(x-start>w*.045)runs.push([start,x]);start=-1}
   }
   if(start>=0)runs.push([start,w])
   return {x0,x1,n:runs.length,c:count/w,x:count?(x0+x1)/w-1:0,runs}
 }
 const bottom=[],plate=[],heads=[]
 for(let p=.72;p<.99;p+=.02)bottom.push(runs(d,Math.round(h*p),w))
 for(let p=.845;p<.98;p+=.01)plate.push(runs(M,Math.round(b.h*p),b.w))
 for(let p=0;p<32;p++)heads.push(runs(M,p,b.w))
 let top=heads.filter(r=>r.n===1&&r.c>.038&&r.c<.36).slice(0,12)
 const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)]||0
 let cap={x:median(top.map(p=>.5*(p.x0+p.x1))),y:heads.indexOf(top[0]),width:median(top.map(p=>p.x1-p.x0+1))}
 let data={key:k,feet:median(plate.map(t=>t.n)),leg:median(bottom.map(t=>t.n)),side:Math.round(100*Math.max(...bottom.filter(t=>t.c>.13).map(t=>Math.abs(t.x)),0)),shift:Math.round(100*(Math.max(...bottom.map(t=>t.x))-Math.min(...bottom.map(t=>t.x)))),cap}
 m.push(data)
 console.log(k,data.feet,data.leg,data.side,data.shift,'|',cap.x-b.x,cap.y-b.y,cap.width-b.nw)
}
fs.writeFileSync('metrics.json',JSON.stringify(m,null,2))
}
run()
