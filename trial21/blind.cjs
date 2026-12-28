'use strict'
const fs=require('node:fs'),path=require('node:path')
const assert=require('node:assert/strict')
const sharp=require('sharp')
const {measure,plan}=require('./measure.cjs')
const {sha,verify,lock,project,compose}=require('../trial20/run.cjs')
const {refine}=require('../trial20/refine.cjs')
const {card,publish}=require('../trial20/gallery.cjs')
const roster=require('../trial19/cohorts.json')
const {checkZips}=require('../trial19/preflight.cjs')
const {tests,check}=require('../trial19/geometry.cjs')
const {transition}=require('../trial19/join.cjs')
const Fit=require('../pipeline/engine/fit.cjs'),Rig=require('../pipeline/engine/rig.cjs')
const Studio=require('../pipeline/engine/render.cjs')
const {createCanvas:make}=require('@napi-rs/canvas')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const write=(file,b)=>fs.writeFileSync(file,b,{flag:'wx',mode:0o600})
const save=(file,v)=>write(file,JSON.stringify(v,null,2)+'\n')
function freeze(){
  const rules=lock()
  for(const name of ['trial21/blind.cjs','trial21/measure.cjs','trial21/prepare.py','trial20/gallery.cjs',
      'creator/tools/portrait-cutter/lib/detect.cjs','creator/tools/portrait-cutter/lib/layers.cjs']){
    rules[name]=sha(fs.readFileSync(path.resolve(__dirname,'..',name)))
  }
  return {...rules,node:process.version,sharp:sharp.versions,canvas:require('@napi-rs/canvas/package.json').version}
}
function verifyRoster(group,inputs){
  if(!['original','fresh'].includes(group))throw Error('Missing group')
  const rows=group==='original'?roster.original:read(path.join(inputs,'intake.json'))
  if(group==='fresh')checkZips(rows)
  const seen=new Set(group==='original'?[]:roster.original.map(t=>t.sha256))
  return rows.map((r,i)=>{
    const intended=roster[group][i]
    assert.equal(r.name,intended.name)
    const hash=sha(fs.readFileSync(path.join(inputs,intended.key+'.png')))
    assert.equal(hash,group==='original'?r.sha256:r.neutralSha256)
    assert(!seen.has(hash),'Repeated source')
    seen.add(hash)
    return {key:intended.key,name:intended.name,sha256:hash}
  })
}
function body(stencil,skin){
  const grid=Buffer.from(stencil)
  const adjust=skin.map((v,c)=>Math.min(32,Math.max(-80,v-[226,171,139][c])))
  for(let i=0;i<grid.length;i+=4){
    if(grid[i+3]&&grid[i]>grid[i+2]+24){
      for(let c=0;c<3;c++)grid[i+c]=Math.max(0,Math.min(255,grid[i+c]+adjust[c]))
    }
  }
  return {data:grid}
}
async function render(dir,r,stencil,item,a,b){
  const front=await project(a,r.mat),back=await project(b,r.mat),geometry=[]
  const study=body(stencil,r.ref.skin)
  for(const [index,opt] of tests.entries()){
    const out=Studio.paint(r,study,front,{...opt,back,check:true,floor:false,light:index===0},make,{Fit,Rig})
    geometry.push({index,...opt,...check(out)})
    if(!index){
      item.join=transition(out,r)
      item.center=[out.m.x0,out.m.pose.y]
      write(path.join(dir,'after.png'),compose(out,back).toBuffer('image/png'))
    }
  }
  save(path.join(dir,'geometry.json'),geometry)
  item.checks=geometry.filter(t=>t.pass).length
  item.action=item.checks===10?'Review':'Cut held'
}
async function blind(group,inputs,root){
  sharp.cache(false);sharp.concurrency(1)
  const dir=path.join(root,group),rules=freeze()
  const stencil=fs.readFileSync(path.join(root,'standard.rgba'))
  assert.equal(sha(stencil),'b95921510fe68c96db7e4a8669631a8a3092f3b067c14159e26c5b020dc118f4')
  if(group==='fresh'){
    const original=read(path.join(root,'original','complete.json'))
    assert.equal(original.count,50)
    assert.equal(original.group,'original')
    assert.deepEqual(original.rules,rules,'Rules changed since the control run')
  }
  const sources=verifyRoster(group,inputs)
  fs.mkdirSync(dir,{mode:0o700})
  save(path.join(dir,'started.json'),{group,rules,sources})
  const rows=[],cards=[]
  for(const t of sources){
    const src=fs.readFileSync(path.join(inputs,t.key+'.png'))
    assert.equal(sha(src),t.sha256)
    const {info,data}=await sharp(src,{limitInputPixels:16000000}).ensureAlpha().raw().toBuffer({resolveWithObject:true})
    assert.equal(info.channels,4)
    const {input,...observation}=measure({...info,data})
    const dest=path.join(dir,t.key)
    fs.mkdirSync(dest)
    const item={...t,action:'Body held',reviewRequired:true,notes:observation.notes,checks:null}
    save(path.join(dest,'analysis.json'),observation)
    let before
    if(input){
      const z=refine(input)
      verify(input,z)
      item.changes=z.report
      const {w:width,h:height}=input
      const pack=async (data,channels=4)=>{
        const image=sharp(data,{raw:{width,height,channels}})
        if(channels===1)image.toColourspace('b-w')
        return image.png().toBuffer()
      }
      before={front:await pack(input.front),back:await pack(input.back)}
      const front=await pack(z.front),back=await pack(z.back)
      write(path.join(dest,'front.png'),front)
      write(path.join(dest,'back.png'),back)
      write(path.join(dest,'edits.png'),await pack(z.edits,1))
      const fit=plan(observation)
      save(path.join(dest,'fit.json'),fit)
      await render(dest,fit,stencil,item,front,back)
    }
    save(path.join(dest,'item.json'),item)
    rows.push(item)
    cards.push(await card(src,item,dest,input?.g,before))
    console.log(t.key,item.action,item.checks)
    globalThis.gc?.()
  }
  const fits=rows.filter(t=>t.checks!=null)
  const summary={group,count:rows.length,held:rows.length-fits.length,fitted:fits.length,
    changed:fits.filter(t=>t.changes.restored||t.changes.removed).length,
    checks:fits.length*10,passed:fits.reduce((s,t)=>s+t.checks,0),
    cutHolds:fits.filter(t=>t.checks<10).length,visualApproval:false}
  assert.deepEqual(freeze(),rules)
  save(path.join(dir,'results.json'),rows)
  publish(path.join(dir,'review.html'),cards,'Trial 21 · '+group,
    'Blind registration · '+fits.length+' of 50 study fits · '+summary.passed+'/'+summary.checks+' checks')
  save(path.join(dir,'complete.json'),{...summary,rules})
  console.log(summary)
}
module.exports={freeze,verifyRoster,body,blind}
if(require.main===module)blind(...process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1})
