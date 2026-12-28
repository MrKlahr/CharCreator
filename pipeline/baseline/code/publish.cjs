const fs=require('fs'),read=p=>fs.readFileSync(p,'utf8'),js=p=>JSON.parse(read(p))
const lib=js('atlas.json'),report=js('report.json'),shape=js('comparison.json'),notes=read('review/notes.txt').trim().split(/\r?\n/)
const names=['Promising','Needs work','Rebuild','Held']
if(notes.length!==50||lib.length!==50)throw Error('Missing notes')
const csv=[['Key','Character','Source group','Route','Review','Compared to Trial 14 fit','Passed of ten','Visual note','Automatic flags','Previous centre offset (px)','New centre offset (px)','Previous shoulder span (px)','New shoulder span (px)','Previous estimated face width (px)','New estimated face width (px)']]
for(const [i,a] of lib.entries()){
 const t=report.items.find(v=>v.key===a.key),z=shape.find(v=>v.key===a.key)
 const row=notes[i].match(/^(\d\d) ([0123]) ([+=~-]) (.+)$/)
 if(!row||(!t)!==(a.route==='hold')||row[1]!==a.key||!!t!==!!z)throw Error('Wrong order '+a.key)
 const rating=+row[2],change={'+':'Better','=':'Similar','-':'Worse','~':'Held'}[row[3]]
 if(!names[rating]||(rating===3)!==(a.route==='hold')||(change==='Held')!==(rating===3))throw Error(a.key)
 const note=row[4]
 Object.assign(a,{rating,change,note,ok:t?.ok??null})
 csv.push([a.key,a.name,a.group,a.route,names[rating],change,a.ok??'',note,a.flags.join(' | '),...['centre','frame','face'].flatMap(x=>[z?.before[x]??'',z?.after[x]??''])])
}
const totals=names.map((v,i)=>lib.filter(a=>a.rating===i).length),delta=['Better','Similar','Worse'].map(t=>lib.filter(a=>a.change===t).length)
const facts={totals,delta,latest:report.stats}
const summary='On 50 new entries, '+totals[0]+' look promising, '+totals[1]+' need work, '+totals[2]+' need rebuilding and '+totals[3]+' were held. Compared with the Trial 14 fit on these sources, '+delta[0]+' look better, '+delta[1]+' similar and '+delta[2]+' worse.'
fs.writeFileSync('review/summary.json',JSON.stringify(facts,null,2))
fs.writeFileSync('review/audit.csv','\ufeff'+csv.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
const wrap=(f,name)=>'(()=>{\n'+read('prior/'+f+'.cjs').replace("require('./volume.cjs')","Volume")+'\nreturn '+name+'\n})()'
const engine=read('engine/fit.cjs')+'\n'+read('engine/volume.cjs')+'\nconst oldRig='+wrap('rig','Rig')+';\nconst oldStudio='+wrap('render','Studio')+';\n'+read('engine/rig.cjs')+'\n'+read('engine/render.cjs').replace("require('./volume.cjs')","Volume")
const pack='const library='+JSON.stringify(lib).replace(/</g,'\\u003c')+';\nconst reviewSummary='+JSON.stringify(summary)
fs.writeFileSync('Formwright-Trial-15.html',read('code/reader.html').replace('/*ENGINE*/',()=>engine).replace('/*DATA*/',()=>pack).replace('/*READER*/',()=>read('code/reader.js')))
console.log(summary)

