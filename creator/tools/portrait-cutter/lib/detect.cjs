'use strict'
// Geometry is in a level frame measured in interocular distances (IOD).
// The detector uses no filenames, IDs, manual coordinates or known art.
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const mean=a=>a.reduce((s,n)=>s+n,0)/a.length
const round=n=>Math.round(n*100)/100
const pstr=a=>a.map(v=>v.map(round).join(' ')).join(' ')
const poly=a=>'M'+pstr(a)+'Z'
const seq=n=>Array.from({length:n},(_,i)=>i)
function frame(eyes){
 const [[x,y],[X,Y]]=eyes, d=Math.hypot(X-x,Y-y),u=(X-x)/d,v=(Y-y)/d
 if(d<5||!Number.isFinite(d))throw Error('Missing or coincident eye anchors')
 const cx=(x+X)/2,cy=(y+Y)/2
 return {cx,cy,d,u,v,angle:Math.atan2(v,u)*180/Math.PI,
   point:(a,b)=>[cx+d*(a*u-b*v),cy+d*(a*v+b*u)],
   local:([a,b])=>[((a-cx)*u+(b-cy)*v)/d,((b-cy)*u-(a-cx)*v)/d]}
}
function planes({data,width,height}){
 const w=Math.min(width,512),k=width/w,h=Math.min(Math.floor(height/k),w*2)
 const size=w*h,n=w+1, values=[],sums=[]
 for(let j=0;j<4;j++){values.push(new Float32Array(size));sums.push(new Float64Array(n*(h+1)))}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(Math.floor((y+.5)*k)*width+Math.floor((x+.5)*k))*4,r=data[i],g=data[i+1],b=data[i+2],a=data[i+3]/255
   const l=(.25*r+.6*g+.15*b)/255
   const skin=clamp((r-g-5)/19,0,1)*clamp((g-b+2)/12,0,1)*clamp((g-.48*r)/30,0,1)*clamp((r-73)/55,0,1)
   const z=y*w+x,m=(y+1)*n+x+1
   values[0][z]=a*l+(1-a)*.64
   values[1][z]=skin*a
   values[2][z]=clamp((l-.38)/.35,0,1)*clamp(1.35-Math.abs(r-b)/50,0,1)*a
   values[3][z]=a
   for(let j=0;j<4;j++){
     const s=sums[j];s[m]=values[j][z]+s[m-1]+s[m-n]-s[m-1-n]
   }
 }
 function rect(j,x,y,rx,ry){
   const l=clamp(Math.round(x-rx),0,w-1),r=clamp(Math.round(x+rx),l+1,w)
   const t=clamp(Math.round(y-ry),0,h-1),b=clamp(Math.round(y+ry),t+1,h)
   const s=sums[j]
   return (s[b*n+r]+s[t*n+l]-s[b*n+l]-s[t*n+r])/((r-l)*(b-t))
 }
 function sample(j,x,y){return values[j][clamp(Math.floor(y/k),0,h-1)*w+clamp(Math.floor(x/k),0,w-1)]}
 return {rect,sample,w,h,k}
}
function pupils(P){
 const {w,h,k,rect}=P,list=[]
 // A wide crop ends near the collar. The pupils may sit below mid-frame.
 const close=h<w, bottom=h*(close ? .78 : .46), eyeLevel=close ? .55 : .155
 // Find compact dark centres with a light surround, pale sclera on both
 // sides and a connected area of skin below. Test several scales.
 for(const frac of [.052,.071,.091,.114,.143,.18,.23]){
   const d=w*frac,peaks=[]
   for(let y=3;y<bottom;y+=2)for(let x=Math.floor(w*.12);x<w*.88;x+=2){
     const dark=rect(0,x,y,d*.046,d*.045)
     if(dark>.54||rect(3,x,y,d*.1,d*.1)<.9)continue
     const below=rect(1,x,y+.31*d,.22*d,.15*d)
     if(below<.18)continue
     const l=rect(2,x-d*.132,y,d*.073,d*.068),r=rect(2,x+d*.132,y,d*.073,d*.068)
     const white=l+r+.6*Math.min(l,r)
     const contrast=rect(0,x,y+d*.29,d*.16,d*.13)-dark
     const lid=rect(0,x,y-.09*d,.195*d,.044*d)
     const score=contrast*1.72+white*.83+below*.49-lid*.55
     if(score>.39)peaks.push({x,y,score,white})
   }
   peaks.sort((a,b)=>b.score-a.score)
   const best=[]
   for(const p of peaks){
     if(!best.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<.22*d))best.push(p)
     if(best.length===45)break
   }
   for(const a of best)for(const b of best){
     const dx=b.x-a.x,dy=b.y-a.y
     if(dx<.78*d||dx>1.27*d||Math.abs(dy)>.29*dx)continue
     const x=(a.x+b.x)/2,y=(a.y+b.y)/2
     const face=rect(1,x,y+dx*.53,.51*dx,.3*dx)
     if(face<.26||rect(3,x,y+dx*.5,.73*dx,.45*dx)<.86)continue
     const center=rect(1,x,y,.20*dx,.17*dx)
     const delta=Math.abs(dx-d)/d
     const score=a.score+b.score+.45*Math.min(a.score,b.score)+face*1.25+center*.36-
       Math.abs(x/w-.5)*4-Math.abs(y/h-eyeLevel)*3.2-Math.abs(dy/dx)*1.6-delta*.76
     list.push({score,white:Math.min(a.white,b.white),eyes:[a,b].map(p=>[p.x*k,p.y*k])})
   }
 }
 list.sort((a,b)=>b.score-a.score)
 if(!list.length)return null
 const first=list[0],F=frame(first.eyes)
 const next=list.find(p=>p.eyes.some((q,i)=>Math.hypot(q[0]-first.eyes[i][0],q[1]-first.eyes[i][1])>.18*F.d))
 return {...first,margin:next?first.score-next.score:10}
}
function analyze(image,manual){
 const P=planes(image),found=manual?.eyes?{eyes:manual.eyes,score:null,white:null,margin:null}:pupils(P)
 if(!found)return null
 const F=frame(found.eyes),{d,point,local}=F
 const at=(x,y,n=0)=>P.sample(n,...point(x,y))
 const dark=(x,y)=>clamp((at(x,y-.07)+at(x,y+.07))/2-at(x,y),-.1,.72)
 function peak(lo,hi,step,f){
   let best=lo,s=-Infinity
   for(let x=lo;x<=hi;x+=step){const q=f(x);if(q>s){best=x;s=q}}
   return best
 }
 const xs=seq(27).map(i=>(i-13)/42)
 const mouthY=peak(.4,1.05,.012,y=>mean(xs.map(x=>dark(x,y-.09*x*x)))-.15*Math.abs(y-.69))
 const mouthX=peak(-.14,.14,.012,x=>mean(xs.map(z=>dark(x+z,mouthY-.09*z*z)))-.15*Math.abs(x))
 const mouth=manual?.mouth||point(mouthX,mouthY)
 const my=local(mouth)[1]
 const chinY=peak(my+.19,Math.min(1.72,my+.82),.012,y=>mean(xs.map(x=>{
    const yy=y-.65*x*x
    return .8*dark(x,yy)+.56*(at(x,yy-.12)-at(x,yy+.065))+.20*at(x,yy-.12,1)
 }))-Math.abs(y-my-.44)*.12)
 const chin=manual?.chin||point(mouthX*.55,chinY)
 const cy=local(chin)[1]
 const noseY=peak(.22,my-.11,.014,y=>.75*at(0,y-.045)+.24*at(-.04,y-.045)-at(0,y)-.7*Math.abs(y-my*.65))
 const nx=peak(-.135,.136,.01,x=>{
    const center=mean([-.08,-.05,-.02].map(v=>at(x,noseY+v)))
    return center-.35*at(x-.08,noseY)-.35*at(x+.08,noseY)-.3*at(x,noseY+.05)-.4*Math.abs(x)
 })
 const nose=manual?.nose||point(nx,noseY)
 const temple=side=>peak(.74,1.14,.02,r=>{
   const ys=[-.12,.04,.16,.28,.4]
   return mean(ys.map(y=>at(side*(r-.08),y,1)-at(side*(r+.09),y,1)))-1.2*Math.abs(r-.96)
 })
 const left=temple(-1),right=temple(1)
 // Follow the darkest jaw edge in a narrow corridor between the ear and
 // chin. The corridor prevents collar lines from pulling the cut down.
 const jaw=side=>{
   const half=side<0?left:right
   const [tip]=local(chin),arr=[]
   let last=.025
   for(let i=1;i<=27;i++){
     const t=i/27,x=tip+(side*half*.91-tip)*t,expected=cy*(1-.59*Math.pow(t,1.8))
     const y=peak(expected-.105,expected+.105,.01,v=>1.2*dark(x,v)+.45*(at(x,v-.05)-at(x,v+.05))-.95*Math.abs(v-expected)-1.15*Math.abs(v-expected-last))
     last=(y-expected)*.65
     arr.push([x,y])
   }
   return arr.map(([x,y],i)=>point(x,mean(arr.slice(Math.max(0,i-1),i+2).map(p=>p[1]))))
 }
 const jl=jaw(-1),jr=jaw(1)
 const outline=[...jl.reverse(),chin,...jr,point(right,-.65),point(.57,-1.34),point(-.56,-1.34),point(-left,-.65)]
 // Trace the upper skin/hair transition by column, including the bangs.
 const fringe=[]
 for(let n=0;n<=76;n++){
   const x=-left+(left+right)*n/76
   let y=-.19
   for(let v=-.07;v>=-1.6;v-=.032){
     const open=mean([0,-.045,.045].map(a=>at(x+a,v,1)))
     if(open>.48)y=v
     else if(v<y-.13)break
   }
   fringe.push([x,y])
 }
 const hairline=fringe.map(([x,y],i)=>point(x,mean(fringe.slice(Math.max(0,i-1),i+2).map(v=>v[1]))))
 const oval=(center,rx,ry)=>poly(seq(36).map(i=>{
   const t=i*Math.PI/18;return point(center[0]+rx*Math.cos(t),center[1]+ry*Math.sin(t))
 }))
 const eyemask=[-.5,.5].map(x=>oval([x,-.095],.41,.295)).join(' ')
 const [mx,ym]=local(mouth),[xn,yn]=local(nose)
 const neck=[point(-.48,cy)[0],point(.48,cy)[0],Math.min(image.height,point(0,cy+.56)[1])]
 // Estimate the exposed ear by searching the skin just past the temple.
 // Follow the outside locks down until they become transparent or change
 // pigment. A detached hat or collar needs a reviewed path.
 function sideTrace(sign,half){
   const sample=(x,y)=>{
     const [a,b]=point(x*sign,y),i=(Math.floor(b)*image.width+Math.floor(a))*4
     if(a<0||b<0||a>=image.width||b>=image.height||image.data[i+3]<64)return null
     const [r,g,bv]=[image.data[i],image.data[i+1],image.data[i+2]]
     return [r-g,g-bv,(r+g+bv)/3]
   }
   const hair=[]
   for(let v=-1.24;v<-.28;v+=.08)for(let u=.95;u<1.53;u+=.08){
     const c=sample(u,v)
     if(c)hair.push(c)
   }
   const median=j=>hair.map(c=>c[j]).sort((a,b)=>a-b)[Math.floor(hair.length/2)]
   const base=[median(0),median(1),median(2)]
   const hairlike=c=>c&&hair.length>6&&Math.hypot(c[0]-base[0],c[1]-base[1],(c[2]-base[2])*.44)<40
   const ear=peak(.86,1.14,.02,r=>{
      let sc=0
      for(let y=.12;y<=.47;y+=.06)sc+=.12*at(r*sign,y,1)+.07*(1-at(sign*(r+.18),y,3))
      return sc-1.25*Math.abs(r-1.015)
   })
   const inner=[],outside=[]
   let missing=0
   for(let y=.01;y<Math.min(cy+.5,1.78);y+=.04){
     const xs=[]
     for(let r=y<.58?ear+.12:.81;r<=2.4;r+=.04)if(hairlike(sample(r,y)))xs.push(r)
     if(xs.length<3){if(++missing>2)break;continue}
     missing=0
     inner.push(point(sign*(xs[0]-.02),y))
     outside.unshift(point(sign*(xs.at(-1)+.24),y))
   }
   return {ear:oval([sign*ear,.29],.17,.29),locks:inner.length>=4?poly([...inner,...outside]):null}
 }
 const L=sideTrace(-1,left),R=sideTrace(1,right)
 const masks={face:poly(outline),leftEar:L.ear,rightEar:R.ear,leftLocks:L.locks,rightLocks:R.locks,eyes:eyemask,
  nose:oval([xn,yn-.07],.18,Math.min(.235,my-yn+.045)),mouth:oval([mx,ym],.404,.117),
  hair:poly([...hairline,point(right,.025),point(1.34,.1),point(2.4,.025),point(2.46,-1.24),point(1.9,-3.18),point(-1.9,-3.18),point(-2.46,-1.24),point(-2.4,.025),point(-1.34,.1),point(-left,.025)])}
 return {origin:[0,0],eyes:found.eyes,nose,mouth,chin,neck,temples:[point(-left,0)[0],point(right,0)[0]],
  masks,signal:{score:found.score,margin:found.margin,white:found.white},...manual,
  ...(manual?.masks?{masks:{...masks,...manual.masks}}:{})}
}
module.exports={frame,round,analyze,clamp,poly}
