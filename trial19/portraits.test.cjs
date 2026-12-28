'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {frame}=require('./portraits.cjs')
const meta={w:800,h:1200,fx:396,fy:253,chin:344,face:135,head:[275,136,527,350],eyes:true}
const covers=(f,left,top,right,bottom)=>{
  assert.ok(f.x-f.side/2<=left && f.x+f.side/2>=right)
  assert.ok(f.y-f.side/2<=top && f.y+f.side/2>=bottom)
}
test('a worn hat and long beard stay inside the same square as the jaw',()=>{
  const parts={hat:[199,13,637,190,.82],beard:[333,285,482,425,.6]}
  const f=frame(meta,parts)
  assert.equal(f.wide,false)
  covers(f,199,13,637,425)
  assert.equal(f.side,frame({...meta,name:'Different name'},parts).side)
})
test('unrelated or low-confidence attachments cannot move the crop',()=>{
  assert.deepEqual(frame(meta,{hat:[0,0,45,165,.9],hair:[156,20,670,420,.15]}),frame(meta,{}))
})
test('missing or uncertain head data keeps the entire source visible',()=>{
  for(const params of [{head:null},{eyes:false,reliable:false},{chin:150},{face:NaN}]){
    const f=frame({...meta,...params},{})
    assert.equal(f.wide,true)
    covers(f,0,0,meta.w,meta.h)
  }
})
test('every measured head is included or explicitly falls back to full source',()=>{
  const evidence=require('../pipeline/evidence.json')
  const rows=require('./cohorts.json').original
  assert.equal(rows.length,50)
  for(const {key} of rows){
    const {meta:m}=evidence[key]
    const f=frame(m,require('../pipeline/detections/'+key+'-parts.json'))
    if(f.wide)covers(f,0,0,m.w,m.h)
    else covers(f,Math.max(0,m.head[0]),Math.max(0,m.head[1]),Math.min(m.w,m.head[2]),Math.min(m.h,Math.max(m.chin,m.head[3])))
  }
})
