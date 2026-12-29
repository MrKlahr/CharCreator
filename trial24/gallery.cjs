'use strict'
const fs=require('node:fs')
const {join}=require('node:path')
const sharp=require('sharp')
const {sha,read}=require('./train.cjs')

async function render(root,out) {
  const report=read(join(out,'report.json'))
  const notesPath=join(root,'visual.json')
  const notes=fs.existsSync(notesPath)?read(notesPath):null
  if(notes&&notes.length!==report.rows.length)throw Error('Missing visual notes')
  for(const [i,row] of report.rows.entries()){
    if(notes){
      if(notes[i].sha256!==row.sha256||typeof notes[i].note!=='string')throw Error('Mismatched visual note')
      row.note=notes[i].note
    }
    const src=fs.readFileSync(join(root,'src',row.id+'.png'))
    if(sha(src)!==row.sha256)throw Error('Source changed')
    const alpha=async key=>{
      const bytes=fs.readFileSync(join(out,row.id+'-'+key+'.png'))
      if(sha(bytes)!==row.hashes[key])throw Error('Layer changed')
      return sharp(bytes).extractChannel('alpha').raw().toBuffer()
    }
    const before=await alpha('baseline'),after=await alpha('hair')
    const packed=Buffer.alloc(before.length*3)
    for(let i=0;i<before.length;i++){
      packed[3*i]=before[i]?255:0
      packed[3*i+1]=after[i]?255:0
    }
    const map=await sharp(packed,{raw:{width:1024,height:1536,channels:3}})
      .png({palette:true,colours:4,dither:0}).toBuffer()
    const art=await sharp(src).resize(512).webp({quality:89}).toBuffer()
    row.map='data:image/png;base64,'+map.toString('base64')
    row.src='data:image/webp;base64,'+art.toString('base64')
  }
  const template=fs.readFileSync(join(__dirname,'review.html'),'utf8')
  const json=JSON.stringify(report).replaceAll('<','\\u003c')
  fs.writeFileSync(join(out,'Trial-24.html'),template.replace('/*REPORT*/null',()=>json))
}
if(require.main===module)render(process.argv[2],process.argv[3])
module.exports={render}
