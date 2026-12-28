'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const sharp=require('sharp')
const {sha,hashes}=require('./build.cjs')
const {validate}=require('./render.cjs')
const {original}=require('../trial19/cohorts.json')
const {tests}=require('../trial19/geometry.cjs')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
async function mask(file,w,h){
  const image=sharp(file),meta=await image.metadata()
  assert.ok(meta.format==='png'&&meta.width===w&&meta.height===h&&meta.channels===1&&meta.depth==='uchar')
  return image.greyscale().raw().toBuffer()
}
async function verify(root,out){
  const prep=validate(root)
  const base=path.join(__dirname,'..')
  const verifyCode=lock=>assert.deepEqual(hashes(base,Object.keys(lock)),lock)
  verifyCode(prep.lock)
  const status=read(path.join(out,'complete.json')),stamp=read(path.join(out,'started.json'))
  assert.equal(sha(fs.readFileSync(path.join(root,'complete.json'))),stamp.prep)
  assert.deepEqual(stamp.lock,status.lock);verifyCode(status.lock)
  assert.equal(status.visualApproval,false)
  const results=read(path.join(out,'results.json'))
  const quality=read(path.join(root,'quality.json'))
  const evidence=read(path.join(root,'evidence.json'))
  const prior=require('../pipeline/review/results.json')
  const checks=read(path.join(out,'geometry.json'))
  assert.equal(results.length,original.length)
  const count={cuts:0,front:0,back:0,recovered:0,estimated:0,removed:0,passes:0,tested:0}
  const actions={}
  for(const [index,{key:k,name}] of original.entries()){
    const item=results[index],old=prior[index],q=quality[k]
    assert.equal(item.key,k);assert.equal(item.name,name);assert.equal(item.previous,old.action)
    assert.equal(item.reviewRequired,true)
    if(old.action.endsWith('held'))assert.equal(item.action,old.action)
    if(old.action==='Review')assert.notEqual(item.action,'No flag')
    actions[item.action]=(actions[item.action]||0)+1
    const render=path.join(out,k)
    if(old.action==='Body held'){
      assert.ok(!fs.existsSync(render));assert.equal(item.checks,null)
    }else{
      const record=read(path.join(render,'record.json'))
      assert.deepEqual(record.item,item)
      assert.equal(record.art,sha(fs.readFileSync(path.join(render,'after.png'))))
      assert.equal(record.metrics,sha(fs.readFileSync(path.join(render,'geometry.json'))))
      const results=read(path.join(render,'geometry.json'))
      assert.equal(results.length,10)
      assert.deepEqual(results,checks.filter(c=>c.key===k))
      for(const [i,opt] of tests.entries()){
        const result=results[i]
        for(const [key,value] of Object.entries(opt))assert.equal(result[key],value)
        assert.equal(result.index,i)
        const ok=result.frame&&result.join&&result.plant&&result.minStep>0&&(!result.jaw.tested||!result.jaw.missing)
        assert.equal(result.pass,ok)
        count.tested++;if(ok)count.passes++
      }
      assert.equal(results.filter(r=>r.pass).length,item.checks)
    }
    if(!q.cut){assert.equal(old.action,'Body held');continue}
    const {w,h}=evidence[k].meta
    const file=key=>path.join(root,'cuts',k,key+'.png')
    const inferred=await mask(file('inferred'),w,h),edits=await mask(file('edits'),w,h)
    const raw=async name=>{
      const {data,info}=await sharp(name).ensureAlpha().raw().toBuffer({resolveWithObject:true})
      assert.equal(info.width,w);assert.equal(info.height,h);assert.equal(info.channels,4)
      return data
    }
    const source=await raw(path.join(root,'source','inputs',k+'.png'))
    const front=await raw(file('front')),back=await raw(file('back'))
    const audit={front:0,back:0,recovered:0,estimated:0,removed:0}
    for(let i=0;i<edits.length;i++){
      const n=4*i,j=n+3,edit=edits[i],visible=front[j]||back[j]
      if(edit>3||inferred[i]!== (edit===3?255:0))throw Error('Incorrect repair mask '+k)
      if(front[j]&&back[j])throw Error('Overlapping layers '+k)
      if(visible){
        const layer=front[j]?front:back
        if(layer===front)audit.front++;else audit.back++
        if(edit===1)throw Error('Removed pixel remains '+k)
        if(edit!==3&&layer.readUInt32LE(n)!==source.readUInt32LE(n))throw Error('Undocumented estimate '+k)
      }else if(edit>1)throw Error('Missing repair '+k)
      if(edit===1)audit.removed++
      if(edit===2)audit.recovered++
      if(edit===3)audit.estimated++
    }
    assert.equal(audit.front,q.counts.front+q.counts.estimated)
    for(const field of ['back','removed','recovered','estimated'])assert.equal(audit[field],q.counts[field])
    count.cuts++
    for(const field in audit)count[field]+=audit[field]
  }
  assert.deepEqual(actions,status.totals)
  assert.equal(count.cuts,45);assert.equal(count.tested,380);assert.equal(count.passes,status.pass)
  const defects=read(path.join(root,'simulated-defects.json'))
  assert.equal(defects.length,status.fits*3)
  assert.equal(defects.filter(t=>t.detected).length,status.detected)
  assert.ok(defects.every(t=>t.changed>0&&!(t.control&&t.detected)))
  return count
}
module.exports={verify}
if(require.main===module)verify(...process.argv.slice(2)).then(console.log).catch(e=>{console.error(e);process.exitCode=1})
