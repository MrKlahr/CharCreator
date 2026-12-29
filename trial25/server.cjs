'use strict'
// Single-owner review. Serve only the built page and this trial's feedback.
// Keep the app and data directories private and outside version control.
const http=require('node:http')
const fs=require('node:fs')
const {join,resolve}=require('node:path')
const {randomUUID}=require('node:crypto')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
function validate(rows,size){
  if(!Array.isArray(rows)||rows.length!==size||new Set(rows.map(t=>t.sha256)).size!==size||
    rows.some((t,i)=>t.id!==String(i+1).padStart(2,'0')||!/^[a-f0-9]{64}$/.test(t.sha256)))
    throw Error('Wrong roster')
}

function fail(status,message){
  throw Object.assign(new Error(message),{status})
}
function sanitize(item,expected){
  if(!item||item.id!==expected.id||item.sha256!==expected.sha256||item.trial!==25)
    fail(400,'Wrong portrait')
  const {hair,body,frame,pick,note,version}=item
  const rating=n=>Number.isInteger(n)&&n>=0&&n<=5
  if(!rating(hair)||!rating(body)||!Number.isSafeInteger(version)||version<0||
    typeof note!=='string'||note.length>4000||note.includes('\0')||
    !['','hold','standard','broad','compact'].includes(frame)||
    !['','before','after','clear','hold'].includes(pick))fail(400,'Invalid feedback')
  const extras={}
  for(const key of ['surface','clothes','face']){
    if(item[key]===undefined)continue
    if(!rating(item[key]))fail(400,'Invalid part score')
    extras[key]=item[key]
  }
  return {trial:25,id:expected.id,sha256:expected.sha256,hair,body,note,frame,pick,version,...extras}
}
function persist(dir,entries){
  const temp=join(dir,randomUUID()+'.tmp')
  fs.writeFileSync(temp,JSON.stringify({trial:25,entries},null,2),{flag:'wx',mode:0o600,flush:true})
  fs.renameSync(temp,join(dir,'feedback.json'))
}
function reviewServer(root,origins){
  const files=join(root,'app'),store=join(root,'private')
  fs.mkdirSync(store,{recursive:true,mode:0o700})
  const allowedHosts=new Set(origins.map(origin=>new URL(origin).host))
  const output=join(store,'feedback.json')
  let entries=fs.existsSync(output)?read(output).entries:{}
  const index=join(files,'Creator-Review.html')
  const manifest=join(files,'blind.json')
  return http.createServer(async(req,res)=>{
    const send=(status,body,type='application/json; charset=utf-8')=>{
      res.writeHead(status,{'Content-Type':type,'Cache-Control':'private, no-store',
        'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer',
        'Cross-Origin-Resource-Policy':'same-origin',
        'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"})
      res.end(req.method==='HEAD'?undefined:Buffer.isBuffer(body)?body:JSON.stringify(body))
    }
    try{
      if(!allowedHosts.has(req.headers.host))fail(403,'Invalid host')
      if(req.headers.origin&&!origins.includes(req.headers.origin))fail(403,'Invalid origin')
      const get=req.method==='GET'||req.method==='HEAD'
      if(req.url==='/health'&&get)return send(200,{app:'Creator Review',trial:25,ready:fs.existsSync(index)})
      if(!fs.existsSync(index)||!fs.existsSync(manifest))fail(503,'Review not installed yet')
      if(req.url==='/'&&get)return send(200,fs.readFileSync(index),'text/html; charset=utf-8')
      const roster=read(manifest)
      validate(roster,50)
      if(req.url==='/feedback'&&get){
        const visible=[]
        for(const row of roster){
          const record=entries[row.sha256]
          if(record)visible.push({...sanitize(record,row),updated:record.updated})
        }
        return send(200,{trial:25,entries:visible})
      }
      const match=/^\/feedback\/(\d{2})$/.exec(req.url)
      if(!match||req.method!=='PUT')fail(404,'Unknown path')
      if(!origins.includes(req.headers.origin)||req.headers['x-creator-review']!=='25'||
        req.headers['content-type']!=='application/json')fail(403,'Same-origin review required')
      const row=roster.find(x=>x.id===match[1])
      if(!row)fail(400,'Unknown portrait')
      const chunks=[]
      let size=0
      for await(const chunk of req){
        size+=chunk.length
        if(size>32768)fail(413,'Review too large')
        chunks.push(chunk)
      }
      let parsed
      try{parsed=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{fail(400,'Invalid JSON')}
      const item=sanitize(parsed,row)
      // No awaits between checking and replacing. A stale tab cannot
      // overwrite a score saved by another tab or device.
      if(item.version!==(entries[row.sha256]?.version||0))fail(409,'Newer feedback exists')
      const previous=entries[row.sha256]
      const saved={...(previous?sanitize(previous,row):{}),...item,version:item.version+1,updated:new Date().toISOString()}
      const next={...entries,[row.sha256]:saved}
      persist(store,next);entries=next
      return send(200,saved)
    }catch(error){
      return send(error.status||500,{message:error.status?error.message:'Review storage unavailable'})
    }
  })
}
if(require.main===module){
  if(!process.argv[2])throw Error('Provide the private review directory')
  process.umask(0o077)
  const port=3025
  const origins=['http://localhost:'+port,'http://127.0.0.1:'+port]
  const {CODESPACE_NAME,GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}=process.env
  if(CODESPACE_NAME&&GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN)
    origins.push('https://'+CODESPACE_NAME+'-'+port+'.'+GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN)
  reviewServer(resolve(process.argv[2]),origins).listen(port,'127.0.0.1',()=>console.log('Creator Review listening on 127.0.0.1:'+port))
}
module.exports={sanitize,reviewServer}
