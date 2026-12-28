'use strict'
const sharp=require('sharp')
const {clamp,smooth}=require('../pipeline/engine/rig.cjs')
const {createHash}=require('node:crypto')
const digest='08edf6afc5e6b9fc82ad538717c1f2e74c1978ae9df4d0ee6b445fc6a5c51a38'
async function atlas(bytes){
  if(createHash('sha256').update(bytes).digest('hex')!==digest)throw Error('Use the verified release 18 forms sheet')
  return sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true})
}
function choose(fit,det) {
  const width=fit.profile[2][2]*2,waist=fit.profile[4][1]*2
  const lower=fit.profile[6][1]*2
  const second=det.woman?.[4]>(det.man?.[4]||0)+.075&&det.woman[4]>.265||
    lower>width*1.14&&width<328&&waist<width*.76
  const kind=waist>width*.81?3:width>(second?278:307)?2:width<(second?220:250)?0:1
  return kind+(second?4:0)
}
// Normalize the headless v18 training cards to the existing rig's 688 x 1080
// coordinate system. Never stretch a face using the width of the body.
function study(sheet,fit,det) {
  const index=choose(fit,det),{data,info}=sheet
  const ox=192+384*(index%4)-[2,2,2,2,1,2,2,1][index],oy=index>=4?712:47
  const sx=136,sw=sx*2,neck=67,rows=456
  const pixels=Buffer.alloc(sw*rows*4),skin=fit.ref.skin
  let last=0
  for(let y=0;y<rows;y++)for(let x=0;x<sw;x++){
    const i=((oy+y+neck)*info.width+ox+x-sx)*3,j=4*(y*sw+x)
    const r=data[i],g=data[i+1],b=data[i+2]
    const alpha=clamp((230-g)/29)
    if(!alpha)continue
    last=Math.max(last,y)
    const fabric=clamp((46-(r-b))/30)*clamp((208-g)/39)
    const navy=y<157?[43,63,90]:[28,43,69]
    for(let k=0;k<3;k++){
      const light=(g-171)/156
      const natural=data[i+k]+(skin[k]-[226,171,139][k])*(1+light*.61)
      pixels[j+k]=clamp(Math.round(natural*(1-fabric)+(navy[k]+(g-123)*.81)*fabric),0,255)
    }
    pixels[j+3]=Math.round(255*alpha)
  }
  if(last<420||last>455)throw Error('Unexpected footing')
  const radius=Array.from({length:rows},(_,y)=>{
    let m=0
    for(let x=0;x<sw;x++)if(pixels[(y*sw+x)*4+3]>122)m=Math.max(m,Math.abs(x-sx))
    return m
  })
  const shoulder=2*Math.max(...radius.slice(40,66))*1000/last
  const factor=clamp(fit.profile[2][2]*2/shoulder,.84,1.42)
  const neckR=Math.max(9,radius[1],radius[2])
  const width=Math.max(20,fit.throat*.5)
  const out=Buffer.alloc(688*1080*4)
  for(let y=0;y<1080;y++){
    const v=y-80,fy=clamp((v+.5)*last/1000,0,last),sy=fy|0,dy=fy-sy
    const t=smooth(v,4,62)
    const scale=(1-t)*width/neckR+t*(1000/last)*factor
    const r=Math.min(343,Math.ceil(scale*(Math.max(radius[sy],radius[sy+1]||0)+5)))
    for(let x=344-r;x<=344+r;x++){
      const fx=(x-343.5)/scale+sx-.5,ix=Math.floor(fx),dx=fx-ix
      if(ix<0||ix>=sw-1)continue
      const i=(sy*sw+ix)*4,j=(y*688+x)*4,k=i+4*sw
      const a=pixels[i+3]*(1-dx)*(1-dy),b=pixels[i+7]*dx*(1-dy)
      const c=pixels[k+3]*(1-dx)*dy,d=pixels[k+7]*dx*dy,sum=a+b+c+d
      if(sum<1)continue
      const cap=clamp((v+26)/4-2*((x-344)/width)**2)
      if(!cap)continue
      for(let z=0;z<3;z++)out[j+z]=Math.round((a*pixels[i+z]+b*pixels[i+4+z]+c*pixels[k+z]+d*pixels[k+4+z])/sum)
      out[j+3]=Math.round(sum*cap)
    }
  }
  return {data:out,index,scale:factor}
}
module.exports={atlas,study,choose,digest}
