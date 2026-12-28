const fs=require('fs'),plan=require('../routes.json')
for(let r of plan){
 const j='logs/reject'+r.key+'.json'
 if(r.route!=='hold'&&fs.existsSync(j)){
   r.route='hold';r.reasons.push(JSON.parse(fs.readFileSync(j)).reason)
 }
}
fs.writeFileSync('routes.json',JSON.stringify(plan,null,2))
