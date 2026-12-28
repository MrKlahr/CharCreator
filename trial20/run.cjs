'use strict'
const fs=require('node:fs'),path=require('node:path')
const {createHash}=require('node:crypto')
const assert=require('node:assert/strict')
const sharp=require('sharp')
const {createCanvas:make,loadImage}=require('@napi-rs/canvas')
const {verifyInput}=require('../trial19/preflight.cjs')
const {decision}=require('../trial19/policy.cjs')
const {tests,check}=require('../trial19/geometry.cjs')
const {transition}=require('../trial19/join.cjs')
const {refine}=require('./refine.cjs')
const Studio=require('../pipeline/engine/render.cjs'),Fit=require('../pipeline/engine/fit.cjs')
const Rig=require('../pipeline/engine/rig.cjs'),cheeks=require('../pipeline/engine/cheeks.cjs')
const {W,H}=Rig
const sha=b=>createHash('sha256').update(b).digest('hex')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const write=(file,data)=>fs.writeFileSync(file,data,{flag:'wx',mode:0o600})
const save=(file,v)=>write(file,JSON.stringify(v,null,2)+'\n')
const hashes=(dir,names)=>Object.fromEntries(names.map(n=>[n,sha(fs.readFileSync(path.join(dir,n)))]))
function lock(){
  const files=['trial19/cohorts.json','trial19/archives.json',
    ...['run','refine','outline'].map(t=>'trial20/'+t+'.cjs'),
    ...['geometry','join','policy','preflight'].map(t=>'trial19/'+t+'.cjs'),
    ...['cheeks','rig','render','volume','fit'].map(t=>'pipeline/engine/'+t+'.cjs')]
  return hashes(path.resolve(__dirname,'..'),files)
}
function prepared(dir){
  const done=read(path.join(dir,'complete.json'))
  assert.equal(done.version,'18R.1')
  assert.equal(done.visualApproval,false)
  const file=name=>{
    const bytes=fs.readFileSync(path.join(dir,name))
    assert.equal(sha(bytes),done.outputs[name],'Changed or missing evidence '+name)
    return bytes
  }
  const get=name=>JSON.parse(file(name+'.json'))
  const sample=get('source/sample'),records=get('evidence'),fits=get('balanced'),prior=get('review/results')
  const rows=require('../trial19/cohorts.json').original
  const table=fn=>Object.fromEntries(rows.map(({key})=>[key,fn(key)]))
  const parts=table(k=>get('detections/'+k+'-parts')),bodies=table(k=>get('detections/'+k+'-body'))
  const hashes=table(k=>sha(file('source/inputs/'+k+'.png')))
  const evidence=verifyInput('original',{sample,records,parts,bodies,hashes,prior,fits})
  const quality=get('quality')
  assert.equal(evidence.fitted,38)
  assert.equal(Object.values(quality).filter(t=>t.cut).length,45)
  return {file,sample,records,fits,prior,quality,parts,hashes}
}
async function raw(bytes,w,h,one=false){
  const image=sharp(bytes,{limitInputPixels:16000000})
  const meta=await image.metadata()
  assert(meta.format==='png'&&meta.width===w&&meta.height===h)
  assert.equal(meta.channels,one?1:4)
  return (one?image.greyscale():image).raw().toBuffer()
}
function verify(input,output){
  const {w,h,src,inferred}=input
  let removed=0,restored=0
  for(let i=0;i<w*h;i++){
    const j=i*4,edit=output.edits[i],visible=output.front[j+3]||output.back[j+3]
    const before=input.front[j+3]||input.back[j+3]
    if(output.front[j+3]&&output.back[j+3])throw Error('Overlapping layers')
    if(edit===1&&before&&!visible&&!inferred[i])removed++
    else if(edit===2&&!before&&visible&&!inferred[i])restored++
    else if(edit!==0||input.front.readUInt32LE(j)!==output.front.readUInt32LE(j)||
        input.back.readUInt32LE(j)!==output.back.readUInt32LE(j))throw Error('Unaccounted edit')
    if(visible&&!inferred[i]){
      const layer=output.front[j+3]?output.front:output.back
      if(layer.readUInt32LE(j)!==src.readUInt32LE(j))throw Error('Non-source material')
    }
  }
  assert.equal(output.report.removed,removed)
  assert.equal(output.report.restored,restored)
  assert.equal(output.report.protectedLoss,0)
  assert.equal(output.report.estimated,0)
}
async function project(bytes,mat){
  const image=await loadImage(bytes)
  const c=make(W,H),g=c.getContext('2d')
  g.imageSmoothingQuality='high'
  g.drawImage(image,mat.x,mat.y,image.width*mat.scale,image.height*mat.scale)
  return c
}
function compose(out,back){
  const c=make(W,H),g=c.getContext('2d')
  g.drawImage(Rig.headLayer(Fit,out.m,back,make),0,0)
  g.drawImage(out.body.canvas,0,0)
  g.drawImage(out.cap,0,0)
  return c
}
async function render(fit,study,layers,dir,item){
  const front=await project(layers.front,fit.mat),back=await project(layers.back,fit.mat)
  const geometry=[]
  for(const [index,opt] of tests.entries()){
    const out=Studio.paint(fit,study,front,{...opt,back,check:true,floor:false,light:index===0},make,{Fit,Rig})
    const geo=check(out),jaw=cheeks(fit,out)
    geometry.push({index,...opt,...geo,jaw,pass:geo.pass&&(!jaw.tested||jaw.missing===0)})
    if(index===0){
      item.join=transition(out,fit)
      item.center=[out.m.x0,out.m.pose.y]
      write(path.join(dir,'after.png'),compose(out,back).toBuffer('image/png'))
    }
  }
  item.checks=geometry.filter(t=>t.pass).length
  item.cheeks=geometry.filter(t=>t.jaw.tested&&t.jaw.missing===0).length
  save(path.join(dir,'geometry.json'),geometry)
}
async function run(root,out,limit=50){
  sharp.cache(false);sharp.concurrency(1)
  const data=prepared(root)
  assert(Number.isInteger(+limit)&&limit>0&&limit<=50)
  const stamp={code:lock(),inputs:sha(fs.readFileSync(path.join(root,'complete.json'))),
    node:process.version,sharp:sharp.versions,canvas:require('@napi-rs/canvas/package.json').version}
  const start=path.join(out,'started.json')
  if(fs.existsSync(start)){
    assert(!fs.existsSync(path.join(out,'complete.json')),'Use a new folder for another run')
    assert.deepEqual(read(start),stamp,'Inputs or code changed')
  }else{
    fs.mkdirSync(out,{mode:0o700})
    save(start,stamp)
  }
  const rows=[]
  let made=0
  for(const [i,t] of data.sample.entries()){
    const k=t.key,dir=path.join(out,k),q=data.quality[k],prior=data.prior[i]
    const fit=data.fits.find(f=>f.key===k),m=data.records[k].meta
    const item={key:k,name:t.name,sha256:data.hashes[k],previous:prior.action,
      action:prior.action,reviewRequired:true,cut:q.cut,checks:null,notes:prior.notes}
    if(!q.cut||!fit){assert.equal(item.previous,'Body held');rows.push(item);continue}
    const expected=['front.png','back.png','edits.png','geometry.json','after.png','item.json']
    if(fs.existsSync(dir)){
      const receipt=read(path.join(dir,'receipt.json'))
      assert.deepEqual(receipt,hashes(dir,expected))
      const saved=read(path.join(dir,'item.json'))
      assert(saved.key===k&&saved.sha256===item.sha256&&saved.previous===item.previous)
      rows.push(saved)
      continue
    }
    if(made===+limit){console.log('Checkpoint. Repeat to continue.');return}
    const dest=fs.mkdtempSync(path.join(out,'.partial-'+k+'-'))
    const {w,h}=m
    const cut=(s,one=false)=>raw(data.file('cuts/'+k+'/'+s+'.png'),w,h,one)
    const input={w,h,g:q.guides,parts:data.parts[k],reliable:m.reliable||m.eyes,
      src:await raw(data.file('source/inputs/'+k+'.png'),w,h),
      front:await cut('front'),back:await cut('back'),inferred:await cut('inferred',true)}
    const z=refine(input)
    verify(input,z)
    const layers={}
    for(const name of ['front','back','edits']){
      const one=name==='edits'
      const image=sharp(z[name],{raw:{width:w,height:h,channels:one?1:4}})
      if(one)image.toColourspace('b-w')
      layers[name]=await image.png().toBuffer()
      write(path.join(dest,name+'.png'),layers[name])
    }
    item.changes=z.report
    await render(fit,{data:await raw(data.file('layers/'+k+'/study.png'),688,1080)},layers,dest,item)
    item.action=decision(item.previous,z.report,item.checks)
    save(path.join(dest,'item.json'),item)
    save(path.join(dest,'receipt.json'),hashes(dest,expected))
    fs.renameSync(dest,dir)
    rows.push(item);made++
    console.log(k,item.checks,item.action,z.report.removed,z.report.restored)
    globalThis.gc?.()
  }
  assert.deepEqual(stamp.code,lock())
  const fitted=rows.filter(t=>t.checks!==null)
  assert.equal(fitted.length,38)
  const count=fn=>fitted.reduce((a,t)=>a+fn(t),0)
  const summary={group:'original',count:rows.length,rendered:fitted.length,checks:10*fitted.length,
    pass:count(t=>t.checks),cheeks:count(t=>t.cheeks),blended:count(t=>+(t.join.painted>0)),
    changed:count(t=>+(t.changes.restored+t.changes.removed>0)),restored:count(t=>t.changes.restored),
    removed:count(t=>t.changes.removed),protectedLoss:count(t=>t.changes.protectedLoss),
    totals:rows.reduce((s,t)=>{s[t.action]=(s[t.action]||0)+1;return s},{}),visualApproval:false}
  save(path.join(out,'results.json'),rows)
  save(path.join(out,'complete.json'),{...summary,...stamp})
  console.log(summary)
}
module.exports={sha,lock,raw,verify,prepared,project,compose,run}
if(require.main===module)run(...process.argv.slice(2)).catch(err=>{console.error(err);process.exitCode=1})
