'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {refine}=require('./refine.cjs')
const {verify}=require('./run.cjs')
const {decision}=require('../trial19/policy.cjs')
const {trace,separation}=require('./outline.cjs')
function fixture(){
  const w=160,h=180,src=Buffer.alloc(w*h*4),front=Buffer.alloc(src.length)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=4*(y*w+x),r=Math.hypot(x-80,y-57)
    src.writeUInt32BE(r<41.8?0xf9b18aff:r<43.5?0x2b1409ff:0xeda21bff,j)
    if(r<43.5||y>87&&y<105&&Math.abs(x-80)<22)src.copy(front,j,j,j+4)
  }
  return {w,h,src,front,back:Buffer.alloc(src.length),inferred:Buffer.alloc(w*h),
    g:{x:80,y:26,chin:100,f:100},parts:{}}
}
test('follows a dark jaw arc on a drawing',()=>{
  const {src,w,h,g}=fixture(),line=trace(src,w,h,g)
  assert(line.center>.94)
  assert(separation(line,0,96)<0&&separation(line,0,102)>0)
})
test('trim is reversible, source-only and independent of roster ID',()=>{
  const t=fixture(),before=Buffer.from(t.front)
  const out=refine(t)
  verify(t,out)
  assert(out.report.removed>100)
  assert.equal(out.front[4*(102*t.w+80)+3],0)
  assert.deepEqual(t.front,before)
  assert.deepEqual(refine({...t,key:'unused',name:'other'}).front,out.front)
  assert.equal(out.report.estimated,0)
})
test('preserves a previous inference, eyes and mouth',()=>{
  const t=fixture(),i=t.w*102+80
  t.inferred[i]=255
  const out=refine(t)
  assert.equal(out.edits[i],0)
  assert.equal(out.report.protectedLoss,0)
  assert.deepEqual(out.front.subarray(0,82*t.w*4),t.front.subarray(0,82*t.w*4))
})
test('unreliable registration does not modify any pixel',()=>{
  const t=fixture(),out=refine({...t,reliable:false})
  assert.deepEqual(out.front,t.front)
  assert(out.report.review)
  assert(!out.edits.some(Boolean))
})
test('rejects missing evidence and invalid face scale',()=>{
  const t=fixture()
  assert.throws(()=>refine({...t,inferred:null}),/mask/)
  assert.throws(()=>refine({...t,g:{...t.g,f:Infinity}}),/registration/)
})
test('independent audit detects repainted or overlapping layers',()=>{
  const t=fixture(),a=refine(t),j=4*(t.w*70+80)
  a.front[j]--
  assert.throws(()=>verify(t,a),/Unaccounted/)
  a.front[j]++
  a.back[j+3]=255
  assert.throws(()=>verify(t,a),/Overlapping/)
})
test('a change or failed geometry never approves a draft',()=>{
  const c=refine(fixture()).report
  for(const name of ['Body held','Cut held','Review'])assert.equal(decision(name,c,10),name)
  assert.equal(decision('No flag',c,10),'Review')
  assert.equal(decision('Review',c,9),'Cut held')
})
