// Measure the central crown independently of ears, side locks and headgear.
const {createCanvas,loadImage}=require('@napi-rs/canvas'),fs=require('fs')
;(async()=>{
 const {catalog}=await import('../dist/catalog.mjs'),crown={}
 for(const r of catalog.filter(r=>r.kind==='layers')){
   let caps=[]
   for(const p of r.parts.filter(p=>p.kind==='head'&&!p.accessory&&p.id.includes('head'))){
    const c=createCanvas(864,1280),g=c.getContext('2d')
    g.drawImage(await loadImage('dist/collection/'+r.id+'/'+p.id+'.webp'),0,0)
    const n=r.pins.neck,a=g.getImageData(423,0,19,n).data
    let spans=[]
    for(let x=0;x<19;x++){
      let y=0;while(y<n&&a[(y*19+x)*4+3]<120)y++
      spans.push(n-y)
    }
    caps.push(spans.sort((a,b)=>a-b)[9])
   }
   if(caps.length)crown[r.id]=Math.max(...caps)
 }
 // Look for suspiciously level lower edges well away from the face. The path
 // is non-destructive and only applied to the full-body composition.
 const hems={}
 for(const r of catalog.filter(r=>r.kind==='trial')){
    const c=createCanvas(864,1280),g=c.getContext('2d')
    g.drawImage(await loadImage('dist/collection/'+r.id+'/head.webp'),0,0)
    const a=g.getImageData(0,0,864,1280).data,n=r.pins.neck,b=[],cuts=[]
    for(let x=0;x<864;x++){
      let y=1279
      while(y>n-42&&a[(y*864+x)*4+3]<38)y--
      b.push(y)
    }
    for(let x=0;x<864;){
      const start=x++,y=b[start]
      if(y<n-30)continue
      while(x<864&&Math.abs(b[x]-y)<=3)x++
      if(x-start>=24&&x-start<180&&(start>494||x<370))cuts.push([start,x,y])
    }
    if(cuts.length)hems[r.id]=cuts
 }
 fs.writeFileSync('dist/edges.mjs','// Terminal edge spans measured by tools/crowns.cjs\nexport default '+JSON.stringify(hems)+'\n')
 fs.writeFileSync('dist/crowns.mjs','// Generated from layer alpha by tools/crowns.cjs\nexport default '+JSON.stringify(crown)+'\n')
})()
