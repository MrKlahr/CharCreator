'use strict'
const fs=require('node:fs')
const {join}=require('node:path')
const sharp=require('sharp')
const {prepare}=require('./vision.cjs')
const {read,write,source,hash,validate}=require('./data.cjs')
const {infer}=require('./cut.cjs')
const raw={width:1024,height:1536,channels:4}

function verify(source,hair,other){
  if(source.length!==hair.length||source.length!==other.length)throw Error('Layer size mismatch')
  for(let i=0;i<source.length;i+=4){
    const fg=hair[i+3]?hair:other,bg=fg===hair?other:hair
    for(let k=i;k<i+4;k++)if(source[k]!==fg[k]||bg[k]!==0)throw Error('Changed or overlapping pixel')
  }
}
async function save(file,rgba){
  const buffer=await sharp(rgba,{raw}).png().toBuffer()
  fs.writeFileSync(file,buffer,{flag:'wx',mode:0o600})
  return hash(buffer)
}
async function run(root,out){
  const bytes=fs.readFileSync(join(root,'model.json')),model=JSON.parse(bytes)
  if(model.version!==25||model.prior.length!==150)throw Error('Expected final model')
  const rows=read(join(root,'blind.json'))
  validate(rows,50,model.prior)
  if(rows.some((r,i)=>Object.keys(r).sort().join()!=='id,sha256'||r.id!==String(i+1).padStart(2,'0')))
    throw Error('Unexpected input metadata')
  fs.mkdirSync(out,{mode:0o700})
  const results=[]
  for(const row of rows){
    const q=await prepare(source(join(root,'src'),row))
    const {hair,rest,...decision}=infer(q,model)
    const file=key=>join(out,row.id+'-'+key+'.png')
    const hashes={hair:await save(file('hair'),hair),rest:await save(file('rest'),rest)}
    const decode=k=>sharp(file(k)).ensureAlpha().raw().toBuffer()
    verify(q.rgba,await decode('hair'),await decode('rest'))
    results.push({...row,...decision,hashes})
    if(results.length%10===0)console.log('Verified',results.length)
  }
  write(join(out,'audit.json'),{model:hash(bytes),results})
  console.log('Audit',hash(fs.readFileSync(join(out,'audit.json'))))
}
if(require.main===module)run(...process.argv.slice(2))
module.exports={run,save,verify,raw}
