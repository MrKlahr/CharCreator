const fs=require('fs'),crypto=require('crypto')
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const prior=new Set()
for(let d of ['../v9/neutrals','../v13/batch/inputs','../v2/inputs','../v4/unseen/inputs','../baseline/inputs','../v2/neutrals','../v4/unseen/neutrals','../baseline/neutrals']){
 if(!fs.existsSync(d))continue
 for(let f of fs.readdirSync(d).filter(t=>t.endsWith('.png')))prior.add(sha(d+'/'+f))
}
const sample=require('../source/sample.json'),ids=sample.map(v=>sha('source/inputs/'+v.key+'.png'))
console.log(prior.size,new Set(ids).size,'common',ids.filter(t=>prior.has(t)).length)
fs.writeFileSync('earlier-hashes.json',JSON.stringify([...prior].sort()))
