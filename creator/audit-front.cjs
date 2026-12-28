// Regenerate the review for each replacement from the exact layers used by the editor.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const sharp=require('sharp')
const {run,hash,proposal}=require('./tools/portrait-cutter/cut.cjs')
const {report}=require('./tools/portrait-cutter/lib/report.cjs')
const {decode}=require('./tools/portrait-cutter/lib/input.cjs')
const assert=require('node:assert/strict')
;(async()=>{
 const {front}=await import('./dist/front.mjs')
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'fw-inspect-'))
 try{
 const input=path.join(root,'input'),profiles=path.join(root,'profiles'),out=path.join(root,'out')
 fs.mkdirSync(input);fs.mkdirSync(profiles)
 for(const [key,t] of Object.entries(front)){
   const name=key[0].toUpperCase()+key.slice(1)
   const raw=fs.readFileSync('tools/portrait-cutter/front/'+name+'.webp')
   const expected={
     nami:'39f96e585626d337e8a2f35470e4c60ea56e59eb176dfb9beaaa595de696c4cd',
     zoro:'b0ceffa808a0dad57140fb7611ff3a2320dfff006e2a2fa5cd016012472d914a'
   }
   assert.equal(hash(raw),expected[key],'New artwork needs new outlines')
   const source=await decode(raw),{width,height}=source
   const {eyes,nose,mouth,neck,temples,browSeam}=t
   const ref={name,hash:hash(raw),width,height,origin:[0,0],eyes,nose,mouth,chin:[t.chinX,t.chin],neck,temples,
     masks:{face:t.bounds,hair:t.fringe+' '+t.hairEnds,leftEar:t.ears[0][0],rightEar:t.ears[1][0],eyes:t.eyeShape,nose:t.noseMask,mouth:t.mouthMask,jewelry:t.jewel},browSeam}
   let packed=raw
   if(key==='zoro'){
      // Brighten shaded neck skin only. Keep the existing jaw ink.
      const fit=proposal(source,{...ref,adjust:{shadowTarget:17}}).candidate.image
      packed=await sharp(fit.data,{raw:{width,height,channels:4}}).webp({lossless:true,effort:5}).toBuffer()
   }
   ref.hash=hash(packed)
   fs.writeFileSync(path.join(input,name+'.webp'),packed)
   fs.writeFileSync(path.join(profiles,key+'.json'),JSON.stringify(ref,null,2))
 }
 const results=await run(input,out,['--profiles='+profiles])
 const dest='dist/inspection'
 const rows=JSON.parse(fs.readFileSync(path.join(dest,'index.json')))
 for(const row of results){
   assert.equal(row.mismatch,0)
   const i=rows.findIndex(x=>x.name===row.name)
   assert.ok(i>=0)
   const tmp=path.join(out,row.key)
   row.key=rows[i].key
   row.redraw=true
   console.log(row.name,row.stats)
   assert.ok(Math.max(...['noseOffset','mouthOffset','chinOffset'].map(k=>Math.abs(row.stats[k])))<2)
   assert.ok(row.stats.shadowDrop<24)
   // The top sample crosses the bangs. Test the exposed lower cheeks and
   // jaw against each other, and the ear roots against the eye midpoint.
   assert.ok(row.stats.rows.filter(r=>r.atPct>=40).every(r=>r.left!=null&&r.right!=null&&Math.abs(r.left-r.right)<=6))
   const t=front[row.name.toLowerCase()]
   const [[,lx,ly],[,rx,ry]]=t.ears
   assert.ok(Math.abs((rx+lx)/2-t.center[0])<2 && Math.abs(ly-ry)<2)
   assert.ok(row.auto&&row.auto.disagreement<7,'Check both pupils')
   fs.copyFileSync(path.join(input,row.name+'.webp'),'dist/art/neutral-'+row.name.toLowerCase()+'.webp')
   rows[i]=row
   fs.writeFileSync(path.join(tmp,'analysis.json'),JSON.stringify(row,null,2)+'\n')
   const folder=path.join(dest,row.key)
   if(!/^00[46]-(Nami|Zoro)$/.test(row.key))throw Error('Unexpected image name')
   for(const stale of ['candidate.png','candidate-landmarks.json','proposed.png','aligned.png']){
      const file=path.join(folder,stale)
      if(fs.existsSync(file))fs.unlinkSync(file)
   }
   fs.cpSync(tmp,folder,{recursive:true})
 }
 report(rows,dest)
 }finally{fs.rmSync(root,{recursive:true,force:true})}
})()
