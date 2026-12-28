// Lossless packing keeps each asset immutable and recoverable by its original path.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const root=path.resolve(__dirname,'..'),base=path.join(root,'creator'),dir=path.join(root,'artwork')
const hash=b=>crypto.createHash('sha256').update(b).digest('hex')
const verb=process.argv[2]||'restore'
const groups=['dist/collection','dist/inspection','dist/art','dist/tiles','dist','masters','tools']
const valid=f=>/^(dist|masters|tools)\/[A-Za-z0-9._+() @\/-]+\.(webp|woff|png)$/.test(f)&&!f.split('/').includes('..')
const manifest=path.join(dir,'index.json')
if(verb==='pack'){
 const files=fs.readdirSync(base,{recursive:true}).map(s=>s.split(path.sep).join('/')).filter(valid).sort()
 if(fs.existsSync(manifest)){
  const prev=JSON.parse(fs.readFileSync(manifest)).flatMap(p=>p.files.map(a=>a[0]))
  if(prev.some(p=>!files.includes(p)))throw Error('Missing originals. Restore the complete artwork before packing.')
 }
 const packs=[]
 for(const key of groups){
  let bytes=[],n=0,filesInPart=[],part=0
  function flush(){
   if(!bytes.length)return
   const data=Buffer.concat(bytes),name=key.replace('dist/','')+'-'+String(++part).padStart(2,'0')+'.pack'
   fs.writeFileSync(path.join(dir,name),data)
   packs.push({name,sha256:hash(data),files:filesInPart})
   bytes=[];n=0;filesInPart=[]
  }
  for(const f of files.filter(f=>groups.find(d=>f.startsWith(d+'/'))===key)){
   const b=fs.readFileSync(path.join(base,f))
   if(n+b.length>3100000)flush()
   filesInPart.push([f,n,b.length,hash(b)]);bytes.push(b);n+=b.length
  }
  flush()
 }
 fs.writeFileSync(manifest,JSON.stringify(packs,null,1)+'\n')
 console.log(files.length+' files in '+packs.length+' packs')
}else if(verb==='restore'||verb==='check'){
 let n=0,restored=0,modified=0
 for(const pack of JSON.parse(fs.readFileSync(manifest))){
  if(!/^[a-z]+-\d+\.pack$/.test(pack.name))throw Error('Invalid pack')
  const data=fs.readFileSync(path.join(dir,pack.name))
  if(hash(data)!==pack.sha256)throw Error('Bad pack '+pack.name)
  for(const [f,start,length,digest] of pack.files){
   if(!valid(f))throw Error('Unsafe path '+f)
   const file=path.join(base,f),b=data.subarray(start,start+length)
   if(b.length!==length||hash(b)!==digest)throw Error('Bad asset '+f)
   if(!fs.existsSync(file)&&verb==='restore'){
    fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,b,{flag:'wx'});restored++
   }else if(!fs.existsSync(file)||hash(fs.readFileSync(file))!==digest){
    console.warn('Missing or locally changed',f);modified++
   }
   n++
  }
 }
 console.log(n+' assets verified in packs, '+restored+' restored, '+modified+' local differences')
 if(modified&&verb==='check')process.exitCode=1
}else throw Error('Expected pack, restore or check')
