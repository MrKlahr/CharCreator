'use strict'
// Replay review decisions locally against the exact sources. Holds have
// no fitted body or released image, even if a layer scored well.
const fs=require('node:fs')
const {join}=require('node:path')
const sharp=require('sharp')
const {hash,read,write,validate,source}=require('./data.cjs')
const {save,verify}=require('./run.cjs')

function choice(row,edit){
  if(typeof edit.id!=='string'||edit.id!==row.id||row.sha256!==edit.sha256)throw Error('Wrong source')
  if(!['','hold','standard','broad','compact'].includes(edit.frame)||
     !['','before','after','clear','hold'].includes(edit.pick))throw Error('Invalid review choice')
  return {id:row.id,sha256:row.sha256,frame:edit.frame||row.after.body,
    pick:edit.pick||'after',approved:false}
}
async function apply(root,previous,out,decisions,dest){
  const review=read(decisions)
  if(review.trial!==25||!Array.isArray(review.edits)||review.edits.length>50)throw Error('Expected Trial 25 decisions')
  const rows=read(join(out,'report.json')).rows
  validate(rows,50)
  validate(review.edits,review.edits.length)
  const selected=review.edits.map(edit=>{
    const row=rows.find(t=>t.id===edit.id)
    if(!row)throw Error('Unknown portrait')
    return choice(row,edit)
  })
  fs.mkdirSync(dest,{mode:0o700})
  for(const entry of selected){
    if(entry.pick==='hold')continue
    const rgba=await sharp(source(join(root,'src'),entry)).ensureAlpha().raw().toBuffer()
    let hair=Buffer.alloc(rgba.length)
    if(entry.pick!=='clear'){
      const folder=entry.pick==='before'?previous:out
      const t=read(join(folder,'audit.json')).results.find(t=>t.id===entry.id)
      const bytes=fs.readFileSync(join(folder,entry.id+'-hair.png'))
      if(t?.sha256!==entry.sha256||hash(bytes)!==t.hashes.hair)throw Error('Wrong layer')
      hair=await sharp(bytes).ensureAlpha().raw().toBuffer()
    }
    const rest=Buffer.from(rgba)
    for(let i=0;i<hair.length;i+=4)if(hair[i+3])rest.fill(0,i,i+4)
    verify(rgba,hair,rest)
    for(const [key,data] of Object.entries({hair,rest}))await save(join(dest,entry.id+'-'+key+'.png'),data)
  }
  write(join(dest,'decisions.json'),selected)
}
if(require.main===module)apply(...process.argv.slice(2))
module.exports={choice,apply}
