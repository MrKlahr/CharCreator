// Rebuild only the registered plates. New source bytes require a new
// reviewed profile. The batch cutter can inspect unknowns independently.
const fs=require('node:fs'),sharp=require('sharp'), path=require('node:path')
const {profiles,hash,proposal}=require('./tools/portrait-cutter/cut.cjs')
const {decode}=require('./tools/portrait-cutter/lib/input.cjs')
;(async()=>{
  const refs=profiles('tools/portrait-cutter/profiles')
  const {guides}=await import('./dist/neutral.mjs')
  for(const [name,height] of Object.entries({Luffy:498,Koby:534,Carina:460,Sanji:413})){
    const bytes=fs.readFileSync(path.join(process.argv[2],name+'.png'))
    const ref=refs.get(hash(bytes))
    if(!ref||ref.name!==name)throw Error('Unreviewed source for '+name)
    const source=await decode(bytes)
    const adjusted=ref.adjust&&!ref.locked?proposal(source,ref).candidate:null
    const {data,width,height:h}=adjusted?.image||source
    const key=name.toLowerCase(),landmarks=adjusted?.profile||ref
    if(landmarks.nose.some((n,i)=>Math.abs(n-guides[key].nose[i])>.01))throw Error('Update the nose anchor before packing '+name)
    const crop=sharp(data,{raw:{width,height:h,channels:4}}).extract({left:87,top:0,width:850,height})
    const dest='dist/art/neutral-'+key+'.webp'
    const packed=await crop.clone().webp({lossless:true,effort:5}).toBuffer()
    const a=await crop.raw().toBuffer(),b=await sharp(packed).raw().toBuffer()
    for(let i=0;i<a.length;i+=4) if(a[i+3]!==b[i+3]||a[i+3]&&a.readUInt32LE(i)!==b.readUInt32LE(i))throw Error(name+' changed at '+i)
    if(!fs.existsSync(dest)||!fs.readFileSync(dest).equals(packed))fs.writeFileSync(dest,packed)
    console.log(name,adjusted?'fitted':'source','verified')
  }
  require("node:child_process").execFileSync(process.execPath,["audit-front.cjs"],{stdio:"inherit"})
})()
