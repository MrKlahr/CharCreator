'use strict'
const valid=d=>typeof d==='string' && /^[a-f0-9]{64}$/.test(d)
function cohorts({original,fresh},archives){
  if(original.length!==50||fresh.length!==50||Object.keys(archives).length!==50)
    throw Error('Expected two complete groups')
  const names=new Set(),art=new Set(),zips=new Set()
  for(let i=0;i<50;i++){
    const key=String(i+1).padStart(2,'0'),o=original[i],n=fresh[i]
    if(o.key!==key || n.key!==key || n.group!==(i%2?'Characters':'NPCs') ||
      !valid(o.sha256)||!valid(archives[key])||!Number.isSafeInteger(n.bytes)||n.bytes<1||
      n.file!==n.name+'.zip'||/[\\/]/.test(n.file))throw Error('Invalid manifest at '+key)
    for(const entry of [o,n])names.add(entry.name.toLowerCase().trim().normalize('NFC'))
    art.add(o.sha256);zips.add(archives[key])
  }
  if(names.size!==100||art.size!==50||zips.size!==50)throw Error('Duplicate identity')
}
function decision(previous,changes,passes){
  if(!['Body held','Cut held','Review','No flag'].includes(previous))throw Error('Missing previous disposition')
  if(previous==='Body held')return previous
  if(previous==='Cut held'||changes.held||changes.protectedLoss||passes!==10)return 'Cut held'
  if(previous==='Review'||changes.review||changes.removed||changes.restored||changes.estimated)return 'Review'
  return 'No flag'
}
module.exports={cohorts,decision}
