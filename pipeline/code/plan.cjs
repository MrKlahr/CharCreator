// Classify a source from fixed measurements and object boxes, never from a name or roster index.
function body(m,det,r){
 const w=m.w,h=m.h,score=t=>det[t][4],span=t=>(det[t][3]-det[t][1])/h
 const subject=Math.max(...['man','woman','person'].filter(t=>span(t)>.47).map(score),0)
 const support=Math.max(...['bird','animal','monkey','dog','mouse','horse','reptile','insect'].filter(t=>span(t)>.46).map(score),0)
 const animal=subject<.30&&!m.eyes&&(support>.14||score('tail')>.38||score('beak')>.32)
 const group=['horse','dog','animal','monkey'].some(t=>score(t)>.34&&det[t][1]>.28*h&&span(t)>.36&&det[t][3]>.87*h)
 const [x0,y0,x1,y1]=det.wings,sideWing=score('wings')>.27&&y0>.10*h&&y1<.76*h&&span('wings')>.21&&(x0>w*.60||x1<w*.40)&&(x1-x0)>.19*w&&m.face>.21*w
 const flag=(kind,why,hold=true)=>({kind,why,hold,subject:+subject.toFixed(3),support:+support.toFixed(3)})
 if(m.prior==='hold'){
   if(m.anchors.feet>2||m.anchors.side>34&&m.anchors.shift>32)return flag('Animal or unusual frame','The lower silhouette does not fit the two-legged template.')
   return flag('Unresolved subject',m.holds.join('. ')+'.')
 }
 if(group&&subject>.30&&det.person[3]<.85*h)return flag('Multiple bodies','An upper figure overlaps a separate lower animal. Separate the subjects first.')
 if(sideWing)return flag('Winged figure','A wing projects from the body. The standing template would lose that silhouette.')
 if(animal || (!m.eyes&&m.headScore<.56&&m.score<.18) || (!m.eyes&&m.score<.10&&!m.reliable&&support>=.8*subject&&subject<.38)){
   if(span('beak')>.055&&score('beak')>.42&&m.closed&&support>.16)return flag('Possible bird','Beak and body evidence conflict with a human torso.')
   return flag('Animal or unusual frame','Weak human landmarks and a conflicting silhouette. Check the species before fitting.')
 }
 const relative=m.face/w,pct=(m.chin-m.extent[1])/(m.extent[3]-m.extent[1])
 if((m.closed&&pct>.365&&relative>.205)||(relative>.33&&pct>.42)||(m.full&&pct>.29&&relative>.22))
    return flag('Compact','A large head relative to the visible figure calls for a shorter torso and legs.',false)
 if(r.bridge||r.balance.frame>=345||r.balance.heavy>.6)return flag('Broad','Allow for the wide neck or torso separately from the face.',false)
 return flag('Standard','The head and torso support a standing fit.',false)
}
function adjust(r,classification,measurement,meta,propose){
 if(classification.hold)return {fit:null}
 const fit=structuredClone(r),b=fit.balance
 if(classification.kind==='Compact'){
   const fraction=(meta.chin-meta.extent[1])/(meta.extent[3]-meta.extent[1])
   b.compact=true
   b.extra=Math.min(1,Math.max(0,(fraction-.34)*4.5))
   b.heavy=0
   const factor=Math.min(1.65,1.18+.59*b.extra)
   b.faceGain*=factor
   b.move+=4;b.neckDelta+=.08+.12*b.extra
   b.squat=.11+.14*b.extra
   return {fit,adjustment:'Compact fit'}
 }
 // Skip changes against a source in which the full-body outline is ambiguous.
 const p=propose(fit,measurement,'mixed',meta.full)
 if(p.clear&&!r.bridge&&meta.score>.45&&meta.eyes&&meta.reliable){
   return {fit:p.fit,adjustment:p.heightDrift?'Head and neck':'Head and shoulders'}
 }
 return {fit,adjustment:'Retained'}
}
module.exports={body,adjust}
