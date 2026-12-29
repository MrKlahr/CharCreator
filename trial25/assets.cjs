'use strict'
// A private drawing pass over the guides. It remains separate from the
// blind pixel predictions, including all inferred areas behind other art.
const fs=require('node:fs')
const {join}=require('node:path')
const sharp=require('sharp')
const {validate,read,hash,source,write}=require('./data.cjs')
const {W}=require('./vision.cjs')
const {save,raw}=require('./run.cjs')
const {names}=require('./parts.cjs')

function sizes(Fit,fit){
  if(!fit)return []
  const [natural,...values]=fit
  if(!Number.isInteger(natural)||natural<0||natural>3||values.length!==7||
    values.some((n,i)=>!(n>0&&n<300)||i&&n<=values[i-1]))throw Error('Invalid pins')
  const pins=Object.fromEntries(['neck','shoulder','chest','waist','hips','knee','ankle']
    .map((key,i)=>[key,Math.round(values[i]*Fit.G/300)]))
  return Array.from({length:8},(_,i)=>{
    const build=i%4,short=i>=4
    const {src,dst,shift,factors}=Fit.plan({natural,pins},{build,short})
    return {build,short,src,dst,shift,factors}
  })
}
function color(data,x,y,r){
  const rgb=[]
  for(let dy=-2;dy<3;dy++)for(let dx=-3;dx<=3;dx++){
    const u=Math.round((x+r*dx/5)*5.12),v=Math.round((y+r*(.34+dy*.08))*5.12)
    if(u<0||u>=1024||v<0||v>=1536)continue
    const i=4*(v*1024+u)
    if(data[i+3]>160)rgb.push([...data.subarray(i,i+3)])
  }
  if(!rgb.length)throw Error('Cannot sample complexion')
  rgb.sort((a,b)=>a[1]-b[1])
  const base=rgb[Math.floor(rgb.length*.72)]
  return delta=>'rgb('+base.map(k=>Math.min(255,Math.max(0,k+delta))).join(',')+')'
}
function svg(paths){
  return Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1536" viewBox="0 0 200 300">'+paths+'</svg>')
}
function underdrawing(row,rgba){
  if(!row.fit)return []
  const [x,y,r,top,chin]=row.head
  const tone=color(rgba,x,y,r)
  const [build,neck,s,c,w,h,k,a]=row.fit
  const width=[31,37,48,57][build]
  const shoulder=width*1.08,chest=width*.95,waist=width*(build===3?1:.78)
  const hip=width*.94,bridge=Math.min(r*.55,width*.44)
  const cap=svg(`<defs><radialGradient id="skin" cx=".40" cy=".29" r=".72">
    <stop stop-color="${tone(19)}"/><stop offset=".68" stop-color="${tone(0)}"/>
    <stop offset="1" stop-color="${tone(-43)}"/></radialGradient></defs>
    <path d="M${x-r} ${y} Q${x-r} ${top} ${x} ${top} Q${x+r} ${top} ${x+r} ${y}
    Q${x+r*.94} ${chin-1} ${x} ${chin} Q${x-r*.94} ${chin-1} ${x-r} ${y}Z"
    fill="url(#skin)" stroke="${tone(-100)}" stroke-width=".58"/>`)
  // A covered fitting form. Exposed skin in the trace always paints over it.
  const checked=path=>{
    if(typeof path!=='string'||path.length>5000||!/^[MLQCHVZ .0-9,-]+$/.test(path))throw Error('Invalid path')
    return path
  }
  const arms=row.arms?.map(path=>`<path d="${checked(path)}" fill="none" stroke="#354655" stroke-width="${width*.43}" stroke-linecap="round"/>`).join('')||''
  const sides=[1,-1].map(side=>`<g transform="translate(100 0) scale(${side} 1)">
    <path d="M${shoulder*.78} ${s+4} Q${shoulder*1.28} ${c} ${shoulder*1.25} ${w}
    L${hip*1.31} ${h+6}" fill="none" stroke="#354655" stroke-width="${arms?0:width*.41}" stroke-linecap="round"/>
    <path d="M0 ${h-10}H${hip}L${hip*.85} ${k}L${hip*.74} ${a}L${hip*.96} 300H${hip*.31}L${hip*.17} ${k}Z"
    fill="#2b3846" stroke="#192635" stroke-width=".7"/></g>`).join('')
  const form=svg(`<defs><linearGradient id="knit">
    <stop stop-color="#29333e"/><stop offset=".37" stop-color="#536370"/><stop offset="1" stop-color="#273542"/>
    </linearGradient></defs>${sides}${arms}
    <path d="M${x-bridge} ${y}H${x+bridge}L${100+bridge+1} ${s+6}H${100-bridge-1}Z" fill="${tone(-21)}"/>
    <path d="M${100-bridge} ${neck+2}Q100 ${s+6} ${100+bridge} ${neck+2}
    L${100+shoulder} ${s}L${100+chest} ${c}Q${100+waist-2} ${w} ${100+hip} ${h}
    Q100 ${h+9} ${100-hip} ${h}Q${100-waist+2} ${w} ${100-chest} ${c}L${100-shoulder} ${s}Z"
    fill="url(#knit)" stroke="#1b2a34" stroke-width=".8"/>
    <path d="M${100-waist} ${w}Q100 ${w+5} ${100+waist} ${w}" fill="none" stroke="#98abb4" stroke-width=".75"/>`)
  return [form,null,cap,row.cut?svg('<path d="'+checked(row.cut)+'"/>'):null]
}
async function trim(path){
  if(typeof path!=='string'||path.length>5000||!/^[MLQCHVZ .0-9,-]+$/.test(path))throw Error('Invalid trim')
  return sharp(svg('<path d="'+path+'"/>')).ensureAlpha().extractChannel('alpha').raw().toBuffer()
}
// An optional contact mask places a hand back over a garment. Estimate
// the hidden material from the corresponding fold on the opposite side.
function cover(parts,mask,axis){
  if(!Number.isFinite(axis)||axis<=0||axis>=200)throw Error('Invalid centre')
  const [body,cloth]=parts,front=Buffer.alloc(body.length)
  for(let n=0;n<mask.length;n++){
    if(mask[n]<128||!body[4*n+3])continue
    const x=n%1024,donor=Math.round(2*axis*5.12-x)
    if(donor<0||donor>=1024)continue
    const i=4*(n-x+donor)
    if(mask[i/4]>=128||!cloth[i+3])continue
    // Where folds run through the gap, carry their colour down from
    // above and up from below. Keep some mirrored grain between them.
    const row=Math.floor(n/1024)
    let top=n,bottom=n
    while(top>=1024&&mask[top]>=128)top-=1024
    while(bottom+1024<mask.length&&mask[bottom]>=128)bottom+=1024
    const margin=9
    top=Math.max(x,top-margin*1024)
    bottom=Math.min(mask.length-1024+x,bottom+margin*1024)
    const blend=top>=0&&bottom>top&&row>0&&cloth[4*top+3]>230&&cloth[4*bottom+3]>230
    if(blend){
      const f=(n-top)/(bottom-top)
      for(let c=0;c<3;c++){
        const textile=cloth[top*4+c]*(1-f)+cloth[bottom*4+c]*f
        cloth[4*n+c]=Math.round(textile*.87+cloth[i+c]*.13)
      }
      cloth[4*n+3]=255
    }else cloth.copy(cloth,4*n,i,i+4)
    body.copy(front,4*n,4*n,4*n+4)
  }
  return front
}
async function compose(row,rgba,grid){
  const parts=names.map(()=>Buffer.alloc(rgba.length)),under=underdrawing(row,rgba)
  const cut=under[3]&&await sharp(under[3]).ensureAlpha().extractChannel('alpha').raw().toBuffer()
  const [cx,eye,r,,chin]=row.head
  const detail=row.detail
  const fine=detail&&await Promise.all([detail.hair,detail.face,detail.body].map(trim))
  for(let i=0;i<rgba.length;i+=4){
    const j=Math.floor(i/16384)*W+Math.floor(i%4096/16)
    let key=Math.round(grid[j*3+1]/80)
    if(fine){
      key=fine[0][i/4]>=128?3:fine[1][i/4]>=128?2:fine[2][i/4]>=128?0:1
    }else if(cut){
      const x=(i/4%1024)/5.12,y=Math.floor(i/4096)/5.12
      if(cut[i/4]>127)key=3
      else if(key===3)key=Math.abs(x-cx)<r*1.12&&y<chin?2:1
    }
    if(key>3)throw Error('Unknown label')
    parts[key].writeUInt32LE(rgba.readUInt32LE(i),i)
  }
  for(const k of [0,2])if(under[k]){
    const backing=await sharp(under[k]).ensureAlpha().raw().toBuffer()
    for(let i=0;i<rgba.length;i+=4){
      if(!backing[i+3])continue
      if(!parts[k][i+3]){
        backing.copy(parts[k],i,i,i+4)
      }else if(k===2){
        // Blend painted skin into the forehead and temples. Preserve the
        // eyes, nose, cheeks and mouth instead of copying the fringe.
        const x=Math.abs((i/4%1024)/5.12-cx)/r,y=(Math.floor(i/4096)/5.12-eye)/r
        const keep=Math.max(0,Math.min(1,(y+.52)*5,(1-x)*7))
        for(let c=0;c<3;c++)parts[k][i+c]=Math.round(keep*parts[k][i+c]+(1-keep)*backing[i+c])
      }
    }
  }
  if(detail)parts.push(cover(parts,await trim(detail.over),detail.axis))
  return parts
}
async function drafts(root,study,dest){
  const {default:Fit}=await import('../creator/dist/fit.mjs')
  const rows=read(join(root,'guides.json')),results=[]
  const predictions=read(join(study,'parts.json')).results
  validate(rows,50);validate(predictions,50)
  fs.mkdirSync(dest,{mode:0o700})
  for(const [index,row] of rows.entries()){
    const {id,sha256,head,fit}=row,p=predictions[index]
    const map=fs.readFileSync(join(study,id+'-map.png'))
    if(hash(map)!==p.grid||p.id!==id||sha256!==p.sha256)throw Error('Different guide')
    const grid=await sharp(map).removeAlpha().raw().toBuffer()
    const rgba=await sharp(source(join(root,'src'),row)).ensureAlpha().raw().toBuffer()
    const layers=await compose(row,rgba,grid)
    const hashes={}
    const slots=layers.length===5?[...names,'contact']:names
    for(const [k,name] of slots.entries()){
      const file=join(dest,id+'-'+name+'.png')
      hashes[name]=await save(file,layers[k])
      if(!(await sharp(file).ensureAlpha().raw().toBuffer()).equals(layers[k]))throw Error('Changed layer')
    }
    const preview={}
    for(const [k,layer] of layers.entries()){
      const img=await sharp(layer,{raw}).resize(432).webp({quality:87}).toBuffer()
      preview[slots[k]]=img.toString('base64')
    }
    results.push({id,sha256,hashes,head,sizes:sizes(Fit,fit),natural:fit?.[0],preview,approved:false})
    if(results.length%10===0)console.log('Drafts',results.length)
  }
  write(join(dest,'drafts.json'),results)
}
if(require.main===module)drafts(...process.argv.slice(2))
module.exports={sizes,color,underdrawing,compose,drafts,cover}
