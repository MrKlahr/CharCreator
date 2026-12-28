import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog,defaults,readLook,editLook} from './dist/collection-model.mjs'
import {composition} from './dist/collection-render.mjs'
import Fit from './dist/fit.mjs'
import {fresh,parseRecord} from './dist/model.mjs'
const rigs=catalog.filter(t=>t.parts)
test('Existing recipes default to natural without altering their other fields',()=>{
 const original=fresh()
 delete original.base.neckWidth
 assert.equal(parseRecord(original).base.neckWidth,'natural')
 for(const r of rigs){
   const old=defaults(r);delete old.neckWidth;delete old.neck
   assert.deepEqual(readLook(old),defaults(r))
   assert.throws(()=>readLook({...old,neck:'x'}))
   assert.throws(()=>readLook({...old,neckWidth:2}))
 }
})
test('Neck dimensions are independent of shoulders, stature, build and outfit',()=>{
 for(const r of rigs)for(const short of [false,true])for(const build of [0,1,2,3]){
   const base={...defaults(r),short,build}
   const normal=Fit.plan(r,composition(base).opt)
   for(const neck of ['shorter','natural','longer'])for(const width of ['narrow','natural','wide']){
     const s=editLook(editLook(base,'neck',neck),'neckWidth',width)
     assert.deepEqual(readLook(JSON.parse(JSON.stringify(s))),s)
     const {opt}=composition(s),plan=Fit.plan(r,opt),pose=Fit.headPose(r,opt)
     assert.deepEqual(plan.dst.slice(1),normal.dst.slice(1))
     assert.equal(Math.sign(plan.dst[0]-normal.dst[0]),({shorter:1,natural:0,longer:-1})[neck])
     assert.equal(Math.sign(plan.spread),({narrow:-1,natural:0,wide:1})[width])
     assert.ok(pose.scale>0&&pose.scale<=1)
   }
 }
})
test('Proportions on the two reported figures and neck registration for every swap',()=>{
 const scale=r=>Fit.headPose(r,composition(defaults(r)).opt).scale
 assert.ok(scale(rigs.find(r=>r.id==='carrot'))<.8)
 assert.ok(scale(rigs.find(r=>r.id==='n01'))<.88)
 const trial=rigs.filter(r=>r.kind==='trial')
 for(const r of trial)for(const t of trial){
   const {gear,opt}=composition(editLook(defaults(r),'costume',t.id))
   const pose=Fit.headPose(gear,opt)
   assert.equal(pose.neck,r.pins.neck)
   assert.ok(pose.y>gear.pins.neck&&pose.y<gear.pins.neck+18)
   assert.ok(pose.y-(r.pins.neck-r.top)*pose.scale>=10)
 }
})
