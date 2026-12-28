'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {connected,project,guides,reconstruct}=require('./mask.cjs')
const {challenge}=require('./audit.cjs')
const {atlas,study}=require('./study.cjs')
const {engine}=require('./gallery.cjs')
const fs=require('node:fs'),path=require('node:path')
const meta={w:120,h:150,fx:60,fy:51,chin:80,face:52,head:[30,14,90,80,.8]}
const cut={bounds:[30,14,90,81]}
const guide=guides(meta,{},cut)
function fixture(){
  const {w,h}=meta,src=Buffer.alloc(w*h*4),a=Buffer.alloc(w*h)
  for(let y=10;y<=81;y++)for(let x=28;x<92;x++){
    const i=y*w+x
    src.set([186,131,97,255],4*i);a[i]=3
  }
  return {src,a,b:Buffer.from(a),w,h}
}
test('mirrored close crop projects once and leaves uncovered pixels unknown',()=>{
  const map={w:2,h:2,data:[1,3,10,12]}
  assert.deepEqual([...project(map,{left:1,top:1,width:2,height:2},4,4,true)],
    [0,0,0,0,0,3,1,0,0,12,10,0,0,0,0,0])
})
test('component cannot wrap around an image edge to pick up a second subject',()=>{
  const mask=Buffer.from([0,0,1,1,0,0])
  assert.equal(connected(mask,3,2,2,0,0),1)
  assert.equal(mask[3],0)
})
test('long jaw correction needs corroboration and is independent of name',()=>{
  const p={face:[32,35,86,111,.56],chin:[40,88,77,112,.65]}
  assert.equal(guides(meta,p,cut).chin,112)
  assert.equal(guides(meta,{face:p.face},cut).chin,80)
  assert.deepEqual(guides(meta,p,cut),guides({...meta,name:'Different subject'},p,cut))
})
test('real cheek pixels precede estimation and inferred gaps are explicitly marked',()=>{
  const {src,w,h,a,b}=fixture(),hole=59*w+58,real=61*w+63
  for(const i of [hole,real])a[i]=b[i]=0
  src.fill(0,hole*4,hole*4+4)
  const copy=Buffer.from(src),z=reconstruct(src,w,h,guide,a,b)
  assert.deepEqual(copy,src)
  assert.equal(z.edits[hole],3);assert.equal(z.inferred[hole],255)
  assert.equal(z.edits[real],2);assert.equal(z.inferred[real],0)
  assert.equal(z.counts.estimated,1)
  for(let i=0;i<a.length;i++){
    assert.ok(!(z.front[i*4+3]&&z.back[i*4+3]))
    assert.equal(!!z.inferred[i],z.edits[i]===3)
  }
})
test('a large missing region is left transparent and never patched speculatively',()=>{
  const {src,w,h,a,b}=fixture()
  src.fill(0,4*(57*w+47),4*(57*w+70))
  const z=reconstruct(src,w,h,guide,a,b)
  assert.equal(z.counts.estimated,0)
  assert.equal(z.front[4*(57*w+60)+3],0)
})
test('a pre-existing defect is never counted as a new detection',()=>{
  const {src,w,h,a,b}=fixture()
  const z=reconstruct(src,w,h,guide,a,b)
  const before=Buffer.from(z.front)
  const cases=challenge('00',z,w,h,guide,{})
  assert.deepEqual(z.front,before)
  assert.equal(cases.length,3)
  assert.ok(cases.some(c=>c.control))
  assert.ok(cases.every(c=>!c.control||!c.detected))
  assert.ok(cases.find(c=>c.type==='faceGap').detected)
})
test('reject altered sheets and keep the training body on the rig grid',async()=>{
  await assert.rejects(atlas(Buffer.from('invalid')))
  const sheet=await atlas(fs.readFileSync(path.join(__dirname,'../creator/dist/forms.webp')))
  const f=require('../pipeline/balanced.json')[0],d=require('../pipeline/detections/'+f.key+'-body.json')
  const result=study(sheet,f,d)
  assert.equal(result.data.length,688*1080*4)
  assert.ok(result.data[4*(80*688+344)+3]>220)
  assert.equal(result.data[3],0)
  assert.deepEqual(study(sheet,{...f,name:'Other'},d).data,result.data)
})
test('offline engine contains no module or network dependency',()=>{
  const js=engine()
  assert.doesNotMatch(js,/require\(|module\.exports|fetch\(|https?:\/\//)
  new (require('node:vm').Script)(js)
})
