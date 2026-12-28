'use strict'
const fs=require('node:fs'),path=require('node:path')
const sharp=require('sharp')
const {createCanvas:make,loadImage}=require('@napi-rs/canvas')
const {tests,check}=require('../trial19/geometry.cjs')
const {transition}=require('../trial19/join.cjs')
const {hashes,sha}=require('./build.cjs')
const Studio=require('../pipeline/engine/render.cjs'),Fit=require('../pipeline/engine/fit.cjs')
const Rig=require('../pipeline/engine/rig.cjs'),cheeks=require('../pipeline/engine/cheeks.cjs')
const roster=require('../trial19/cohorts.json').original
const {W,H}=Rig
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const save=(file,v)=>fs.writeFileSync(file,JSON.stringify(v,null,2)+'\n',{flag:'wx'})
function validate(root) {
  const marker=read(path.join(root,'complete.json'))
  if(marker.version!=='18R.1'||marker.originalArchive!==false||marker.visualApproval!==false||
     marker.cuts!==45||marker.evidence?.fitted!==38)throw Error('Use a complete 18R preparation')
  for(const [name,digest] of Object.entries(marker.outputs)){
    if(!/^[a-zA-Z0-9._/-]+$/.test(name)||name.startsWith('/')||name.split('/').includes('..')||
       sha(fs.readFileSync(path.join(root,name)))!==digest)throw Error('Changed prepared file')
  }
  for(const row of roster){
    if(marker.outputs['source/inputs/'+row.key+'.png']!==row.sha256)throw Error('Incomplete roster')
  }
  return marker
}
async function project(file,mat){
  const image=await loadImage(file)
  const c=make(W,H),g=c.getContext('2d')
  g.imageSmoothingQuality='high'
  g.drawImage(image,mat.x,mat.y,image.width*mat.scale,image.height*mat.scale)
  return c
}
function compose(out,back,fit){
  const c=make(W,H),g=c.getContext('2d')
  g.drawImage(Rig.headLayer(Fit,out.m,back,make),0,0)
  g.drawImage(out.body.canvas,0,0)
  g.drawImage(out.cap,0,0)
  return c
}
function fingerprint() {
  const names=['trial18/render.cjs','trial19/geometry.cjs','trial19/join.cjs',
    ...['render','volume','rig','fit','cheeks'].map(k=>'pipeline/engine/'+k+'.cjs')]
  return hashes(path.resolve(__dirname,'..'),names)
}
async function render(root,output,limit=50) {
  limit=Number(limit)
  if(!Number.isInteger(limit)||limit<1||limit>50)throw Error('Use a batch size of 1–50')
  const marker=validate(root)
  const get=file=>read(path.join(root,file+'.json'))
  const fits=get('balanced'),review=get('review/results'),quality=get('quality')
  const lock=fingerprint(),all=[],rows=[]
  const start=path.join(output,'started.json'),stamp={lock,prep:sha(fs.readFileSync(path.join(root,'complete.json')))}
  if(fs.existsSync(start)){
    if(fs.existsSync(path.join(output,'complete.json'))||
       JSON.stringify(read(start))!==JSON.stringify(stamp))throw Error('Choose a new render folder')
  }else{
    fs.mkdirSync(output,{mode:0o700})
    save(start,stamp)
  }
  let made=0
  for(const [i,t] of roster.entries()){
    const k=t.key,fit=fits.find(f=>f.key===k),row=review[i],q=quality[k]
    if(row.key!==k||row.name!==t.name||!!fit!==(row.action!=='Body held'))throw Error('Mismatched fit '+k)
    const item={key:k,name:t.name,previous:q.previous,action:row.action,reasons:[...row.notes,...(q.reasons||[])],
      checks:null,reviewRequired:true}
    rows.push(item)
    if(!fit)continue
    const done=path.join(output,k)
    if(fs.existsSync(done)){
      const receipt=read(path.join(done,'record.json')),results=read(path.join(done,'geometry.json'))
      if(receipt.item.key!==k||results.length!==10||
        receipt.art!==sha(fs.readFileSync(path.join(done,'after.png')))||
        receipt.metrics!==sha(fs.readFileSync(path.join(done,'geometry.json'))))throw Error('Changed checkpoint '+k)
      Object.assign(item,receipt.item)
      all.push(...results)
      continue
    }
    if(made===limit){console.log('Checkpoint. Repeat the same command to continue.');return}
    const dir=fs.mkdtempSync(path.join(output,'.partial-'+k+'-'))
    const study={data:await sharp(path.join(root,'layers',k,'study.png')).ensureAlpha().raw().toBuffer()}
    const load=name=>project(path.join(root,'cuts',k,name+'.png'),fit.mat)
    const front=await load('front'),back=await load('back')
    const results=[]
    for(const [index,opt] of tests.entries()){
      const out=Studio.paint(fit,study,front,{...opt,back,check:true,floor:false,light:index===0},make,{Fit,Rig})
      const geo=check(out),jaw=cheeks(fit,out)
      const result={key:k,index,...opt,...geo,jaw,pass:geo.pass&&(!jaw.tested||jaw.missing===0)}
      results.push(result);all.push(result)
      if(!index){
        item.join=transition(out,fit)
        item.center=[out.m.x0,out.m.pose.y]
        fs.writeFileSync(path.join(dir,'after.png'),compose(out,back,fit).toBuffer('image/png'))
      }
    }
    item.checks=results.filter(t=>t.pass).length
    if(item.checks<10){
      item.action='Cut held'
      item.reasons.push('A geometry check failed. Keep the rendered figure for diagnosis only.')
    }
    save(path.join(dir,'geometry.json'),results)
    save(path.join(dir,'record.json'),{item,art:sha(fs.readFileSync(path.join(dir,'after.png'))),
      metrics:sha(fs.readFileSync(path.join(dir,'geometry.json')))})
    fs.renameSync(dir,done)
    made++
    console.log(k,item.checks,item.action)
    globalThis.gc?.()
  }
  if(JSON.stringify(fingerprint())!==JSON.stringify(lock)||all.length!==380)throw Error('Incomplete or changed renderer')
  const totals={}
  for(const row of rows)totals[row.action]=(totals[row.action]||0)+1
  const trials=get('simulated-defects')
  const summary={version:marker.version,count:rows.length,cuts:marker.cuts,fits:fits.length,totals,
    checks:all.length,pass:all.filter(t=>t.pass).length,completeFits:rows.filter(t=>t.checks===10).length,
    synthetic:trials.length,detected:trials.filter(t=>t.detected).length,visualApproval:false,lock}
  save(path.join(output,'results.json'),rows)
  save(path.join(output,'geometry.json'),all)
  const csv=[['key','name','previous','action','passes','recovered','estimated','notes'],
    ...rows.map(t=>[t.key,t.name,t.previous,t.action,t.checks,quality[t.key].counts?.recovered,
      quality[t.key].counts?.estimated,t.reasons.join(' / ')])]
  fs.writeFileSync(path.join(output,'results.csv'),csv.map(r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\n')+'\n')
  save(path.join(output,'complete.json'),summary)
  console.log(summary.pass+'/'+summary.checks+' checks across '+summary.fits+' fits')
}
module.exports={render,validate,project}
if(require.main===module)render(...process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1})
