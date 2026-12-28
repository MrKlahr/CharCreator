import test from 'node:test'
import assert from 'node:assert/strict'
import {options,fresh,parseRecord,change,changeForm,effective,current,heightCm} from './dist/model.mjs'
test('the eight default builds keep all outfit and identity choices',()=>{
  let original=change(fresh(),{hair:'bob',scar:'brow',top:'guard',eyes:'green'})
  const builds=new Set()
  for(const frame of options.frame)for(const build of options.build){
    const d=change(original,{frame,build})
    builds.add(d.base.frame+'/'+d.base.build)
    assert.deepEqual(effective(d),{...effective(original),frame,build})
  }
  assert.equal(builds.size,8)
})
test('identity and world assignments do not affect presentation',()=>{
  const player=fresh(), npc={...player,name:'Mira',role:'NPC',world:{lineage:'Skyborn',setting:'Dawn',abilities:'Flight',lore:'A courier'}}
  assert.deepEqual(effective(player),effective(parseRecord(npc)))
})
test('forms keep overrides, inherit later gear changes and survive a JSON round trip',()=>{
  let initial=change(fresh(),{scar:'cheek',hair:'braids'})
  let alternate=change(changeForm(initial),{horns:'ram',hairColor:'wheat'})
  let base=change(changeForm(alternate),{weapon:'sword',hairColor:'copper'})
  assert.equal(effective(base).horns,'none')
  let restored=parseRecord(JSON.parse(JSON.stringify(changeForm(base))))
  assert.equal(effective(restored).scar,'cheek')
  assert.equal(effective(restored).weapon,'sword')
  assert.equal(effective(restored).hairColor,'wheat')
  assert.equal(effective(restored).tail,'brush')
  assert.deepEqual(changeForm(restored),base)
})
test('unknown parts and malformed recipes are rejected',()=>{
  for (const bad of [null,{}, {version:0},{active:'alternate'},change(fresh(),{frame:'missing'}),change(fresh(),{height:999}),{...fresh(),name:'   '},{...fresh(),alternate:{dye:'unknown'}}]){
    assert.throws(()=>parseRecord(bad))
  }
})
test('every template, part and color option survives import',()=>{
  for(const [key,values] of Object.entries(options))for(const v of values)assert.equal(current(parseRecord(change(fresh(),{[key]:v})))[key],v)
  assert.equal(heightCm(current(change(fresh(),{template:'giant'}))),356)
})

import {existsSync} from 'node:fs'
import {cast,namesBySlot,newcomers,portraits,traitsFor,bareTraits} from './dist/cast.mjs'
import {preset} from './dist/model.mjs'
import {features,outfit,presets,designPanel,choices,traitsPanel} from './dist/panels.mjs'
import {names} from './dist/paint.mjs'

test('neck length defaults in old recipes and round-trips independently on each form',()=>{
  const previous=changeForm(preset('zoro'))
  delete previous.base.neck
  const restored=parseRecord(previous)
  assert.equal(restored.base.neck,'natural')
  assert.ok(!Object.hasOwn(restored.alternate,'neck'))
  const alt=change(restored,{neck:'longer'})
  const edited=change(changeForm(alt),{neck:'shorter'})
  const saved=parseRecord(JSON.parse(JSON.stringify(edited)))
  assert.equal(current(saved).neck,'shorter')
  assert.equal(current(changeForm(saved)).neck,'longer')
  assert.throws(()=>parseRecord(change(edited,{neck:'bad'})))
})

test('version 1 drafts and alternate forms upgrade without losing choices',()=>{
  const v1=changeForm(change(fresh(),{eyes:'violet',top:'guard',scar:'brow',hair:'long'}))
  v1.version=1
  for(const key of ['mouth','eyeShape','earrings','wrist','nose','hat','eyewear'])delete v1.base[key]
  const restored=parseRecord(v1)
  assert.equal(restored.version,2)
  assert.equal(restored.base.nose,'natural')
  assert.equal(restored.base.hair,'long')
  assert.equal(restored.base.scar,'brow')
  assert.equal(effective(restored).eyes,'violet')
  assert.equal(effective(restored).hairColor,'snow')
  assert.equal(effective(restored).top,'guard')
  assert.deepEqual(restored.alternate,v1.alternate)
  assert.throws(()=>parseRecord({...v1,version:2}))
})

test('every preset is editable and made only from independently selectable parts',()=>{
  assert.equal(cast.length,6)
  for(const name of cast){
    const who=preset(name)
    assert.deepEqual(who,parseRecord(JSON.parse(JSON.stringify(who))))
    for(const slot of namesBySlot){
      assert.ok(options[slot].includes(name))
      assert.equal(who.base[slot],name)
    }
    const parts=change(fresh(),{...features(name),...outfit(name),...traitsFor(name),hair:name,hairColor:'source',frame:who.base.frame,build:who.base.build})
    assert.deepEqual(effective(parts),effective(who))
  }
  assert.equal(preset('zoro').base.weapon,'trio')
  assert.equal(preset('nami').base.weapon,'weather')
  assert.equal(preset('luffy').base.hat,'straw')
  assert.equal(preset('koby').base.eyewear,'glasses')
})
test('all eight fitted presets round-trip as editable combinations with valid part donors',()=>{
  assert.equal(portraits.length,14)
  assert.equal(new Set(portraits).size,14)
  for(const name of Object.keys(newcomers)){
    const who=preset(name)
    assert.deepEqual(parseRecord(JSON.parse(JSON.stringify(who))),who)
    assert.deepEqual(effective(change(fresh(),{...features(name),...outfit(name),...traitsFor(name),hair:who.base.hair,hairColor:'source',
      frame:who.base.frame,build:who.base.build,height:who.base.height})),effective(who))
    for(const slot of ['hair','face','eyeShape','nose','mouth']){
      assert.equal(options[slot].includes(name),who.base[slot]===name,name+' '+slot)
    }
  }
  assert.equal(options.nose.includes('momonga'),true)
  assert.equal(options.mouth.includes('randolph'),true)
  assert.equal(options.mouth.includes('prodi'),true)
  assert.equal(options.nose.includes('prodi'),true)
})
test('outfits and face sets preserve unrelated features and the original form',()=>{
  const npc={...preset('koby'),name:'Mira',role:'NPC'}
  const alt=change(changeForm(npc),{expression:'sad',eyes:'blue',hair:'nami'})
  for(const name of portraits){
    const next=change(alt,outfit(name))
    for(const k of ['eyeShape','face','mouth','nose','eyes','ears','hair','expression','template','frame','build']){
      assert.equal(current(next)[k],current(alt)[k])
    }
    const face=change(next,features('carina'))
    assert.equal(current(face).hair,'nami')
    assert.equal(current(face).expression,'sad')
    assert.equal(current(face).eyewear,current(next).eyewear)
    assert.equal(face.role,'NPC')
    assert.equal(face.name,'Mira')
    assert.deepEqual(parseRecord(face).base,npc.base)
  }
})
test('every part gallery has a thumbnail and all art sheets are present',()=>{
  const urls=new Set()
  for(const n of names)assert.ok(existsSync('dist/art/'+n+'.webp'),n)
  for(const frame of options.frame){
    const a=change(fresh(),{frame}).base
    const menus={face:['features','face','eyeShape','nose','mouth','ears','marks','expression'],outfit:['set','top','bottom','footwear','wrist','head','cloak','weapon'],hair:['hair','beard']}
    let html=presets(a)+traitsPanel(a)+choices(a,'build',4,true)+choices(a,'horns',4,true)
    for(const [tab,sections] of Object.entries(menus))for(const section of sections)html+=designPanel(a,tab,section)
    for(const [,url] of html.matchAll(/src="(tiles\/[^"]+)"/g))urls.add(url)
    assert.ok(!html.includes('undefined'))
  }
  for(const url of urls)assert.ok(existsSync('dist/'+url),url)
  assert.ok(urls.has('tiles/ears-none.webp'))
  for(const k of ['features','eyewear','tattoo','goggles','bandage','scar','nose','mouth','eyeShape','face','beard'])
    for(const id of k==='features'?portraits:options[k])assert.ok(urls.has('tiles/'+k+'-'+id+'.webp'),k+' '+id)
  assert.ok(urls.size>=290)
})

test('hiding ears leaves the hairstyle and saved jewelry selection alone',()=>{
  const doc=change(fresh(),{ears:'zoro',earrings:'zoro',hair:'shag'})
  const saved=parseRecord(change(doc,{ears:'none'}))
  assert.equal(effective(saved).earrings,'none')
  assert.equal(effective(saved).hair,'shag')
  assert.deepEqual(effective(change(saved,{ears:'zoro'})),effective(doc))
})

test('the studio hairstyle and cape survive saving and reopening a draft',()=>{
  const a=change(fresh(),{hair:'breeze',cloak:'compass',ears:'none'})
  assert.deepEqual(parseRecord(JSON.parse(JSON.stringify(a))),a)
})

test('all face sets, outfits and expressions preserve independent traits on both forms',()=>{
  const choices={eyewear:'shades',tattoo:'wave',goggles:'aviators',bandage:'bridge',scar:'stitches',beard:'imperial'}
  for(const name of portraits){
    for(const patch of [features(name),outfit(name),outfit('guard'),{expression:'happy'},{hair:preset(name).base.hair},{eyeShape:name}]){
      for(const doc of [fresh(),changeForm(fresh())]){
        const v=change(change(doc,choices),patch)
        for(const [k,id] of Object.entries(choices))assert.equal(current(parseRecord(v))[k],id,name+' '+k)
        const cleared=change(v,bareTraits)
        assert.deepEqual(parseRecord(cleared),cleared)
      }
    }
  }
})
test('old intact sets can recover extracted traits, explicit choices remain authoritative',()=>{
  for(const id of portraits){
    const old=preset(id)
    for(const k of ['bandage','tattoo','goggles'])delete old.base[k]
    if(id!=='koby')old.base.eyewear='none'
    old.base.scar=old.base.beard='none'
    const upgraded=parseRecord(old)
    assert.deepEqual(upgraded,preset(id))
    const clean=change(upgraded,bareTraits)
    assert.deepEqual(parseRecord(clean),clean)
  }
  const old=change(preset('koby'),{eyewear:'none'})
  delete old.base.tattoo
  assert.equal(parseRecord(old).base.eyewear,'none')
})

test('named outfits have individual pieces and do not change either form',()=>{
 for(const id of portraits){
   for(const k of ['top','wrist','bottom','footwear']){
     assert.equal(outfit(id)[k],id)
     assert.ok(options[k].includes(id))
   }
   for(const k of ['height','build','skin','template','frame','beard','hair','neck'])assert.ok(!(k in outfit(id)))
 }
 assert.ok(options.hat.includes('randolph')&&!options.hair.includes('randolph'))
 assert.equal(preset('randolph').base.hat,'randolph')
 assert.equal(preset('prodi').base.beard,'silverbeard')
 assert.equal(preset('conis').base.weapon,'harp')
})
test('unmodified old placeholder sets upgrade once and custom clothes survive',()=>{
 const old=preset('conis');delete old.wardrobe
 Object.assign(old.base,{top:'carina',bottom:'shorts',footwear:'boots',wrist:'matched',cloak:'none',weapon:'none'})
 assert.deepEqual(parseRecord(old),preset('conis'))
 assert.equal(parseRecord(change(old,{bottom:'trousers'})).base.top,'carina')
 assert.equal(parseRecord({...old,wardrobe:16}).base.top,'carina')
 const rabbit=change(preset('randolph'),{hair:'randolph',hat:'none'})
 delete rabbit.wardrobe
 assert.deepEqual(parseRecord(rabbit),preset('randolph'))
 const mixed=change(changeForm(fresh()),{hair:'randolph',hat:'straw'})
 assert.equal(current(parseRecord(mixed)).hat,'straw')
 assert.equal(current(parseRecord(mixed)).hair,'bald')
})
