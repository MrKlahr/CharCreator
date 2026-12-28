import {test} from 'node:test'
import assert from 'node:assert/strict'
import {crew} from './cast.mjs'
import {effective,change,parseRecord} from '../creator/dist/model.mjs'
test('ten unique recipes share the v18 player and NPC format',()=>{
  assert.equal(crew.length,10)
  assert.equal(new Set(crew.map(t=>t.doc.name)).size,10)
  assert.equal(crew.filter(t=>t.doc.role==='Player').length,5)
  assert.equal(crew.filter(t=>t.doc.role==='NPC').length,5)
  for(const {doc} of crew)assert.deepEqual(parseRecord(JSON.parse(JSON.stringify(doc))),doc)
})
test('the roster exercises different body types, builds and forms',()=>{
  assert.equal(new Set(crew.map(t=>t.doc.base.template)).size,5)
  assert.equal(new Set(crew.map(t=>t.doc.base.build)).size,4)
  for(const {doc} of crew){
    const alt={...doc,active:'alternate'}
    assert.notDeepEqual(effective(doc),effective(alt))
    const edited=change(alt,{expression:'sad',eyes:'violet',hair:'crop',top:'sailor'})
    assert.deepEqual(edited.base,doc.base)
    assert.equal(effective(edited).hair,'crop')
    assert.equal(effective(edited).height,doc.base.height)
    assert.deepEqual(parseRecord(edited),edited)
  }
})
