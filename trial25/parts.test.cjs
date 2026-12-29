'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {names,guide,boundaries,compare,training,split,verify}=require('./parts.cjs')
const {sizes,underdrawing,compose,cover}=require('./assets.cjs')
const {sanitize}=require('./server.cjs')
const {W,N}=require('./vision.cjs')
const {expressions}=require('./expressions.cjs')

test('a portrait is held out along with all points in its fold',()=>{
  const data=Array.from({length:50},(_,i)=>({fold:i%5,points:[i,i+50]}))
  for(let f=0;f<5;f++){
    const points=training(data,f)
    assert.equal(points.length,80)
    assert.ok(points.every(i=>i%5!==f))
  }
  assert.equal(new Set(expressions).size,12)
  assert.equal(expressions[0],'neutral')
})
test('guides use separate visible parts and reject markup',async()=>{
  const g={body:'M0 0H120V300H0Z',face:'M60 70H110V100H60Z'}
  const marks={polys:[[0,0,50,0,50,50,0,50]]}
  const map=await guide(g,marks)
  assert.equal(map.length,N)
  assert.equal(map[8*W+8],3)
  assert.equal(map[100*W+100],2)
  assert.equal(map[145*W+100],0)
  assert.equal(map[145*W+200],1)
  assert.equal(boundaries(map)[100*W+100],0)
  await assert.rejects(guide({...g,face:'<image>'},marks),/outline/)
})
test('area scores omit uncertain borders and background, count errors for both parts',()=>{
  const pred=new Uint8Array(N),ref=pred.slice(),edge=pred.slice(),data=Buffer.alloc(4*N)
  data.fill(255,0,16);pred[0]=1;ref[1]=2;edge[2]=1;pred[2]=3
  const scores=compare(pred,ref,edge,data)
  assert.deepEqual(scores[0],{hit:1,miss:1,leak:1,pixels:2,ignored:1})
  assert.equal(scores[1].leak,1);assert.equal(scores[2].miss,1);assert.equal(scores[3].leak,0)
})
test('native hair wins at mixed edges and each source byte belongs to one layer',()=>{
  const rgba=Buffer.alloc(64,123),guess=Uint8Array.of(3,0,2,1),hair=Buffer.alloc(64)
  rgba.copy(hair,0,0,4)
  const {parts,counts}=split(rgba,guess,hair)
  assert.deepEqual(names,['body','clothes','face','hair'])
  assert.deepEqual(counts,[4,7,4,1])
  verify(rgba,parts)
  assert.deepEqual(parts[3],hair)
  parts[1][0]=42
  assert.throws(()=>verify(rgba,parts),/Overlap/)
  parts[1][0]=0;parts[3].fill(0)
  assert.throws(()=>verify(rgba,parts),/Hole/)
})
test('eight size plans keep a shared ground and hold special anatomy',async()=>{
  const {default:Fit}=await import('../creator/dist/fit.mjs')
  const plans=sizes(Fit,[1,70,95,120,160,197,245,280])
  assert.equal(plans.length,8)
  assert.equal(new Set(plans.map(p=>JSON.stringify([p.dst,p.factors]))).size,8)
  for(const p of plans){
    assert.equal(p.dst.at(-1),Fit.G)
    assert.equal(p.shift>0,p.short)
  }
  assert.deepEqual(sizes(Fit),[])
  assert.deepEqual(underdrawing({}),[])
  assert.throws(()=>sizes(Fit,[0,100,92,120,172,212,261,288]),/pins/)
})
test('the reconstructed crown covers the area behind hair, separate from face ink',async()=>{
  const row={head:[100,50,18,22,74],fit:[1,70,95,120,160,197,245,280]}
  const rgba=Buffer.alloc(1024*1536*4,186),grid=Buffer.alloc(N*3)
  for(let i=0;i<N;i++)grid[i*3+1]=i<W*58?240:160
  const layers=await compose(row,rgba,grid)
  const alpha=(k,y)=>layers[k][4*(Math.floor(y*5.12)*1024+512)+3]
  assert.equal(alpha(2,30),255);assert.equal(alpha(3,30),186)
  assert.equal(alpha(2,50),186);assert.equal(alpha(3,50),0)
})
test('garment repair fills only the occlusion and retains the foreground hand',()=>{
  const body=Buffer.alloc(64),cloth=Buffer.alloc(64),mask=Buffer.alloc(16)
  mask[9]=255;body.fill(200,36,40);cloth.fill(120,12,16)
  const front=cover([body,cloth],mask,6/5.12)
  assert.deepEqual(front,body)
  assert.equal(cloth[39],120)
  assert.equal(cloth[43],0)
  assert.throws(()=>cover([body,cloth],mask,NaN),/centre/)
})
test('new part scores are optional, private and independently bounded',()=>{
  const old={trial:25,id:'02',sha256:'f'.repeat(64),hair:3,body:2,frame:'',pick:'',note:'Synthetic',version:7}
  assert.deepEqual(sanitize(old,old),old)
  const updated={...old,surface:5,face:2,clothes:0}
  assert.deepEqual(sanitize(updated,old),updated)
  for(const key of ['surface','face','clothes'])
    for(const n of [6,-1,.1,'2',null])assert.throws(()=>sanitize({...updated,[key]:n},old))
})
