const fs=require('fs'),{checkCut,outcome}=require('./decision.cjs')
const sample=require('../source/sample.json'),plans=require('../plans.json'),report=require('../report.json').items
const evidence=require('../evidence.json'),regions=require('../regions.json')
const results=sample.map(({key,name})=>{
 const plan=plans.find(p=>p.key===key),checks=report.find(p=>p.key===key)?.ok??null
 if(plan.hold!==(checks===null))throw Error('Missing mechanical checks')
 const cut=checkCut(evidence[key],regions[key]),action=outcome(plan,cut,checks)
 const notes=[...cut.block,...cut.review]
 if(checks!==null&&checks<10)notes.unshift('One or more geometry checks failed.')
 if(action==='Review'&&!notes.length)notes.push(plan.adjustment==='Compact fit'?'Check the shorter torso and legs against the source.':'Check the revised head size against the source.')
 return {key,name,plan,checks,cut,action,notes}
})
fs.mkdirSync('review',{recursive:true})
fs.writeFileSync('review/results.json',JSON.stringify(results,null,2))
const countBy=fn=>results.reduce((a,t)=>{const k=fn(t);a[k]=(a[k]||0)+1;return a},{})
const counts={action:countBy(t=>t.action),body:countBy(t=>t.plan.kind),cut:countBy(t=>t.cut.verdict),adjustment:countBy(t=>t.plan.adjustment)}
fs.writeFileSync('review/totals.json',JSON.stringify(counts,null,2))
console.log(counts)
let table=[['No.','Source','Body route','Fit','Cut check','Recommendation','Geometry passes of 10','Body reason','Cut and fit notes']]
for(const t of results)table.push([t.key,t.name,t.plan.kind,t.plan.adjustment,t.cut.verdict,t.action,t.checks??'',t.plan.why,t.notes.join(' ')])
fs.writeFileSync('review/results.csv','\ufeff'+table.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
