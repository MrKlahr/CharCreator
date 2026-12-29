'use strict'
const sharp=require('sharp')
const {analyze,frame}=require('../creator/tools/portrait-cutter/lib/detect.cjs')
const {train,predict}=require('./forest.cjs')
const W=270,H=404
const classes=['standard','broad','compact','special']
const looks=[{build:'average',short:false},{build:'stocky',short:false},{build:'average',short:true}]

function polygon(points,x,y) {
  let inside=false
  for(let i=0,j=points.length-2;i<points.length;j=i,i+=2){
    const u=points[i],v=points[i+1],a=points[j],b=points[j+1]
    if((v>y)!==(b>y)&&x<u+(y-v)*(a-u)/(b-v))inside=!inside
  }
  return inside
}

async function measure(input){
  const image=sharp(input,{limitInputPixels:4096*4096})
  const meta=await image.metadata()
  if(meta.format!=='png'||!meta.hasAlpha||meta.depth!=='uchar'||meta.width!==1024||meta.height!==1536)
    throw Error('Expected transparent 1024 × 1536 8-bit PNG')
  const rgba=await image.ensureAlpha().raw().toBuffer()
  const face=analyze({data:rgba,width:meta.width,height:meta.height})
  const data=await image.resize(W,H,{fit:'fill'}).ensureAlpha().raw().toBuffer()
  const rows=[]
  let top=H,bottom=-1,area=0
  for(let y=0;y<H;y++){
    let left=W,right=-1,count=0,runs=0,on=false,center=0
    for(let x=0;x<W;x++){
      const ink=data[4*(y*W+x)+3]>=128
      if(ink) {
        if(!on)runs++
        left=Math.min(x,left);right=x;count++
        if(Math.abs(x-W/2)<20)center++
      }
      on=ink
    }
    const width=count?right-left+1:0
    rows.push({left,right,count,width,runs,center})
    if(count>3){area+=count;top=Math.min(top,y);bottom=y}
  }
  if(area<500||area>.995*W*H||bottom-top<60)throw Error('Missing transparent portrait silhouette')
  const {cx,cy,d,angle}=face?frame(face.eyes):{cx:512,cy:220,d:88,angle:0}
  const eye={x:cx*W/1024,y:cy*H/1536,d:d*W/1024}
  const masks=face?[face.masks.hair,face.masks.leftLocks,face.masks.rightLocks]
    .filter(Boolean).map(s=>s.slice(1,-1).trim().split(/\s+/).map(Number)):[]
  const baseline=(x,y)=>masks.some(m=>polygon(m,(x+.5)*1024/W,(y+.5)*1536/H))
  const height=bottom-top+1
  const body=[top,bottom,height,area,area/height,eye.d,eye.y,Math.abs(eye.x-W/2),Math.abs(angle),
    face?.signal.score||0,face?.signal.margin||0,face?.signal.white||0]
  const band=(a,b)=>rows.slice(top+Math.floor(height*a),top+Math.ceil(height*b))
  const avg=(list,key)=>list.reduce((s,r)=>s+r[key],0)/list.length
  const shoulders=avg(band(.31,.44),'count'),head=avg(band(.06,.18),'width')
  body.push(shoulders/(head||1),head/eye.d,shoulders/eye.d,height/eye.d)
  for(const [a,b] of [[0,1],[0,.12],[.1,.23],[.21,.34],[.32,.45],[.45,.64],[.64,.8],[.8,.93],[.93,1],[.985,1]]){
    const region=band(a,b)
    const count=avg(region,'count'),width=avg(region,'width')
    body.push(count,width,width-count,avg(region,'runs'),avg(region,'center'),
      count/(width||1),width/(head||1),count/(shoulders||1),Math.max(...region.map(r=>r.width)))
  }
  // Wrong pupil pairs can land on jacket buttons or hat decorations.
  // Keep the original result for the comparator and body evidence.
  const weak=!face||face.signal.score<3.5||eye.y-top>height*.24&&face.signal.score<4.2||Math.abs(eye.x-W/2)>14
  const misplaced=eye.y-top>height*.33||eye.y-top<height*.085
  const hairEye=weak||misplaced?{
    x:W/2,
    y:top+height*((weak||eye.y>height*.22) ? .145 : .12),
    d:Math.max(15,Math.min(23,head*.18))
  }:eye
  return {data,rgba,top,bottom,rows,body,eye:hairEye,baseline}
}

function trainBody(rows) {
  return train(rows,4,{trees:360,depth:10,leaf:1,tries:60,seed:2401,rate:.86})
}
function choose(scores,compact=false) {
  const best=scores.indexOf(Math.max(...scores))
  const margin=scores[best]-Math.max(...scores.filter((_,i)=>i!==best))
  let reason=null
  if(best===3||scores[3]>=.22)reason='Check silhouette'
  else if(scores[best]<.5||margin<.16)reason='Uncertain build'
  if(compact&&scores[3]<.55&&scores[1]<.2)return {
    body:'compact',look:looks[2],reason:null,geometry:true,
    votes:Object.fromEntries(classes.map((k,i)=>[k,Math.round(scores[i]*1000)/1000]))}
  return {body:reason?'hold':classes[best],look:reason?null:looks[best],reason,
    votes:Object.fromEntries(classes.map((k,i)=>[k,Math.round(scores[i]*1000)/1000]))}
}
function select(model,row){
  // The rare compact class benefits from a separate proportion test.
  const [top,,height,,,span,eyeY,offset,,support,,,,,shoulderSpans]=row
  const compact=support>=5&&offset<10&&span>=.07*height&&eyeY-top>.2*height&&
    shoulderSpans<4.5&&eyeY-top<.34*height
  return choose(predict(model,row,4),compact)
}
module.exports={W,H,measure,classes,polygon,trainBody,select,choose}
