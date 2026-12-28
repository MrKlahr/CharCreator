'use strict'
const fs=require('node:fs'),path=require('node:path')
const {inflateRawSync,crc32}=require('node:zlib')
const {PNG}=require('pngjs')
const {loadImage,createCanvas}=require('@napi-rs/canvas')
const image=/\.(?:png|webp|jpe?g)$/i,neutral=/^(?:0*1[ ._-]+)?neutral\.(?:png|webp|jpe?g)$/i
const max=64*1024*1024
// Random access to the central directory keeps large expression ZIPs off
// the JS heap. No archive member name is ever used as a filesystem path.
function* archive(file){
 const fd=fs.openSync(file,'r'),size=fs.fstatSync(fd).size
 try{
  function read(o,n){
    if(n<0||o<0||o+n>size||n>max)throw Error('Invalid or oversized ZIP record')
    const buf=Buffer.alloc(n)
    if(fs.readSync(fd,buf,0,n,o)!==n)throw Error('Incomplete ZIP record')
    return buf
  }
  const tail=read(Math.max(0,size-65557),Math.min(size,65557))
  let end=tail.length-22
  while(end>=0&&(tail.readUInt32LE(end)!==0x06054b50||end+22+tail.readUInt16LE(end+20)!==tail.length))end--
  if(end<0)throw Error('Invalid ZIP')
  const count=tail.readUInt16LE(end+10),co=tail.readUInt32LE(end+16)
  if(count===65535||co===0xffffffff||tail.readUInt32LE(end+4))throw Error('Extract ZIP64 or multipart archives to a folder first')
  const cd=read(co,tail.readUInt32LE(end+12))
  let i=0
  for(let n=0;n<count;n++){
    if(cd.readUInt32LE(i)!==0x02014b50)throw Error('Bad central directory')
    const nameLen=cd.readUInt16LE(i+28),flags=cd.readUInt16LE(i+8),method=cd.readUInt16LE(i+10)
    const offset=cd.readUInt32LE(i+42),compressed=cd.readUInt32LE(i+20),bytes=cd.readUInt32LE(i+24),crc=cd.readUInt32LE(i+16)
    const member=cd.toString('utf8',i+46,i+46+nameLen).replaceAll('\\','/')
    i+=46+nameLen+cd.readUInt16LE(i+30)+cd.readUInt16LE(i+32)
    const bits=member.split('/'),last=bits.at(-1)
    if(bits.some(s=>s.startsWith('.')||s==='__MACOSX')||!neutral.test(last))continue
    yield {name:bits.at(-2)||path.parse(file).name,source:path.basename(file)+' / '+member,read(){
       if(flags&1||![0,8].includes(method)||bytes>max)throw Error('Encrypted, oversized or unsupported ZIP record')
       const header=read(offset,30)
       if(header.readUInt32LE(0)!==0x04034b50)throw Error('Invalid local header')
       const b=read(offset+30+header.readUInt16LE(26)+header.readUInt16LE(28),compressed)
       const raw=method===8?inflateRawSync(b,{maxOutputLength:max}):b
       if(raw.length!==bytes||crc32(raw)!==crc)throw Error('ZIP checksum error')
       return raw
    }}
  }
 }finally{fs.closeSync(fd)}
}
function* inputs(source,output,depth=0){
 const entry=fs.lstatSync(source)
 if(entry.isSymbolicLink()||source===output)return
 if(entry.isDirectory()){
   const files=fs.readdirSync(source).filter(s=>!s.startsWith('.')&&s!=='node_modules').sort()
   const hasNeutral=files.some(s=>neutral.test(s))
   for(const name of files){
     if(image.test(name)&&!neutral.test(name)&&(hasNeutral||depth>0||/^\d+[ ._-]/.test(name)))continue
     yield* inputs(path.join(source,name),output,depth+1)
   }
 }else if(entry.isFile()&&image.test(source)){
   const name=neutral.test(path.basename(source))?path.basename(path.dirname(source)):path.parse(source).name
   yield {name,source:path.basename(source),read(){if(entry.size>max)throw Error('Input exceeds 64 MiB');return fs.readFileSync(source)}}
 }else if(entry.isFile()&&/\.zip$/i.test(source)){
   try{yield* archive(source)}catch(e){yield {name:path.basename(source),source:path.basename(source),read(){throw e}}}
 }
}
async function decode(raw){
 const check=(w,h)=>{if(!w||!h||w*h>16000000||w>8192||h>8192)throw Error('Invalid dimensions or more than 16 megapixels')}
 if(raw.length>24&&raw.readUInt32BE(0)===0x89504e47){
   check(raw.readUInt32BE(16),raw.readUInt32BE(20))
   return PNG.sync.read(raw)
 }
 if(raw.readUInt16BE(0)!==0xffd8&&raw.toString('ascii',8,12)!=='WEBP')throw Error('Expected PNG, JPEG or WebP')
 const obj=await loadImage(raw),{width:w,height:h}=obj
 check(w,h)
 const g=createCanvas(w,h).getContext('2d')
 g.drawImage(obj,0,0)
 return {width:w,height:h,data:Buffer.from(g.getImageData(0,0,w,h).data)}
}
module.exports={inputs,decode}
