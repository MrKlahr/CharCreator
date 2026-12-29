'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const sharp=require('sharp')
const {checkSources,sha,source}=require('./train.cjs')
const {choose,measure,polygon,W,H}=require('./measure.cjs')
const {train,predict}=require('./forest.cjs')
const {partition,segment}=require('./hair.cjs')
const {verify}=require('./run.cjs')
const {assess}=require('./score.cjs')
const {strokeMask}=require('./correct.cjs')
const fixture=(id,str)=>({id,sha256:sha(str)})

test('reject incomplete, reused or mis-keyed inputs',()=>{
 const a=fixture('01','a'),b=fixture('02','b')
 checkSources([a,b],2)
 assert.throws(()=>checkSources([a,b],3))
 assert.throws(()=>checkSources([a,b],2,[b.sha256]))
 assert.throws(()=>checkSources([a,fixture('02','a')],2))
 assert.throws(()=>checkSources([a,fixture('01','b')],2))
 assert.throws(()=>checkSources([fixture('../','x')],1))
})
test('input checksum catches replacement',()=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'fw24-'))
 const file=path.join(tmp,'01.png')
 try{
  fs.writeFileSync(file,'a')
  assert.throws(()=>source(tmp,'.',fixture('01','b')),/changed/)
 }finally{fs.unlinkSync(file);fs.rmdirSync(tmp)}
})
test('reject non-portraits before fitting',async()=>{
 const b=await sharp({create:{width:50,height:80,channels:3,background:'white'}}).png().toBuffer()
 await assert.rejects(measure(b),/Expected transparent/)
})
test('forest is repeatable and responds to image features',()=>{
 const rows=Array.from({length:100},(_,i)=>({x:[i],y:+(i>49)}))
 const fit=()=>train(rows,2,{seed:7,trees:20,leaf:1,depth:5,tries:8})
 assert.deepEqual(fit(),fit())
 assert.ok(predict(fit(),[81],2)[1]>.9)
 assert.ok(predict(fit(),[2],2)[0]>.9)
})
test('ambiguous and unusual bodies never receive a default frame',()=>{
 for(const a of [[.45,.32,.2,.03],[.52,.46,.02,0],[.6,0,.1,.3],[0,0,0,1]]){
  assert.equal(choose(a).look,null)
  assert.equal(choose(a).body,'hold')
 }
})
test('map the three supported frame families',()=>{
 assert.deepEqual(choose([1,0,0,0]).look,{build:'average',short:false})
 assert.deepEqual(choose([0,1,0,0]).look,{build:'stocky',short:false})
 assert.deepEqual(choose([0,0,1,0]).look,{build:'average',short:true})
})
test('concave guides preserve gaps',()=>{
 const poly=[0,0,10,0,10,10,8,10,8,3,2,3,2,10,0,10]
 assert.ok(polygon(poly,1,7))
 assert.ok(!polygon(poly,6,7))
})
test('isolated specks do not become locks',()=>{
 const data=Buffer.alloc(W*H*4)
 for(let i=0;i<10;i++)data[4*(i+W)+3]=255
 const q={data,rows:Array.from({length:H},()=>({left:0,right:10,width:11})),top:0,
  eye:{d:10,x:130,y:60},baseline:()=>false}
 assert.equal(segment(q,[{p:[0,1]}]).pixels,0)
})
test('preserve partial alpha and hidden RGB exactly, detect loss and overlap',()=>{
 const rgba=Buffer.alloc(1024*1536*4),data=Buffer.alloc(W*H*4,160)
 rgba.set([27,83,14,100,11,12,13,0])
 const {rest,hair}=partition({rgba,data},new Uint8Array(W*H).fill(1))
 verify(rgba,hair,rest)
 assert.deepEqual(hair.subarray(0,4),rgba.subarray(0,4))
 assert.equal(rest[4],11)
 rest[3]=100
 assert.throws(()=>verify(rgba,hair,rest))
 rest[3]=0;hair[2]=0
 assert.throws(()=>verify(rgba,hair,rest))
})
test('score holds separately and count false inclusions',()=>{
 const r=assess([{reference:'broad',body:'standard',pixels:2,
  points:[{expected:true,hair:true,baseline:false},{expected:false,hair:true,baseline:false}]},
  {reference:'special',body:'hold',pixels:0,points:[]}])
 assert.deepEqual([r.specialHeld,r.assigned,r.matched],[1,1,0])
 assert.equal(r.hairPoints.f1,2/3);assert.equal(r.baselinePoints.f1,0)
})
test('review corrections are bounded and order-sensitive',()=>{
 const m=new Uint8Array(1024*1536)
 strokeMask(m,{tool:'add',width:10,points:[[0,0],[20,0]]})
 assert.ok(m[10]);assert.equal(m[1023],0)
 strokeMask(m,{tool:'erase',width:4,points:[[10,0]]})
 assert.equal(m[10],0)
 assert.throws(()=>strokeMask(m,{tool:'add',width:8,points:[[-1,0]]}))
 assert.throws(()=>strokeMask(m,{tool:'add',width:0,points:[[0,0]]}))
})
test('compact proportion override respects strong special evidence',()=>{
 const {select}=require('./measure.cjs')
 const row=[0,403,404,0,0,31,100,2,0,5.5,0,0,0,0,3]
 assert.equal(select([{p:[.58,.1,.1,.22]}],row).body,'compact')
 assert.equal(select([{p:[.1,.1,.1,.7]}],row).body,'hold')
})
test('clear a false cut and allow painting again',()=>{
 const mask=new Uint8Array(1024*1536).fill(255)
 strokeMask(mask,{tool:'clear'})
 assert.ok(mask.every(x=>x===0))
 strokeMask(mask,{tool:'add',width:8,points:[[3,3]]})
 assert.ok(mask[3*1024+3])
})
