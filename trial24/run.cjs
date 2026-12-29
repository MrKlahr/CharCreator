'use strict'
const fs=require('node:fs')
const {join}=require('node:path')
const sharp=require('sharp')
const {W,H,measure,select}=require('./measure.cjs')
const {segment,partition}=require('./hair.cjs')
const {sha,read,source,checkSources}=require('./train.cjs')
const raw={width:1024,height:1536,channels:4}

function verify(source,hair,rest){
  if(source.length!==hair.length||source.length!==rest.length)throw Error('Size mismatch')
  for(let i=0;i<source.length;i+=4){
    const fg=hair[i+3]?hair:rest,bg=fg===hair?rest:hair
    for(let k=i;k<i+4;k++)if(bg[k]!==0||fg[k]!==source[k])throw Error('Overlapping or changed pixel')
  }
}
function oldMask(q){
  const mask=new Uint8Array(W*H)
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    if(q.data[4*(y*W+x)+3]&&q.baseline(x,y))mask[y*W+x]=1
  }
  return mask
}
async function png(data,file){
  const buf=await sharp(data,{raw}).png().toBuffer()
  fs.writeFileSync(file,buf,{flag:'wx'})
  return sha(buf)
}
async function infer(bytes,model){
  const q=await measure(bytes)
  const decision=select(model.body,q.body)
  const {mask,peak}=segment(q,model.hair)
  const layers=partition(q,mask)
  const baseline=partition(q,oldMask(q)).hair
  return {decision,peak,layers,baseline,rgba:q.rgba}
}
async function run(root,out){
  const bytes=fs.readFileSync(join(root,'model.json'))
  const model=JSON.parse(bytes)
  if(model.validation.length||model.prior.length!==100)throw Error('Use final model only')
  const rows=read(join(root,'blind.json'))
  checkSources(rows,50,model.prior)
  if(rows.some(r=>Object.keys(r).sort().join()!=='id,sha256'))throw Error('Unexpected input metadata')
  fs.mkdirSync(out,{mode:0o700})
  const results=[]
  for(const row of rows){
    const {id}=row
    const {decision,peak,layers,baseline,rgba}=await infer(source(root,'src',row),model)
    const file=key=>join(out,id+'-'+key+'.png')
    const hashes={}
    for(const [key,data] of Object.entries({hair:layers.hair,rest:layers.rest,baseline})){
      hashes[key]=await png(data,file(key))
    }
    const decode=key=>sharp(file(key)).ensureAlpha().raw().toBuffer()
    verify(rgba,await decode('hair'),await decode('rest'))
    results.push({...row,...decision,pixels:layers.pixels,peak:Math.round(peak*1000)/1000,hashes,
      approved:false})
    if(results.length%10===0)console.log('Verified',results.length)
  }
  const audit=JSON.stringify({model:sha(bytes),results},null,2)
  fs.writeFileSync(join(out,'audit.json'),audit,{flag:'wx'})
  console.log('Results',sha(audit))
}
if(require.main===module)run(process.argv[2],process.argv[3])
module.exports={verify,infer}
