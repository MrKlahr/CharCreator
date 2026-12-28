import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {catalog,lookup,defaults,editLook,readLook,moods} from './dist/collection-model.mjs'
import {fresh,parseRecord,preset} from './dist/model.mjs'
import {composition} from './dist/collection-render.mjs'
import {available,lookPanel} from './dist/collection-ui.mjs'
import {portraits} from './dist/cast.mjs'
import Fit from './dist/fit.mjs'

const file=(r,k)=>'dist/collection/'+r.id+'/'+k+'.webp'
test('Original presets still import without any collection state',()=>{
  assert.equal(portraits.length,14)
  for(const id of portraits)assert.deepEqual(parseRecord(preset(id)),preset(id))
})
test('Every collection record round trips, builds its panels and has artwork',()=>{
  assert.equal(new Set([...portraits,...catalog.map(r=>r.id)]).size,119)
  for(const r of catalog){
    const s=defaults(r),d={...fresh(),name:r.name,look:s}
    assert.deepEqual(parseRecord(JSON.parse(JSON.stringify(d))),d)
    for(const tab in available(s))assert.ok(lookPanel(s,tab).includes(r.name))
    const parts=['thumb',...(r.parts||[]).map(p=>p.id)]
    if(r.kind==='trial')parts.push(...moods)
    if(r.kind==='portrait'||r.kind==='fitted')parts.push('neutral')
    if(r.kind==='fitted')for(let i=0;i<8;i++)parts.push(String(i))
    for(const part of parts){
      const f=file(r,part)
      assert.ok(existsSync(f),f)
      assert.equal(readFileSync(f).toString('ascii',8,12),'WEBP',f)
    }
  }
})
test('Switching outfits changes only the body. All imports reject arbitrary paths.',()=>{
  const sets=catalog.filter(t=>t.kind==='trial')
  assert.equal(sets.length,25)
  for(const r of sets)for(const gear of sets){
    const s=editLook(defaults(r),'costume',gear.id)
    assert.deepEqual(composition(s).files,[[gear.id,'outfit'],[r.id,'head']])
    assert.deepEqual(composition(s,true).files,[[gear.id,'outfit'],null])
    assert.deepEqual(readLook(s),s)
  }
  for(const p of [{id:'../test'},{expression:'constructor'},{costume:'bepo'},{short:1},{build:7}]){
    assert.throws(()=>parseRecord({...fresh(),look:{...defaults(sets[0]),...p}}))
  }
})
test('Builds, wardrobe and transformations persist independently',()=>{
  for(const r of catalog.filter(t=>t.kind==='layers')){
    for(const build of [0,1,2,3])for(const short of [true,false]){
      const s={...defaults(r),build,short}
      for(const field of ['sailor','captain','ranger','coat','boots','dress','pants']){
        const next=editLook(s,'layer',field)
        assert.deepEqual(readLook(next),next)
        const {gear,opt}=composition(next),map=Fit.plan(gear,opt)
        assert.equal(map.dst.at(-1),Fit.G)
        assert.equal(map.src[0]+map.shift,map.dst[0])
      }
    }
  }
  const r=lookup('wanda'),s=defaults(r)
  for(const flag of ['sash','stripe','scarf','cape','sword'])assert.ok(s.on.includes(flag))
  assert.ok(composition(s).files.some(f=>f?.[1]==='41-head-regular'))
  const transformed=editLook(s,'form','Sulong')
  assert.ok(composition(transformed).files.some(f=>f?.[1]==='40-head'))
  assert.ok(!composition(transformed).files.some(f=>f?.[1]==='42-scarf'))
  assert.deepEqual(editLook(transformed,'form','Regular'),s)
})
