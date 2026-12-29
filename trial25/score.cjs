'use strict'
const fs=require('node:fs')
const {join}=require('node:path')
const sharp=require('sharp')
const {W,H,N,label}=require('./vision.cjs')
const {read,write,hash,source,validate}=require('./data.cjs')

// A hand trace is imprecise at wisps. Ignore pixels within three grid
// cells of a trace boundary, but never exempt unmarked parts of the picture.
function reference(paths){
  const a=new Uint8Array(N),result=new Uint8Array(N)
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)a[y*W+x]=+label(paths,x,y)
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x
    result[i]=a[i]
    outer:for(let r=-3;r<=3;r++)for(let c=-3;c<=3;c++){
      if(r*r+c*c>9||x+c<0||x+c>=W||y+r<0||y+r>=H)continue
      if(a[i]!==a[i+r*W+c]){result[i]=2;break outer}
    }
  }
  return result
}
function count(ref,alpha,mask){
  let hit=0,miss=0,leak=0,ignored=0
  for(let i=0;i<N;i++){
    if(alpha[i]<128)continue
    if(ref[i]===2)ignored++
    else if(ref[i]){if(mask[i]>=128)hit++;else miss++}
    else if(mask[i]>=128)leak++
  }
  return {hit,miss,leak,ignored}
}
function totals(rows,key){
  const sum=f=>rows.reduce((s,t)=>s+f(t),0)
  const hit=sum(t=>t[key].score.hit),miss=sum(t=>t[key].score.miss),leak=sum(t=>t[key].score.leak)
  const picked=rows.filter(t=>t[key].body!=='hold')
  const visible=rows.filter(t=>t.visible)
  const falseCuts=rows.filter(t=>!t.visible&&t[key].pixels>0).length
  return {n:rows.length,picked:picked.length,matched:picked.filter(t=>t[key].body===t.reference).length,
    special:rows.filter(t=>t.reference==='special').length,
    specialHeld:rows.filter(t=>t.reference==='special'&&t[key].body==='hold').length,
    empty:rows.length-visible.length,falseCuts,missedCuts:visible.filter(t=>!t[key].pixels).length,
    hit,miss,leak,f1:2*hit/(2*hit+miss+leak||1),iou:hit/(hit+miss+leak||1)}
}
function summarize(rows){
  const summary={}
  for(const tag of ['all','hat','trim','fur','tail','standard','broad','compact','special']){
    const subset=rows.filter(t=>tag==='all'||t.tags.includes(tag)||t.reference===tag)
    summary[tag]={before:totals(subset,'before'),after:totals(subset,'after')}
  }
  return summary
}
async function alpha(bytes){
  return sharp(bytes).resize(W,H).extractChannel('alpha').raw().toBuffer()
}
async function score(root,previous,out){
  const input=read(join(root,'sample.json')),marks=read(join(root,'marks.json'))
  const old=read(join(previous,'audit.json')).results,now=read(join(out,'audit.json')).results
  const rows=[]
  for(const list of [input,marks,old,now])validate(list,50)
  for(const [i,t] of input.entries()){
    if([marks[i],old[i],now[i]].some(r=>r.id!==t.id||r.sha256!==t.sha256))throw Error('Mixed sources')
    const {polys,reference:body,tags}=marks[i]
    if(!['standard','compact','broad','special'].includes(body)||!Array.isArray(tags)||
      polys.some(m=>m.length%2||m.length<6||!m.every(Number.isFinite)))throw Error('Invalid review')
    const ref=reference(polys),ink=await alpha(source(join(root,'src'),t))
    const row={...t,tags,reference:body,visible:!!polys.length}
    for(const [key,base,result] of [['before',previous,old[i]],['after',out,now[i]]]){
      const bytes=fs.readFileSync(join(base,t.id+'-hair.png'))
      if(result.hashes.hair!==hash(bytes)||result.approved!==false)throw Error('Invalid trial result')
      row[key]={body:result.body,pixels:result.pixels,notes:result.notes||[],reason:result.reason,
        score:count(ref,ink,await alpha(bytes))}
    }
    rows.push(row)
  }
  const summary=summarize(rows)
  write(join(out,'report.json'),{summary,rows})
  console.log(summary.all)
}
if(require.main===module)score(...process.argv.slice(2))
module.exports={reference,count,totals,summarize,score,alpha}
