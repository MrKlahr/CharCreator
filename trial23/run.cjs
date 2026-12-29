'use strict'
// Read frozen data only. No code from the earlier study is loaded.
const fs=require('node:fs'),path=require('node:path')
const {createHash}=require('node:crypto')
const assert=require('node:assert/strict')
const sharp=require('sharp')
const {check,readMarks}=require('./check.cjs')
const {support}=require('./signal.cjs')
const {recheck}=require('./recheck.cjs')
const {trace}=require('./trace.cjs')
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const manifest='41d255d0863869366878b6210ab04675e6a840d4f6ff748b4b1e6603c117e99d'
function archive(root){
  const bytes=fs.readFileSync(path.join(root,'SHA256SUMS'))
  assert.equal(hash(bytes),manifest,'Expected the original Trial 20–21 receipt')
  const files=new Map(bytes.toString().trimEnd().split('\n').map(line=>[line.slice(66),line.slice(0,64)]))
  return name=>{
    assert(files.has(name),'Missing archive entry')
    const b=fs.readFileSync(path.join(root,name))
    assert.equal(hash(b),files.get(name),'Changed file '+name)
    return b
  }
}
function history(){
  const evidence=require('../pipeline/evidence.json')
  const rows=require('../pipeline/review/results.json')
  const decisions=new Map(rows.map(r=>[evidence[r.key].meta.sha,r.action]))
  assert.equal(decisions.size,50)
  return decisions
}
function roster(read,marks){
  const saved=history()
  const sources=[],seen=new Set()
  for(const group of ['original','fresh']){
    const rows=JSON.parse(read('paired/'+group+'/results.json'))
    assert.equal(rows.length,50)
    for(const {key,name,sha256,action,checks,notes} of rows){
      assert(!seen.has(sha256),'Repeated source')
      assert(Object.hasOwn(marks,sha256),'Missing source review for '+group+' '+key)
      seen.add(sha256)
      const priorHold=action!=='Review'||checks!==10
      assert.equal(saved.has(sha256),group==='original','Historical source mismatch')
      const historical=saved.get(sha256)??null
      sources.push({group,key,name,sha256,priorHold,historical,notes})
    }
  }
  assert.equal(Object.keys(marks).length,100,'Unexpected source reviews')
  return sources
}
async function pixels(b){
  const {data,info}=await sharp(b,{limitInputPixels:16000000}).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  assert.equal(info.channels,4)
  return {w:info.width,h:info.height,data}
}
function alpha(data){
  const out=Buffer.alloc(data.length/4)
  for(let i=0;i<out.length;i++)out[i]=data[i*4+3]
  return out
}
function combined(front,back){
  const bytes=Buffer.from(back)
  for(let j=0;j<bytes.length;j+=4)
    if(front[j+3])front.copy(bytes,j,j,j+4)
  return bytes
}
function counts(items,by){
  const totals={}
  for(const t of items)totals[by(t)]=(totals[by(t)]||0)+1
  return totals
}
async function run(root,file,out){
  sharp.concurrency(1)
  sharp.cache(false)
  const read=archive(root),raw=fs.readFileSync(file),marks=JSON.parse(raw)
  const entries=roster(read,marks)
  fs.mkdirSync(out,{mode:0o700})
  const save=(name,bytes)=>fs.writeFileSync(path.join(out,name),bytes,{flag:'wx',mode:0o600})
  const cards=[],items=[]
  for(const t of entries){
    const {group,key,sha256,priorHold}=t
    const base='paired/'+group+'/'+key+'/'
    const source=read((group==='original'?'prepared/source/inputs/':'fresh-inputs/')+key+'.png')
    assert.equal(hash(source),sha256)
    const pic=await pixels(source),{w,h,data}=pic
    const format={raw:{width:w,height:h,channels:4}}
    const record=marks[sha256]
    const {body,points}=readMarks(record,w,h)
    const item={...t,w,h,body,points}
    const input={w,h,src:alpha(data),record,priorHold,historical:t.historical}
    const preview=async image=>'data:image/webp;base64,'+(await image.webp({quality:90}).toBuffer()).toString('base64')
    const card={source:await preview(sharp(source).resize(priorHold?252:600))}
    if(!priorHold){
      const {region,votes}=JSON.parse(read(base+'analysis.json'))
      const eyes=votes[0].eyes,chin=region.chin
      const layers=[]
      for(const file of ['front.png','back.png']){
        const layer=await pixels(read(base+file))
        assert.equal(layer.w,w);assert.equal(layer.h,h)
        layers.push(layer.data)
      }
      const old=combined(...layers)
      const signal=support(pic,eyes)
      Object.assign(input,{cut:alpha(old),eyes,chin,signal})
      item.proposal={eyes,chin,signal}
      if (signal<.5 && !['animal','multiple','custom','unknown'].includes(body)) {
        const retry=recheck(pic,votes)
        if(retry){
          item.retry=retry
          if(points.length){
            const d=Math.hypot(points[0][0]-points[1][0],points[0][1]-points[1][1])
            item.retry.errors=retry.eyes.map(([x,y],i)=>+Math.hypot(x-points[i][0],y-points[i][1]).toFixed(2))
            item.retry.agrees=item.retry.errors.every(error=>error<=.19*d)
          }
        }
      }
      card.before=await preview(sharp(old,format).trim({threshold:1}).resize({width:460,height:540,fit:'inside'}))
    }
    item.original=check(input)
    if(record.outline){
      assert(!priorHold && points.length>=4,'A trace needs a candidate and independent marks')
      const revised=trace(pic,record.outline)
      const eyes=points.slice(0,2),signal=support(pic,eyes)
      const review=check({...input,eyes,chin:points[3][1],signal,cut:alpha(revised)})
      item.guided={...review,signal}
      const b=await sharp(revised,format).png().toBuffer()
      item.guided.artifact=group+'-'+key+'.png'
      item.guided.sha256=hash(b)
      save(item.guided.artifact,b)
      card.after=await preview(sharp(b).trim({threshold:1}).resize({width:460,height:540,fit:'inside'}))
    }
    items.push(item)
    cards.push({...item,...card})
  }
  const guided=items.filter(t=>t.guided)
  const summary={receipt:manifest,marks:hash(raw),sources:items.length,approved:0,
    original:counts(items,t=>t.original.route),
    frames:counts(items,t=>t.body),guided:counts(guided,t=>t.guided.route),
    weakEyeSupport:items.filter(t=>t.original.reasons.includes('Weak support around eyes')).length,
    newPairs:items.filter(t=>t.retry).length,
    pairsWithinTolerance:items.filter(t=>t.retry?.agrees).length,
    missingTop:items.filter(t=>t.original.reasons.includes('Top of head missing')).length}
  save('audit.json',JSON.stringify({summary,items},null,2)+'\n')
  const template=fs.readFileSync(path.join(__dirname,'review.html'),'utf8')
  const content=JSON.stringify({summary,cards,marks}).replaceAll('<','\\u003c')
  save('Trial-23.html',template.replace('/*STUDY*/',()=>content))
  console.log(summary)
}
if(require.main===module)run(...process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1})
module.exports={archive,roster,combined,history}
