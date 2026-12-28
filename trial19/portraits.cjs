'use strict'
// Source-space framing, before fitting. No segmentation, repainting or approval.
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
const sharp=require('sharp')
const readAdjustments=require('./adjustments.cjs')
const {original}=require('./cohorts.json')
const prior=require('../pipeline/review/results.json')
const evidence=require('../pipeline/evidence.json')
const hash=buffer=>createHash('sha256').update(buffer).digest('hex')

function frame(meta,parts) {
  const {w,h,fx,fy,chin,face,head}=meta
  const whole={x:w/2,y:h/2,side:Math.max(w,h),wide:true}
  if(!head||![fx,fy,chin,face,...head.slice(0,4)].every(Number.isFinite)||
    fx<0||fx>=w||chin<=fy||chin>=h||face<12||(!meta.eyes&&!meta.reliable))return whole
  let left=Math.min(head[0],fx-face*.63),right=Math.max(head[2],fx+face*.63)
  let top=Math.min(head[1],fy-face*.63),bottom=Math.max(chin,head[3])
  // Require overlap with this head. A nearby hat cannot move the crop by itself.
  for(const name of ['hat','helmet','hair','beard']){
    const box=parts[name]
    if(!box||box[4]<.35||box[0]>=head[2]||box[2]<=head[0]||
       box[1]>chin||box[3]<head[1]||box[2]-box[0]>face*4.5)continue
    left=Math.min(left,box[0]);right=Math.max(right,box[2])
    top=Math.min(top,box[1])
    if(name==='beard')bottom=Math.max(bottom,Math.min(box[3],chin+.7*face))
  }
  top=Math.max(0,top)
  const x=(left+right)*.5
  const side=Math.ceil(Math.max((right-left)*1.14,(bottom-top)*1.34,face*2.35))
  return {x:Math.round(x),y:Math.round(top+.44*side),side,wide:false}
}

async function make(source,output) {
  const intake=JSON.parse(fs.readFileSync(path.join(source,'intake.json')))
  if(intake.group!=='original'||intake.missing.length||intake.rejected.length||
     intake.matched!==50||intake.inputs.length!==50)throw Error('Requires the complete original intake')
  fs.mkdirSync(output,{mode:0o700})
  const rows=[]
  for(const [index,{key,name,sha256}] of original.entries()){
    const data=fs.readFileSync(path.join(source,'inputs',key+'.png'))
    const {meta}=evidence[key], parts=require('../pipeline/detections/'+key+'-parts.json')
    const stamp=intake.inputs[index], old=prior[index]
    if(hash(data)!==sha256||stamp.key!==key||stamp.sha256!==sha256||meta.sha!==sha256||
      parts.sha256!==sha256||old.key!==key||old.name!==name)throw Error('Unmatched source '+key)
    const image=sharp(data,{limitInputPixels:16000000})
    const info=await image.metadata()
    if(info.width!==meta.w||info.height!==meta.h||info.format!=='png')throw Error('Wrong source grid '+key)
    const crop=frame(meta,parts)
    const row={key,name,sha256,action:old.action,body:old.plan.kind,crop,
      notes:[old.plan.hold?old.plan.why:null,...(old.cut?.block??[]),...(old.cut?.review??[])].filter(Boolean),
      w:meta.w,h:meta.h}
    const preview=await image.resize({width:840,height:1260,fit:'inside',withoutEnlargement:true})
      .webp({quality:90,alphaQuality:100}).toBuffer()
    rows.push({...row,image:preview.toString('base64')})
  }
  const template=fs.readFileSync(path.join(__dirname,'portraits.html'),'utf8')
  const payload=JSON.stringify(rows).replaceAll('<','\\u003c')
  const html=template.replace('/*ADJUSTMENTS*/',()=>readAdjustments.toString())
    .replace('/*ROWS*/[]',()=>payload)
  fs.writeFileSync(path.join(output,'portraits.html'),html)
  const report=rows.map(({image,...row})=>row)
  fs.writeFileSync(path.join(output,'frames.json'),JSON.stringify({visualApproval:false,rows:report},null,2))
  console.log(rows.length,'original images;',rows.filter(r=>r.crop.wide).length,'whole-source fallbacks. No new fits scored.')
}
module.exports={frame,make}
if(require.main===module)make(...process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1})
