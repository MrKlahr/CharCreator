const {createCanvas,loadImage}=require('@napi-rs/canvas'),fs=require('fs')
const navy='#101c28',label='#efd097',light='#fbf6ed',muted='#c5d3df',colors={'Cut held':'#ffb2a1','Review':'#f1d09d','Body held':'#c5c6e8','No flag':'#99dece'}
function page(w,h){
 const c=createCanvas(w,h),g=c.getContext('2d')
 const fill=(x,y,w,h,b,r=0)=>{g.fillStyle=b;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
 const text=(s,x,y,sz,color=light,align='left',font='Lato',max=w-32)=>{g.font='bold '+sz+'px "'+font+'"';g.textAlign=align;g.fillStyle=color;g.fillText(s,x,y,max)}
 const frame=(x,y,w,h,fn)=>{
   let grad=g.createLinearGradient(0,y,0,y+h)
   for(let [v,k] of [[0,'#506478'],[.47,'#afc3cf'],[1,'#667d91']])grad.addColorStop(v,k)
   g.save();fill(x,y,w,h,grad,13);g.clip();g.imageSmoothingQuality='high';fn();g.restore()
 }
 fill(0,0,w,h,navy)
 const photo=async(path,x,y,w,h,bounds=null)=>{
  const im=await loadImage(path),[l,t,r,b]=bounds||[0,0,im.width,im.height]
  const z=Math.min((w-10)/(r-l),(h-10)/(b-t))
  frame(x,y,w,h,()=>g.drawImage(im,x+w/2-z*(l+r)/2,y+h/2-z*(t+b)/2,im.width*z,im.height*z))
 }
 return {c,g,fill,text,photo,frame,save:f=>fs.writeFileSync(f,c.toBuffer('image/png'))}
}
const src=k=>'source/layers/'+k+'/reference.webp',after=k=>'renders/'+k+'-after.webp',before=k=>'baseline/'+after(k)
async function compact(){
 const p=page(1040,1376),draw=p.text
 draw('FORMWRIGHT     /     TRIAL 16',34,48,23,label)
 draw('Compact bodies',31,114,57,light,'left','Liberation Serif')
 const xs=[32,365,698]
 ;['Source','Trial 15','Trial 16'].forEach((v,i)=>draw(v,xs[i]+155,170,28,[label,muted,colors['No flag']][i],'center'))
 let i=0
 for(const a of require('../plans.json').filter(p=>p.kind==='Compact')){
  const k=a.key,y=194+i++*374
  draw(require('../source/sample.json').find(t=>k===t.key).name,32,y+24,26)
  await p.photo(src(k),xs[0],y+36,310,316)
  for(const [j,image] of [before(k),after(k)].entries())await p.photo(image,xs[j+1],y+36,310,316)
 }
 draw('Both fits use the same scale. The source is framed separately.',32,1346,23,muted)
 p.save('Formwright-Compact-16.png')
}
async function overview(){
 const data=require('../review/results.json')
 const p=page(1690,3982)
 p.text('FORMWRIGHT     /     TRIAL 16',35,53,26,label)
 p.text('Body and cutout checks',32,125,62,light,'left','Liberation Serif')
 p.text('Body held shows the source. Cut held shows the rejected draft. No flag still needs visual review.',36,177,27,muted)
 for(const [i,t] of data.entries()){
  const x=34+(i%5)*327,y=211+Math.floor(i/5)*376,k=t.key
  p.fill(x,y,312,359,'#1b2b3c',18)
  p.text(k+'   '+t.name,x+13,y+34,22,light,'left','Lato',282)
  if(t.plan.hold)await p.photo(src(k),x+10,y+50,292,255)
  else{
   await p.photo(src(k),x+10,y+50,143,255)
   await p.photo(after(k),x+158,y+50,144,255,[84,0,780,1280])
  }
  p.text(t.action,x+14,y+340,21,colors[t.action]);p.text(t.plan.hold?'Source':t.plan.kind,x+295,y+340,19,muted,'right')
 }
 p.save('Formwright-Trial-16.png')
}
async function cuts(){
 const results=require('../review/results.json')
 const list=results.filter(a=>a.cut.verdict==='Blocked'),p=page(1080,180+Math.ceil(list.length/2)*365),evidence=require('../evidence.json')
 p.text('FORMWRIGHT    /    TRIAL 16',28,44,22,label)
 p.text('Flagged cutouts',26,103,54,light,'left','Liberation Serif')
 p.text('Source at left, extracted layers at right. A flag can be wrong.',28,144,22,muted)
 for(const [i,a] of list.entries()){
  const k=a.key,x=26+(i%2)*522,y=173+Math.floor(i/2)*365,{meta:m,cut:c}=evidence[k]
  p.text(a.name,x,y+21,26)
  let [l,t,r,b]=c.bounds
  const fw=r-l,fh=b-t
  const left=l-.045*fw,right=r+.045*fw,bottom=Math.min(m.h,b+Math.min(fh*.22,m.face*.55))
  const z=Math.min(240/(right-left),235/(bottom-t))
  for(let n=0;n<2;n++){
    const images=await Promise.all((n?['cuts/'+k+'/back.png','cuts/'+k+'/front.png']:['source/inputs/'+k+'.png']).map(f=>loadImage(f)))
    p.frame(x+n*254,y+36,246,242,()=>{for(const im of images)p.g.drawImage(im,x+n*254+123-(left+right)*z/2,y+157-(t+bottom)*z/2,im.width*z,im.height*z)})
  }
  const line=a.cut.block[0],split=line.length>41?line.lastIndexOf(' ',41):line.length
  p.text(line.slice(0,split),x,y+309,21,colors['Cut held'])
  if(split<line.length)p.text(line.slice(split+1),x,y+333,21,colors['Cut held'])
 }
 p.save('Formwright-Cutouts-16.png')
}
;(async()=>{if(process.argv[2]==='compact')return compact();await compact();await overview();await cuts()})().catch(e=>{console.error(e);process.exit(1)})
