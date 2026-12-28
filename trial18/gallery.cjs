'use strict'
const fs=require('node:fs'),path=require('node:path')
const sharp=require('sharp')
const {validate,project}=require('./render.cjs')
const {sha}=require('./build.cjs')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const base=path.join(__dirname,'..')
function engine(){
  const source=file=>fs.readFileSync(path.join(base,file),'utf8')
  return ['fit','rig','volume','render'].map(n=>source('pipeline/engine/'+n+'.cjs')
    .replace("const Volumes=require('./volume.cjs')","const Volumes=Volume")
    .replace(/^if\(typeof module.*$/gm,'')).join('\n')+
    '\n'+source('trial19/join.cjs').replace('module.exports={blend,transition}','')
}
const raw=(data,width,height)=>sharp(data,{raw:{width,height,channels:4}})
async function pack(image,quality=90){
  const buf=await image.webp({quality,alphaQuality:100,effort:1}).toBuffer()
  return buf.toString('base64')
}
async function matte(layer,fit) {
  const c=await project(layer,fit.mat)
  const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data
  return pack(raw(data,c.width,c.height),96)
}
async function gallery(root,rendered,file) {
  validate(root)
  const at=(...args)=>path.join(root,...args)
  const get=key=>read(at(key+'.json'))
  const fits=get('balanced'),evidence=get('evidence'),qa=get('quality')
  const rows=read(path.join(rendered,'results.json'))
  const summary=read(path.join(rendered,'complete.json'))
  const stamp=read(path.join(rendered,'started.json'))
  if(stamp.prep!==sha(fs.readFileSync(at('complete.json')))||rows.length!==50||
     summary.visualApproval!==false)throw Error('Use the corresponding completed run')
  const originals=require('../trial19/cohorts.json').original
  for(const [index,row] of rows.entries()){
    if(row.key!==originals[index].key||row.name!==originals[index].name)throw Error('Roster mismatch')
    const k=row.key,fit=fits.find(f=>f.key===k),q=qa[k]
    const {w,h}=evidence[k].meta
    const source=at('source/inputs',k+'.png')
    row.source=await pack(sharp(source).resize(512))
    row.hash=originals[index].sha256
    if(q.cut){
      const cut=s=>at('cuts',k,s+'.png')
      const edits=await sharp(cut('edits')).greyscale().raw().toBuffer()
      const rgb=Buffer.alloc(4*w*h)
      const palette=[[0,0,0],[244,89,116],[25,236,190],[255,168,45]]
      for(let j=0;j<edits.length;j++){
        const c=edits[j]
        if(c){
          const [red,green,blue]=palette[c]
          rgb[j*4]=red;rgb[j*4+1]=green;rgb[j*4+2]=blue;rgb[j*4+3]=255
        }
      }
      const thumb=await pack(sharp(source).greyscale().toColourspace('srgb')
        .composite([{input:rgb,raw:{width:w,height:h,channels:4}}]))
      row.changes=await pack(sharp(Buffer.from(thumb,'base64')).resize(512))
      row.counts=q.counts
      if(!fit){
        row.cut=await pack(sharp(cut('back')).composite([{input:cut('front')}]))
      }else{
        row.fit=fit
        row.front=await matte(cut('front'),fit)
        row.back=await matte(cut('back'),fit)
        row.body=await pack(sharp(at('layers',k,'study.png')),93)
      }
    }
    globalThis.gc?.()
  }
  const template=fs.readFileSync(path.join(__dirname,'viewer.html'),'utf8')
  const data=JSON.stringify({rows,summary}).replaceAll('<','\\u003c')
  const html=template.replace('/*ENGINE*/',()=>engine()).replace('/*DATA*/null',()=>data)
  fs.writeFileSync(file,html,{flag:'wx',mode:0o600})
  console.log('Offline viewer ready for',rows.length,'references')
}
module.exports={gallery,engine}
if(require.main===module)gallery(...process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1})
