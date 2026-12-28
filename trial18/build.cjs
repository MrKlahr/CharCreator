'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {spawnSync}=require('node:child_process'),crypto=require('node:crypto')
const sharp=require('sharp')
const {verifyInput}=require('../trial19/preflight.cjs')
const {original}=require('../trial19/cohorts.json')
const {atlas,study}=require('./study.cjs')
const {guides,classify,project,reconstruct}=require('./mask.cjs')
const {inspect,challenge}=require('./audit.cjs')
sharp.cache(false);sharp.concurrency(1)
const code=path.resolve(__dirname,'..')
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex')
const check=(ok,message)=>{if(!ok)throw Error(message)}
const write=(file,data)=>{
  fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700})
  fs.writeFileSync(file,data,{flag:'wx',mode:0o600})
}
const json=(file,value)=>write(file,JSON.stringify(value,null,2)+'\n')
async function png(file,data,width,height,channels=4){
  const pic=sharp(data,{raw:{width,height,channels}})
  if(channels===1)pic.toColourspace('b-w')
  write(file,await pic.png({compressionLevel:3}).toBuffer())
}
function compile(){
  const source=path.join(code,'pipeline/baseline/code/flow.cpp')
  check(os.endianness()==='LE'&&sha(fs.readFileSync(source))==='91ec90a3aabaf9e5d4740b492d9ffa0d98b9405aa979fa494554c66351016e4d',
    'Use a little-endian host and the reviewed mask solver')
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'fw18-solver-'))
  const flow=path.join(temp,'flow')
  const result=spawnSync('g++',['-std=c++17','-O2',source,'-o',flow],{timeout:30000})
  check(result.status===0,'Building the reviewed solver requires g++ with C++17')
  process.once('exit',()=>{fs.unlinkSync(flow);fs.rmdirSync(temp)})
  return flow
}
const files=dir=>fs.readdirSync(dir,{recursive:true}).sort().filter(f=>fs.statSync(path.join(dir,f)).isFile())
const hashes=(dir,names)=>Object.fromEntries(names.map(f=>[f,sha(fs.readFileSync(path.join(dir,f)))]))
function frozen(){
  const names=['trial19/cohorts.json','trial19/archives.json','trial19/preflight.cjs','trial19/policy.cjs',
    'pipeline/baseline/code/flow.cpp','pipeline/baseline/crop.json','pipeline/evidence.json',
    'pipeline/balanced.json','pipeline/review/results.json','creator/dist/forms.webp',
    ...['mask','study','audit','build'].map(k=>'trial18/'+k+'.cjs')]
  return hashes(code,names)
}
async function build(inputs,output){
  const fits=structuredClone(require('../pipeline/balanced.json'))
  const records=structuredClone(require('../pipeline/evidence.json'))
  const prior=structuredClone(require('../pipeline/review/results.json'))
  const crops=require('../pipeline/baseline/crop.json')
  const sample=original.map(({key,name})=>({key,name}))
  const table=fn=>Object.fromEntries(sample.map(({key})=>[key,fn(key)]))
  const det=(k,type)=>require('../pipeline/detections/'+k+'-'+type+'.json')
  const parts=table(k=>det(k,'parts')),bodies=table(k=>det(k,'body'))
  const input=k=>path.join(inputs,k+'.png')
  const digests=table(k=>sha(fs.readFileSync(input(k))))
  const evidence=verifyInput('original',{sample,records,parts,bodies,hashes:digests,prior,fits})
  check(!fs.existsSync(output),'Choose a new private output folder')
  const sheet=await atlas(fs.readFileSync(path.join(code,'creator/dist/forms.webp')))
  const flow=compile(),lock=frozen()
  fs.mkdirSync(output,{mode:0o700})
  const at=(...args)=>path.join(output,...args)
  const manifest={version:'18R.1',basedOn:'Trial 16',visualApproval:false,originalArchive:false,
    labels:'Independent full and mirrored graph cuts with geometric proxy classes',
    bodies:'Formwright 18 modular training cards, estimated from measured proportions',
    node:process.version,sharp:sharp.versions,platform:process.platform,evidence,lock}
  json(at('started.json'),manifest)
  const quality={},trials=[]
  for(const [index,{key:k}] of sample.entries()){
    const data=fs.readFileSync(input(k))
    check(sha(data)===digests[k],'Source changed during build')
    write(at('source','inputs',k+'.png'),data)
    for(const [tag,values] of [['parts',parts],['body',bodies]])json(at('detections',k+'-'+tag+'.json'),values[k])
    const {meta:m,cut}=records[k],p=parts[k],item=prior[index],fit=fits.find(f=>f.key===k)
    const q=quality[k]={previous:item.action,reviewRequired:true,cut:false}
    item.checks=null
    if(!cut){check(!fit&&item.action==='Body held','Missing cut');continue}
    const {w,h}=m,full={top:0,left:0,width:w,height:h},crop=crops[k]
    const {data:src,info}=await sharp(data,{limitInputPixels:16000000}).ensureAlpha().raw().toBuffer({resolveWithObject:true})
    check(info.width===w&&info.height===h&&info.channels===4,'Wrong source grid '+k)
    const g=guides(m,p,cut,fit?.bridge)
    const global=await classify(src,m,p,g,full,false,flow)
    const close=await classify(src,m,p,g,crop,true,flow)
    await png(at('source/output',k,'labels.png'),global.data,global.w,global.h,1)
    await png(at('baseline/output',k,'labels.png'),close.data,close.w,close.h,1)
    const a=project(global,full,w,h,false),b=project(close,crop,w,h,true)
    const z=reconstruct(src,w,h,g,a,b)
    check(z.counts.front>0,'Missing head in '+k)
    for(const key of ['front','back','inferred','edits'])await png(at('cuts',k,key+'.png'),z[key],w,h,key==='front'||key==='back'?4:1)
    q.cut=true;q.counts=z.counts;q.guides=g
    q.quality=inspect(z,w,h,g,p)
    q.reasons=[...q.quality.flags]
    if(!m.eyes&&!m.reliable)q.reasons.push('Uncertain registration')
    if(z.counts.estimated)q.reasons.push('Estimated pixels')
    if(q.reasons.length&&item.action==='No flag')item.action='Review'
    // Keep detector evidence separate from derived masks and corrections.
    if(g.long||g.narrow){
      q.previousChin=m.chin
      m.chin=g.chin
      if(fit&&!fit.bridge){
        // Preserve the chin anchor and top padding after a long-jaw correction.
        const crown=g.narrow?g.box[1]-.16*g.f:g.limit[1]
        fit.mat.scale=Math.min(fit.mat.scale*(g.narrow?m.face/g.f:1),
          (fit.mat.seat-14)/Math.max(1,g.chin-crown))
        fit.mat.x=432-g.x*fit.mat.scale
        fit.mat.y=fit.mat.seat-g.chin*fit.mat.scale
        fit.headTop=fit.top=fit.mat.y+fit.mat.scale*crown
        if(g.narrow){
          m.fy=g.y;m.face=g.f
          fit.ref.px=g.f;fit.ref.fy=g.y
        }
      }
    }
    if(fit){
      const body=study(sheet,fit,bodies[k])
      q.card=body.index;q.widthScale=body.scale
      await png(at('layers',k,'study.png'),body.data,688,1080)
      trials.push(...challenge(k,z,w,h,g,p))
    }
    console.log(k,q.previous,item.action,z.counts.front,z.counts.back,q.reasons.join(', '))
    globalThis.gc?.()
  }
  check(JSON.stringify(lock)===JSON.stringify(frozen()),'Reconstruction code changed')
  for(const [file,value] of Object.entries({'source/sample':sample,'baseline/crop':crops,
    'review/results':prior,'balanced':fits,'evidence':records,quality,'simulated-defects':trials}))json(at(file+'.json'),value)
  const outputs=hashes(output,files(output))
  json(at('complete.json'),{...manifest,outputs,cuts:Object.values(quality).filter(t=>t.cut).length,
    challenges:trials.length,detected:trials.filter(t=>t.detected).length})
  console.log('Prepared',sample.length,'sources and',fits.length,'training studies')
}
module.exports={sha,build,compile,hashes,files}
if(require.main===module){
  const [inputs,out]=process.argv.slice(2)
  check(inputs&&out,'Usage: node --expose-gc trial18/build.cjs /private/inputs /private/new-prepared')
  build(path.resolve(inputs),path.resolve(out)).catch(e=>{console.error(e.message);process.exitCode=1})
}
