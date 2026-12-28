'use strict'
// No profile paths or saved model predictions are used in this experiment.
const {analyze,frame}=require('../creator/tools/portrait-cutter/lib/detect.cjs')
const {mask,stats,flags,id}=require('../creator/tools/portrait-cutter/lib/layers.cjs')
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h))
function measure(image){
  const {width:w,height:h,data}=image
  const views=[]
  for(const [zoom,flip] of [[1,false],[1,true],[.74,false],[.74,true]]){
    const width=Math.floor(w*zoom),height=Math.min(h,Math.round(width*1.7)),left=Math.floor((w-width)/2)
    const buf=Buffer.alloc(width*height*4)
    for(let y=0;y<height;y++)for(let x=0;x<width;x++)
      buf.writeUInt32LE(data.readUInt32LE(4*(y*w+left+(flip?width-1-x:x))),4*(y*width+x))
    const found=analyze({width,height,data:buf})
    if(!found)continue
    const eyes=found.eyes.map(([x,y])=>[left+(flip?width-1-x:x),y]).sort((a,b)=>a[0]-b[0])
    views.push({eyes,...found.signal})
  }
  const votes=views.map(view=>{
    const f=frame(view.eyes)
    const matches=views.filter(t=>t.eyes.every(([x,y],i)=>Math.hypot(x-view.eyes[i][0],y-view.eyes[i][1])<.135*f.d))
    return {...view,n:matches.length,
      weight:view.score+Math.min(1,view.margin)*.36+.72*matches.length}
  }).sort((a,b)=>b.weight-a.weight)
  const top=votes[0]
  if(!top)return {notes:['No paired eye detection.'],votes}
  const {cx:x,cy:y,d,angle}=frame(top.eyes)
  const p=analyze(image,{eyes:top.eyes})
  const chin=p.chin[1],f=p.temples[1]-p.temples[0]
  const notes=[]
  if(top.n<2||top.score<4.02||top.white<.12)notes.push('Insufficient agreement on visible eyes.')
  if(Math.abs(x-w*.5)>.12*w||y>h*.34||Math.abs(angle)>9||y<d*.36||
    d<w*.039||d>w*.216)notes.push('Check the pose, scale or number of subjects.')
  if(chin-y<.79*d||chin-y>1.68*d||chin<y||chin>h*.57||f<32||f>800)
    notes.push('Chin or face proportions are uncertain.')
  const region={x,y,chin,f}
  if(notes.length)return {notes,votes,region}
  const layers=mask(image,p)
  const s=stats(image,p,layers),messages=flags(p,s,{signal:top},false)
  if(!s.cheek||s.cheek<85||s.noseHeight<=10||s.mouthHeight>=s.chinHeight-13)
    return {notes:['Facial evidence is incomplete.'],votes,region}
  const front=Buffer.alloc(w*h*4),back=Buffer.alloc(w*h*4)
  const swatches=[],spans=[]
  let topY=h,lastHair=0
  for(let i=0;i<layers.ids.length;i++){
    const j=i*4,t=layers.ids[i]
    if(data[j+3]<8||t===id.body||t===id.neck)continue
    const xx=i%w,yy=i/w|0
    if(t===id.face&&data[j]>data[j+1]+20&&yy>y&&yy<chin&&data[j+3]>245)
      swatches.push([data[j],data[j+1],data[j+2]])
    if(t===id.hair)lastHair=Math.max(lastHair,yy)
    const dst=t===id.hair&&yy>chin+.10*f?back:front
    data.copy(dst,j,j,j+4)
    topY=Math.min(topY,yy)
  }
  if(swatches.length<f*f*.042)return {notes:['Insufficient cheek samples.'],votes,region}
  for(let depth=.44;depth<=1.38;depth+=.08){
    const yy=Math.round(chin+depth*f)
    if(yy>=h)break
    let l=Math.round(x),r=l
    while(l>0&&data[4*(yy*w+l)+3]>115)l--
    while(r<w&&data[4*(yy*w+r)+3]>115)r++
    spans.push(r-l)
  }
  const span=spans.sort((a,b)=>a-b)[spans.length>>1]||0
  if(span<1.38*f||span>5.3*f)return {notes:['The visible torso does not support a standard study.'],votes,region}
  const skin=[0,1,2].map(c=>swatches.map(color=>color[c]).sort((a,b)=>a-b)[swatches.length>>1])
  const g={...region,hair:lastHair>chin-.25*f?[x-1.6*f,0,x+1.6*f,lastHair,.4]:null}
  const parts={mouth:[p.mouth[0]-.42*d,p.mouth[1]-.12*d,p.mouth[0]+.42*d,p.mouth[1]+.12*d,.6]}
  return {notes:messages,votes,region,stats:s,span,topY,skin,
    input:{src:data,front,back,inferred:Buffer.alloc(w*h),g,w,h,parts}}
}
function plan({region:r,span,topY,skin}){
  const size=clamp(314/(span/r.f),87,125),seat=254
  const scale=Math.min(size/r.f,219/(r.chin-topY))
  const top=seat-(r.chin-topY)*scale
  const ref={px:r.f,fx:r.x,fy:r.y,shoulders:span,torso:span*.68,eyes:true,reliable:true,
    nw:0,light:[170,170,170],skin}
  return {id:'study',kind:'trial',natural:1,lean:0,top,headTop:top,
    ref,mat:{x:432-r.x*scale,y:seat-r.chin*scale,seat,scale},
    jaw:r.f*scale,eyeChin:(r.chin-r.y)*scale,source:{nw:63,h:1000,y:0},
    pins:{neck:246,shoulder:321,chest:421,waist:546,hips:706,knee:953,ankle:1178},
    profile:[[0,32,32],[72,110,110],[135,150,150],[205,155,155],[285,105,171],[355,99,168],[430,150,150]],
    throat:63,gorge:62}
}
module.exports={measure,plan}
