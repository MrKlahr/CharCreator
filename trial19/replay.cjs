'use strict'
// Adapter for a private, already prepared Trial 18 tree. No extraction, inference,
// upload or invocation of arbitrary scripts from the private archive.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const sharp=require('sharp'),{createCanvas,loadImage}=require('@napi-rs/canvas')
const roster=require('./cohorts.json'),{verifyInput,verifyArchiveFolder}=require('./preflight.cjs')
const {refine}=require('./boundary.cjs'),{decision}=require('./policy.cjs')
const {transition}=require('./join.cjs'),{tests,check}=require('./geometry.cjs')
const Studio=require('../pipeline/engine/render.cjs'),Fit=require('../pipeline/engine/fit.cjs')
const Rig=require('../pipeline/engine/rig.cjs'),inspect=require('../pipeline/engine/cheeks.cjs')
const {W,H}=Rig
const {inherited,compare,neck,writeReview}=require('./review.cjs')
sharp.cache(false);sharp.concurrency(1)
const json=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''))
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
const save=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n',{flag:'wx'})
const need=(ok,s)=>{if(!ok)throw Error(s)}
const raw=(data,width,height,channels=4)=>sharp(Buffer.from(data),{raw:{width,height,channels}})
async function rgba(p,w,h){
  const {data,info}=await sharp(p).toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true})
  need(info.width===w&&info.height===h&&info.channels===4,'Wrong dimensions '+p)
  return data
}
async function labels(p,w,h,mirror=false){
  const s=sharp(p).removeAlpha().greyscale()
  if(mirror)s.flop()
  return s.resize(w,h,{fit:'fill',kernel:'nearest'}).raw().toBuffer()
}
async function project(data,w,h,mat){
  const layer=await loadImage(await raw(data,w,h).png().toBuffer())
  const canvas=createCanvas(W,H),g=canvas.getContext('2d')
  g.imageSmoothingQuality='high'
  g.drawImage(layer,mat.x,mat.y,w*mat.scale,h*mat.scale)
  return canvas
}
function snapshot(fit,out,back,after){
  const g=out.art.getContext('2d')
  if(after){
    g.clearRect(0,0,W,H)
    g.drawImage(Rig.headLayer(Fit,out.m,back,createCanvas),0,0)
    g.drawImage(out.body.canvas,0,0)
    g.drawImage(out.cap,0,0)
  }
  const c=createCanvas(W,H),p=c.getContext('2d')
  Studio.ground(p,out.soles,fit);p.drawImage(out.art,0,0)
  return c.toBuffer('image/png')
}
async function render(dir,r,study,input,z){
  const {w,h}=input,checks=[]
  let before=null,join=null
  const head=await project(z.front,w,h,r.mat),back=await project(z.back,w,h,r.mat)
  const paint=(face,rear,opt,light)=>Studio.paint(r,{data:study},face,
    {...opt,back:rear,check:true,floor:false,light},createCanvas,{Fit,Rig})
  const prevRear=await project(input.back,w,h,r.mat)
  const previous=paint(await project(input.front,w,h,r.mat),prevRear,tests[0],true)
  before=snapshot(r,previous,prevRear,false)
  fs.writeFileSync(path.join(dir,'before.png'),before)
  for(const [index,opt] of tests.entries()){
    const out=paint(head,back,opt,index===0)
    if(index===0){
      join=transition(out,r)
      fs.writeFileSync(path.join(dir,'after.png'),snapshot(r,out,back,join.painted>0))
      await neck(dir,out.m)
    }
    const geo=check(out),jaw=inspect(r,out)
    checks.push({index,...opt,...geo,jaw,pass:geo.pass&&(!jaw.tested||jaw.missing===0)})
  }
  save(path.join(dir,'geometry.json'),checks)
  return {checks:checks.filter(c=>c.pass).length,join}
}
const frozen=()=>{
  const names=['boundary','policy','preflight','geometry','join','review','replay'].map(n=>n+'.cjs')
  names.push('cohorts.json','archives.json')
  for(const n of ['render','volume','rig','fit','cheeks'])names.push('../pipeline/engine/'+n+'.cjs')
  names.push('../package.json')
  return Object.fromEntries(names.map(n=>[n,sha(path.resolve(__dirname,n))]))
}
async function main(){
  const [group,root,run,zips]=process.argv.slice(2)
  need(['original','fresh'].includes(group)&&root&&/^[a-zA-Z0-9_-]+$/.test(run||''),
    'Usage: node trial19/replay.cjs original|fresh /path/to/private-prepared-tree run_id [fresh_zip_root]')
  const base=path.join(__dirname,'out',run),out=path.join(base,group)
  const at=(...s)=>path.resolve(root,...s)
  const read=(...s)=>json(at(...s))
  const table=fn=>Object.fromEntries(roster[group].map(t=>[t.key,fn(t.key)]))
  need(!fs.existsSync(out),'Choose a new run ID. Output already exists.')
  const lock=frozen()
  if(group==='fresh'){
    need(zips,'Fresh run requires the pinned ZIP folder')
    verifyArchiveFolder(zips)
    const original=json(path.join(base,'original','complete.json'))
    need(original.group==='original'&&original.count===50&&JSON.stringify(original.lock)===JSON.stringify(lock),
      'Original run incomplete or code changed')
  }
  const records=read('evidence.json'),prior=read('review','results.json'),fits=read('balanced.json')
  const quality=read('quality.json'),crops=read('baseline','crop.json')
  const sample=read('source','sample.json')
  const parts=table(k=>read('detections',k+'-parts.json')),bodies=table(k=>read('detections',k+'-body.json'))
  const hashes=table(k=>sha(at('source','inputs',k+'.png')))
  const summary=verifyInput(group,{sample,records,parts,bodies,hashes,prior,fits})
  const inputDigests={}
  const take=(file)=>{
    const filePath=at(file)
    need(fs.statSync(filePath).isFile(),'Missing '+file)
    inputDigests[file]=sha(filePath)
  }
  for(const f of ['source/sample.json','quality.json','evidence.json','review/results.json','balanced.json','baseline/crop.json'])take(f)
  for(const {key:k} of sample){
    take('source/inputs/'+k+'.png')
    take('detections/'+k+'-parts.json');take('detections/'+k+'-body.json')
    if(!records[k].cut)continue
    for(const f of ['cuts/'+k+'/front.png','cuts/'+k+'/back.png','source/output/'+k+'/labels.png','baseline/output/'+k+'/labels.png'])take(f)
    take('cuts/'+k+'/inferred.png')
    if(fits.some(t=>t.key===k))take('layers/'+k+'/study.png')
  }
  fs.mkdirSync(base,{recursive:true});fs.mkdirSync(out)
  save(path.join(out,'started.json'),{group,lock,summary,inputDigests,node:process.version,sharp:sharp.versions,platform:process.platform})
  const rows=[]
  for(const [index,{key:k,name}] of sample.entries()){
    const item=prior[index],r=fits.find(f=>f.key===k)
    const row={key:k,name,neutralSha256:hashes[k],previous:item.action,action:item.action,
      priorQuality:quality[k]??null,checks:null,cut:'unavailable',reviewRequired:true}
    const dir=path.join(out,k);fs.mkdirSync(dir)
    if(records[k].cut){
      const meta=records[k].meta,{w,h}=meta,c=crops[k]
      need(c && [c.left,c.top,c.width,c.height].every(Number.isInteger)&&c.width>0&&c.height>0&&
        c.left>=0&&c.top>=0&&c.left+c.width<=w&&c.top+c.height<=h,'Invalid crop '+k)
      const input={w,h,meta,parts:parts[k],src:await rgba(at('source','inputs',k+'.png'),w,h),
        front:await rgba(at('cuts',k,'front.png'),w,h),back:await rgba(at('cuts',k,'back.png'),w,h),
        a:await labels(at('source','output',k,'labels.png'),w,h),b:new Uint8Array(w*h)}
      const crop=await labels(at('baseline','output',k,'labels.png'),c.width,c.height,true)
      for(let y=0;y<c.height;y++)input.b.set(crop.subarray(y*c.width,(y+1)*c.width),(y+c.top)*w+c.left)
      need(!input.a.some(x=>x>19)&&!crop.some(x=>x>19),'Invalid label indices '+k)
      const inferred=at('cuts',k,'inferred.png')
      input.inferred=await inherited(inferred,w,h)
      const z=refine(input)
      await compare(dir,input,z)
      for(const field of ['front','back','roles','edits']){
        const n=field==='roles'||field==='edits'?1:4
        const data=raw(z[field],w,h,n)
        if(n===1)data.toColourspace('b-w')
        await data.png().toFile(path.join(dir,field+'.png'))
      }
      row.changes=z.report
      row.cut=z.edits.some(Boolean)?'changed':'retained'
      if(r){
        const study=await rgba(at('layers',k,'study.png'),688,1080)
        Object.assign(row,await render(dir,r,study,input,z))
      }
      row.action=decision(item.action,z.report,row.checks)
    }else {
      need(item.action==='Body held','Unexplained missing cut '+k)
      fs.copyFileSync(at('source','inputs',k+'.png'),path.join(dir,'source.png'))
    }
    save(path.join(dir,'audit.json'),row)
    rows.push(row);console.log(group,k,name,row.cut,row.action)
    global.gc?.()
  }
  for(const [f,digest] of Object.entries(inputDigests))need(sha(at(f))===digest,'Input changed '+f)
  need(JSON.stringify(frozen())===JSON.stringify(lock),'Code changed during run')
  need(rows.length===50,'Incomplete cohort')
  const totals={}
  for(const row of rows)totals[row.action]=(totals[row.action]||0)+1
  save(path.join(out,'results.json'),rows)
  const csv=[['key','name','previous','action','cut','passes','removed','recovered','estimated','neckPixels'],
    ...rows.map(v=>[v.key,v.name,v.previous,v.action,v.cut,v.checks,v.changes?.removed,v.changes?.restored,v.changes?.estimated,v.join?.painted])]
  fs.writeFileSync(path.join(out,'results.csv'),csv.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\n')+'\n')
  writeReview(out,group,rows)
  save(path.join(out,'complete.json'),{group,count:rows.length,lock,totals,summary,visualApproval:false})
}
main().catch(e=>{console.error(e);process.exitCode=1})
