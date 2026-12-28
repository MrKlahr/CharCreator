// Review-only pass on the post-fit body. Keep the two head layers registered.
// Garments add width. Only treat a mismatch as strong when the neck backs it up.
function proposal(r, measured, mode='mixed',full=null){
 const a=r.ref, b=r.balance
 const shoulderDrift=(measured.face/measured.frame)/(a.px/a.shoulders)
 const neckDrift=(measured.face/measured.neck)/(a.px/a.nw)
 const clear=a.reliable&&a.eyes&&a.nw>0&&a.vis>0&&shoulderDrift>1.18&&neckDrift>1.04
 // Only compare chin-to-ground distances on a complete source with two visible feet.
 const heightDrift=full?measured.face/(1248-measured.headY)*(full-a.cy)/a.px:null
 const byHeight=heightDrift>1.12&&a.reliable&&a.eyes&&a.nw>0
 const strength=byHeight?Math.min(.16,1-1.045/heightDrift):clear?Math.min(.16,1-1.145/shoulderDrift,1-0.94/neckDrift):0
 const spread=byHeight?0:mode==='head'?0:Math.min(.05,strength*.29)
 const head=1-Math.max(0,1-(1-strength)*(1+spread))
 const fit={...r,balance:{...b,faceGain:b.faceGain*head,neckDelta:b.neckDelta-(byHeight&&mode!=='head'?Math.min(.16,Math.max(0,1-head*neckDrift))*.92:0),width:b.width.map((w,i)=>w*(1+spread*[0,.65,1,1,.73,.38,.16,0][i])),arm:b.arm+spread*.27}}
 return {fit,head,spread,shoulderDrift,neckDrift,clear:clear||byHeight,heightDrift}
}
if(typeof module!=='undefined')module.exports=proposal
