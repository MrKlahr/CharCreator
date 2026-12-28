'use strict'
// Check the union of both layers independently of the composited body.
// Scores are measured from pixels. No mutation coordinates enter inspection.
function inspect({front,back},w,h,g,parts={}) {
  const {x:X,y:Y,chin:C,f:F}=g
  const alpha=i=>Math.max(front[4*i+3],back[4*i+3])
  let samples=0,miss=0,flat=0,far=0,gear=0,opacity=0
  const objects=['hand','sword','club','weapon'].map(k=>parts[k]).filter(b=>b&&b[4]>.39)
  for(let y=0;y<h;y++){
    let run=0
    const v=(y-C)/F
    for(let x=0;x<w;x++){
      const i=y*w+x,d=Math.abs(x-X)/F,visible=alpha(i)>=128
      if(y>=Y-.19*F&&v<-.035&&d<.31-.16*Math.max(0,1+v*4)){
        samples++
        if(!visible)miss++
      }
      if(!visible){run=0;continue}
      opacity++
      if(v>-.34&&y+1<h&&alpha(i+w)<56){run++;flat=Math.max(flat,run)}
      else run=0
      if(x<g.limit[0]-.12*F||x>g.limit[2]+.12*F||y>g.limit[3]+.25*F)far++
      if(d>.74&&objects.some(b=>x>b[0]&&x<b[2]&&y>b[1]&&y<b[3]))gear++
    }
  }
  const metrics={faceGap:samples?miss/samples:1,straight:flat/F,spill:far/(F*F),object:gear/(F*F)}
  const flags=Object.entries({faceGap:.007,straight:.19,spill:.013,object:.045})
    .filter(([k,limit])=>metrics[k]>limit).map(([k])=>k)
  if(opacity<.42*F*F)flags.push('Insufficient head')
  return {metrics,flags}
}
function challenge(key,z,w,h,g,parts) {
  const base=inspect(z,w,h,g,parts),rows=[]
  const F=g.f
  function simulate(type,left,top,width,height,add=false){
    const layers={front:Buffer.from(z.front),back:Buffer.from(z.back)}
    let changed=0
    const x0=Math.max(0,Math.round(left)),x1=Math.min(w,Math.round(left+width))
    const y0=Math.max(0,Math.round(top)),y1=Math.min(h,Math.round(top+height))
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const i=4*(y*w+x)+3
      if(add){
        if(!layers.front[i]&&!layers.back[i])changed++
        layers.back[i]=255
      }else{
        if(layers.front[i]||layers.back[i])changed++
        layers.front[i]=layers.back[i]=0
      }
    }
    const test=inspect(layers,w,h,g,parts)
    const control=base.flags.includes(type)
    // A warning already present in the clean control is not a new detection.
    rows.push({key,type,changed,control,detected:!!changed&&!control&&test.flags.includes(type),
      before:base.metrics[type],after:test.metrics[type]})
  }
  simulate('faceGap',g.x-.21*F,g.y,.18*F,.16*F)
  simulate('straight',g.x-.39*F,g.chin-.13*F,.78*F,.35*F)
  simulate('spill',g.x+.31*F,Math.min(h-.25*F,g.limit[3]+.28*F),.26*F,.24*F,true)
  return rows
}
module.exports={inspect,challenge}
