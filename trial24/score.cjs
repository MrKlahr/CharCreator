'use strict'
const fs=require('node:fs')
const {join}=require('node:path')
const sharp=require('sharp')
const {sha,read}=require('./train.cjs')

function assess(rows){
  const assigned=rows.filter(t=>t.body!=='hold')
  const special=rows.filter(t=>t.reference==='special')
  const stats={total:rows.length,assigned:assigned.length,matched:assigned.filter(t=>t.body===t.reference).length,
    special:special.length,specialHeld:special.filter(t=>t.body==='hold').length,
    hair:rows.filter(t=>t.pixels>0).length}
  for(const layer of ['baseline','hair']){
    const confusion={hit:0,miss:0,leak:0,clean:0}
    for(const t of rows)for(const p of t.points){
      confusion[p.expected?(p[layer]?'hit':'miss'):(p[layer]?'leak':'clean')]++
    }
    const {hit,miss,leak}=confusion
    stats[layer+'Points']={...confusion,f1:2*hit/(2*hit+miss+leak||1)}
  }
  return stats
}
async function score(root,out){
  const sample=read(join(root,'sample.json')),marks=read(join(root,'marks.json'))
  const audit=read(join(out,'audit.json'))
  const rows=[]
  if(sample.length!==50||marks.length!==50||audit.results.length!==50)throw Error('Invalid review size')
  for(const [i,t] of audit.results.entries()){
    const src=sample[i],{id,reference,positive,negative}=marks[i]
    if(src.id!==id||t.id!==id||src.sha256!==t.sha256)throw Error('Mismatched review')
    if(!['standard','compact','broad','special'].includes(reference)||!negative.length)throw Error('Missing reference')
    const points=[]
    for(const [expected,list] of [[true,positive],[false,negative]]){
      for(const [x,y] of list){
        if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=1024||y<0||y>=1536)throw Error('Bad point')
        points.push({x,y,expected})
      }
    }
    const file=join(root,'src',id+'.png')
    if(sha(fs.readFileSync(file))!==t.sha256)throw Error('Changed input')
    const alpha=file=>sharp(file).extractChannel('alpha').raw().toBuffer()
    const source=await alpha(file)
    for(const p of points)if(source[p.y*1024+p.x]<128)throw Error('Transparent review point '+id)
    for(const key of ['baseline','hair']){
      const path=join(out,id+'-'+key+'.png')
      if(sha(fs.readFileSync(path))!==t.hashes[key])throw Error('Changed layer')
      const a=await alpha(path)
      for(const p of points)p[key]=a[p.y*1024+p.x]>0
    }
    rows.push({...t,name:src.name,kind:src.kind,reference,points})
  }
  const summary=assess(rows)
  console.log(summary)
  fs.writeFileSync(join(out,'report.json'),JSON.stringify({summary,rows},null,2))
}
if(require.main===module)score(process.argv[2],process.argv[3])
module.exports={assess}
