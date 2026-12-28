const assert=require('node:assert/strict'),fs=require('fs'),crypto=require('crypto')
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const file=f=>assert(fs.statSync(f).size>0,'Missing '+f)
const sample=require('../source/sample.json'),det=require('../source/output/detections.json'),earlier=new Set(require('../earlier-hashes.json'))
const plan=require('../routes.json'),fits=require('../balanced.json'),report=require('../report.json'),shape=require('../comparison.json')
const ratings=require('../review/summary.json'),old=require('../source/fits.json').map(t=>t.key)
const ord=a=>a.map(v=>v.key),ok=plan.filter(v=>v.route!=='hold')
assert.equal(sample.length,50);assert.equal(new Set(ord(sample)).size,sample.length)
for(const group of ['NPCs.zip','Characters.zip'])assert.equal(sample.filter(t=>t.group===group).length,25)
assert.deepEqual(old,ord(sample));assert.deepEqual(ord(plan),ord(sample))
for(const items of [fits,report.items,shape])assert.deepEqual(ord(items),ord(ok))
const hashes=new Set()
for(const [i,{key:k,name}] of sample.entries()){
 const hash=sha('source/inputs/'+k+'.png')
 assert.equal(hash,det[k].input_sha256,'Source changed '+k)
 assert(!earlier.has(hash),'Repeated source')
 hashes.add(hash)
 for(const path of ['source/output/'+k+'/labels.png','output/'+k+'/labels.png','source/layers/'+k+'/reference.webp'])file(path)
 if(plan[i].route==='hold'){assert(plan[i].reasons.length);assert(!fs.existsSync('renders/'+k+'-after.webp'));continue}
 let fit=fits.find(f=>f.key===k)
 assert.equal(fit.name,name);assert.equal(fit.route,plan[i].route)
 for(const path of ['layers/'+k+'/front.webp','layers/'+k+'/back.webp','layers/'+k+'/study.png','renders/'+k+'-after.webp','old/'+k+'.webp','cuts/'+k+'/data.json'])file(path)
}
assert.equal(hashes.size,50)
const checks=fs.readFileSync('checks.csv','utf8').trim().split(/\r?\n/),cols=checks.shift().split(',')
const counts=new Map(),unique=new Set(),passed=new Map()
for(const row of checks){
 const val=JSON.parse('['+row+']'),r=Object.fromEntries(cols.map((n,j)=>[n,val[j]]))
 assert.equal(r.pass,!!(r.join&&r.plant&&r.frame&&r.minStep>0&&(!r.jawTest||r.gaps===0)))
 unique.add([r.key,r.build,r.short,r.neck,r.neckWidth].join('/'))
 counts.set(r.key,(counts.get(r.key)||0)+1)
 passed.set(r.key,(passed.get(r.key)||0)+Number(r.pass))
}
for(const {key:k} of ok){assert.equal(counts.get(k),10);assert.equal(passed.get(k),report.items.find(v=>v.key===k).ok)}
assert.equal(checks.length,ok.length*10);assert.equal(unique.size,checks.length)
assert.equal(report.stats.overall.pass,[...passed.values()].reduce((s,t)=>s+t,0))
assert.deepEqual(ratings.latest,report.stats)
assert.equal(ratings.totals.reduce((x,y)=>x+y),50);assert.equal(ratings.totals[3],50-ok.length)
for(const fn of ['locked','materials','plates']){
 for(const line of fs.readFileSync('gate/'+fn+'.sha256','utf8').trim().split('\n')){
  const [before,path]=line.split('  ');assert.equal(sha(path),before,'Frozen input changed '+path)
 }
}
console.log(hashes.size,'new portraits,',earlier.size,'earlier portraits checked,',ok.length,'fitted,',50-ok.length,'held,',unique.size,'variants,',report.stats.overall.pass,'passes')

