'use strict'
// No reads from the editor, no uploads and no calls to the models.
const roster=require('./cohorts.json'),archive=require('./archives.json')
const {cohorts}=require('./policy.cjs')
const assert=(ok,why)=>{if(!ok)throw Error(why)}
function originalEvidence({sample,records,parts,bodies}){
  cohorts(roster,archive)
  assert(sample.length===50 && Object.keys(records).length===50,'Incomplete original set')
  let measured=0
  for(const [i,t] of roster.original.entries()){
    const k=t.key,p=sample[i],row=records[k]
    assert(p.key===k && p.name===t.name && row.meta.sha===t.sha256 &&
      bodies[k].sha256===t.sha256 && parts[k].sha256===t.sha256,'Evidence mismatch '+k)
    if(row.cut)measured++
  }
  return {original:50,detectorFiles:100,archivedCutRecords:measured}
}
function checkZips(rows){
  cohorts(roster,archive)
  assert(rows.length===50,'Incomplete fresh group')
  for(const [i,t] of roster.fresh.entries()){
    const r=rows[i]
    assert(r.key===t.key && r.group===t.group && r.file===t.file &&
           r.bytes===t.bytes && r.archiveSha256===archive[t.key],'Unexpected fresh ZIP '+t.key)
  }
  return {fresh:50,distinctZips:new Set(rows.map(r=>r.archiveSha256)).size}
}
function verifyInput(group,{sample,records,parts,bodies,hashes,prior,fits}){
  assert(group==='original'||group==='fresh','Unknown group')
  cohorts(roster,archive)
  const expected=roster[group],seen=new Set(roster.original.map(t=>t.sha256))
  assert(sample.length===50 && prior.length===50 && Object.keys(records).length===50,'Missing evidence')
  assert(new Set(fits.map(t=>t.key)).size===fits.length,'Duplicate fit')
  assert(fits.every(t=>expected.some(p=>p.key===t.key && t.name===p.name)),'Unexpected fit')
  let n=0
  for(const [i,t] of expected.entries()){
    const k=t.key,p=sample[i],m=records[k]?.meta,d=hashes[k],v=prior[i]
    assert(p.key===k && p.name===t.name && v.key===k && v.name===t.name,'Roster mismatch '+k)
    assert(/^[a-f0-9]{64}$/.test(d) && m?.sha===d && parts[k]?.sha256===d &&
      bodies[k]?.sha256===d,'Stale model evidence '+k)
    if(group==='original')assert(t.sha256===d,'Original input mismatch '+k)
    else {assert(!seen.has(d),'Duplicate neutral '+k);seen.add(d)}
    assert(['Body held','Cut held','Review','No flag'].includes(v.action),'Unknown decision '+k)
    const r=fits.find(f=>f.key===k)
    assert(Boolean(r)===(v.action!=='Body held'),'Hold and fit disagree '+k)
    if(!r)continue
    assert(records[k].cut && Number.isFinite(r.mat?.scale) && r.mat.scale>0 &&
      [r.mat.x,r.mat.y,r.mat.seat].every(Number.isFinite),'Missing transform '+k)
    n++
  }
  return {group,identities:50,fitted:n}
}
function verifyArchiveFolder(root){
  const paths=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto')
  return checkZips(roster.fresh.map(t=>{
    const file=paths.join(root,t.group,t.file),bytes=fs.statSync(file).size
    assert(bytes===t.bytes,'Wrong archive size '+t.key)
    const archiveSha256=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
    return {...t,bytes,archiveSha256}
  }))
}
module.exports={originalEvidence,checkZips,verifyInput,verifyArchiveFolder}
if(require.main===module){
  const rows=tag=>Object.fromEntries(roster.original.map(({key:k})=>
    [k,require('../pipeline/detections/'+k+'-'+tag+'.json')]))
  console.log(originalEvidence({sample:require('../pipeline/baseline/source/sample.json'),
    records:require('../pipeline/evidence.json'),parts:rows('parts'),bodies:rows('body')}))
  const root=process.argv[2]
  if(root)console.log(verifyArchiveFolder(root))
  console.log('Identity checks only. No Trial 19 images scored.')
}
