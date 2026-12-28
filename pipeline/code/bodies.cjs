const fs=require('fs'),{body,adjust}=require('./plan.cjs'),proposal=require('./fit.cjs')
const evidence=require('../evidence.json'),r=require('../baseline/balanced.json'),shape=require('../baseline/comparison.json'),plans=[],fits=[]
for(const {key:k} of require('../source/sample.json')){
 const det=require('../detections/'+k+'-body.json'),m=evidence[k].meta
 if(det.sha256!==m.sha)throw Error('Source mismatch '+k)
 const original=r.find(t=>t.key===k),y=body(m,det,original),p=adjust(original,y,shape.find(t=>t.key===k)?.after,m,proposal)
 plans.push({key:k,...y,adjustment:p.adjustment||'Held'})
 if(p.fit)fits.push(p.fit)
 if(y.hold||p.adjustment!=='Retained')console.log(k,y.kind,y.subject,p.adjustment||'hold')
}
fs.writeFileSync('plans.json',JSON.stringify(plans,null,2))
fs.writeFileSync('balanced.json',JSON.stringify(fits,null,2))
