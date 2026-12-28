// Body units run from the neck anchor (0) to the ground (1000).
// The head is a rigid, isotropically scaled group. Clothing never chooses these dimensions.
const Rig=(()=>{
 const W=864,H=1280,G=1248,A=688,B=1080,C=344
 const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v)),mix=(x,y,k)=>x+(y-x)*k
 function smooth(x,a,b){let v=clamp((x-a)/(b-a));return v*v*(3-2*v)}
 function curve(axes,vals,x){
  let j=0;while(j<axes.length-2&&axes[j+1]<x)j++
  const k=clamp((x-axes[j])/(axes[j+1]-axes[j]))
  return mix(vals[j],vals[j+1],k*(.65+k*(1.05-.70*k)))
 }
 function model(fit,r,opt={}){
   if(r.kind!=='trial'||!Number.isFinite(r.top))throw Error('Missing trial metadata')
   const plan=fit.plan(r,opt),pose=fit.headPose(r,opt,plan),g=r.ref,units=(G-r.pins.neck)/1000
   const frame=2*r.profile[2][2],wide=smooth(frame,245,342),refWidth=g.shoulders*r.jaw/g.px
   const evidence=g.reliable?g.eyes?1:.5:0
   // Clothing and hair may extend much farther than either shoulder.
   const ratio=refWidth/frame
   const confidence=evidence*(1-smooth(ratio,1.26,1.68))*smooth(ratio,.6,.87)
   const shoulder=1+clamp((ratio-1)*.52,-.04,.105)*confidence+.03*wide
   const predicted=clamp(frame*shoulder/(r.jaw*3.30),.945,1.06)
   const eyeScale=g.eyes?clamp(60/r.eyeChin,.92,1.06):1
   const head=clamp(mix(predicted,eyeScale,.50)+.04*(1-smooth(r.jaw,64,78)),.935,1.065)
   const neck0=1000*r.source.nw/(r.source.h-r.source.y)
   const heavy=smooth(r.profile[4][1]/frame,.265,.368)*smooth(frame,253,340)
   const neckRef=g.nw*r.jaw/g.px,neckGoal=mix(r.jaw*(.539+.138*wide+.144*heavy),neckRef,neckRef&&g.eyes?.29:0)
   // Use a robust neck span at several heights. Ignore the width of the flat cap.
   const root=r.throat||neck0
   const goal=clamp(mix(r.jaw*(.56+.145*wide+.12*heavy),neckRef,neckRef&&g.reliable?.54:0),.43*r.jaw,.96*r.jaw)
   const neck=r.bridge?clamp(neckGoal/neck0,.89,1.32):clamp(goal/root,.76,1.27)
   const trunkBias=g.reliable?clamp((g.torso/(g.shoulders||1)-.68)*.17,-.034,.052):0
   const drift=1-.28*wide
   const stance=(opt.stance===false?0:(r.lean>0?1:-1)*(.82+.22*smooth(Math.abs(r.lean),.025,.34))*(1-.16*wide))
   const upper=1+trunkBias+clamp((r.profile[4][1]/r.profile[2][2]-.57)*.13,-.02,.04)
   const anchors=[0,68,142,208,296,386,463,538,700,822,925,1000]
   const width=[neck,shoulder,shoulder,1.024+(shoulder-1)*.65,upper-.016,1.023,1.037,1.019,1.006,1,1,1]
   const torso=[-3,-8,-7,3,20,35,42,38,21,10,3,1].map((z,i)=>i>1?z*drift:z)
   const length=[0,73,144,210,293,384,460,536,704,826,925,1000]
   const b=r.balance,dst=plan.dst,src=plan.src,axis=src.map(v=>(v-src[0])/units)
   const cols=[0,75,175,300,459,706,930,1000]
   const rows=[]
   if(b){
     const old=dst.slice()
     const len=b.compact?[.91,.95,.94,.86,.734,.71,.89]:[1,1,1,1,.95,.94,1]
     for(let i=6;i>=0;i--){
       const gain=b.compact?(len[i]+(1-b.extra)*.05)*(1-(b.squat||0)*(i===0?.34:i===6?.45:1)):1-(i===4||i===5?.158:i===0?.025:.075)*b.heavy
       dst[i]=Math.round(dst[i+1]-(old[i+1]-old[i])*gain)
     }
     pose.y+=dst[0]-old[0]
   }
   for(let y=0;y<H;y++){
     let j=0;while(j<dst.length-2&&y>dst[j+1])j++
     let t=(y-dst[j])/(dst[j+1]-dst[j])
     const z=t<0?(y-dst[0])/units:mix(axis[j],axis[j+1],t)
     const v=z<0?z:z+curve(length,[0,-5,-2,-2,3,2,3,2,-4,-4,0,0],z),p=curve(anchors,width,v)
     const neckFade=1-smooth(v,6,71)
     const sizes=b?curve(cols,b.width,v)+b.neckDelta*neckFade:1
     const trunk=curve(cols,plan.factors,v)*p*sizes
     const elbow=mix(plan.factors[1],plan.factors[4],clamp((v-90)/365))
     const limb=b?elbow*(1+b.arm*(1-.37*smooth(v,169,510))+(b.compact?.047:0)):elbow
     const arm=mix(trunk,limb,smooth(v,120,255)*(1-smooth(v,418,542)))
     const neutral=b?.025+.51*smooth(v,120,400):1,centre=b?curve(b.bands,b.axis,v)*(1-smooth(v,166,520))*trunk:0
     const cx=432-centre*units+neutral*stance*curve(anchors,torso,v)*units,tilt=stance*(b?.035:1)*curve(anchors,[0,.068,.084,.049,-.018,-.063,-.070,-.042,.009,0,0,0],v)
     // Elbows part slightly from the trunk. Keep the weight-bearing foot under the hip.
     const relax=stance*curve(anchors,[0,0,1,6,16,19,18,14,0,0,0,0],v)*drift
     const bend=stance*curve(anchors,[0,0,0,0,0,0,0,0,4,9,17,20],v)
     const open=Math.abs(stance)*curve(anchors,[0,0,1,3,6,6,6,4,0,0,2,2],v)
     const mult=smooth(v,60,150)*(1-smooth(v,430,530))
     const neckBlend=1-smooth(v,16,88)
     rows.push({cx,v,trunk,arm,tilt,relax:relax*(b?.58:1),bend,open,mult,neckBlend})
   }
   const shift=b?-b.correction*units:-stance*3*units
   let size=Math.min(pose.scale*head,(pose.y-13)/Math.max(1,pose.neck-r.headTop))
   const seat=clamp(4+wide*3+9*heavy+(!g.nw&&g.eyes?4:0),4,15)
   let py=pose.y+units*(seat+(r.bridge?0:clamp(((r.gorge||62)-62)*.40,-6,9)))
   if(b){
      py+=b.move*units
      size=Math.min(size*b.faceGain,(py-14)/Math.max(1,pose.neck-r.headTop))
   }
   const x0=432+shift
   const crown=py-size*(pose.neck-r.headTop)
   const bridge=r.bridge&&!opt.prior?{diameter:r.bridge.width*size,chin:py+(r.bridge.chin-pose.neck)*size,ratio:r.bridge.ratio,radius:r.bridge.radius,radii:r.bridge.radii,outline:r.bridge.outline}:null
   return {balance:b,bridge,plan,span:goal,drift,pose:{...pose,y:py,scale:size,cuts:bridge?undefined:pose.cuts},crown,rows,shift,x0,units,frame,referenceWidth:refWidth,confidence,neck,shoulder,head,stance,forearm:clamp(r.profile[4][2]*.585,60,128)}
 }
 function project(m,grid,make,withClass=false){
   const c=make(W,H),g=c.getContext('2d',{willReadFrequently:true}),img=g.createImageData(W,H),b=img.data,a=grid.data
   let minStep=10;const mask=withClass?new Uint8Array(W*H):null
   for(let y=0;y<G;y++){
     let {cx,v,trunk,arm,tilt,relax,bend,open,mult,neckBlend}=m.rows[y]
     if(v< -81)continue
     let prev=-1e6;const low=smooth(v,502,622),unit=m.units,mid=m.forearm
     // The face is untouched. Bring the neckline of the body to the measured
     // cheek edges, reducing the added width smoothly down the shoulders.
     let expand=0,target=0
     if(m.bridge){
       const {diameter,chin,ratio,radius}=m.bridge,depth=(y-chin)/diameter
       const preference=1+.63*m.plan.spread*smooth(depth,.0,.32)
       const jaw=curve(m.bridge.outline.map((_,i)=>-.40+i*.04),m.bridge.outline,depth)
       const contact=smooth(depth,-.16,.22)
       const goal=mix(jaw*.973,ratio*.523,contact)
       target=diameter*goal/unit*preference
       const seat=smooth(depth,-.42,-.19)*(1-smooth(depth,.025,.53))
       cx=mix(cx,m.x0,seat);tilt*=1-.88*seat
       const old=Math.max(radius,curve(m.bridge.radii.map((_,i)=>i*4),m.bridge.radii,v))*trunk
       const relief=1-smooth(ratio,1.29,1.65)
       const strength=smooth(depth,-.42,-.18)*(1-smooth(depth,.1+.35*relief,m.balance?.80:1.06))
       expand=clamp(target-old,-.14*target,target*.66)*strength
     }
     for(let x=Math.max(0,Math.floor(cx-400));x<Math.min(W,Math.ceil(cx+400));x++){
       let d=(x+.5-cx)/unit,h=Math.abs(d),side=Math.sign(d)
       if(expand){
         const t=side*expand*(h<target?h/target:1-smooth(h,target,target+137))
         d-=t;h=Math.abs(d)
       }
       const distal=mult*smooth(h,mid-45,mid+66)
       const leg=smooth(h,0,60),edge=mix(distal,leg,low)
       const spread=m.bridge?1:1+neckBlend*(m.plan.spread||0)*(1-smooth(h,38,78))
       // Shoulder slope eases into a relaxed elbow. A planted leg stays under
       // the hip while the other knee unlocks. Motion vanishes at the sole.
       const flex=m.stance*m.drift*(m.balance?.60:1)
       const bendKnee=flex*leg*(1-smooth(Math.abs(v-704),0,180))
       const fore=distal*(1-smooth(Math.abs(v-327),0,140))
       const ledge=1-smooth(Math.abs(v-85),8,88)
       const slope=ledge*smooth(h,33,133)*(1-smooth(h,182,300))
       const shoulderRoll=ledge*smooth(h,22,80)*(1-smooth(h,65,136))
       const scale=mix(trunk,arm,distal)*spread
       let px=C+(d+relax*distal+bend-side*open*edge+7*bendKnee-fore*(5*side+5*flex))/scale-.5
       const lift=m.balance?(m.balance.broad*9*smooth(h,35,135)*(1-smooth(v,90,361))+m.balance.extra*9*distal*smooth(v,170,490)):0
       let py=80+v+lift-tilt*clamp(d,-180,180)+side*distal*m.stance*(m.balance?4:10)-6*slope+2.7*shoulderRoll+Math.max(0,-side*m.stance)*leg*low*11*smooth(v,514,699)*(1-smooth(v,717,922))
       if(withClass){minStep=Math.min(minStep,px-prev);prev=px}
       if(px<0||px>A-1||py<0||py>=B)continue
       const x0=px|0,y0=py|0,u=px-x0,t=py-y0,q=(y0*A+x0)*4
       const k=q+(x0<A-1?4:0),s=q+(y0<B-1?4*A:0),r=s+k-q
       const tl=(1-u)*(1-t)*a[q+3],tr=u*(1-t)*a[k+3],bl=(1-u)*t*a[s+3],br=u*t*a[r+3],sum=tl+tr+bl+br
       if(sum<1)continue
       const p=y*W+x,j=p*4
       b[j+3]=sum
       for(let ch=0;ch<3;ch++)b[j+ch]=(a[q+ch]*tl+a[k+ch]*tr+a[s+ch]*bl+a[r+ch]*br)/sum
       if(mask&&grid.labels)mask[p]=grid.labels[(tl>=Math.max(tr,bl,br)?q:tr>=Math.max(bl,br)?k:bl>=br?s:r)/4]
     }
   }
   g.putImageData(img,0,0)
   return {canvas:c,data:b,labels:mask,minStep}
 }
 function headLayer(fit,m,art,make){
  const c=make(W,H),g=c.getContext('2d',{willReadFrequently:true})
  g.save();g.translate(m.shift,0);g.imageSmoothingQuality='high';fit.paintHead(g,art,m.pose);g.restore()
  return c
 }
 return {model,project,headLayer,smooth,clamp,mix,W,H,G,A,B,C}
})()
if(typeof module!=='undefined')module.exports=Rig


