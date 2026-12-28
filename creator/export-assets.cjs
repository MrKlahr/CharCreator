// Rebuild the portable PNG library from the same registered artwork used by
// the private editor. Takes a new output directory, outside the site.
const fs=require('node:fs'),path=require('node:path')
const {createCanvas:make,loadImage,Path2D}=require('@napi-rs/canvas')
global.Path2D=Path2D
const dir=process.argv[2]
if(!dir||fs.existsSync(dir))throw Error('Use a new output directory.')
const head={width:1560,height:1880,origin:[780,560],pixelsPerUnit:6}
const manifest={format:'Formwright PNG parts 2',head,characters:{},faces:{},hair:{},wardrobe:{},bodies:{},items:{}}
const write=(name,buffer)=>{
 const f=path.join(dir,name)
 fs.mkdirSync(path.dirname(f),{recursive:true})
 fs.writeFileSync(f,buffer)
}
let count=0
function png(name,c,optional=false){
 if(optional){
   const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data
   let i=3
   while(i<d.length&&d[i]<2)i+=4
   if(i>=d.length)return false
 }
 write(name+'.png',c.toBuffer('image/png'));count++
 return true
}
function bitmap(d){
 const c=make(d.width,d.height)
 c.getContext('2d').putImageData(d,0,0)
 return c
}
function stage(name,img,[x,y],sep,turn,move=0,ratio=1,shear=0){
 const c=make(head.width,head.height),g=c.getContext('2d')
 g.translate(...head.origin);g.scale(head.pixelsPerUnit,head.pixelsPerUnit)
 g.translate(0,move);g.rotate(turn);g.scale(10/sep,ratio*10/sep)
 if(shear)g.transform(1,0,shear,1,-shear*sep*1.12,0)
 g.drawImage(img,-x,-y)
 return png(name,c,true)
}
async function run(){
 const {prepare,render,bodyBase}=await import('./dist/draw.mjs')
 const {names,hairLayers,items,region,inColumn,straw,faceTexture,faceLayers}=await import('./dist/paint.mjs')
 const {textureRefs}=await import('./dist/suits.mjs')
 const {anchors}=await import('./dist/face-parts.mjs')
 const {faceTraits}=await import('./dist/traits.mjs')
 const {earArt}=await import('./dist/anatomy.mjs')
 const {allGuides,pose,widthOf,split}=await import('./dist/neutral.mjs')
 const {cast,portraits,bareTraits}=await import('./dist/cast.mjs')
 const {preset,effective,fresh,options}=await import('./dist/model.mjs')
 const art=Object.fromEntries(await Promise.all(names.map(async n=>[n,await loadImage('dist/art/'+n+'.webp')])))
 prepare(await loadImage('dist/forms.webp'),make,art)
 const place=(name,c)=>stage(name,c,[340,315],60,0)
 function packHead(name,a){
   const face='Heads/'+name+'/',guide=anchors(a)
   const clean={...a,...bareTraits,eyes:'source',expression:'neutral'}
   place(face+'complete',faceTexture(clean))
   const parts=[]
   for(const [key,c] of Object.entries(faceLayers(clean)))if(place(face+key,c))parts.push(key+'.png')
   manifest.faces[name]={templeSpan:guide.w*2,chin:guide.chin,eyes:guide.eyes,nose:guide.nose,lip:guide.lip,parts,props:[]}
 }
 for(const name of portraits){
   console.log('Character',name)
   const doc=preset(name),look=effective(doc),root='Characters/'+name
   const c=make(1080,1280),list=[]
   render(c,look,'body',false,(part,cv)=>{
     if(png(root+'/Layers/'+part,cv,true))list.push(part+'.png')
   })
   render(c,look);png(root+'/Full',c)
   const portrait=make(720,700);render(portrait,look,'portrait');png(root+'/Portrait',portrait)
   write(root+'/Recipe.json',JSON.stringify(doc,null,2))
   manifest.characters[name]={width:c.width,height:c.height,backToFront:list}
   const t=split(name,art['neutral-'+name],make,art['carina-ear'])
   const norm=(target,pic)=>stage(target,pic,t.center,t.sep,pose(name).turn)
   packHead(name,look)
   for(const [key,pic] of Object.entries(t.props))if(['smoke','jewel'].includes(key)&&norm('Heads/'+name+'/extras/'+key,pic))manifest.faces[name].props.push(key+'.png')
   if(name==='luffy'){
     for(const front of [false,true]){
       const c=make(head.width,head.height),g=c.getContext('2d')
       g.translate(...head.origin);g.scale(head.pixelsPerUnit,head.pixelsPerUnit)
       straw(g,front);png('Hats/straw/'+(front?'front':'back'),c)
     }
   }
   await new Promise(resolve=>setImmediate(resolve));global.gc?.()
 }
 const hat=hairLayers('randolph')
 stage('Hats/randolph/front',bitmap(hat.front),[hat.x,hat.y],hat.sep,pose('randolph').turn)
 for(const [id,x,y,w,h] of [['harp',96,81,510,1135],['blueblade',745,33,111,1183],['officer',991,32,158,1186]]){
   const c=make(w,h)
   c.getContext('2d').drawImage(art['cut-m'],x,y,w,h,0,0,w,h)
   png('Gear/'+id,c)
 }
 for(const frame of options.frame){
   for(const build of options.build){
    const c=bodyBase(frame,build)
    png('Bodies/'+frame+'-'+build,c)
    manifest.bodies[frame+'-'+build]={width:c.width,height:c.height,center:144,neck:63,floor:519}
   }
   for(const face of options.face.filter(n=>!allGuides[n])){
    const i=options.face.indexOf(face)
    packHead('studio/'+frame+'-'+face,{...effective(fresh()),face,frame,eyeShape:options.eyeShape[i],nose:options.nose[i],mouth:options.mouth[i]})
    await new Promise(resolve=>setImmediate(resolve));global.gc?.()
   }
 }
 for(const name of options.hair.filter(k=>k!=='bald')){
   const p=hairLayers(name),list=[]
   for(const slot of ['tail','back','front'])if(p[slot]){
     if(name==='luffy'&&slot==='front'){
       stage('Hats/straw/under-hat-fringe',bitmap(p.front),[p.x,p.y],p.sep,pose(name).turn)
       stage('Hair/luffy/front',art.tousled,[285,370],90,0)
       list.push('front.png')
       continue
     }
     const ok=stage('Hair/'+name+'/'+slot,bitmap(p[slot]),[p.x,p.y],p.sep,pose(name).turn,name==='conis'?2.4:0,name==='conis'?.915:1,slot==='tail'&&name==='monet'?.096:0)
     if(!ok)throw Error('Empty haircut '+name+' '+slot)
     list.push(slot+'.png')
   }
   manifest.hair[name]={templeSpan:allGuides[name]?widthOf(allGuides[name])*10:40,parts:list}
   await new Promise(resolve=>setImmediate(resolve));global.gc?.()
 }
 const classic={...effective(fresh()),...bareTraits}
 for(const field of ['eyewear','tattoo','bandage','beard','scar','goggles']){
   for(const value of options[field].slice(1)){
     const a={...classic,[field]:value}
     const c=make(680,680),g=c.getContext('2d')
     g.translate(340,315);g.scale(6,6)
     faceTraits(g,a,anchors(a),anchors(a,'eyeShape'),null,art)
     if(field==='goggles')g.drawImage(art.aviators,-25,-43,50,18.9)
     if(field==='scar'&&value!=='stitches'){
       const path=new Path2D({brow:'M-16 -14 L-12 -3 M-11 2 L-7 13',cheek:'M8 13 L20 5',cross:'M-18 4 L-7 15 M-17 14 L-9 5'}[value])
       for(const [color,width] of [['#ffded7b8',1.45],['#943928bb',.86]]){
         g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.stroke(path)
       }
     }
     if(!place('Traits/'+field+'/'+value,c))throw Error('Missing trait '+value)
   }
 }
 console.log('Garments and attachments')
 const types=['scout','guard','wrap','sailor']
 for(const t of textureRefs){
   const name=t.key?t.key+(t.variant?'-'+(t.female?'female':'male'):''):(t.id<4?'male-':'female-')+types[t.id%4]
   const w=t.r-t.l,h=t.b-t.n+1,c=make(w,h),g=c.getContext('2d')
   const cx=t.c-t.l,cut=Math.round(t.w+.22*(t.a-t.w))
   g.drawImage(art[t.name],t.l,t.n,w,h,0,0,w,h)
   const ref=g.getImageData(0,0,w,h)
   const parts=['top','hands','bottom','shoes'].map(()=>g.createImageData(w,h))
   const source=new Uint32Array(ref.data.buffer),out=parts.map(p=>new Uint32Array(p.data.buffer))
   for(let j=0;j<h;j++)for(let x=0;x<w;x++){
     const y=j+t.n,u=x-cx,i=j*w+x
     if(!inColumn(t,x+t.l,y)){source[i]=0;continue}
     const id=region(t,u,y)
     out[id][i]=source[i]
   }
   for(let i=0;i<source.length;i++)if(((out[0][i]|out[1][i]|out[2][i]|out[3][i])>>>0)!==source[i])throw Error('Wardrobe split '+name)
   parts.forEach((v,i)=>png('Wardrobe/'+name+'/'+['top','hands','bottom','shoes'][i],bitmap(v)))
   manifest.wardrobe[name]={design:t.key||types[t.id%4],frame:t.key?(['randolph','koby'].includes(t.key)?'both':t.female?'female':'male'):t.id<4?'male':'female',width:w,height:h,center:cx,neck:0,belt:t.w-t.n,cuff:cut-t.n,fingers:t.a-t.n,shoes:t.s-t.n,floor:h-1}
 }
 for(const name of cast){
   const {image,ew,eh,flip}=earArt(name,art,make)
   const c=bitmap(image)
   for(const right of [false,true]){
    const target=make(c.width,c.height),g=target.getContext('2d')
    if(right!==!!flip){g.translate(c.width,0);g.scale(-1,1)}
    g.drawImage(c,0,0)
    png('Ears/'+name+'-'+(right?'right':'left'),target)
   }
   manifest.items['ear-'+name]={widthUnits:ew,heightUnits:eh}
 }
 for(const [name,[x,y,w,h]] of Object.entries(items)){
   if(['scarf','mantle'].includes(name))continue
   const src=name.includes('-')?'collars':['sword','bow','staff','cape'].includes(name)?'props':'details'
   const c=make(w,h),g=c.getContext('2d')
   g.drawImage(art[src],x,y,w,h,0,0,w,h)
   if(name==='cape')g.clearRect(0,0,26,353)
   const cat=src==='collars'||name==='cape'?'Cloaks':src==='props'?'Weapons':'Details'
   png(cat+'/'+name,c)
 }
 for(const [part,dy] of [['lining',0],['front',430]]){
   const img=art['compass-'+part],c=make(1254,1254),g=c.getContext('2d')
   const w=part==='lining'?1254*.744:1254
   g.drawImage(img,(1254-w)/2,part==='lining'?11:0,w,img.height)
   png('Cloaks/compass-'+part,c)
 }
 manifest.pngCount=count
 write('Registration.json',JSON.stringify(manifest,null,2))
 write('Read-me.txt',`FORMWRIGHT     /     Transparent character parts

Start with Characters. Each folder contains a portrait, a full figure, an
importable recipe and aligned PNG layers. Place all the layers at (0, 0)
on a 1080 x 1280 canvas with the lowest number at the back. A missing
number means that plane is empty.
The body includes the fitted outfit. Change the outfit in the editor or
use the separate pieces in Wardrobe.

BUILD A HEAD
Heads, Hair and Traits share a 1560 x 1880 canvas. Start with Hair / back and
place the ears and the complete head over it. Add Hair / front last.
Keep long tails behind the shoulders. You can also build a face by stacking
the facial parts in place of complete.png. Stack base, eyes (with brows), nose and
mouth in that order. All 26 heads are clean, including the 12 studio heads.
Each set includes complete.png as a reference. Eyes, nose and lips have
transparent backgrounds and use their own head's original spacing.
Match landmarks in Registration.json when moving parts between faces.

Traits contains optional markings, frames, bandages and facial hair on
the classic studio head's grid. The editor fits them to the receiving face.
Layer the aviators over the hair and other eyewear under the fringe.
Hats are separate from hair. The straw hat back goes behind the head.
Use the shorter fringe from Hats/straw on Luffy when the hat is on.
Use Hair/luffy/front with no hat. Keep the hair inside the brim and put
the front of the hat above it. For the plumed hat on a human head,
raise it 10 units and scale to 90%. The rabbit ears sit over the hat.
Prodi's silver beard is in Traits/beard.

The eye line is at (780, 560). Each unit is six pixels. To fit another
head, scale the entire haircut uniformly about the eye line by the head
temple span divided by the hair temple span. Registration.json gives
the spans in units. Ears are cropped. Place the root behind the cheek.
Left and right refer to the viewer. For exact preset placement use the
numbered character layers.

CLOTHES
Each Wardrobe design contains four non-overlapping native PNGs
with identical canvas sizes. Combine them at their original offsets.
The 14 named sets follow the supplied portraits, with unseen areas extended.
Twelve sets have a second frame cut. Koby and Randolph use a shared cut.
The eight studio sets remain available. Gear includes a harp and two blades.
Hands include wrists. These are illustrated outfit pieces with visible
skin, not fabric-only masks. When mixing sets, match belt, cuff and boot
rows using the pixel coordinates in Registration.json. The eight body
bases have their own scale. In the studio the artwork is fitted to each
build. Cloak rears go behind the neck and folds in front. Keep the two
Compass canvases aligned. The compass cape has a fixed emerald color.

All artwork is front-facing. Keep this pack with the private project.
`)
 console.log('Exported',count,'PNGs')
}
run().catch(e=>{console.error(e);process.exitCode=1})
