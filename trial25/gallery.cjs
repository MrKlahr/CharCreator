'use strict'
const fs=require('node:fs')
const {join}=require('node:path')
const sharp=require('sharp')
const {hash,read,source,validate}=require('./data.cjs')
const {reference}=require('./score.cjs')
const {W,H}=require('./vision.cjs')
const uri=(b,type='png')=>'data:image/'+type+';base64,'+b.toString('base64')

async function render(root,previous,out,parts,drafts,sheets){
  const report=read(join(out,'report.json')),marks=read(join(root,'marks.json'))
  const notesPath=join(root,'notes.json')
  const notes=fs.existsSync(notesPath)?read(notesPath):null
  const trials=[previous,out].map(folder=>read(join(folder,'audit.json')).results)
  for(const rows of [report.rows,marks,...trials,...(notes?[notes]:[])])validate(rows,50)
  for(const [index,row] of report.rows.entries()){
    if([marks,...trials,...(notes?[notes]:[])].some(a=>a[index].sha256!==row.sha256))throw Error('Mismatched review')
    if(!notes)throw Error('Missing visual ratings')
    const {hair,body,note}=notes[index]
    if(![hair,body].every(v=>Number.isInteger(v)&&v>=1&&v<=5)||typeof note!=='string')throw Error('Bad ratings')
    row.note=note
    row.ratings={hair,body}
    const bytes=source(join(root,'src'),row)
    row.src=uri(await sharp(bytes).resize(432).webp({quality:86}).toBuffer(),'webp')
    const packed=Buffer.alloc(1024*1536*3)
    const trace=reference(marks[index].polys)
    for(const [k,folder] of [previous,out].entries()){
      const layer=fs.readFileSync(join(folder,row.id+'-hair.png'))
      if(hash(layer)!==trials[k][index].hashes.hair)throw Error('Changed layer')
      const a=await sharp(layer).extractChannel('alpha').raw().toBuffer()
      for(let i=0;i<a.length;i++)packed[3*i+k]=a[i]?255:0
    }
    const a=await sharp(bytes).ensureAlpha().extractChannel('alpha').raw().toBuffer()
    for(let i=0;i<a.length;i++){
      const label=trace[Math.floor(i/4096)*W+Math.floor(i%1024/4)]
      packed[3*i+2]=a[i]?[0,255,128][label]:0
    }
    row.map=uri(await sharp(packed,{raw:{width:W*4,height:H*4,channels:3}})
      .png({palette:true,colours:16,dither:0}).toBuffer())
  }
  if(parts||drafts||sheets){
    const cuts=read(join(parts,'parts.json')),assets=read(join(drafts,'drafts.json'))
    const refs=read(join(sheets,'sheets.json'))
    for(const entries of [cuts.results,assets,refs.results])validate(entries,50)
    report.expressions=refs.expressions
    for(const [i,row] of report.rows.entries()){
      const cut=cuts.results[i],asset=assets[i],ref=refs.results[i]
      if([cut,asset,ref].some(r=>r.id!==row.id||r.sha256!==row.sha256))throw Error('Different portrait')
      const grid=fs.readFileSync(join(parts,row.id+'-map.png'))
      const sheet=fs.readFileSync(join(sheets,row.id+'.webp'))
      if(hash(grid)!==cut.grid||hash(sheet)!==ref.sheet||cut.hashes.hair!==trials[1][i].hashes.hair)
        throw Error('Different evidence')
      row.parts={...asset,grid:uri(grid),scores:cut.scores,counts:cut.counts,refs:uri(sheet,'webp')}
    }
  }
  const template=fs.readFileSync(join(__dirname,'review.html'),'utf8')
  const feedback=fs.readFileSync(join(__dirname,'feedback.js'),'utf8')
  const pane=fs.readFileSync(join(__dirname,'parts.html'),'utf8')
  const js=fs.readFileSync(join(__dirname,'parts.js'),'utf8')
  const html=template.replace('<!--PARTS-->',()=>pane).replace('/*PARTS*/',()=>js)
    .replace('/*FEEDBACK*/',()=>feedback).replace('/*DATA*/null',()=>JSON.stringify(report).replaceAll('<','\\u003c'))
  fs.writeFileSync(join(out,'Trial-25.html'),html,{mode:0o600})
}
if(require.main===module)render(...process.argv.slice(2))
module.exports={render}
