'use strict'
// A second study. The frozen hair decision has priority. The two new
// classifiers see only other portraits' guides, never this portrait's marks.
const fs=require('node:fs')
const {join}=require('node:path')
const sharp=require('sharp')
const {source,hash,read,write,validate,random}=require('./data.cjs')
const {W,H,N,texture,prepare,label}=require('./vision.cjs')
const {boost,probability}=require('./learn.cjs')
const {save}=require('./run.cjs')
const names=['body','clothes','face','hair']

async function mask(path){
  if(typeof path!=='string'||path.length>5000||!/^[MLQCHVZ .0-9,-]+$/.test(path))throw Error('Invalid outline')
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="256" height="384" viewBox="0 0 200 300"><path d="'+path+'"/></svg>'
  return sharp(Buffer.from(svg)).ensureAlpha().extractChannel('alpha').raw().toBuffer()
}
async function guide(row,marks){
  const body=await mask(row.body),face=await mask(row.face)
  const map=new Uint8Array(N)
  for(let i=0;i<N;i++){
    map[i]=label(marks.polys,i%W,Math.floor(i/W))?3:face[i]>127?2:body[i]>127?0:1
  }
  return map
}
function boundaries(map){
  const uncertain=new Uint8Array(N)
  for(let i=0;i<N;i++){
    if((!i||i%W===0||map[i]===map[i-1])&&(i<W||map[i]===map[i-W]))continue
    for(let b=-3;b<=3;b++)for(let a=-3;a<=3;a++){
      if(a*a+b*b<=9&&i%W+a>=0&&i%W+a<W)uncertain[i+a+b*W]=1
    }
  }
  return uncertain
}
function compare(guess,truth,uncertain,rgba){
  const scores=names.map(()=>({hit:0,miss:0,leak:0,pixels:0,ignored:0}))
  for(let i=0;i<N;i++){
    if(rgba[4*i+3]<128)continue
    const a=guess[i],b=truth[i]
    scores[a].pixels++
    if(uncertain[i]){scores[b].ignored++;continue}
    if(a===b)scores[b].hit++
    else{scores[a].leak++;scores[b].miss++}
  }
  return scores
}
function samples(q,map,uncertain,seed){
  const pixel=texture(q),rand=random(seed),points=[]
  for(let i=0;i<N;i++){
    if(q.data[i*4+3]<128||map[i]===3||uncertain[i]||rand()>.014)continue
    points.push([map[i],...pixel(i%W,Math.floor(i/W))])
  }
  return points
}
function training(rows,fold){
  return rows.filter(r=>r.fold!==fold).flatMap(r=>r.points)
}
function classify(q,models,hair){
  const pixel=texture(q),guess=new Uint8Array(N).fill(1)
  for(let i=0;i<N;i++){
    if(hair[i]){guess[i]=3;continue}
    if(q.data[i*4+3]<1)continue
    const x=pixel(i%W,Math.floor(i/W))
    if(probability(models.face,x)>=.5)guess[i]=2
    else if(probability(models.body,x)>=.5)guess[i]=0
  }
  return guess
}
// The native hair outline is retained, even along a partially occupied cell.
function split(rgba,guess,hair){
  const parts=names.map(()=>Buffer.alloc(rgba.length)),counts=names.map(()=>0)
  for(let j=0;j<rgba.length;j+=4){
    const i=Math.floor(j/16384)*W+Math.floor(j%4096/16)
    const k=hair[j+3]?3:guess[i]===3?1:guess[i]
    if(rgba[j+3])counts[k]++
    parts[k].writeUInt32LE(rgba.readUInt32LE(j),j)
  }
  return {parts,counts}
}
function verify(rgba,parts){
  if(parts.length!==4||parts.some(p=>p.length!==rgba.length))throw Error('Wrong layers')
  for(let j=0;j<rgba.length;j+=4){
    const value=rgba.readUInt32LE(j)
    let n=0
    for(const part of parts){
      const v=part.readUInt32LE(j)
      if(!v)continue
      if(++n>1||value!==v)throw Error('Overlap or changed bytes')
    }
    if(!n&&value)throw Error('Hole')
  }
}
async function evaluate(root,out,dest){
  const guides=read(join(root,'guides.json')),marks=read(join(root,'marks.json'))
  const trial=read(join(out,'audit.json')).results,rows=read(join(root,'blind.json'))
  for(const list of [rows,guides,marks,trial])validate(list,50)
  fs.mkdirSync(dest,{mode:0o700})
  const data=[]
  for(const [i,row] of rows.entries()){
    if([guides,marks,trial].some(a=>a[i].sha256!==row.sha256||a[i].id!==row.id))throw Error('Mixed inputs')
    const truth=await guide(guides[i],marks[i]),uncertain=boundaries(truth)
    const q=await prepare(source(join(root,'src'),row))
    data.push({fold:i%5,points:samples(q,truth,uncertain,512+i),truth,uncertain})
  }
  const results=[]
  for(let fold=0;fold<5;fold++){
    const examples=training(data,fold)
    const fit=(k,points)=>boost(points.map(([v,...x])=>[+(v===k),...x]),{rounds:42,depth:5,leaf:15})
    const models={face:fit(2,examples),body:fit(0,examples.filter(p=>p[0]!==2))}
    for(let i=fold;i<rows.length;i+=5){
      const row=rows[i],{id}=row,{truth,uncertain}=data[i]
      const q=await prepare(source(join(root,'src'),row))
      const bytes=fs.readFileSync(join(out,id+'-hair.png'))
      if(hash(bytes)!==trial[i].hashes.hair)throw Error('Hair changed')
      const hair=await sharp(bytes).ensureAlpha().raw().toBuffer()
      const small=await sharp(bytes).resize(W,H).extractChannel('alpha').raw().toBuffer()
      const guess=classify(q,models,small.map(a=>+(a>=128)))
      const scores=compare(guess,truth,uncertain,q.data)
      const {parts,counts}=split(q.rgba,guess,hair)
      if(!hair.equals(parts[3]))throw Error('Changed hair')
      const hashes={},decoded=[]
      for(const [k,name] of names.entries()){
        const file=join(dest,id+'-'+name+'.png')
        hashes[name]=await save(file,parts[k])
        decoded.push(await sharp(file).ensureAlpha().raw().toBuffer())
      }
      verify(q.rgba,decoded)
      const packed=Buffer.alloc(N*3)
      for(let j=0;j<N;j++){
        packed[3*j]=guess[j]*80
        packed[3*j+1]=truth[j]*80
        packed[3*j+2]=uncertain[j]?255:0
      }
      const grid=await sharp(packed,{raw:{width:W,height:H,channels:3}})
        .png({palette:true,colours:64,dither:0}).toBuffer()
      if(!packed.equals(await sharp(grid).removeAlpha().raw().toBuffer()))throw Error('Map changed')
      fs.writeFileSync(join(dest,id+'-map.png'),grid,{flag:'wx',mode:0o600})
      results[i]={...row,fold,scores,hashes,counts,grid:hash(grid),approved:false}
    }
    console.log('Verified fold',fold+1)
  }
  write(join(dest,'parts.json'),{names,results})
  for(const [k,name] of names.entries()){
    const n=key=>results.reduce((a,r)=>a+r.scores[k][key],0)
    console.log(name,n('hit'),n('miss'),n('leak'))
  }
}
if(require.main===module)evaluate(...process.argv.slice(2))
module.exports={names,guide,boundaries,compare,training,split,verify,evaluate}
