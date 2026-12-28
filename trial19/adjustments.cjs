'use strict'

// Keep the saved format independent of display resolution. Convert source
// coordinates back to the same integer slider ticks without clamping bad data.
function readAdjustments(rows,data,existing) {
  const invalid=()=>{throw Error('Use an adjustments file from this workshop.')}
  if(data?.version!==1||data.group!=='original'||data.visualApproval!==false||
    !Array.isArray(data.frames)||!data.frames.length||data.frames.length>rows.length)invalid()
  function tick(value,min,max) {
    const n=Math.round(value)
    if(!Number.isFinite(value)||n<min||n>max||Math.abs(n-value)>1e-6)invalid()
    return n
  }
  const next=new Map()
  for(const frame of data.frames) {
    const row=rows.find(r=>r.key===frame?.key)
    if(!row||next.has(row.key)||frame.sha256!==row.sha256||
      ![frame.x,frame.y,frame.side].every(Number.isFinite)||frame.side<=0)invalid()
    const edit={
      x:tick((frame.x-row.crop.x)*200/row.w,-100,100),
      y:tick((frame.y-row.crop.y)*200/row.h,-100,100),
      zoom:tick(100*row.crop.side/frame.side,60,280)
    }
    const prior=existing.get(row.key)
    if(prior&&Object.keys(edit).some(k=>Number(prior[k])!==edit[k]))
      throw Error('This file conflicts with your edits. Save your changes and open a fresh copy first.')
    next.set(row.key,edit)
  }
  return next
}
module.exports=readAdjustments
