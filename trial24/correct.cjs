'use strict'
const fs=require('node:fs')
const {join}=require('node:path')
const sharp=require('sharp')
const {sha,read,source}=require('./train.cjs')
const {verify}=require('./run.cjs')
const raw={width:1024,height:1536,channels:4}

// Brush coordinates are integers on the source, independent of browser zoom.
// Fill a round-ended stroke by testing distance to each line segment.
function strokeMask(mask,{tool,width,points}){
  if(tool==='clear'){mask.fill(0);return}
  if(!['add','erase'].includes(tool)||!Number.isInteger(width)||width<4||width>120||
     !Array.isArray(points)||!points.length)throw Error('Invalid stroke')
  for(const p of points)if(!Array.isArray(p)||p.length!==2||
    !p.every(Number.isInteger)||p[0]<0||p[0]>=1024||p[1]<0||p[1]>=1536)throw Error('Invalid point')
  const radius=width/2
  for(let i=0;i<points.length;i++){
    const [x,y]=points[i],[u,v]=points[Math.max(0,i-1)],dx=u-x,dy=v-y
    const l=Math.max(0,Math.ceil(Math.min(x,u)-radius)),r=Math.min(1023,Math.max(x,u)+radius)
    const t=Math.max(0,Math.ceil(Math.min(y,v)-radius)),b=Math.min(1535,Math.max(y,v)+radius)
    const length=dx*dx+dy*dy||1
    for(let j=t;j<=b;j++)for(let k=l;k<=r;k++){
      const s=Math.max(0,Math.min(1,((k-x)*dx+(j-y)*dy)/length))
      if((x+s*dx-k)**2+(y+s*dy-j)**2<=radius**2)mask[j*1024+k]=tool==='add'?255:0
    }
  }
}

async function apply(root,out,corrections,dest){
  const {trial,edits}=read(corrections),{results}=read(join(out,'audit.json'))
  if(trial!==24||!Array.isArray(edits)||edits.length>50)throw Error('Invalid review file')
  const seen=new Set(),review=[]
  fs.mkdirSync(dest,{mode:0o700})
  for(const {id,sha256,choice,strokes} of edits){
    const t=results.find(t=>t.id===id)
    if(!/^\d{2}$/.test(id)||seen.has(id)||!t||sha256!==t.sha256)throw Error('Wrong portrait')
    if(!['','hold','standard','broad','compact'].includes(choice)||!Array.isArray(strokes))
      throw Error('Invalid correction')
    seen.add(id)
    const bytes=fs.readFileSync(join(out,id+'-hair.png'))
    if(sha(bytes)!==t.hashes.hair)throw Error('Wrong automatic mask')
    const mask=await sharp(bytes).extractChannel('alpha').raw().toBuffer()
    for(const stroke of strokes)strokeMask(mask,stroke)
    const rgba=await sharp(source(root,'src',t)).ensureAlpha().raw().toBuffer()
    const rest=Buffer.from(rgba),hair=Buffer.alloc(rest.length)
    for(let i=0;i<mask.length;i++)if(mask[i]&&rgba[i*4+3]){
      rgba.copy(hair,i*4,i*4,i*4+4)
      rest.fill(0,i*4,i*4+4)
    }
    verify(rgba,hair,rest)
    for(const [key,data] of Object.entries({rest,hair}))
      await sharp(data,{raw}).png().toFile(join(dest,id+'-'+key+'.png'))
    review.push({id,sha256,body:choice||t.body,strokes:strokes.length,approved:false})
  }
  fs.writeFileSync(join(dest,'choices.json'),JSON.stringify(review,null,2))
}
if(require.main===module)apply(...process.argv.slice(2))
module.exports={strokeMask,apply}
