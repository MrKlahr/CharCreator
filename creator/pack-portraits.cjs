// Pack the reviewed 30-step layers on a shared grid. The source rig defines
// the chin and the position of long hair relative to the shoulders.
// Usage: node pack-portraits.cjs /path/to/extracted/Formwright-Layers
const fs=require('node:fs'),path=require('node:path')
const {createCanvas,Path2D,loadImage}=require('@napi-rs/canvas')
const sharp=require('sharp')
const root=path.resolve(process.argv[2])
const rig={
 baby5:{
  sep:25.4,chin:220,cx:138,tone:[230,164,137],pigment:[50,36,45],temples:[83,190],top:60,iris:2.4,
  jaw:'M69 145 L76 173 91 187 101 196 Q116 212 134 220 Q139 223 144 218 L171 197 184 181 200 181 205 146',
  cut:'M-30 0H290V137H240L222 169 278 366 205 356 169 217 98 226 119 369 50 370 44 274 -28 292Z',
  front:'M-36 0 H296 V175 L194 190 185 233 201 254 259 340 187 325 145 236 112 239 112 336 55 336 80 265 90 233 83 202 -36 196Z'
 },
 conis:{
  sep:25.4,chin:225,cx:133,tone:[252,193,166],pigment:[223,157,83],temples:[78,187],top:69,iris:3.3,
  jaw:'M54 154 Q54 190 76 195 L89 192 Q101 211 128 224 Q133 227 139 223 Q157 214 173 193 L185 191 Q203 183 204 148',
  cut:'M-5 0H272V355L240 400H100L82 300 69 242 52 185 0 119Z'
 },
 deuce:{
  sep:25,chin:208,cx:146,tone:[221,155,121],pigment:[77,81,104],temples:[86,191],top:51,iris:2.2,
  jaw:'M63 136 L67 161 80 174 95 172 104 184 Q135 208 141 208 L150 208 Q159 207 181 178 L187 165 198 160 Q209 153 212 126',
  cut:'M-15 0H261V172L192 223H72L12 169Z'
 },
 isuka:{
  sep:23,chin:209,cx:135,tone:[246,187,154],pigment:[164,52,42],temples:[87,183],top:58,iris:2.6,
  jaw:'M69 140 L73 170 91 172 101 185 Q121 205 132 209 Q137 211 142 206 L169 184 178 166 192 161 194 140',
  cut:'M-10 0H270V189L183 229 66 229 -20 171Z'
 },
 momonga:{
  sep:24.6,chin:222,cx:123,tone:[222,164,129],pigment:[94,40,52],temples:[77,176],top:57,iris:1.75,
  jaw:'M60 116 L67 155 79 161 78 173 70 202 86 178 101 209 Q109 221 116 222 L133 222 Q144 222 155 205 L167 188 193 225 175 164 190 146 193 111',
  cut:'M69 1 H186 V115 H61Z',
  outline:'M77 129 Q73 115 68 128 Q62 147 75 164 L80 169 L80 182 Q65 200 53 226 Q70 206 85 194 L97 210 Q104 222 114 222 L133 222 Q144 221 159 203 L165 195 Q182 210 194 225 L172 181 172 167 Q187 158 187 133 Q186 116 178 125 L176 113 Q178 65 134 56 Q85 48 78 102 Z'
 },
 monet:{
  sep:25,chin:219,cx:138,tone:[233,184,158],pigment:[159,159,129],temples:[74,187],top:57,iris:2.45,
  jaw:'M54 151 Q76 181 92 190 L100 199 Q132 222 140 219 Q167 201 179 178 L205 136',
  cut:'M-32 0H291V351H-31Z',
  front:'M-40 0 H297 V157 L196 182 174 205 178 248 225 341 69 353 110 192 80 193 -28 195Z'
 },
 prodi:{
  sep:24.6,chin:186,cx:130,tone:[205,137,104],pigment:[162,129,111],temples:[74,183],top:36,iris:1.75,
  jaw:'M50 104 L59 161 73 173 87 189 112 204 144 209 180 187 206 151 204 102',
  cut:'M17 0H251V130L191 173 65 168 19 131Z',
  outline:'M73 109 Q58 91 59 121 L65 146 77 151 76 166 91 161 C77 173 62 174 44 168 Q54 178 78 178 L88 177 Q90 191 99 206 L98 199 108 214 106 207 124 228 124 220 132 235 135 222 142 227 148 211 149 217 162 198 164 203 174 177 Q196 181 208 169 Q189 177 175 158 L184 157 199 136 202 117 Q202 97 182 104 L179 48 73 36Z',beard:true
 },
 randolph:{
  sep:20.8,chin:221,cx:119,tone:[213,182,178],pigment:[112,43,59],temples:[76,161],top:118,iris:2.05,
  jaw:'M75 186 Q84 209 118 220 Q151 211 161 184',
  outline:'M74 174 L76 191 Q87 211 118 220 Q149 212 162 188 L160 167Z',
  cut:'M-9 0H299V196L230 220 203 215 186 189 167 181 142 185 117 187 89 184 57 196 23 182 -9 169Z',hat:true
 }
}
const W=640,H=800,S=2,pad=32
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
async function pack(file){
 const id=file.name.toLowerCase().replace(/ /g,''),r=rig[id],dir=path.join(root,file.directory)
 const img=f=>loadImage(path.join(dir,f+'.png'))
 const {anchors}=require(dir+'/input/metrics.json')
 const {offset:[l,t],scale:s}=require(dir+'/face/placement.json').head_to_source
 const layer=()=>createCanvas(W,H).getContext('2d',{willReadFrequently:true})
 const full=layer()
 const raw=await img('input/'+file.name)
 function place(g,image){g.drawImage(image,pad*S-l*S/s,-t*S/s,raw.width*S/s,raw.height*S/s)}
 place(full,raw)
 const roi=path=>{
   const g=layer();g.scale(S,S);g.translate(pad,0);g.fill(new Path2D(path))
   return g.getImageData(0,0,W,H).data
 }
 const pixels=g=>g.getImageData(0,0,W,H)
 async function data(f){const g=layer();g.drawImage(await img(f),pad*S,0,256*S,256*S);return pixels(g).data}
 const sem=layer();sem.imageSmoothingEnabled=false;place(sem,await img('input/body/labels'))
 const lab=pixels(sem).data
 const original=pixels(full),d=original.data
 const src=await data('input/face-30/src_head'),shown=await data('face/assembled'),hiding=await data('face/without-features')
 const pts=anchors.irides
 const mean=(q,j)=>(q[0][j]+q[1][j])/2
 const center=[mean(pts,0),mean(pts,1)]
 const [x,y]=center,[left,right]=r.temples
 const cap=roi(r.cut),jaw=roi(r.jaw+' L'+right+' '+r.top+' '+left+' '+r.top+'Z')
 const custom=r.outline&&roi(r.outline),fore=r.front&&roi(r.front)
 const face=layer(),hair=layer(),matte=layer()
 const faceImg=pixels(face),hairImg=pixels(hair),m=pixels(matte)
 const features=Object.fromEntries(await Promise.all(file.available.map(async k=>[k,await data('face/layers/'+k)])))
 const a=(key,i)=>features[key]?.[i+3]||0
 const mask=faceImg.data,b=hairImg.data
 const baseY=y+(r.hat?2:10),depth=r.hat?y+18:Math.min(r.chin-12,y+1.6*r.sep)
 const shape=roi('M'+left+' '+baseY+' Q'+(left-3)+' '+(r.top-1)+' '+x+' '+r.top+' Q'+(right+3)+' '+(r.top-1)+' '+right+' '+baseY+' C'+right+' '+depth+' '+left+' '+depth+' '+left+' '+baseY+'Z')
 // The scalp is a separate underlay. Extend the hair over the fine ink
 // at its inner edge so switching cuts leaves a clean temple.
 const frames={
   baby5:'M79 135 Q98 122 131 140 L143 140 Q173 121 193 136 L188 155 Q177 164 154 161 Q145 160 140 149 L135 149 Q132 163 112 164 Q84 166 79 135Z',
   monet:'M75 143 L122 141 129 144 137 138 181 133 178 158 137 163 132 153 126 154 122 164 84 171Z',
   deuce:'M90 128 L126 127 136 130 154 120 181 116 177 144 144 149 137 143 122 153 96 155Z'
 }
 const glasses=frames[id]&&roi(frames[id])
 const touchesHair=i=>[-4,4,-4*W,4*W,-8,8,8*W,-8*W].some(off=>lab[i+off]===1)
 for(let j=0;j<W*H;j++){
   const i=j*4,k=lab[i],u=j%W/S-pad,v=Math.floor(j/W)/S
   const visible=d[i+3]
   const accessory=k===2
   const lock=id==='momonga'?(k===1||v<57||v<92&&Math.abs(u-123)<(92-v)*.57):r.hat?(v<183||u<73||u>162||v<187&&k!==3&&k!==4):(k===1||accessory||v<r.top&&k===0)
   let h=lock?cap[i+3]/255:0
   if(r.beard&&u>left&&u<right&&v>y-.8*r.sep)h=0
   if(!h&&shape[i+3]&&v<y+1&&v>r.top&&!r.hat&&id!=='momonga'&&touchesHair(i))h=1
   if(h&&visible){
     if(id==='monet'&&u<52&&v>216)h*=clamp((u+32)/14,0,1)*clamp((329-v)/45,0,1)
     if(id==='baby5'&&u<45&&v>200)h*=clamp((u+30)/19,0,1)
     if(id==='momonga'&&v>46&&Math.abs(u-123)>32)h=0
     for(let q=0;q<3;q++)b[i+q]=d[i+q]
     b[i+3]=visible*h
   }
   const f=custom?custom[i+3]:(k>=3&&k<=9?255:jaw[i+3])
   let inFace=visible*f/255*(1-h)
   if(id==='monet'&&u<71&&v>120)inFace=0
   // Keep the clean run's color change and the source scan's fine detail.
   const solid=shape[i+3]
   // Give the exposed forehead a gradual transition when removing bangs.
   const baseLimit=id==='momonga'?y-45:id==='prodi'?y-35:y-26
   const fade=clamp((v-baseLimit+21)/20,0,1)
   const clean=solid&&inFace&&v<y-18&&touchesHair(i)&&d[i]<r.tone[0]*.74
   const blend=solid&&visible?inFace/255*(clean?0:fade):0
   for(let q=0;q<3;q++){
     const fg=d[i+q]+(shown[i+3]&&src[i+3]>230?shown[i+q]-src[i+q]:0)
     const shade=1-.13*((u-x)/((right-left)/2))**2+.024*Math.cos((v-y)*.04)
     mask[i+q]=solid?fg*blend+r.tone[q]*shade*(1-blend):fg
   }
   // Resampling an opaque area of the source may yield 253 or 254.
   // Preserve the outer matte but keep hair color out of the interior.
   mask[i+3]=inFace>=250?255:Math.max(solid,inFace)
   m.data[i]=Math.max(glasses?.[i+3]||0,a('eye-left',i),a('eye-right',i),a('brow-left',i),a('brow-right',i))
   m.data[i+1]=a('nose',i);m.data[i+2]=a('mouth',i)
   m.data[i+3]=!h?255:!fore&&!r.rear?255:fore?Math.max(1,fore[i+3]):v>y+8&&u>170?1:255
 }
 // Close only internal ear-to-temple gaps. These pixels were originally
 // hidden by side locks. Keep the outside contour and the jaw unchanged.
 if(!r.hat)for(let row=Math.floor((y-12)*S);row<(y+38)*S;row++){
   let last=-1
   for(let col=0;col<W;col++){
     const i=(row*W+col)*4
     if(mask[i+3]<160)continue
     if(last>=0&&col-last>1&&col-last<20*S){
       for(let p=last+1;p<col;p++){
         const k=(row*W+p)*4
         for(let q=0;q<3;q++)mask[k+q]=r.tone[q]*.8
         mask[k+3]=255
       }
     }
     last=col
   }
 }
 const under={data:mask.slice()}
 for(let i=0;i<under.data.length;i+=4){
   const wt=Math.max(m.data[i],m.data[i+1],m.data[i+2])/255
   if(wt&&hiding[i+3])for(let q=0;q<3;q++){
     const skin=glasses?.[i+3]?r.tone[q]*.98:hiding[i+q]
     under.data[i+q]=skin*wt+mask[i+q]*(1-wt)
   }
 }
 // A fourth plane stores three feature mattes and the depth of long locks.
 // Reserve a nonzero alpha for RGB-only pixels when writing the lossless sheet.
 const out=Buffer.alloc(W*H*16)
 for(const [z,d] of [mask,b,under.data,m.data].entries())for(let j=0;j<H;j++)
  out.set(d.subarray(j*W*4,(j+1)*W*4),4*((j+H*Math.floor(z/2))*2*W+z%2*W))
 await sharp(out,{raw:{width:W*2,height:H*2,channels:4}}).webp({lossless:true,effort:4}).toFile('dist/art/neutral-'+id+'.webp')
 const pos=([px,py])=>[(px+pad)*S,py*S]
 const chin=r.chin*S,sep=r.sep*S,eyes=pts.map(pos),[cx,cy]=pos(center),temples=r.temples.map(z=>(z+pad)*S)
 const ears=temples.map((xx,i)=>{
   const w=sep*.52,yy=cy+sep*.57
   return ['M'+(xx-w)+' '+(yy-sep*.65)+'h'+2*w+'v'+1.41*sep+'h-'+2*w+'Z',xx,yy]
 })
 return [id,{packed:true,center:[cx,cy],sep,eyes,chin,chinX:(r.cx+pad)*S,temples,tone:r.tone,pigment:r.pigment,iris:r.iris,ears,
  nose:pos(anchors.nose[0]),mouth:pos(anchors.mouth[0]),rear:!!(r.front||r.rear),features:file.available}]
}
;(async()=>{
 const rows=[]
 for(const file of require(path.join(root,'results.json')))rows.push(await pack(file))
 fs.writeFileSync('dist/registered.mjs','// Generated by pack-portraits.cjs from the registered facial layers.\nexport const registered={\n'+rows.map(([id,data])=>'  '+id+':'+JSON.stringify(data)).join(',\n')+'\n}\n')
})().catch(err=>{console.error(err);process.exitCode=1})
