// Work in the source coordinate system. Foreground evidence from two segmentations,
// independent head and face guides and the source's own color distributions.
const sharp=require('sharp'),fs=require('fs'),{spawnSync}=require('node:child_process')
const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v)),med=a=>a.sort((x,y)=>x-y)[a.length>>1]||0
const hair=l=>l===1||l===2
const facial=l=>l>=3&&l<=9
const wear=l=>l>=11&&l<=16
const fg=l=>l>0&&l<=9
function largest(a,w,h,cx,y0,f){
 const visited=new Uint8Array(a.length),queue=new Int32Array(a.length)
 let n=0
 const c=Math.round(cx),y=Math.round(y0)
 for(let j=y-5;j<=y+5;j++)for(let x=c-6;x<=c+6;x++){
   const p=j*w+x;if(a[p]){visited[p]=1;queue[n++]=p}
 }
 for(let i=0;i<n;i++){
   let p=queue[i]
   for(let d=-1;d<=1;d++)for(let u=-1;u<=1;u++){
     const v=p+w*d+u
     if(!a[v]||visited[v]||Math.abs(v%w-p%w)>1)continue
     queue[n++]=v;visited[v]=1
   }
 }
 if(n<f*f*.12)throw Error('Insufficient connected head area')
 for(let j=0;j<a.length;j++)if(!visited[j])a[j]=0
 return n
}
async function matte(r,route){
 const k=r.key,reg=require('../source/output/'+k+'/registration.json'),{guide:g,w:iw,h:ih}=reg
 const original=structuredClone(g)
 const offset=g.head?(.5*(g.head[0]+g.head[2])-g.fx)/g.width:0
 const partial=!g.land&&Math.abs(offset)>.36&&g.head&&g.width<(g.head[2]-g.head[0])*.48
 if(partial){
   g.fx+=.83*offset*g.width;g.width=Math.max(g.width,(g.head[2]-g.head[0])*.58)
   g.cy+=clamp((g.head[3]-g.cy)*.67,0,g.width*.20)
 }
 const jawExtension=g.land&&!g.reliable&&g.head?clamp((g.head[3]-g.cy)/g.width*.69,0,.42):0
 g.cy+=jawExtension*g.width
 const box=require('../crop.json')[k],s=512/iw,w=512,h=Math.round(ih*s),n=w*h
 const F=g.width*s,cx=g.fx*s,eye=g.fy*s,chin=g.cy*s
 const src=await sharp('source/inputs/'+k+'.png').ensureAlpha().resize(w,h,{fit:'fill'}).raw().toBuffer()
 const raw=await sharp('source/output/'+k+'/labels.png').greyscale().resize(w,h,{fit:'fill',kernel:'nearest'}).raw().toBuffer()
 const zw=Math.round(box.width*s),zh=Math.round(box.height*s),xl=Math.round(box.left*s)
 const close=await sharp('output/'+k+'/labels.png').flop().greyscale().resize(zw,zh,{fit:'fill',kernel:'nearest'}).raw().toBuffer()
 const zoom=Buffer.from(raw)
 for(let y=0;y<zh;y++)close.copy(zoom,y*w+xl,zw*y,zw*(y+1))
 const texture=require('./texture.cjs')(src,w,h,cx,chin,F)
 const broad=!!r.bridge,weak=!g.reliable,br=broad?r.bridge.ratio:1
 // Flat collars and capes often share value with hair. Compare hue and luma together.
 const hist=new Float64Array(32768),clothes=new Float64Array(32768),key=new Uint16Array(n)
 function learn(b,id){
   const b0=id%32,b1=(id>>5)%32,b2=id>>10
   b[id]+=4
   for(let i=0;i<3;i++){let q=[b0,b1,b2][i],d=1<<(5*i)
     if(q<31)b[id+d]++;if(q>0)b[id-d]++
   }
 }
 let seedCount=0,negCount=0
 for(let j=0;j<n;j++){
   let y=j/w|0,x=j%w,i=j*4
   if(src[i+3]<38)continue
   const R=src[i],G=src[i+1],B=src[i+2],id=key[j]=(clamp((R-G+128)>>3,0,31)<<10)+(clamp((B-G+128)>>3,0,31)<<5)+((R+2*G+B)>>5)
   const v=(y-chin)/F,dx=Math.abs(x-cx)/F
   if((raw[j]===1||zoom[j]===1)&&v<.04&&!wear(zoom[j])&&!wear(raw[j])){learn(hist,id);seedCount++}
   if(wear(raw[j])&&wear(zoom[j])&&v>.14&&v<2.6){learn(clothes,id);negCount++}
 }
 const bias=new Float32Array(32768)
 for(let j=0;j<32768;j++)bias[j]=clamp(Math.log((hist[j]+4)/(clothes[j]*(seedCount+500)/(negCount+500)+4))*.47,-1,1)
 // Detect material continuing below the chin. A full beard must be permitted to reach the chest.
 let centerHair=0,centerTotal=0,topHair=0
 for(let y=Math.max(0,Math.floor(chin-.20*F));y<Math.min(h,chin+.36*F);y++){
  for(let x=Math.round(cx-.25*F);x<=cx+.25*F;x++){
   let p=y*w+x;centerTotal++;if(raw[p]===1||zoom[p]===1)centerHair++
   if(y<=chin&&raw[p]===1)topHair++
  }
 }
 const beard=centerHair>centerTotal*.31||topHair>centerTotal*.20
 const darkFringe=!beard&&texture.d>.55&&texture.color<.23
 const lightFringe=!beard&&texture.gold>.18&&texture.luma>122&&texture.color>.65
 const wool=!g.head&&g.reliable&&texture.light>.39&&texture.bands[1].lum>160
 const extension=darkFringe||lightFringe||wool||jawExtension>.15
 const hues=new Float32Array(24)
 let colors=0
 function hue(i){
   const R=src[i],G=src[i+1],B=src[i+2],x=R-(G+B)/2,y=.866*(G-B)
   if(Math.abs(x)+Math.abs(y)<26)return -1
   return Math.round(12*Math.atan2(y,x)/Math.PI+24)%24
 }
 for(let y=0;y<chin-.24*F;y++)for(let x=0;x<w;x++){
   const j=y*w+x
   if((raw[j]!==1||zoom[j]!==1)||src[4*j+3]<170)continue
   const c=hue(4*j);if(c>=0){hues[c]++;colors++}
 }
 const hueOK=c=>c<0||colors<150||(hues[c]+hues[(c+23)%24]+hues[(c+1)%24])>.04*colors
 // Test whether the side regions below the hairline are predominantly
 // a light accessory on top of dark hair. Keep this exclusion local.
 let shadeN=0,shadeD=0,shadeSide=0,shadeNear=0
 for(let y=Math.max(0,Math.floor(eye-.1*F));y<Math.min(h,chin+.08*F);y++){
  for(let x=0;x<w;x++){
    let p=y*w+x,dx=Math.abs(x-cx)/F
    if(src[p*4+3]<150)continue
    if(dx>.42&&dx<.66){shadeN++;if(src[p*4]<95&&src[p*4+1]<77)shadeD++}
    if(dx>.88&&dx<1.38){shadeSide++;if(src[p*4]>136&&src[p*4]-src[p*4+2]<98)shadeNear++}
  }
 }
 const wrap=shadeD>.49*shadeN&&shadeNear>.32*shadeSide&&shadeSide>.13*F*F
 const oldAlpha=await sharp('source/layers/'+k+'/head.webp').extractChannel('alpha').raw().toBuffer()
 const oldScale=r.jaw*(1248-r.pins.neck)/835/original.width/s
 const oldY=r.pins.neck+Math.max(9,r.source.nw*.28)*(1248-r.pins.neck)/(r.source.h-r.source.y)
 const B=Buffer.alloc((3*n+2)*4),terms=new Int32Array(B.buffer,B.byteOffset,3*n+2)
 terms[0]=w;terms[1]=h
 const inv=1/F
 function edge(i,j){
   if(src[i+3]<10||src[j+3]<10)return 0
   const d=(src[i]-src[j])**2+(src[i+1]-src[j+1])**2+(src[i+2]-src[j+2])**2
   return Math.round(7+370/(1+d/580))
 }
 const eyeV=(eye-chin)/F
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const p=w*y+x,i=p*4,t=2+p*3
   if(src[i+3]<10){terms[t]=-1500;continue}
   const dx=Math.abs(x-cx)*inv,v=(y-chin)*inv,a=raw[p],b=zoom[p],z=bias[key[p]],match=hair(a)+hair(b),skin=facial(a)+facial(b),cloth=wear(a)+wear(b)
   const shield=clamp(1.05-.73*(v-eyeV),.52,1.08)
   const rim=weak?.58:broad?.525*br:.56
   const baseWidth=rim*(1-clamp((v+.31)*2.65)*.32)
   let val=-1.05
   if(match>0){
     val=match===2?2.45:1.04
     if(z<0&&v>eyeV+.03)val+=z*(cloth?2.5:1.18)
     if(a===2&&b===2&&v>.3)val-=1.94
     if(dx<.31&&v>.17&&!beard)val-=2
     if(v>1.3&&!beard&&dx<.52)val-=2.2
   }else if(skin>0&&v<.22&&dx<1.09){
     val=skin===2?1.95:.9
     if(v>.025&&dx<.58)val-=1+v*12
     if(dx>.68&&cloth)val-=2
   }else if(cloth){
     val=-1.3-.45*cloth
     if(z>.52&&dx>.47&&v<1.8)val+=z*(cloth===1?2.2:1.23)
   }else if(a===10||b===10){
     val=-1.45
   }else{
     val=-.55+z*1.6
     if(v>1.95)val-=1.2
     if(dx>.62&&v<-.02)val+=.8
   }
   if(v<eyeV-.12&&(!cloth||dx<shield||v<eyeV-.63))val=Math.max(val,2.4)
   if(v<eyeV+.09&&dx<.84)val=4
   if(v<eyeV-.12&&dx<1.4)val=5
   if(v>=eyeV-.08&&v<.055){
     const boundary=.032-.34*Math.pow(dx/Math.max(.4,rim),2.6)
     if(dx<baseWidth&&v<boundary)val=Math.max(val,(boundary-v)*9+.28)
     if(weak&&dx>.42&&dx>baseWidth&&v>eyeV+.12&&!match)val=Math.min(val,-.86)
     if(dx<.30&&v<-.025)val=Math.max(2.4,val)
     if(dx<.65&&v>boundary&&!match&&!skin)val=Math.min(-.46,val)
   }
   if(!match&&v>.05&&dx<.57&&!beard)val=Math.min(-1,val)
   if(!match&&v>0&&dx>.55&&z<.22&&cloth)val=Math.min(-1.3,val)
   if(broad&&v>-.3&&v<.12&&dx<.49*br-.68*Math.max(0,v)&&(a===3||a===10||b===3||b===10))val=Math.max(val,2.2)
   if(v<.09&&dx<.18&&v>=-.08&&broad)val=4
   if(v>.015&&dx<.56&&v<.94&&beard&&z>.68&&!cloth)val=Math.max(val,1.04)
   if(v>.9&&!beard&&cloth===2)val=Math.min(-1.55,val)
   if(v>2.65&&z<0)val-=.85
   if(v>3.9&&!match)val=-3
   if(v<=-.07&&v>=eyeV-.22&&dx<.28)val=10
   // A shadowed neck is frequently labelled as hair in one pass. Require
   // agreement or support from the hair color model below the ears.
   const R=src[i],G=src[i+1],Bl=src[i+2],warm=R-Bl
   if(v>eyeV+.09&&dx>.47&&match===1&&cloth>0&&z<.38)val=Math.min(val,-1.7)
   if(v>eyeV+.08&&dx>.55&&v<2.95&&match>0&&!beard){
     if(!hueOK(hue(i))&&z<.5)val=Math.min(val,-1.18)
     if((v>.13||dx>.8)&&z<-.43&&match===1)val=Math.min(val,-1.75)
     if(cloth&&v>0&&match===1&&R>160&&warm<48)val=Math.min(val,-1.85)
   }
   if(a===10&&b===10&&!broad&&v>eyeV+.18&&!weak&&dx<.80)val=Math.min(val,-2.1)
   if(v>eyeV+.12&&v<.04&&!broad&&skin===2&&dx<.62)val=Math.max(val,2.1)
   if(v>eyeV+.12&&dx>.48&&v<.86&&cloth===2)val=Math.min(-2.2,val)
   if(!g.land&&weak&&v>eyeV-.14){
     // No unbounded fallback rectangle. Taper around the cheeks and follow ink.
     const edge=.515+.124*Math.exp(-((v+.60)**2)/.036)-.33*clamp((v+.39)/.44)**2
     if(dx>edge)val=Math.min(val,-.54-13*(dx-edge))
     if(dx<edge-.064&&v<-.03)val=Math.max(val,1.66)
     if(v>.015)val=-3.2
   }
   if(broad&&v>-.27&&v<.035&&dx<Math.min(.648,.42*br))val=Math.max(val,4)
   if(!broad&&v>-.18&&dx>.44&&dx<.9&&!match&&!skin&&!beard&&!extension)val=Math.min(val,-1.05)
   if(wool&&dx<1.38&&v<.64&&v>eyeV-.22&&v<.4+.12*Math.cos(dx*2)&&R>83&&warm>12&&warm<105&&G>53&&Bl>32)val=Math.max(1.3,val)
   if(lightFringe&&v>-.18&&v<1&&dx<.49){
      const ext=.39-.30*clamp(v/.95)
      if(dx<ext&&warm>40&&R>100&&G-Bl>18&&R-G<1.85*(G-Bl))val=Math.max(3.2,val)
      if(v<.81&&dx<ext*.55)val=Math.max(1.7,val)
   }
   if(darkFringe&&v>-.2&&v<.77&&dx<.94){
     const ext=.82-.52*clamp(v/.77)**1.4
     if(dx<ext&&R<164&&R-Bl<48&&Bl>24)val=Math.max(2.1,val)
     if(dx<ext*.57&&v<.52)val=Math.max(val,1.5)
   }
   if(jawExtension>.15&&v<0&&dx<.57)val=Math.max(2.6,val)
   if(jawExtension>.15&&v>-.1&&v<.62&&dx<.37-.40*v&&R<87)val=3
   if(partial&&v>eyeV&&v<.04&&dx<.60-.16*clamp((v+.23)/.25))val=Math.max(val,2.7)
   if(partial&&v>0&&dx>.6&&match>0&&warm>65&&G-Bl>20)val=-2
   if(weak&&!g.land){
     const u=(v-eyeV)
     const ear=.423+.208*Math.exp(-((u-.067)**2)/.027)
     if(u>-.4&&dx>ear&&!match&&warm>32&&R>116)val=Math.min(-1-6*(dx-ear),val)
     if(u>-.3&&u<.28&&dx<ear-.02)val=Math.max(1.7,val)
     if(v>-.39&&dx>.38&&!skin&&warm>43)val=Math.min(val,-1.16)
   }
   if(wrap&&dx>.42&&v>eyeV-.14&&v<1.9){
     if(R>122&&G>87&&warm<102&&R>Bl-2)val=-3
     if(dx>1.17&&v>eyeV)val=-3.3
     if(v>.07&&dx>.49)val=-2.3
   }
   if(v>eyeV-.45&&dx>1.35&&!match&&!skin&&a===0&&b===0&&colors>1000&&z<.08&&v<1.2)val=-1.52
   if(dx>1.33&&v>eyeV-.27&&!match&&cloth===0&&z<.18&&colors>1000)val=-1.33
   if(dx>1.33&&v>eyeV-.13&&match===1&&!hueOK(hue(i))&&z<.08&&colors>1000)val=-2.45
   // Carry forward the earlier contour only within the central face.
   // Preserve chin tufts and inky beard tips that are too thin for a semantic label.
   const before=oldAlpha[Math.round(oldY+(y-original.cy*s)*oldScale)*864+Math.round(432+(x-original.fx*s)*oldScale)]
   if(!weak&&!extension&&!partial&&!beard&&!broad&&v>-.45&&v<.18&&dx<.54&&before>215&&(!cloth||R<122))val=Math.max(1.55,val)
   if(!weak&&!broad&&!match&&!skin&&v>-.35&&v<.10&&dx>.32&&dx<.78&&before<50&&warm>26&&!extension&&!partial)val=Math.min(val,-1.7)
   if(!weak&&!beard&&v>-.07&&v<.18&&dx<.36&&R<78&&G<58&&Bl<64&&before>132)val=4
   if(!g.land&&weak&&v>eyeV-.29&&dx>.44&&dx<.84&&R<97&&warm<35&&v<-.3&&before>190)val=Math.max(.65,val)
   if(broad&&v>-.33&&v<.071&&dx<Math.min(.70,.448*br))val=7
   if(!weak&&g.eyes&&dx<.78&&v>-.29&&!match&&!skin&&warm>10&&dx>.48&&before<24)val=Math.min(val,-1.6)
   if(wool&&v>.25&&dx<.22&&R<173&&warm>41)val=-1.72
   if(darkFringe&&v>.53&&dx<.47&&warm>26)val=-2.7
   terms[t]=Math.round(val*20)
   if(x<w-1)terms[t+1]=edge(i,i+4)
   if(y<h-1)terms[t+2]=edge(i,i+4*w)
 }
 const proc=spawnSync('./code/flow',[],{input:B,maxBuffer:4e6})
 if(proc.status!==0)throw Error('Flow failed '+proc.status+' '+proc.stderr)
 const mask=proc.stdout
 largest(mask,w,h,cx,eye,F)
 // Fill small internal holes in face or hair without touching transparent source pixels.
 const bg=new Uint8Array(n),q=new Int32Array(n)
 let size=0
 for(let p=0;p<n;p++)if(!mask[p]&&(!src[4*p+3]||p<w||p>n-w-1||p%w===0||p%w===w-1)){bg[p]=1;q[size++]=p}
 for(let i=0;i<size;i++){let p=q[i]
   for(let j of [p-1,p+1,p-w,p+w])if(j>=0&&j<n&&!mask[j]&&!bg[j]){q[size++]=j;bg[j]=1}
 }
 for(let p=0;p<n;p++)if(!mask[p]&&!bg[p])mask[p]=255
 // Retain original outside alpha rather than eroding it at the half-size analysis grid.
 const frozen=Buffer.from(mask)
 let bottom=0,top=h,back=Buffer.alloc(n),front=Buffer.alloc(n),wearCount=0,retained=0,faceTotal=0,faceLoss=0
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const p=y*w+x,dx=Math.abs(x-cx)/F,v=(y-chin)/F
   if((facial(raw[p])||facial(zoom[p]))&&v<0&&dx<.64){faceTotal++;if(!mask[p])faceLoss++}
   if(!mask[p]&&src[p*4+3]<24&&(frozen[p-w]||frozen[p+w]||frozen[p-1]||frozen[p+1]))mask[p]=255
   if(!mask[p])continue
   if(src[p*4+3]>100){top=Math.min(top,y);bottom=Math.max(bottom,y);retained++;if(v>0&&wear(raw[p])&&wear(zoom[p]))wearCount++}
   // Preserve the full continuous silhouette. Only long side sections go behind the shoulders.
   const fade=clamp((v-(broad?.068:-.03))/.22)*clamp((dx-(beard?1.54:extension?.94:.29))/.18)
   if(fade>0)back[p]=255
   front[p]=Math.round(255*(1-fade))
 }
 const source=await sharp('source/inputs/'+k+'.png').ensureAlpha().raw().toBuffer()
 const rawAlpha={width:w,height:h,channels:1}
 const makeAlpha=a=>sharp(a,{raw:rawAlpha}).resize(iw,ih,{fit:'fill'}).blur(.85).greyscale().raw().toBuffer()
 let a=await makeAlpha(front),b=await makeAlpha(back)
 const dir='cuts/'+k+'/'
 fs.mkdirSync(dir,{recursive:true})
 let fgN=0,bgN=0
 const up=Buffer.from(source),lo=Buffer.from(source)
 for(let i=0;i<a.length;i++){
   let j=i*4,alpha=source[j+3]
   up[j+3]=Math.round(alpha*a[i]/255);lo[j+3]=Math.round(alpha*b[i]/255)
   if(up[j+3])fgN++;else up.writeUInt32LE(0,j)
   if(lo[j+3])bgN++;else lo.writeUInt32LE(0,j)
 }
 const save=(data,name)=>sharp(data,{raw:{width:iw,height:ih,channels:4}}).png({compressionLevel:3}).toFile(dir+name+'.png')
 await save(up,'front');await save(lo,'back')
 return {key:k,wrap,adjusted:{fx:g.fx,cy:g.cy,width:g.width},beard,extension,top:top/s,bottom:bottom/s,fgN,bgN,faceTotal,faceLoss,wearCount,retained,eyeV}
}
module.exports=matte
sharp.cache(false);sharp.concurrency(1)
if(require.main===module)(async()=>{
 for(const a of require('../routes.json')){
   if(a.route==='hold'||(process.env.SHARDS&&Number(a.key)%Number(process.env.SHARDS)!==Number(process.env.SLOT)))continue
   const r=require('../source/fits.json').find(r=>r.key===a.key)
   if(!fs.existsSync('output/'+a.key+'/labels.png'))throw Error('Missing second pass for '+a.key)
   if(fs.existsSync('logs/reject'+a.key+'.json'))fs.unlinkSync('logs/reject'+a.key+'.json')
   let t
   try{t=await matte(r,a)}catch(e){
     if(!/Insufficient connected head area/.test(e.message))throw e
     fs.writeFileSync('logs/reject'+a.key+'.json',JSON.stringify({key:a.key,reason:e.message}));continue
   }
   console.log(a.key,t.beard?'beard':'-',Math.round(t.bottom),t.faceLoss,t.wearCount)
   fs.writeFileSync('cuts/'+r.key+'/data.json',JSON.stringify(t))
   global.gc?.()
 }
})().catch(err=>{console.error(err);process.exit(1)})




