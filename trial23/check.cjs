'use strict'
// Distances are full-resolution source pixels. The caller supplies independent,
// source-bound marks. A geometric fit or an unmarked body cannot grant approval.
const frames = ['standard','broad','compact','custom','animal','multiple','unknown']
const finite = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
const distance = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1])
function readMarks(record, w, h) {
  if (record!=null && (typeof record!=='object' || Array.isArray(record) ||
      Object.keys(record).some(k=>!['body','points','outline'].includes(k))))
    throw Error('Unexpected review field')
  const {body = 'unknown', points = []} = record ?? {}
  if (!frames.includes(body) || !Array.isArray(points) || points.length > 32 ||
    points.some(p => !finite(p) || p[0] < 0 || p[1] < 0 || p[0] >= w || p[1] >= h))
    throw Error('Invalid source review')
  if (points.length) {
    const [l,r,m,c] = points
    if (!c || r[0]-l[0] < 5 || m[1] <= Math.max(l[1],r[1]) || c[1] <= m[1])
      throw Error('Expected both eyes, mouth and lower jaw in source coordinates')
  }
  return {body,points}
}
function check({w,h,src,cut,eyes,chin,record,signal,priorHold=false,historical=null}) {
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 ||
      src.length !== w*h || (cut && cut.length !== src.length)) throw Error('Invalid alpha planes')
  const {body,points} = readMarks(record,w,h)
  const frame = body !== 'standard' || historical === 'Body held'
  const reasons = []
  if (priorHold) reasons.push('Earlier hold retained')
  if (historical === 'Body held') reasons.push('Earlier body hold retained')
  if (historical === 'Cut held') reasons.push('Earlier cut hold retained')
  if (body !== 'standard') reasons.push(body === 'unknown' ? 'Confirm the body type' : 'Needs a different body')
  const result = () => ({
    route: priorHold ? 'Prior hold' : frame ? 'Body hold' : reasons.length ? 'Cut hold' : 'Inspect',
    body, reasons, approved:false
  })
  if (!cut) {
    if (!priorHold) reasons.push('No cut to check')
    return result()
  }
  if (!Array.isArray(eyes) || eyes.length !== 2 || !eyes.every(finite) ||
      eyes.some(([x,y])=>x<0||x>=w||y<0||y>=h) ||
      !Number.isFinite(chin) || chin<=Math.max(eyes[0][1],eyes[1][1]) || chin>=h)
    throw Error('Missing proposed registration')
  if (!Number.isFinite(signal) || signal < .5 || signal > 1) reasons.push("Weak support around eyes")
  const span = distance(...eyes)
  if (span < 5 || eyes[0][0] >= eyes[1][0]) throw Error('Invalid proposed eye pair')
  // Independently of the marks, count opaque pixels above the proposed cut.
  // Limit this to the column around the head to avoid raised arms at the sides.
  const cx = (eyes[0][0]+eyes[1][0])/2
  const x0 = Math.max(0, Math.floor(cx-1.6*span))
  const x1 = Math.min(w,Math.ceil(cx+1.6*span))
  let top = h, lost = 0, visible = 0
  for (let y=0;y<Math.min(h,eyes[0][1],eyes[1][1]);y++) {
    let source=0, kept=0
    for (let x=x0;x<x1;x++) {
      const i = y*w+x
      if (src[i] >= 100) {
        source++
        if (cut[i] >= 100) kept++
      }
    }
    if (kept >= Math.max(2,.05*span)) top = Math.min(y,top)
    if (top === h) lost += source
    visible += source
  }
  if (top === h || lost > Math.max(.075*span*span,.025*visible)) reasons.push('Top of head missing')
  if (!points.length) {
    if (!frame) reasons.push('Needs independent face marks')
    return result()
  }
  const [l,r,,jaw] = points
  const d = distance(l,r)
  if (distance(l,eyes[0]) > .19*d || distance(r,eyes[1]) > .19*d)
    reasons.push('Eye position disagrees')
  if (Math.abs(chin-jaw[1]) > .24*d) reasons.push('Jaw position disagrees')
  // Sample a disc instead of one exact pixel. A layer boundary or antialias
  // fringe should not be able to stand in for the missing feature.
  function coverage([x,y],radius) {
    let source = 0, kept = 0
    for (let v=Math.max(0,Math.floor(y-radius));v<=Math.min(h-1,y+radius);v++)
      for (let u=Math.max(0,Math.floor(x-radius));u<=Math.min(w-1,x+radius);u++) {
        if ((u-x)**2+(v-y)**2 > radius*radius) continue
        const i = v*w+u
        source += src[i]
        kept += Math.min(cut[i],src[i])
      }
    if (source < Math.PI*radius*radius*100) return -1
    return kept/source
  }
  const scores = points.map((p,i) => coverage(p,Math.max(2,(i < 3 ? .105 : .055)*d)))
  const labels = ['Left eye','Right eye','Mouth','Lower jaw']
  scores.forEach((v,i) => {
    const part=labels[i] || 'Detail '+(i-3)
    if (v<0) reasons.push(part+' mark needs review')
    else if (v<.90) reasons.push(part+' clipped')
  })
  // Require the area between the marks too, including both lower cheeks.
  let missing = 0, samples = 0
  for (let j=0;j<=8;j++) {
    const t=j/8
    for (let k=-4;k<=4;k++) {
      const f=.5+k*.12
      const x=(l[0]*(1-f)+r[0]*f)*(1-.70*t*t)+jaw[0]*.70*t*t
      const y=(l[1]*(1-f)+r[1]*f)*(1-t*.91)+jaw[1]*t*.91
      const i=Math.min(h-1,Math.round(y))*w+Math.min(w-1,Math.round(x))
      if (src[i] >= 100) { samples++; if (cut[i] < 100) missing++ }
    }
  }
  if (samples<60 || missing>samples*.03) reasons.push('Face interior incomplete')
  return {...result(),scores:scores.map(x=>+x.toFixed(3)),missing,samples}
}
module.exports = {check,readMarks}
