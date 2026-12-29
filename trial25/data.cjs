'use strict'
const fs=require('node:fs')
const {join}=require('node:path')
const {createHash}=require('node:crypto')
const {prepare,texture,label,W,H}=require('./vision.cjs')
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const read=file=>JSON.parse(fs.readFileSync(file))
function write(file,value){
  fs.writeFileSync(file,JSON.stringify(value),{flag:'wx',mode:0o600})
}
function validate(rows,size,prior=[]){
  const seen=new Set(prior),keys=new Set()
  if(rows.length!==size)throw Error('Incorrect sample count')
  for(const {id,sha256} of rows){
    if(!/^[ofr]?\d\d$/.test(id)||keys.has(id))throw Error('Invalid portrait key')
    if(!/^[0-9a-f]{64}$/.test(sha256)||seen.has(sha256))throw Error('Invalid or repeated source')
    seen.add(sha256);keys.add(id)
  }
}
function source(root,t){
  if(!/^[ofr]?\d\d$/.test(t.id))throw Error('Unexpected id')
  const bytes=fs.readFileSync(join(root,t.id+'.png'))
  if(hash(bytes)!==t.sha256)throw Error('Changed source '+t.id)
  return bytes
}
function random(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}

async function extract(root,out){
  const data=read(join(root,'dev.json'))
  validate(data,150)
  const records=[]
  for(const [index,t] of data.entries()){
    const q=await prepare(source(join(root,'dev'),t)),body=q.body
    const points=[]
    if(t.polys){
      const features=texture(q),rand=random(2511+index)
      for(let y=q.top;y<Math.min(q.top+195,H);y++)for(let x=0;x<W;x++){
        if(q.data[4*(y*W+x)+3]<64||rand()>.026)continue
        const truth=label(t.polys,x,y)
        if([[3,0],[-3,0],[0,3],[0,-3]].some(([u,v])=>label(t.polys,x+u,y+v)!==truth))continue
        points.push([+truth,...features(x,y).map(v=>Math.round(v*1000)/1000)])
      }
    }
    records.push({body,points})
    if(records.length%30===0)console.log('Measurements',records.length)
  }
  write(out,{receipt:hash(fs.readFileSync(join(root,'dev.json'))),records})
}
if(require.main===module)extract(...process.argv.slice(2))
module.exports={hash,read,write,validate,source,random}
