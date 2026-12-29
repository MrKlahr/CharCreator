'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const sharp=require('sharp')
const {W,N,prepare,contains}=require('./vision.cjs')
const {boost,probability,bodyVotes,fitBodies}=require('./learn.cjs')
const {lowerBody,choose,layers,separate}=require('./cut.cjs')
const {hash,validate,source}=require('./data.cjs')
const {verify}=require('./run.cjs')
const {reference,count,totals}=require('./score.cjs')
const b={end:383,legShift:1,count6:100,count4:120,runs6:2,runs7:2,
  asym7:3,width6:142,width7:141,width8:129,center7:5,gap7:38}

test('protect the blind split and the source path',()=>{
 const a={id:'01',sha256:hash('one')},c={id:'02',sha256:hash('two')}
 validate([a,c],2)
 assert.throws(()=>validate([a,c],2,[a.sha256]))
 assert.throws(()=>validate([a,c],3))
 assert.throws(()=>validate([a,{...c,id:a.id}],2))
 assert.throws(()=>validate([a,{...c,sha256:a.sha256}],2))
 assert.throws(()=>source('.', {id:'../file'}),/Unexpected/)
})
test('hold a landscape source without cropping or rotating it',async()=>{
 const png=await sharp({create:{width:1536,height:1024,channels:4,background:'#0000'}}).png().toBuffer()
 await assert.rejects(prepare(png),/1024/)
})
test('reject a blank alpha plane',async()=>{
 const png=await sharp({create:{width:1024,height:1536,channels:4,background:'#0000'}}).png().toBuffer()
 await assert.rejects(prepare(png),/silhouette/)
})
test('keep a typical two-leg profile eligible',()=>{
 assert.equal(lowerBody(b),null)
 assert.deepEqual(choose(b,[.67,.24,.04,.05,.01]).look,{build:'average',short:false})
 assert.deepEqual(choose(b,[.12,.8,.05,.03,0]).look,{build:'stocky',short:false})
})
test('single taper, flared tail and asymmetric sweep override a confident frame',()=>{
 for(const delta of [{runs6:1,runs7:1,count6:52,width7:200},
  {end:373,asym7:37,legShift:19,center7:31},{legShift:48}]){
   const decision=choose({...b,...delta},[.99,0,0,.01,0])
   assert.equal(decision.look,null)
   assert.ok(decision.notes.length)
 }
})
test('animal, ambiguous and special silhouettes are held',()=>{
 for(const scores of [[.64,.1,.02,.24,.35],[.46,.4,.06,.08,0],[.44,.2,.04,.32,.11]])
  assert.equal(choose(b,scores).body,'hold')
})
test('large reliable eyes relative to shoulders support a compact suggestion',()=>{
 const shape={...b,offset:2,span:36,height:380,level:92,scale:3.4,signal:6}
 assert.deepEqual(choose(shape,[.52,.1,.15,.23,0]).look,{build:'average',short:true})
})
test('repeatable gradient fit on synthetic samples',()=>{
 const samples=Array.from({length:400},(_,i)=>[+(i>200),i,i%5])
 const build=()=>boost(samples,{rounds:16,depth:3,leaf:8})
 const a=build()
 assert.deepEqual(a,build())
 assert.ok(probability(a,[20,0])<.3)
 assert.ok(probability(a,[350,0])>.7)
})
test('portrait forest responds to shape, independently of identifiers',()=>{
 const data=Array.from({length:60},(_,i)=>({body:i<30?'standard':'animal',tags:[]}))
 const forest=fitBodies(data,data.map((_,i)=>({body:{width:i}})))
 assert.ok(bodyVotes(forest,{width:9})[0]>.8)
 assert.ok(bodyVotes(forest,{width:52})[4]>.8)
})
const q={eye:{x:128,y:46,d:17},data:Buffer.alloc(N*4,120)}
function patch(x,y,w,h){
 const scores=new Float32Array(N)
 for(let row=y;row<y+h;row++)scores.fill(.92,row*W+x,row*W+x+w)
 return scores
}
test('discard fur, disconnected epaulettes and tiny accessory fragments',()=>{
 assert.equal(separate(q,patch(100,30,25,24),.4).reason,'Fur check')
 assert.ok(separate(q,patch(48,85,32,28),.01).reason)
 assert.ok(separate(q,patch(111,19,3,3),0).reason)
 assert.equal(separate(q,patch(112,21,28,21),.01).reason,null)
})
test('locks can continue below the shoulder when colour evidence persists',()=>{
 const scores=patch(95,25,12,80)
 assert.ok(separate(q,scores,.01).mask[100*W+98])
 const data=Buffer.from(q.data)
 data.fill(200,4*W*72)
 assert.equal(separate({...q,data},scores,0).mask[100*W+98],0)
})
test('lossless pixel ownership includes partial alpha and hidden colours',()=>{
 const rgba=Buffer.alloc(1024*1536*4)
 rgba.set([23,18,44,111,53,60,11,0])
 const {hair,rest}=layers({...q,rgba},new Uint8Array(N).fill(1))
 verify(rgba,hair,rest)
 assert.equal(rest[4],53)
 assert.equal(hair[3],111)
 rest[3]=11
 assert.throws(()=>verify(rgba,hair,rest))
 rest[3]=0;hair[1]=0
 assert.throws(()=>verify(rgba,hair,rest))
})
test('score the core and distant leaks, omit the uncertain contour',()=>{
 const path=[10,10,40,10,40,40,10,40]
 assert.equal(contains(path,23,22),true)
 const ref=reference([path]),alpha=new Uint8Array(N),mask=new Uint8Array(N)
 for(const i of [25*W+25,20*W+10,20*W+23,200*W+12])alpha[i]=255
 mask[20*W+23]=255;mask[200*W+12]=255
 assert.deepEqual(count(ref,alpha,mask),{hit:1,miss:1,leak:1,ignored:1})
})
test('empty mask on an animal is separate from missed visible hair',()=>{
 const zero={hit:0,miss:0,leak:0}
 const s=totals([{reference:'special',visible:false,after:{body:'hold',pixels:0,score:zero}},
  {reference:'standard',visible:true,after:{body:'standard',pixels:0,score:{...zero,miss:15}}}],'after')
 assert.deepEqual([s.falseCuts,s.missedCuts,s.specialHeld,s.matched],[0,1,1,1])
})
test('a detached high plume does not reach the hairline',()=>{
 assert.ok(separate(q,patch(112,1,25,11),.01).reason)
})
test('manual decisions stay attached to their own source and unapproved',()=>{
 const {choice}=require('./apply.cjs')
 const row={id:'01',sha256:hash('one'),after:{body:'standard'}}
 const edit={id:row.id,sha256:row.sha256,frame:'hold',pick:'clear'}
 assert.deepEqual(choice(row,edit),{...edit,approved:false})
 assert.throws(()=>choice(row,{...edit,id:'02'}))
 assert.throws(()=>choice(row,{...edit,sha256:hash('two')}))
 assert.throws(()=>choice(row,{...edit,pick:'publish'}))
})
