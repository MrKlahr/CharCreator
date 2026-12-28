const fs=require('fs')
const faces=require('../source/output/detections.json'),fits=require('../source/fits.json'),metric=require('../metrics.json')
// Use aspect and proportion evidence. Do not infer the age of a person from pixels.
function route(r,m){
 const {key:k,ref:g,base:b}=r,boxes=faces[k].heads.filter(v=>v[4]>.52)
 const {w,h}=require('../source/output/'+k+'/registration.json')
 const reasons=[],checks=[],ratio=g.px/Math.max(1,g.shoulders)
 if(boxes.length>1)reasons.push('Multiple subjects')
 else if(m.feet>2)reasons.push('More than two feet')
 else if(!boxes.length&&!g.reliable&&!g.eyes)reasons.push('No single face or head')
 else if(m.side>34&&m.shift>32)reasons.push('Asymmetric lower silhouette or tail')
 else if(!boxes.length&&!g.eyes&&g.cy>h*.49)reasons.push('Ambiguous head and torso boundary')
 else if(!g.reliable&&!g.eyes&&g.cy<h*.15)reasons.push('Headwear obscures the face')
 const compact=ratio>.65&&g.px/w>.35||b.h<620&&g.cy/h>.4&&g.px/w>.235
 const broad=!!r.bridge
 if(!g.eyes)checks.push('Weak landmarks')
 if(!g.reliable)checks.push('Uncertain face region')
 const reanchor=m.cap.y>=0&&m.cap.width>10&&(Math.abs(m.cap.x-b.x)>.04*b.w||Math.abs(m.cap.y-b.y)>b.h*.025)
 if(reanchor)checks.push('Neck anchor recomputed')
 if(b.cut)checks.push('Check touching figures')
 if(compact)checks.push('Compact proportions')
 return {key:k,route:reasons.length?'hold':compact?'compact':broad?'broad':'standard',reasons,checks,reanchor,cap:m.cap}
}
const result=fits.map((r,i)=>route(r,metric[i]))
fs.writeFileSync('routes.json',JSON.stringify(result,null,2))
for(let a of result)if(a.route!=='standard'||a.reanchor)console.log(a.key,a.route,a.reasons.join(', '),a.reanchor)

