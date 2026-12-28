'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {PNG}=require('pngjs')
const {crc32,deflateRawSync}=require('node:zlib')
const {createCanvas}=require('@napi-rs/canvas')
const {inputs,decode}=require('./lib/input.cjs')
const {hash,profiles,proposal,run}=require('./cut.cjs')
const {frame,analyze}=require('./lib/detect.cjs')
const {mask,cut,stats,flags}=require('./lib/layers.cjs')
const ref=profiles(path.join(__dirname,'profiles')),examples=process.env.FORMWRIGHT_SAMPLES||path.join(__dirname,'examples')
function work(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fw-cut-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir}
test('rotated and rescaled landmarks retain a common level frame',()=>{
 for(const eyes of [[[160,82],[260,74]],[[10,18],[42,22]]]){
   const f=frame(eyes)
   for(const [a,b] of [[-.5,0],[.5,0],[0,1.3],[-.18,.66]]){
     const [u,v]=f.local(f.point(a,b));assert.ok(Math.abs(u-a)+Math.abs(v-b)<1e-8)
   }
 }
})
test('unreadable art or missing pair stays out of automatic fits',async()=>{
 const img={width:64,height:64,data:Buffer.alloc(64*64*4)}
 assert.equal(analyze(img),null)
 await assert.rejects(decode(Buffer.from('not an image')))
})
test('no changes to output folders with existing data',async t=>{
 const dir=work(t);fs.writeFileSync(path.join(dir,'keep.txt'),'keep')
 await assert.rejects(run(examples,dir),/empty output/)
 assert.equal(fs.readFileSync(path.join(dir,'keep.txt'),'utf8'),'keep')
})
test('select only neutral files from expression folders and deflated archives',t=>{
 const dir=work(t),A=path.join(dir,'A')
 fs.mkdirSync(A);fs.writeFileSync(path.join(A,'01 neutral.webp'),'neutral');fs.writeFileSync(path.join(A,'02 happy.png'),'happy')
 const name=Buffer.from('Characters/B/01 neutral.png'),raw=Buffer.from('Neutral B'),def=deflateRawSync(raw)
 const local=Buffer.alloc(30),cd=Buffer.alloc(46),end=Buffer.alloc(22)
 local.writeUInt32LE(0x04034b50);local.writeUInt16LE(name.length,26);local.writeUInt16LE(8,8)
 cd.writeUInt32LE(0x02014b50);cd.writeUInt16LE(8,10);cd.writeUInt32LE(crc32(raw),16)
 cd.writeUInt32LE(def.length,20);cd.writeUInt32LE(raw.length,24);cd.writeUInt16LE(name.length,28)
 end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10)
 end.writeUInt32LE(46+name.length,12);end.writeUInt32LE(30+name.length+def.length,16)
 fs.writeFileSync(path.join(dir,'B.zip'),Buffer.concat([local,name,def,cd,name,end]))
 const seen=[]
 for(const file of inputs(dir,''))seen.push([file.name,file.read().toString()])
 assert.deepEqual(seen,[['A','neutral'],['B','Neutral B']])
})
test('JPEG, PNG and WebP decode at source size',async()=>{
 const c=createCanvas(28,27)
 for(const type of ['jpeg','webp','png']){
   const img=await decode(c.toBuffer('image/'+type))
   assert.equal(img.width,28);assert.equal(img.height,27)
 }
})
for(const p of ref.values()){
 const file=path.join(examples,p.name+'.png')
 test(p.name+' independent detection, lossless partition and fit limits',{skip:!fs.existsSync(file)},async t=>{
   const bytes=fs.readFileSync(file),img=PNG.sync.read(bytes)
   assert.equal(hash(bytes),p.hash)
   const blind=analyze(img),{L,s,candidate}=proposal(img,p)
   const issues=flags(p,s,blind,true)
   if(p.occluded)assert.ok(issues.some(i=>/ambiguous|disagree|Occluded/.test(i)))
   else assert.ok(blind.eyes.every(([x,y],i)=>Math.hypot(x-p.origin[0]-p.eyes[i][0],y-p.origin[1]-p.eyes[i][1])<=7))
   const r=cut(img,L,work(t));assert.equal(r.mismatch,0)
   assert.equal(r.visible,r.parts.reduce((n,d)=>n+d.visible,0))
   if(p.locked||!p.adjust)assert.equal(candidate,null)
   if(candidate){
     const q=candidate.profile,v=stats(candidate.image,q,mask(candidate.image,q))
     assert.deepEqual(q.eyes,p.eyes);assert.deepEqual(q.chin,p.chin)
     if(p.adjust.centerNose)assert.ok(Math.abs(v.noseOffset)<2&&Math.abs(s.noseOffset)>6)
     if(p.adjust.shadowTarget)assert.ok(v.shadowDrop<30&&v.shadowDrop>15&&s.shadowDrop>35)
   }
   assert.equal(hash(bytes),p.hash)
 })
}
