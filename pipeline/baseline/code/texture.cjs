const sharp=require('sharp')
function texture(a,w,h,cx,y0,f){
 let bands=[],fr=0
 for(let v=-.1;v<.71;v+=.1){
  let n=0,s=0,hair=0,vx=0,vy=0,dark=0,lum=0,tan=0,light=0
  for(let y=Math.round(y0+f*v);y<Math.min(h-1,y0+f*(v+.1));y++)
   for(let x=Math.round(cx-f*.22);x<cx+f*.22;x++){
    let i=(y*w+x)*4,[r,g,b]=[a[i],a[i+1],a[i+2]]
    if(a[i+3]<120)continue
    n++;s+=Number(r-b>33&&r-g>21&&g-b>8&&r>105&&r-g>(g-b)*.72)
    tan+=Number(g-b>28&&r-g<(g-b)*1.12&&r>120)
    light+=Number(r-b<86&&r-b>12&&r>150)
    if(r<126&&g<106&&b<108)dark++
    lum+=r+g+b
    vx+=Math.abs(a[i-4]-r);vy+=Math.abs(a[i-w*4]-r)
   }
  bands.push({lum:Math.round(lum/n/3),skin:s/n,gold:tan/n,dark:dark/n,vx:vx/n,vy:vy/n,pale:light/n})
 }
 const avg=(k,n=4)=>bands.slice(1,n+1).reduce((a,r)=>a+r[k],0)/n
 const low=(k,n=4)=>Math.min(...bands.slice(1,n+1).map(r=>r[k]))
 return {bands,d:low('dark'),gold:low('gold'),x:avg('vx'),y:avg('vy'),color:avg('skin'),light:avg('pale'),luma:avg('lum')}
}
module.exports=texture
if(require.main===module)(async()=>{
for(const r of require('../source/fits.json')){
 const k=r.key,g=r.ref
 let a=await sharp('source/inputs/'+k+'.png').ensureAlpha().raw().toBuffer({resolveWithObject:true})
 let t=texture(a.data,a.info.width,a.info.height,g.fx,g.cy,g.px)
 console.log(k,[t.d,t.gold,t.x,t.y,t.color,t.light,t.luma].map(z=>Math.round(z*10)/10).join(' '),t.bands.map(r=>Math.round(r.lum/10)).join(','))
}
})()
