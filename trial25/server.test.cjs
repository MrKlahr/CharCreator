'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {join}=require('node:path')
const {tmpdir}=require('node:os')
const {once}=require('node:events')
const {reviewServer,sanitize}=require('./server.cjs')
const {hash}=require('./data.cjs')
const roster=Array.from({length:50},(_,n)=>({id:String(n+1).padStart(2,'0'),sha256:hash(String(n))}))
const entry={trial:25,...roster[0],hair:4,body:3,note:'Test only <sample> ✓',frame:'',pick:'',version:0}

test('ratings and notes are typed, bounded and bound to the portrait',()=>{
 assert.deepEqual(sanitize({...entry,unknown:1},roster[0]),entry)
 assert.equal(sanitize({...entry,hair:0,body:0},roster[0]).note,entry.note)
 for(const change of [{trial:24},{sha256:'other'},{id:'00'},{hair:-1},{body:6},{hair:2.5},
    {note:[]},{note:' '.repeat(4001)},{version:-2},{frame:'any'},{pick:'arbitrary'}])
   assert.throws(()=>sanitize({...entry,...change},roster[0]))
})
test('server persists across restart and rejects stale or cross-origin changes',async t=>{
 const root=fs.mkdtempSync(join(tmpdir(),'creator-review-test-'))
 fs.mkdirSync(join(root,'app'))
 fs.writeFileSync(join(root,'app','blind.json'),JSON.stringify(roster))
 fs.writeFileSync(join(root,'app','Creator-Review.html'),'Local review')
 const origins=[]
 let server
 async function start(){
  // Reserve a loopback port using the OS and accept only that test origin.
  const http=require('node:http')
  const temp=http.createServer().listen(0,'127.0.0.1')
  await once(temp,'listening')
  const port=temp.address().port
  temp.close();await once(temp,'close')
  const origin='http://127.0.0.1:'+port
  origins.push(origin)
  server=reviewServer(root,origins).listen(port,'127.0.0.1')
  await once(server,'listening')
  return origin
 }
 let url=await start()
 t.after(async()=>{
   if(server.listening){server.close();await once(server,'close')}
   for(const file of ['app/Creator-Review.html','app/blind.json','private/feedback.json']){
    if(fs.existsSync(join(root,file)))fs.unlinkSync(join(root,file))
   }
   for(const path of ['app','private',''])fs.rmdirSync(join(root,path))
 })
 const put=(record,origin=url)=>fetch(url+'/feedback/01',{method:'PUT',body:JSON.stringify(record),
    headers:{origin,'Content-Type':'application/json','X-Creator-Review':'25'}})
 assert.equal((await fetch(url+'/private/feedback.json')).status,404)
 assert.equal((await fetch(url+'/')).headers.get('cache-control'),'private, no-store')
 assert.equal((await put(entry,'https://example.invalid')).status,403)
 assert.equal((await put({...entry,note:'x'.repeat(33000)})).status,413)
 assert.equal((await put({...entry,face:2,clothes:3,surface:5})).status,200)
 assert.equal((await put({...entry,note:'Old tab'})).status,409)
 server.close();await once(server,'close')
 url=await start()
 const stored=await (await fetch(url+'/feedback')).json()
 assert.equal(stored.entries[0].note,entry.note)
 assert.equal(stored.entries[0].version,1)
 assert.equal(fs.statSync(join(root,'private','feedback.json')).mode&0o777,0o600)
 assert.equal((await put({...entry,version:1,note:'Updated'})).status,200)
 const updated=await (await fetch(url+'/feedback')).json()
 assert.equal(updated.entries[0].face,2)
 assert.equal(updated.entries[0].surface,5)
 assert.equal(updated.entries[0].clothes,3)
})
