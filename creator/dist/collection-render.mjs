import Fit from './fit.mjs'
import {lookup} from './collection-model.mjs'
const cache=new Map(),seq=new WeakMap()
const url=(id,part)=>'collection/'+id+'/'+part+'.webp'
const canvas=()=>Object.assign(document.createElement('canvas'),{width:Fit.W,height:Fit.H})
function image(id,part){
  const key=url(id,part)
  if(cache.has(key)){
    const entry=cache.get(key);cache.delete(key);cache.set(key,entry)
    return entry
  }
  const i=new Image()
  i.src=key
  const p=i.decode().then(()=>i).catch(e=>{cache.delete(key);throw e})
  cache.set(key,p)
  if(cache.size>19)cache.delete(cache.keys().next().value)
  return p
}
export function invalidate(c){seq.delete(c);c.removeAttribute('aria-busy')}
export function composition(s,plain=false){
  const r=lookup(s.id),gear=s.costume?lookup(s.costume):r,trial=r.kind==='trial'
  const on=plain?(trial?[]:['head',...s.on.filter(k=>k==='sulong')]):['head',...(s.on||[])]
  const opt={on,neckWidth:s.neckWidth,neck:s.neck,wearer:r,build:s.build,short:s.short,mode:s.mode}
  const files=gear.parts.map(p=>p.only||!p.when.every(k=>k[0]==='!'?!on.includes(k.slice(1)):on.includes(k))?null:
    [trial&&p.kind==='head'?r.id:gear.id,p.id])
  return {r,gear,opt,files}
}
async function load(s,plain){
  const {r,gear,opt,files}=composition(s,plain)
  const images=await Promise.all(files.map(f=>f?image(...f):null))
  return {r,gear,opt,images}
}
function draw(c,z,source,crop){
  const ctx=c.getContext('2d')
  ctx.clearRect(0,0,c.width,c.height)
  ctx.imageSmoothingQuality='high'
  const sw=z.width,sh=z.height
  if(crop){
    const scale=c.height/(crop.h*1.08)
    ctx.drawImage(z,(c.width-sw*scale)/2,c.height*.035-crop.y*scale,sw*scale,sh*scale)
  }else{
    const scale=source?Math.min(c.width/sw,c.height/sh)*.97:Math.min(c.width/sw,c.height/sh)
    ctx.drawImage(z,(c.width-sw*scale)/2,c.height-sh*scale,sw*scale,sh*scale)
  }
}
export async function renderLook(c,s,view,mini=false){
  const ticket={};seq.set(c,ticket)
  c.setAttribute('aria-busy','true')
  const r=lookup(s.id),portrait=view==='portrait'
  try{
    let z,crop=null,source=false
    if(mini){
      z=await image(s.id,'thumb');source=true
    }else if(r.kind==='portrait'||portrait&&r.kind!=='layers'){
      z=await image(s.id,s.expression||'neutral');source=true
      if(portrait)crop={y:0,h:Math.min(z.height,z.width*1.04)}
    }else if(r.kind==='fitted'){
      z=await image(s.id,s.frame*4+s.build)
    }else{
      const {gear,images,opt}=await load(s,view==='plain')
      if(seq.get(c)!==ticket)return
      z=Fit.render(canvas(),gear,images,{...opt,portrait})
      if(portrait){
        const map=Fit.plan(r,opt),y=r.top+map.shift
        crop={y,h:map.dst[2]+55-y}
      }
    }
    if(seq.get(c)===ticket)draw(c,z,source,crop)
  }catch(e){if(seq.get(c)===ticket)throw e}
  finally{if(seq.get(c)===ticket)c.removeAttribute('aria-busy')}
}
// Render each pass with identical coordinates and transform. Occlusion masks and
// props stay in the middle pass, so a plain source-over stack reproduces the fit.
export async function packLook(s){
  const {archive}=await import('./export.mjs')
  const {gear,opt,images}=await load(s,false)
  const files=[]
  for(const [name,keep] of [['01-back',k=>k==='rearhead'],['02-body',k=>!['head','rearhead'].includes(k)],['03-head',k=>k==='head']]){
    const pick=gear.parts.flatMap((p,i)=>images[i]&&keep(p.kind)?[i]:[])
    if(!pick.length)continue
    const z=Fit.render(canvas(),{...gear,parts:pick.map(i=>gear.parts[i])},pick.map(i=>images[i]),opt)
    const file=await new Promise(resolve=>z.toBlob(resolve,'image/png'))
    files.push([name+'.png',new Uint8Array(await file.arrayBuffer())])
  }
  return archive(files)
}
