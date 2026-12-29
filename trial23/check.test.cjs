'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {check}=require('./check.cjs')
const {trace}=require('./trace.cjs')
const {support}=require('./signal.cjs')
function fixture(){
  const w=120,h=170
  const src=Buffer.alloc(w*h,255)
  const eyes=[[40,65],[80,65]]
  return {w,h,src,cut:Buffer.from(src),eyes,chin:114,signal:.75,
    record:{body:'standard',points:[...eyes,[60,92],[60,114],[60,130]]}}
}
test('Complete cases require visual inspection and never enter the editor',()=>{
  const r=check(fixture())
  assert.equal(r.route,'Inspect')
  assert.equal(r.approved,false)
  assert.deepEqual(r.reasons,[])
})
test('Missing body evidence and incompatible bodies stay out of standard fitting',()=>{
  for (const body of [undefined,'unknown','animal','multiple','broad','compact','custom']){
    const f=fixture()
    f.record.body=body
    assert.equal(check(f).route,'Body hold')
  }
  assert.equal(check({...fixture(),record:null}).route,'Body hold')
  assert.equal(check({...fixture(),record:{body:'standard'}}).route,'Cut hold')
})
test('Earlier holds cannot be released by a complete new trace',()=>{
  assert.equal(check({...fixture(),priorHold:true}).route,'Prior hold')
  assert.equal(check({...fixture(),cut:null}).route,'Cut hold')
})
test('Eye marks on a hat conflict with actual eyes even with full coverage',()=>{
  const f=fixture()
  f.eyes=[[40,18],[80,18]]
  assert.ok(check(f).reasons.includes('Eye position disagrees'))
})
test('Holes at eyes, mouth, jaw, beard and between anchors are measured separately',()=>{
  for (const [i,label] of ['Left eye','Right eye','Mouth','Lower jaw','Detail 1'].entries()){
    const f=fixture()
    const [x,y]=f.record.points[i]
    for(let row=y-7;row<y+7;row++) f.cut.fill(0,row*f.w+x-7,row*f.w+x+8)
    assert.ok(check(f).reasons.includes(label+' clipped'))
  }
  const f=fixture()
  f.cut.fill(0,f.w*73,f.w*86)
  assert.deepEqual(check(f).reasons,['Face interior incomplete'])
})
test('A top cropped from the available source is held',()=>{
  const f=fixture()
  f.cut.fill(0,0,f.w*10)
  assert.deepEqual(check(f).reasons,['Top of head missing'])
  f.src.fill(0,0,f.w*10)
  assert.equal(check(f).route,'Inspect')
})
test('Contrast around proposed eyes is measured relative to cheeks',()=>{
  const f=fixture()
  const data=Buffer.alloc(f.w*f.h*4,255)
  assert.equal(support({...f,data},f.eyes),1)
  data.fill(0,0,f.w*78*4)
  const signal=support({...f,data},f.eyes)
  assert.equal(signal,0)
  assert.equal(check({...f,signal}).route,'Cut hold')
})
test('A reviewed trace keeps alpha holes, partial transparency and exact source pixels',()=>{
  const data=Buffer.from([1,2,3,200,4,5,6,0,10,20,30,255,1,2,3,255])
  const p={w:2,h:2,data}
  const rgba=trace(p,[[0,0],[2,0],[2,1],[0,1]])
  assert.deepEqual(rgba,Buffer.concat([data.subarray(0,8),Buffer.alloc(8)]))
  assert.throws(()=>trace(p,[[0,0],[2,0],[2,3]]))
})
test('Reject reversed eyes, unknown labels and invalid planes',()=>{
  const f=fixture()
  assert.throws(()=>check({...f,eyes:[...f.eyes].reverse()}))
  assert.throws(()=>check({...f,cut:Buffer.alloc(100)}))
  assert.throws(()=>check({...f,record:{body:'default'}}))
  f.record.points[2][0]=NaN
  assert.throws(()=>check(f))
})
const {recheck}=require('./recheck.cjs')
test('A lower pair is suggested only when the original has weak support',()=>{
  const {w,eyes}=fixture(),h=210
  const votes=[{eyes:[[40,25],[80,25]]},{eyes}]
  const data=Buffer.alloc(w*h*4,255)
  assert.equal(recheck({w,h,data},votes),null)
  data.fill(0,0,w*39*4)
  const retry=recheck({w,h,data},votes)
  assert.deepEqual(retry.eyes,eyes)
  assert.equal(retry.signal,1)
  assert.equal(recheck({w,h,data},votes.slice(0,1)),null)
})
test('Signal uses the cheeks of this portrait, with no fixed palette',()=>{
  const {w,h,eyes}=fixture()
  for(const color of [[80,50,45],[230,180,145],[70,149,211]]){
    const data=Buffer.alloc(w*h*4,Buffer.from([...color,255]))
    assert.equal(support({w,h,data},eyes),1)
  }
})
test('Large eyes with light all around differ from the edge of a hat',()=>{
  const {w,h,eyes}=fixture()
  const data=Buffer.alloc(w*h*4,Buffer.from([90,65,41,255]))
  const paint=(x,y,n)=>data.fill(n,4*(x+y*w),4*(x+y*w)+3)
  for(const [x,y] of eyes)
    for(let j=-12;j<=12;j++) for(let i=-13;i<=13;i++)
      paint(x+i,y+j,i*i+j*j<12?0:250)
  assert.ok(support({w,h,data},eyes)>.5)
  for(const [x,y] of eyes)
    for(let j=-12;j<=2;j++) for(let i=-13;i<=13;i++)paint(x+i,y+j,0)
  assert.ok(support({w,h,data},eyes)<.5)
})
test('A later standard designation cannot cancel a recorded body or cut hold',()=>{
  assert.equal(check({...fixture(),historical:'Body held'}).route,'Body hold')
  assert.equal(check({...fixture(),historical:'Cut held'}).route,'Cut hold')
})
test('Reviews cannot carry approval flags or assign positions outside the image',()=>{
  const f=fixture()
  assert.throws(()=>check({...f,record:{...f.record,approved:true}}))
  assert.throws(()=>check({...f,eyes:[[-1,62],[80,61]]}))
  assert.throws(()=>check({...f,chin:f.h}))
})
