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

const read=require('./adjustments.cjs')
const row={key:'01',sha256:'a'.repeat(64),w:710,h:895,crop:{x:335,y:250,side:403}}
const one={key:row.key,sha256:row.sha256,x:335-710*77/200,y:250+895*9/200,side:403*100/113}
const file={version:1,group:'original',visualApproval:false,frames:[one]}
test('recover exact slider ticks after a JSON round trip, including the limits',()=>{
  const edited=read([row],JSON.parse(JSON.stringify(file)),new Map())
  assert.deepEqual(edited.get('01'),{x:-77,y:9,zoom:113})
  assert.deepEqual(read([row],file,edited),edited)
  for(const zoom of [60,280]){
    const f={...one,x:335-355,y:250+447.5,side:403*100/zoom}
    assert.deepEqual(read([row],{...file,frames:[f]},new Map()).get('01'),{x:-100,y:100,zoom})
  }
})
test('never overwrite conflicting work or apply a partially valid file',()=>{
  const other={...row,key:'02'}
  const existing=new Map([['02',{x:0,y:0,zoom:100}]])
  for(const bad of [{group:'fresh'},{visualApproval:true},{version:2},{frames:[]},
    ...[null,one,{...one,key:'02'},{...one,key:'99'},{...one,key:'02',sha256:'unknown'},
      ...[{x:'335'},{side:null},{side:0},{y:Infinity},{x:335.25},{side:1}].map(p=>({...one,key:'02',...p}))
    ].map(next=>({frames:[one,next]}))]){
    assert.throws(()=>read([row,other],{...file,...bad},existing))
    assert.deepEqual([...existing],[['02',{x:0,y:0,zoom:100}]])
  }
})
