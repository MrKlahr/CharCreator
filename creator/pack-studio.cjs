// Build independent hair planes at authoring time. No head, ear, outfit,
// or selected character is used when rendering any of the studio cuts.
const {createCanvas:make,loadImage,Path2D}=require('@napi-rs/canvas')
const fs=require('node:fs'),sharp=require('sharp')
global.Path2D=Path2D
// Source sheet, row limits and eye-line registrations for the two paintings.
// Each pair consists of the entire back of the hair and a separate fringe.
const styles={
  swept:['cuts',0,627,[313,398,.114,.098],[337,425,.109,.102]],
  crop:['cuts',627,1254,[318,989,.099,.111],[320,1030,.104,.106]],
  bob:['waves',0,512,[316,310,.128,.139],[312,308,.133,.141]],
  long:['waves',512,1254,[316,842,.166,.14],[310,837,.138,.144,43]],
  topknot:['tied',0,582,[318,389,.15,.142],[322,386,.143,.144]],
  shag:['shag',0,604,[313,367,.134,.112],[319,402,.11,.11]],
  braids:['tied',582,1254,[317,915,.149,.134],[310,893,.159,.147]],
  pixie:['shag',604,1254,[311,1005,.109,.11],[308,1026,.106,.108]],
  breeze:['breeze',0,887,[441,592,.083,.07],[468,546,.085,.085]]
}
const read=c=>c.getContext('2d').getImageData(0,0,c.width,c.height)
function surface(d){
 const c=make(d.width,d.height)
 c.getContext('2d').putImageData(d,0,0)
 return c
}
function pair(n,sheet){
 const [,top,end,...pins]=styles[n],w=sheet.width/2
 const factor=8,x=392,y=488,sep=10*factor
 const r={x,y,sep}
 for(let i=0;i<2;i++){
  const [u,v,s,t,gap]=pins[i]
  const c=make(2*x,1040),g=c.getContext('2d')
  g.imageSmoothingQuality='high'
  g.translate(x,y);g.scale(s*factor,t*factor)
  const draw=(x0,width,x1=x0,w1=width)=>g.drawImage(sheet,i*w+x0,top,width,end-top,x1-u,top-v,w1,end-top)
  draw(0,w)
  // Remove residual near-transparent noise from the unpainted areas.
  // Keep the soft edges of individual flyaways.
  const pixels=read(c)
  if(gap){
   // The crown retains its round contour. Only open up the hanging
   // waves below the part, keeping a continuous centre line at the top.
   const copy=pixels.data.slice()
   for(let j=0;j<c.height;j++){
    const v0=(j-y)/(t*factor)+v
    const a=Math.max(0,Math.min(1,(v0-650)/130))
    const offset=(gap+7*Math.exp(-(((v0-832)/31)**2))-9*Math.exp(-(((v0-889)/28)**2)))*a*a*(3-2*a)
    for(let i=0;i<c.width;i++){
      const delta=(i-x)/(factor*s),side=Math.sign(delta)
      const u0=Math.min(1,Math.abs(delta)/(40+offset))
      const q=i-side*u0*offset*factor*s
      const u1=Math.floor(q),f=q-u1
      const at=4*(j*c.width+u1)
      if(q===i)continue
      for(let k=0;k<4;k++)pixels.data[4*(j*c.width+i)+k]=copy[at+k]*(1-f)+copy[at+k+4]*f
    }
   }
  }
  for(let j=3;j<pixels.data.length;j+=4){
   const a=pixels.data[j]
   pixels.data[j]=a<=6?0:a>210?255:255*(a-6)/204
  }
  r[i?'front':'back']=pixels
 }
 return r
}
// The back is a complete painted cut with its own colour ramp. Keep wisps
// from the source along the rim, but never use a portrait cutout as a fill.
function underlay(result,name,pigment,src,original){
 const {back:d,front:f,x,y,sep}=result
 if(!d)return
 const c=make(d.width,d.height),g=c.getContext('2d')
 const [cut,sx,sy,ex,ey,tx,ty,tw,th]=({
   zoro:['cuts',27,630,610,1254,-28,-37,56,49],
   koby:['shag',0,610,625,1254,-31,-42,62,54],
   prodi:['cuts',24,638,611,1254,-29,-38,58,51],
   sanji:['shag',0,610,625,1254,-29,-40,58,60],
   deuce:['shag',0,0,625,600,-36,-42,72,65],
   nami:['shag',0,0,625,600,-36,-43,72,69],
   luffy:['cuts',0,0,620,627,-32,-34,64,52],
   isuka:['waves',0,0,627,512,-34,-45,68,71],
   carina:['waves',0,0,627,512,-32,-42,64,64],
   conis:['tied',0,585,627,1150,-47,-44,94,72],
   baby5:['waves',0,0,627,512,-39,-45,78,79],
   monet:['waves',0,0,627,512,-39,-45,78,79]
 })[name]
 g.save();g.translate(x,y);g.scale(sep/10,sep/10)
 g.drawImage(src[cut],sx,sy,ex-sx,ey-sy,tx,ty,tw,th)
 g.restore()
 const p=read(c)
 const smooth=(a,b,t)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
 const open=['nami','zoro','koby','sanji','luffy','deuce','prodi'].includes(name)
 const wispy=['nami','deuce','sanji','luffy'].includes(name)
 for(let i=0;i<p.data.length;i+=4){
  const u=(i/4%d.width-x)*10/sep,r=Math.abs(u),v=(Math.floor(i/4/d.width)-y)*10/sep
  const val=(p.data[i]*.32+p.data[i+1]*.54+p.data[i+2]*.14)/94
  for(let j=0;j<3;j++){
    const base=pigment[j]*.86
    p.data[i+j]=val<1?base*Math.pow(val,.93):base+(255-base)*Math.min(.7,(val-1)*.43)
  }
  const old=original.data[i+3]/255
  const edge=smooth(16,24,r)*smooth(-29,-14,v)
  if(open){
    // Fade the upper locks into the side mass along the direction of
    // growth. Loose ends below the jaw stay on the rear plane.
    const transition=smooth(-15,-8,v)*smooth(19,31,r)
    const z=smooth(-1,5,v)*smooth(12,21,r)
    const cut=Math.max(transition,z)
    const head=f.data[i+3]/255
    if(v>17||r>=35)f.data[i+3]=255*head*(1-smooth(15,18,v))*(1-smooth(32,38,r)*smooth(-16,-5,v))
    else if(r>18&&v>=-16)f.data[i+3]=255*Math.max(head*(1-cut),old*(1-cut)*(1-smooth(-8,-3,v)))
    if(r>30&&v>-14)f.data[i+3]*=1-smooth(-14,-7,v)*smooth(30,34,r)
    if((v>20||r>=35)&&old>.001&&wispy){
      for(let j=0;j<4;j++)d.data[i+j]=original.data[i+j]
    }
  }
  const crown=smooth(-25,-11,v)
  // Use the entire source silhouette outside the crown where needed.
  // Never retain an arbitrary horizontal edge from the trace window.
  if(r>=35&&v<20&&old&&open&&v>=-19){
    for(let j=0;j<4;j++)d.data[i+j]=original.data[i+j]
  }
  if(open)d.data[i+3]*=Math.max(edge,crown*(1-smooth(.83,1,p.data[i+3]/255)))
  else d.data[i+3]=0
  if(p.data[i+3]<8)p.data[i+3]=0
  if(p.data[i+3]>212)p.data[i+3]=255
  if(v< -10&&open&&old&&r>21&&v>=-30&&v< -16){
    d.data[i+3]=Math.max(d.data[i+3],255*old*smooth(-27,-17,v))
  }
 }
 g.putImageData(p,0,0);g.drawImage(surface(d),0,0)
 result.back=read(c)
}
// The shoulder portraits stop at a horizontal crop. Move the outer locks
// onto the long rear painting before the crop and continue the foreground
// fall with an intact lock, colour matched to the original.
function finishLength(name,plates,src,pigment){
 const {x,y,sep,front,tail}=plates
 const w=front.width,h=front.height,unit=sep/10
 const c=make(w,h),g=c.getContext('2d')
 const wave=surface(pair('long',src.waves).front)
 const dark=name==='baby5',ratio=dark?.98:.89
 g.save();g.translate(x,y);g.scale(unit*ratio/8,unit*(dark?1.26:1.04)/8)
 g.drawImage(wave,-392,-488)
 g.restore()
 const inside=read(c)
 const smooth=(a,b,t)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
 const fg=front.data,backs=tail.data
 for(let i=0;i<fg.length;i+=4){
   const u=(i/4%w-x)/unit,v=(Math.floor(i/4/w)-y)/unit,r=Math.abs(u)
   const light=(inside.data[i]*.32+inside.data[i+1]*.54+inside.data[i+2]*.14)/98
   for(let j=0;j<3;j++){
     const dye=pigment[j]*(dark?.86:1.06)
     inside.data[i+j]=light<1?dye*Math.pow(light,.82):dye+(255-dye)*Math.min(.62,(light-1)*(dark?.36:.92))
   }
   const edge=dark?16:12
   const take=smooth(edge-10,edge+3,v)
   inside.data[i+3]*=take*smooth(11,17,r)*(1-smooth(dark?38:29,dark?64:49,v))
   if(v<2)continue
   const outer=smooth(23,36,r)*smooth(4,21,v)
   const taper=smooth(15,26,v)*(1-smooth(24,44,v))
   if(dark&&v<24){
     const n=fg[i+3]/255*outer
     const m=backs[i+3]/255*(1-n)
     if(n+m>0)for(let q=0;q<3;q++)backs[i+q]=(fg[i+q]*n+backs[i+q]*m)/(n+m)
     backs[i+3]=255*(n+m)
   }
   const limit=dark?smooth(12,21,v)*(1-smooth(25,36,v)):smooth(9,18,v)*(1-smooth(23,34,v))
   const center=(1-smooth(14,22,r))*smooth(10,16,v)*(1-smooth(35,47,v))
   fg[i+3]*=1-Math.max(outer*(1-smooth(24,42,v)),limit,taper,center)
   if(fg[i+3]<8)fg[i+3]=0
 }
 g.putImageData(inside,0,0)
 g.drawImage(surface(front),0,0)
 plates.front=read(c)
}
function bounds(img){
 const {width:w,height:h,data}=img
 let l=w,t=h,r=-1,b=-1
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(data[(y*w+x)*4+3]<2)continue
  l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
 }
 if(r<0)throw Error('Empty plane')
 return [l,t,r-l+1,b-t+1]
}
async function encode(c,file){
 await sharp(c.toBuffer('image/png')).webp({quality:95,alphaQuality:100,smartSubsample:true}).toFile(file)
}
async function pack(name,planes){
 const {x,y,sep}=planes
 const reg={x,y,sep,size:[planes.front.width,planes.front.height]}
 let w=0,h=0
 for(const slot of ['back','front','tail'])if(planes[slot]){
   const [l,t,sw,sh]=bounds(planes[slot])
   reg[slot]=[w,0,sw,sh,l,t];w+=sw+4;h=Math.max(h,sh)
 }
 const out=make(w,h),g=out.getContext('2d')
 for(const slot of ['back','front','tail'])if(reg[slot]){
   const [ox,oy,sw,sh,l,t]=reg[slot]
   g.drawImage(surface(planes[slot]),l,t,sw,sh,ox,oy,sw,sh)
 }
 await encode(out,'dist/art/hair-'+name+'.webp')
 return reg
}
async function compile(){
 const {allGuides:guides,split}=await import('./dist/neutral.mjs')
 const {lengths}=await import('./dist/lengths.mjs')
 const {layers}=await import('./dist/hair.mjs')
 const {portraits}=await import('./dist/cast.mjs')
 const art=n=>loadImage('dist/art/'+n+'.webp')
 const ear=await art('carina-ear')
 const selected=process.argv.slice(2)
 const src={},index=selected.length?(await import('./dist/planes.mjs')).planes:{}
 for(const [name,[id]] of Object.entries(styles)){
   src[id]??=await loadImage('masters/'+id+'.png')
   if(selected.length&&!selected.includes(name))continue
   index[name]=await pack(name,pair(name,src[id]))
   global.gc?.()
 }
 for(const name of portraits){
   if(selected.length&&!selected.includes(name))continue
   let raw,tail
   if(lengths[name]){
     const src=await art('length-'+name),w=src.width/2,h=src.height
     const g=make(w,h).getContext('2d')
     g.drawImage(src,0,0)
     raw={image:g.getImageData(0,0,w,h),...lengths[name]}
     if(guides[name].rear){
       g.clearRect(0,0,w,h);g.drawImage(src,-w,0)
       tail=g.getImageData(0,0,w,h)
     }
   }else{
     const p=split(name,await art('neutral-'+name),make,ear),{center:[x,y],sep}=p
     raw={image:read(p.props.hatOnly||p.hair),x,y,sep}
     if(p.back)tail=read(p.back)
   }
   const {x,y,sep}=raw
   const plates={x,y,sep,tail,...layers(raw,name,make)}
   underlay(plates,name,guides[name].pigment,src,raw.image)
   if(tail)finishLength(name,plates,src,guides[name].pigment)
   index[name]=await pack(name,plates)
   global.gc?.()
 }
 fs.writeFileSync('dist/planes.mjs','// Generated by pack-studio.cjs. Rectangles are [sx,sy,w,h,dx,dy].\nexport const planes={\n'+Object.entries(index).map(([k,v])=>'  '+k+':'+JSON.stringify(v)).join(',\n')+'\n}\n')
 const cloth=await loadImage('masters/compass.png')
 for(const [id,y,h] of [['lining',0,390],['front',430,824]]){
  const c=make(1254,h);c.getContext('2d').drawImage(cloth,0,-y)
  await encode(c,'dist/art/compass-'+id+'.webp')
 }
}
compile().catch(e=>{console.error(e);process.exitCode=1})
