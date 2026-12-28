const fs=require('node:fs'),path=require('node:path')
function report(rows,dest){
 fs.writeFileSync(path.join(dest,'index.json'),JSON.stringify(rows,null,2))
 const cols=['name','mode','status','key','eyeSpan','roll','noseOffset','mouthOffset','chinOffset','chinHeight','neckWidth','cheek','underChin','shadowDrop','mismatch','flags']
 const quote=v=>{let s=String(v??'');if(typeof v!=='number'&&/^[=+@\-\s]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
 fs.writeFileSync(path.join(dest,'summary.csv'),[cols.join(','),...rows.map(r=>cols.map(k=>quote(r[k]??r.stats?.[k])).join(','))].join('\r\n')+'\r\n')
 const html=fs.readFileSync(path.join(__dirname,'review.html'),'utf8')
 fs.writeFileSync(path.join(dest,'review.html'),html.replace('/*ROWS*/',()=>JSON.stringify(rows).replaceAll('<','\\u003c')))
}
module.exports={report}
