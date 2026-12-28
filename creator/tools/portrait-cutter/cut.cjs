#!/usr/bin/env node
'use strict'
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto')
const {PNG}=require('pngjs')
const {inputs,decode}=require('./lib/input.cjs')
const {analyze,round}=require('./lib/detect.cjs')
const {mask,stats,flags,cut}=require('./lib/layers.cjs')
const {fit}=require('./lib/fit.cjs')
const {preview}=require('./lib/visual.cjs')
const {report}=require('./lib/report.cjs')
const hash=raw=>createHash('sha256').update(raw).digest('hex')
const save=(file,data)=>fs.writeFileSync(file,JSON.stringify(data,(k,v)=>typeof v==='number'?round(v):v,2)+'\n')
function profiles(dir){
 const map=new Map()
 for(const n of fs.readdirSync(dir).filter(n=>n.endsWith('.json'))){
   const t=JSON.parse(fs.readFileSync(path.join(dir,n)))
   if(!/^[a-f0-9]{64}$/.test(t.hash)||map.has(t.hash))throw Error('Missing or duplicate hash in '+n)
   map.set(t.hash,t)
 }
 return map
}
function proposal(img,p){
 const L=mask(img,p),s=stats(img,p,L),candidate=fit(img,p,L,s)
 return {L,s,candidate}
}
async function run(input,output,args=[]){
 const source=path.resolve(input),dest=path.resolve(output)
 if(fs.existsSync(dest)&&fs.readdirSync(dest).length)throw Error('Use an empty output folder to protect earlier results')
 if(source===dest||source.startsWith(dest+path.sep))throw Error('Input must be outside the output directory')
 const values=args.filter(x=>x.startsWith('--profiles='))
 const refs=args.includes('--blind')?new Map():profiles(values.length?values[0].slice(11):path.join(__dirname,'profiles'))
 const limit=Number(args.find(x=>x.startsWith('--limit='))?.slice(8)??Infinity)
 if(!(limit>0))throw Error('Limit must be positive')
 const rows=[]
 fs.mkdirSync(dest,{recursive:true})
 for(const file of inputs(source,dest)){
   if(rows.length>=limit)break
   const slug=(file.name.normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,55)||'portrait')
   const key=String(rows.length+1).padStart(3,'0')+'-'+slug,dir=path.join(dest,key)
   const row={key,name:file.name,source:file.source}
   try{
     const raw=file.read(),sha=hash(raw),img=await decode(raw),seed=refs.get(sha)
     fs.mkdirSync(dir,{recursive:true})
     const auto=analyze(img)
     const p=seed?.masks?seed:seed?analyze(img,seed):auto
     Object.assign(row,{sha256:sha,width:img.width,height:img.height,mode:seed?.locked?'Locked':seed?.masks?'Guided':'Draft'})
     if(!p){
       save(path.join(dir,'landmarks.json'),{hash:sha,name:file.name,eyes:null})
       throw Error('Could not locate a pair of eyes. Supply two eye coordinates in a profile.')
     }
     if(seed?.width&&seed.width!==img.width||seed?.height&&seed.height!==img.height)throw Error('Profile and image dimensions differ')
     const {L,s,candidate}=proposal(img,p)
     const issues=flags(p,s,auto,!!seed?.masks)
     if(!img.data.some((v,i)=>i%4===3&&v<128))issues.push('Opaque background included')
     row.flags=issues;row.stats=s
     row.auto=auto?{eyes:auto.eyes,signal:auto.signal,disagreement:seed?Math.max(...auto.eyes.map((q,i)=>Math.hypot(q[0]-p.eyes[i][0]-p.origin[0],q[1]-p.eyes[i][1]-p.origin[1]))):null}:null
     save(path.join(dir,'landmarks.json'),{...p,name:file.name,hash:sha,width:img.width,height:img.height})
     for(const mode of ['original','cuts','guides'])preview(dir,img,p,L,mode)
     if(!args.includes('--inspect')){
       const result=cut(img,L,path.join(dir,'parts'))
       Object.assign(row,result)
     }
     if(candidate){
        const {image:adjusted,profile:q}=candidate,layer=mask(adjusted,q)
        row.after=stats(adjusted,q,layer)
        preview(dir,adjusted,q,layer,'proposed')
        preview(dir,adjusted,q,layer,'aligned')
        fs.writeFileSync(path.join(dir,'candidate.png'),PNG.sync.write(adjusted,{deflateLevel:5}))
        save(path.join(dir,'candidate-landmarks.json'),{...q,hash:hash(fs.readFileSync(path.join(dir,'candidate.png'))),adjust:undefined})
     }
     row.status=p.locked?'Reference':row.mode==='Draft'||issues.length?'Review':'Checked'
   }catch(e){row.error=e.message;row.status='Failed';row.flags=[e.message]}
   rows.push(row)
   console.log(row.status,row.name,row.parts?.length??0,'parts',row.flags.join(' / '))
   if(!row.error)save(path.join(dir,'analysis.json'),row)
   if(rows.length%20===0)report(rows,dest)
 }
 if(!rows.length)throw Error('No neutral files found')
 report(rows,dest)
 return rows
}
if(require.main===module){
 const [src,dest,...args]=process.argv.slice(2)
 if(!src||!dest){console.error('node cut.cjs SOURCE EMPTY_OUTPUT [--blind] [--inspect] [--limit=10] [--profiles=PATH]');process.exitCode=1}
 else run(src,dest,args).then(rows=>{if(rows.some(r=>r.error))process.exitCode=2}).catch(e=>{console.error(e.message);process.exitCode=1})
}
module.exports={hash,profiles,run,proposal}
