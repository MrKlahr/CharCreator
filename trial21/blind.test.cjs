'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {measure,plan}=require('./measure.cjs')
const {body,freeze,verifyRoster}=require('./blind.cjs')
test('empty image is held before body planning',()=>{
  const t=measure({data:Buffer.alloc(96*144*4),width:96,height:144})
  assert(!t.input)
  assert.equal(t.votes.length,0)
})
test('source width changes the head scale but never distorts it',()=>{
  const region={x:510,y:210,f:160,chin:340}
  const a=plan({region,span:490,topY:32,skin:[201,145,116]})
  const b=plan({region,span:690,topY:32,skin:[201,145,116]})
  assert(a.mat.scale>b.mat.scale)
  assert.equal(a.mat.x+region.x*a.mat.scale,432)
  assert.equal(a.mat.y+region.chin*a.mat.scale,a.mat.seat)
  assert(a.headTop>=34)
})
test('body tint preserves fabric, alpha and input stencil',()=>{
  const source=Buffer.from([226,171,139,220,43,63,90,255,255,245,200,0])
  const {data}=body(source,[196,140,110])
  assert.deepEqual([...data],[196,140,110,220,43,63,90,255,255,245,200,0])
  assert.equal(source[0],226)
})
test('control and fresh runs lock the same recognition and refinement code',()=>{
  const names=Object.keys(freeze())
  for(const name of ['trial20/refine.cjs','trial20/outline.cjs','trial21/measure.cjs','creator/tools/portrait-cutter/lib/detect.cjs'])assert(names.includes(name))
  assert.throws(()=>verifyRoster('other','.'),/Missing group/)
})
