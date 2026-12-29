'use strict'
const fs=require('node:fs')
const {join}=require('node:path')
const {createHash}=require('node:crypto')
const {measure,classes,trainBody,select}=require('./measure.cjs')
const {sample,trainHair}=require('./hair.cjs')
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const read=file=>JSON.parse(fs.readFileSync(file))

function checkSources(rows,count,prior=[]){
  const keys=new Set(),digests=new Set(prior)
  if(rows.length!==count)throw Error('Incorrect sample size')
  for(const {id,sha256} of rows){
    if(!/^[of]?\d\d$/.test(id)||keys.has(id))throw Error('Unexpected or duplicate source key')
    if(!/^[0-9a-f]{64}$/.test(sha256)||digests.has(sha256))throw Error('Duplicate or malformed digest')
    keys.add(id);digests.add(sha256)
  }
}
function source(root,folder,{id,sha256}){
  const bytes=fs.readFileSync(join(root,folder,id+'.png'))
  if(sha(bytes)!==sha256)throw Error('Source changed '+id)
  return bytes
}
function validateBody(rows){
  const matrix=Array.from({length:4},()=>[0,0,0,0])
  for(let fold=0;fold<5;fold++){
    const forest=trainBody(rows.filter((_,i)=>i%5!==fold))
    rows.forEach(({x,y},i)=>{
      if(i%5!==fold)return
      const {body}=select(forest,x)
      matrix[y][body==='hold'?3:classes.indexOf(body)]++
    })
  }
  return matrix
}
async function fit(root,preview=false){
  const controls=read(join(root,'dev.json')),guides=read(join(root,'guides.json'))
  checkSources(controls,100)
  const bodies=[],hair=[],validation=[]
  for(const [i,t] of controls.entries()){
    const q=await measure(source(root,'dev',t))
    const y=classes.indexOf(t.body)
    if(y===-1&&!['multiple','animal','custom'].includes(t.body))throw Error('Missing class')
    bodies.push({x:q.body,y:y===-1?3:y})
    if(guides[t.id]){
      if(preview&&i%5===1)validation.push(t.id)
      else hair.push(...sample(q,guides[t.id],2403+i))
    }
    if(!q.body.every(Number.isFinite))throw Error('Invalid measurements '+t.id)
    if(i%20===19)console.log('Measured',i+1)
  }
  const matrix=validateBody(bodies)
  console.log({matrix,hairSamples:hair.length,validation})
  const model=JSON.stringify({body:trainBody(bodies),hair:trainHair(hair),
    prior:controls.map(t=>t.sha256),matrix,validation})
  fs.writeFileSync(join(root,preview?'preview.json':'model.json'),model,{flag:'wx'})
  console.log('Model',sha(model))
}
if(require.main===module)fit(process.argv[2],process.argv[3]==='--preview')
module.exports={sha,read,checkSources,source,validateBody}
