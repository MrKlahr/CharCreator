// Optional rendering checks, using the same Canvas API as the client.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {createCanvas,Path2D,loadImage}=require('@napi-rs/canvas')
global.Path2D=Path2D
// Yield to the canvas backend between batches of full-resolution exports.
async function releaseFrames(){
  await new Promise(resolve=>setImmediate(resolve))
  global.gc?.()
}
// Share immutable decoded sheets, as the browser does, while prepare()
// resets each test's render caches.
const forms=loadImage('dist/forms.webp')
let sheets
function assets(names){
  sheets??=Promise.all(names.map(async n=>[n,await loadImage('dist/art/'+n+'.webp')])).then(entries=>Object.fromEntries(entries))
  return sheets
}
test('fourteen layered designs, mixed features and transparent exports',async()=>{
 const {prepare,render}=await import('./dist/draw.mjs')
 const {names}=await import('./dist/paint.mjs')
 const {portraits:cast}=await import('./dist/cast.mjs')
 const {effective,preset,change}=await import('./dist/model.mjs')
 const art=await assets(names)
 prepare(await forms,createCanvas,art)
 const views=new Map()
 function check(doc,view='body',plain=false){
   const [w,h]=view==='portrait'?[720,700]:view==='token'?[108,128]:[1080,1280]
   if(!views.has(view))views.set(view,createCanvas(w,h))
   const c=views.get(view)
   render(c,effective(doc),view,plain)
   const pixels=c.getContext('2d').getImageData(0,0,w,h).data
   let count=0
   for(let p=3;p<pixels.length;p+=4)count+=pixels[p]>70
   assert.equal(pixels[3],0,'transparent corner')
   assert.ok(count>.05*w*h&&count<.85*w*h,doc.name+' '+view)
   return c.toBuffer('image/png')
 }
 for(const name of cast){
   const d=preset(name)
   const body=check(d);check(d,'portrait');check(d,'token')
   assert.ok(!check(d,'body',true).equals(body))
   await releaseFrames()
 }
 const ref=preset('zoro'),face=check(ref,'portrait')
 for(const field of ['face','eyeShape','nose','mouth','ears','hair']){
    const next=check(change(ref,{[field]:'carina'}),'portrait')
    assert.ok(!face.equals(next),field)
 }
 const fullyDressed=check(ref)
 for(const [field,v] of Object.entries({hat:'straw',eyewear:'glasses',earrings:'none',weapon:'weather',wrist:'steel',top:'guard',bottom:'ranger',footwear:'deck'})){
   assert.ok(!fullyDressed.equals(check(change(ref,{[field]:v}))),field)
   await releaseFrames()
 }
})

test('each haircut leaves the face texture and exposed lower face unchanged',async()=>{
  const {prepare,render}=await import('./dist/draw.mjs')
  const {names,faceTexture}=await import('./dist/paint.mjs')
  const {portraits:cast}=await import('./dist/cast.mjs')
  const {effective,preset,fresh,options}=await import('./dist/model.mjs')
  const art=await assets(names)
  prepare(await forms,createCanvas,art)
  const c=createCanvas(720,700),g=c.getContext('2d')
  function lowerFace(a){
    render(c,a,'portrait')
    // The rabbit has a shorter muzzle and a wider camera. The human
    // rectangle crosses his hat brim, so sample the exposed muzzle.
    const rect=a.face==='randolph'?[341,430,38,20]:[341,374,38,64]
    return Buffer.from(g.getImageData(...rect).data)
  }
  for(const doc of [fresh(),...cast.map(preset)]){
    // Keep the camera fixed. A worn hat uses wider portrait framing.
    const a={...effective(doc),hat:'none'},ref=faceTexture(a),chin=lowerFace(a)
    for(const hair of options.hair){
      const look={...a,hair,hairColor:hair==='bald'?'source':'silver'}
      assert.strictEqual(faceTexture(look),ref,doc.name+' '+hair)
      assert.ok(chin.equals(lowerFace(look)),doc.name+' lower face with '+hair)
    }
    await releaseFrames()
  }
  for(const name of ['nami','zoro']){
    const a=effective(preset(name))
    render(c,a,'portrait')
    const withWeapon=c.toBuffer('image/png')
    render(c,{...a,weapon:'none'},'portrait')
    assert.ok(withWeapon.equals(c.toBuffer('image/png')),name+' no floating gear')
  }
})

test('14 unique costumes use fitted art on both frames and all four builds',async()=>{
 const {prepare,render}=await import('./dist/draw.mjs')
 const {names}=await import('./dist/paint.mjs')
 const {effective,preset,options}=await import('./dist/model.mjs')
 const {portraits}=await import('./dist/cast.mjs')
 const {garment}=await import('./dist/suits.mjs')
 prepare(await forms,createCanvas,await assets(names))
 const c=createCanvas(540,640),g=c.getContext('2d')
 for(const frame of options.frame){
   const seen=new Set()
   for(const name of portraits){
     const t=garment(name,frame)
     assert.equal(t.key,name)
     assert.ok(!seen.has(t.id));seen.add(t.id)
     if(!['koby','randolph'].includes(name))assert.equal(t.female,frame==='female')
     const widths=[]
     for(const build of options.build){
       const a={...effective(preset(name)),frame,build,height:178,weapon:'none',hair:'bald',hat:'none',earrings:'none'}
       render(c,a)
       const image=g.getImageData(0,0,540,640).data
       const width=y=>{
         let n=0
         for(let x=126;x<414;x++)if(image[4*((y+119)*540+x)+3]>129)n++
         return n
       }
       widths.push(width(101)+width(169))
       for(let y=53;y<514;y+=2)assert.ok(width(y)>17,name+' '+frame+' '+build+' detached at '+y)
       for(let y=65;y<204;y++)assert.ok(image[4*((y+119)*540+270)+3]>196,name+' centre at '+y)
       assert.equal(width(520),0)
     }
     assert.ok(widths[3]>widths[0]*1.12,name+' build fit '+widths)
     await releaseFrames()
   }
 }
})

test('all six jawlines meet the neck continuously and cast a shadow',async()=>{
  const {prepare,render}=await import('./dist/draw.mjs')
  const {names}=await import('./dist/paint.mjs')
  const {cast}=await import('./dist/cast.mjs')
  const {effective,preset}=await import('./dist/model.mjs')
  const art=await assets(names)
  prepare(await forms,createCanvas,art)
  const c=createCanvas(604,588),g=c.getContext('2d')
  for(const name of cast){
    const a={...effective(preset(name)),hair:'bald',earrings:'none',hat:'none',weapon:'none'}
    render(c,a,'portrait')
    const data=g.getImageData(0,0,c.width,c.height).data
    const px=(x,y,j)=>data[4*((y+27)*4*c.width+302+x*4)+j]
    // Locate the actual shadow under the new jawline instead of looking at
    // a fixed row inside the old face. Check both sides as well as the chin.
    for(const x of [-7,0,7]){
      for(let y=40;y<=69;y++)assert.ok(px(x,y,3)>240,name+' gap at '+x+', '+y)
      const start=x===0?60:54
      const under=Array.from({length:65-start},(_,i)=>px(x,start+i,1))
      // The new blue collar starts just below the jaw. Sample the exposed
      // skin above it rather than comparing the jaw shadow against a tie.
      const light=name==='sanji'?Math.max(...under):px(x,x===0?69:66,1)
      assert.ok(Math.min(...under)<light-18,name+' missing shadow at '+x)
    }
  }
})

test('neck adjustments move the head and shadow while keeping the shoulders fixed',async()=>{
  const {prepare,render}=await import('./dist/draw.mjs')
  const {names,faceTexture,eyeLine}=await import('./dist/paint.mjs')
  const {cast}=await import('./dist/cast.mjs')
  const {effective,preset}=await import('./dist/model.mjs')
  const art=await assets(names)
  prepare(await forms,createCanvas,art)
  const c=createCanvas(755,735),g=c.getContext('2d')
  for(const name of cast){
    const a=effective(preset(name))
    // This camera at five pixels per unit makes each change exactly 12 pixels.
    a.hat='none'
    const look=neck=>{
      const current={...a,neck}
      render(c,current,'portrait')
      assert.strictEqual(faceTexture(current),faceTexture(a))
      const line=eyeLine(current)
      const pixels=(x,y,w,h)=>Buffer.from(g.getImageData(x,y,w,h).data)
      for(let y=48;y<=68;y++)assert.ok(pixels(377,(y+27)*5,1,1)[3]>240)
      return {line,torso:pixels(102,550,550,130),face:pixels(321,Math.round((27+line)*5)-25,112,97),shadow:pixels(358,447,39,14)}
    }
    const natural=look('natural'),short=look('shorter'),long=look('longer')
    assert.ok(short.line>natural.line&&natural.line>long.line)
    for(const result of [short,long]){
      assert.ok(natural.torso.equals(result.torso),name+' moved shoulders')
      // Fractional canvas translations round some colour channels by one.
      assert.ok(natural.face.every((v,i)=>Math.abs(v-result.face[i])<=1),name+' distorted face')
      assert.ok(!natural.shadow.equals(result.shadow),name+' fixed shadow')
    }
    assert.ok(look('natural').shadow.equals(natural.shadow))
  }
})

test('skin tone continues through the neckline without recoloring fabric',async()=>{
  const {prepare,render}=await import('./dist/draw.mjs')
  const {names}=await import('./dist/paint.mjs')
  const {effective,preset}=await import('./dist/model.mjs')
  const art=await assets(names)
  prepare(await forms,createCanvas,art)
  const c=createCanvas(604,588),g=c.getContext('2d')
  for(const [name,x,y,fx,fy] of [['zoro',0,72,26,88],['carina',0,90,26,88],['luffy',0,82,26,88],['nami',0,84,26,103],['sanji',0,63,0,87],['koby',0,68,26,88]]){
    const a=effective(preset(name))
    function sample(skin){
      render(c,{...a,skin,hat:'none'},'portrait')
      const green=(x,y)=>g.getImageData(302+x*4,(y+27)*4,1,1).data[1]
      return [green(x,y),green(fx,fy)]
    }
    const [skin,fabric]=sample('sand'),[tinted,cloth]=sample('umber')
    assert.ok(tinted<skin-35,name+' exposed neckline')
    assert.ok(Math.abs(cloth-fabric)<5,name+' fabric')
  }
})

test('all fourteen neutral eye lines are level and the faces sit over the collar',async()=>{
 const {allGuides:guides,pose}=await import('./dist/neutral.mjs')
 for(const [name,t] of Object.entries(guides)){
   const {turn,dx,drop}=pose(name)
   const c=Math.cos(turn),s=Math.sin(turn)
   const [[x1,y1],[x2,y2]]=t.eyes.map(([x,y])=>{
     const u=(x-t.center[0])*10/t.sep,v=(y-t.center[1])*10/t.sep
     return [dx+c*u-s*v,s*u+c*v]
   })
   const [l,r]=t.eyes
   const original=Math.hypot(l[0]-r[0],l[1]-r[1])*10/t.sep
   assert.ok(Math.abs(y1-y2)<1e-6,name+' tilted eye line')
   assert.ok(Math.abs(x2-x1-original)<1e-6,name+' stretched eye spacing')
   assert.ok(Math.abs(x1+x2)/2<.5,name+' off-center face')
   // Tilting a portrait upright changes the vertical projection. Check
   // against the distance to the chin in the registered source image.
   const expected=t.packed?Math.hypot(t.chinX-t.center[0],t.chin-t.center[1]):t.chin-t.center[1]
   assert.ok(Math.abs(drop-expected*10/t.sep)<.25,name+' changed jaw height')
 }
})

test('all fourteen unclothed heads retain clean atlas landmarks and exact frontal registration',async()=>{
  const {names,faceTexture,faceLayers}=await import('./dist/paint.mjs')
  const {anchors}=await import('./dist/face-parts.mjs')
  const {prepare}=await import('./dist/draw.mjs')
  const {effective,preset}=await import('./dist/model.mjs')
  const {portraits,bareTraits}=await import('./dist/cast.mjs')
  const art=await assets(names)
  prepare(await forms,createCanvas,art)
  const ref=createCanvas(288,432).getContext('2d')
  for(const name of portraits){
    const look=effective(preset(name)),t=anchors(look),texture=faceTexture(look)
    assert.strictEqual(texture,faceTexture({...look,...bareTraits}),name+' baked traits')
    const layers=faceLayers(look)
    ref.clearRect(0,0,288,432)
    ref.drawImage(art.heads,-t.sx,-t.sy)
    const source=ref.getImageData(0,0,288,432).data
    const active=texture.getContext('2d').getImageData(196,105,288,432).data
    for(const [x,y] of [[-t.eyes,0],[t.eyes,0],[0,t.nose],[0,t.lip]]){
      const o=4*(144+Math.round(x*6)+288*(210+Math.round(y*6)))
      for(let r=-9;r<=9;r++)for(let q=-14;q<=14;q++){
        const i=o+4*(r*288+q)
        assert.equal(active[i+3],255,name+' gap')
        for(let c=0;c<3;c++)assert.equal(active[i+c],source[i+c],name+' misaligned feature')
      }
    }
    const stack=createCanvas(288,432).getContext('2d')
    for(const img of Object.values(layers))stack.drawImage(img,-196,-105)
    const pixels=stack.getImageData(0,0,288,432).data
    let peak=0
    for(let i=0;i<active.length;i++)peak=Math.max(peak,Math.abs(pixels[i]-active[i]))
    assert.ok(peak<=2,name+' reassembled face '+peak)
    await releaseFrames()
  }
})

test('eyewear, tattoos and bandages render separately on every clean face',async()=>{
  const {faceTraits}=await import('./dist/traits.mjs')
  const {anchors}=await import('./dist/face-parts.mjs')
  const {portraits,bareTraits}=await import('./dist/cast.mjs')
  const {effective,preset,options}=await import('./dist/model.mjs')
  const ctx=createCanvas(320,320).getContext('2d')
  ctx.translate(160,160);ctx.scale(6,6)
  function count(a){
    ctx.clearRect(-30,-30,60,60)
    faceTraits(ctx,a,anchors(a),anchors(a,'eyeShape'))
    const d=ctx.getImageData(0,0,320,320).data
    let n=0
    for(let j=3;j<d.length;j+=4)if(d[j]>0)n++
    return n
  }
  for(const id of portraits){
    const a={...effective(preset(id)),...bareTraits}
    assert.equal(count(a),0)
    for(const field of ['eyewear','tattoo','bandage'])for(const v of options[field].slice(1))
      assert.ok(count({...a,[field]:v})>100,id+' '+field+' '+v)
  }
})

test('bare scalps are continuous and ear changes leave the face intact',async()=>{
  const {prepare,render}=await import('./dist/draw.mjs')
  const {names,eyeLine,faceTexture}=await import('./dist/paint.mjs')
  const {effective,preset}=await import('./dist/model.mjs')
  const {portraits}=await import('./dist/cast.mjs')
  prepare(await forms,createCanvas,await assets(names))
  const c=createCanvas(365,350),g=c.getContext('2d')
  for(const name of portraits){
    const a={...effective(preset(name)),hair:'bald',hat:'none',cloak:'none',eyewear:'none',earrings:'none'}
    const y=Math.round((eyeLine(a)+4)*5)
    const face=faceTexture(a)
    for(const ears of ['small','nami','zoro']){
      const look={...a,ears}
      assert.strictEqual(faceTexture(look),face,name+' '+ears)
      render(c,look,'jaw')
      const row=g.getImageData(102,y+20,161,1).data
      for(let x=3;x<row.length;x+=4)assert.ok(row[x]>245,name+' cheek '+ears)
      // No detached remnants of the old skull above the new dome.
      const strip=g.getImageData(182,0,1,y).data
      let entered=false
      for(let j=3;j<strip.length;j+=4){
        if(strip[j]>128)entered=true
        else assert.ok(!entered,name+' disconnected scalp')
      }
      assert.ok(entered,name+' visible scalp')
    }
    await releaseFrames()
  }
})

test('the mantle covers the chest but leaves Monet’s neck visible',async()=>{
  const {prepare,render}=await import('./dist/draw.mjs')
  const {names}=await import('./dist/paint.mjs')
  const {effective,preset}=await import('./dist/model.mjs')
  prepare(await forms,createCanvas,await assets(names))
  const c=createCanvas(724,816),g=c.getContext('2d')
  // Bust camera starts at -31, with 4 px per model unit.
  const pixel=y=>Array.from(g.getImageData(362,Math.round((y+31)*4),1,1).data)
  const a=effective(preset('monet'))
  for(const neck of ['natural','shorter','longer']){
    render(c,{...a,neck,cloak:'none'},'bust')
    const skin=pixel(64),chest=pixel(76)
    render(c,{...a,neck,cloak:'mantle'},'bust')
    const inside=pixel(64),front=pixel(76)
    assert.ok(inside[3]===255&&inside[0]>150&&Math.abs(inside[0]-skin[0])<8,neck+' visible neck')
    assert.ok(front[3]===255&&chest[0]-front[0]>80,neck+' front collar')
  }
})

test('hair has continuous sides without an ear layer, on both sides of the head',async()=>{
  const {prepare,render}=await import('./dist/draw.mjs')
  const {names,hairLayers,eyeLine}=await import('./dist/paint.mjs')
  const {options,effective,preset}=await import('./dist/model.mjs')
  prepare(await forms,createCanvas,await assets(names))
  // Check the two hair planes in isolation. No face, background, ear or
  // clothing can cover up a missing piece. Crops taper above the ear.
  const short=['crop','zoro','prodi','koby']
  for(const name of options.hair){
    if(['bald','momonga','randolph'].includes(name))continue
    const {front,back,x,y,sep}=hairLayers(name)
    assert.ok(front&&back&&front!==back,name)
    const extent=short.includes(name)?[18,1]:
      ['conis','shag','nami','deuce','baby5','monet'].includes(name)?[25,9]:[20,7]
    for(const dir of [-1,1])for(let dy=-6;dy<=extent[1];dy+=.5){
      const row=Math.round(y+dy*sep/10)
      for(let dx=13;dx<=extent[0];dx+=.25){
        const i=4*(row*back.width+Math.round(x+dx*dir*sep/10))+3
        assert.ok(back.data[i]>224||front.data[i]>224,name+' gap at '+dir*dx+','+dy)
      }
    }
    await releaseFrames()
  }
  // With the face present, short cuts expose the independently chosen
  // ear. A solid long lock can hide it altogether. Neither requires it.
  const c=createCanvas(365,350),g=c.getContext('2d')
  const a=effective(preset('conis'))
  const patch=ears=>{
    render(c,{...a,ears},'jaw')
    return Buffer.from(g.getImageData(77,Math.round((eyeLine(a)+4)*5),210,35).data)
  }
  for(const hair of ['swept','crop','bob','long','topknot','shag','braids','pixie','breeze','conis']){
    a.hair=hair
    const off=patch('none'),visible=patch('round')
    for(let i=3;i<off.length;i+=4)assert.ok(off[i]>240,hair+' requires an ear')
    assert.equal(off.equals(visible),['conis','long','shag','braids'].includes(hair),hair+' stacking order')
  }
})

test('Compass leaves the centre of the neck visible on all eight builds and three lengths',async()=>{
  const {prepare,render}=await import('./dist/draw.mjs')
  const {names}=await import('./dist/paint.mjs')
  const {options,effective,preset}=await import('./dist/model.mjs')
  prepare(await forms,createCanvas,await assets(names))
  // Alignment in model space with both bust camera sizes.
  const slice=(a,cloak)=>{
    const on=cloak==='compass'
    const c=createCanvas(on?888:708,on?852:816)
    render(c,{...a,cloak},'bust')
    const g=c.getContext('2d'),at=(y,w,h)=>g.getImageData(c.width/2-w*2,(y+(on?33:31))*4,w*4,h*4).data
    return [at(62,10,5),at(86,12,8),at(60,36,23)]
  }
  for(const frame of options.frame)for(const build of options.build)for(const neck of options.neck){
    const a={...effective(preset(frame==='female'?'monet':'zoro')),frame,build,neck,top:'scout',wrist:'matched',hair:'breeze'}
    const off=slice(a,'none'),on=slice(a,'compass')
    const id=[frame,build,neck].join('/')
    assert.ok(on[0].every((v,i)=>Math.abs(v-off[0][i])<=8),id+' centre of neck')
    assert.ok(on[1].some((v,i)=>Math.abs(v-off[1][i])>25),id+' clasp')
    assert.ok(on[2].every((v,i)=>i%4!==3||v>238),id+' gap')
    await releaseFrames()
  }
})

test('all preset layers reassemble in order with the same visible pixels',async()=>{
  const {prepare,render}=await import('./dist/draw.mjs')
  const {names}=await import('./dist/paint.mjs')
  const {portraits}=await import('./dist/cast.mjs')
  const {effective,preset}=await import('./dist/model.mjs')
  prepare(await forms,createCanvas,await assets(names))
  const w=540,h=640
  const expected=createCanvas(w,h),out=createCanvas(w,h),stack=createCanvas(w,h)
  const g=stack.getContext('2d')
  for(const name of portraits){
    const look=effective(preset(name))
    render(expected,look)
    g.clearRect(0,0,w,h)
    let last=''
    render(out,look,'body',false,(part,c)=>{
      assert.ok(part>last,part)
      last=part;g.drawImage(c,0,0)
    })
    const ref=expected.getContext('2d').getImageData(0,0,w,h).data
    const got=g.getImageData(0,0,w,h).data
    let peak=0
    for(let i=0;i<ref.length;i+=4){
      for(let j=0;j<3;j++)peak=Math.max(peak,Math.abs(ref[i+j]*ref[i+3]-got[i+j]*got[i+3])/255)
      peak=Math.max(peak,Math.abs(ref[i+3]-got[i+3]))
    }
    assert.ok(peak<=5,name+' compositing error '+peak)
    await releaseFrames()
  }
})

test('all twelve studio heads keep their outline when swapping features or changing skin',async()=>{
  const {prepare}=await import('./dist/draw.mjs')
  const {names,faceTexture}=await import('./dist/paint.mjs')
  const {fresh,options,effective}=await import('./dist/model.mjs')
  prepare(await forms,createCanvas,await assets(names))
  for(const frame of options.frame)for(const face of options.face.slice(0,6)){
    const a={...effective(fresh()),frame,face}
    const data=look=>faceTexture(look).getContext('2d').getImageData(196,105,288,432).data
    const base=data(a)
    for(const patch of [{eyeShape:'deuce',mouth:'koby',nose:'prodi',expression:'happy'},{skin:'clay'}]){
      const compare=data({...a,...patch})
      let diff=0
      for(let i=3;i<base.length;i+=4){
        if(compare[i]!==base[i])assert.fail(frame+' '+face+' outline moved')
        if(compare[i-2]!==base[i-2])diff++
      }
      assert.ok(diff>1250)
      if(patch.skin){
        const p=4*(288*130+144)
        assert.ok(compare[p]<160&&compare[p]>60,'highlight clipping')
      }
    }
    await releaseFrames()
  }
})

test('the straw brim is independent of the wearer and clears the forehead',async()=>{
 const {prepare,render}=await import('./dist/draw.mjs')
 const {names}=await import('./dist/paint.mjs')
 const {effective,preset}=await import('./dist/model.mjs')
 prepare(await forms,createCanvas,await assets(names))
 const c=createCanvas(540,640)
 for(const name of ['conis','luffy','baby5','monet','zoro']){
   const frames=[]
   for(const hair of [name,'bald']){
     const planes=[]
     render(c,{...effective(preset(name)),hat:'straw',hair},'body',false,(part,cv)=>{
       if(!part.includes('-hat-'))return
       const g=cv.getContext('2d')
       const pixels=Buffer.from(g.getImageData(185,65,170,174).data)
       if(part==='17-hat-front'){
         const clear=g.getImageData(249,140,42,30).data
         assert.ok(clear.every((v,i)=>i%4!==3||v===0),name+' brim covers forehead')
       }
       assert.ok(pixels.some(v=>v>175))
       planes.push(pixels)
     })
     assert.equal(planes.length,2)
     frames.push(Buffer.concat(planes))
   }
   assert.ok(frames[0].equals(frames[1]),name+' hat changed with hair')
   await releaseFrames()
 }
})
