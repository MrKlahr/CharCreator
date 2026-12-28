import {heads} from './landmarks.mjs'
import {options,tint} from './model.mjs'

export function anchors(a,field='face'){
  const id=a[field]
  return heads[id]||heads[a.frame+options[field].indexOf(id)]
}
const clamp=v=>Math.max(0,Math.min(1,v))
function ramp(x,l,h){const u=clamp((x-l)/(h-l));return u*u*(3-2*u)}
const rgb=s=>s.match(/[a-f\d]{2}/gi).map(n=>parseInt(n,16))
const mix=(x,y,t)=>x+(y-x)*t
const offsets=t=>4*(t.sx+144+(t.sy+210)*1728)
const pupil=(x,y,e)=>1-ramp(Math.hypot(Math.abs(x)-e.eyes,y),e.radius*.72,e.radius*1.08)

// The contours include the fine lashes and brows. The split between the
// nose and lips follows the landmarks on each drawing, even on a muzzle.
function zone(t,r,y){
  if(y<-17||y>t.lip+8)return 0
  if(y>(t.nose+t.lip)*.5)return 3
  if(y>-.9&&r<2.1+Math.min(3.9,Math.max(0,y)*.52))return 2
  return 1
}
// A continuous soft mask spans the entire feature region. The boundaries
// between donated parts must never be visible in the bare skin plate.
function skinMask(t,x,y){
  const r=Math.abs(x)
  const lower=t===heads.conis||t===heads.luffy||t===heads.koby?5.3:3.3
  const eyelids=ramp(y,-16.5,-11.8)*(1-ramp(y,lower,lower+5))*(1-ramp(r,t.w-1.08,t.w-.47))
  const curl=t===heads.sanji?1-ramp(Math.hypot(x+14.9,y+8.8),3.05,4.43):0
  const muzzle=(1-ramp(r,4.4,8.35))*ramp(y,-2,2)*(1-ramp(y,t.nose+1.5,t.lip+2))
  const lipWidth=t===heads.prodi||t===heads.momonga?10.3:8
  const lips=(1-ramp(r,lipWidth,lipWidth+4))*ramp(y,t.lip-6,t.lip-1.6)*(1-ramp(y,t.lip+2.7,Math.min(t.lip+7.5,t.chin-1)))
  return Math.max(curl,eyelids,muzzle,lips)
}
function weight(t,k,r,y){
  if(k===1){
    const high=-12.5
    return ramp(y,high-1.6,high)*(1-ramp(y,5,7.8))*(1-ramp(r,t.w-2.2,t.w-.52))
  }
  if(k===2)return (1-ramp(r,3.8,5.9))*ramp(y,-1.2,2.4)*(1-ramp(y,(t.nose+t.lip)*.5-.85,(t.nose+t.lip)*.5))
  if(k===3)return ramp(y,(t.nose+t.lip)*.5,(t.nose+t.lip)*.5+1)*(1-ramp(r,8.5,11.3))*(1-ramp(y,t.lip+2.9,Math.min(t.lip+5.25,t.chin-1.6)))
  return 0
}
function channel(v,skin,base){
  return v<=base?skin*(v/base):skin+(255-skin)*(v-base)/Math.max(1,255-base)
}
// A shared luminance ratio avoids clipping red highlights on dark skin.
function recolor(v,skin,ref,c){
  const light=(v[0]*.23+v[1]*.62+v[2]*.15)/(ref[0]*.23+ref[1]*.62+ref[2]*.15)
  return light<1?skin[c]*light**1.32:skin[c]+(255-skin[c])*(light-1)*1.6
}
// Represent a colored detail over its donor complexion with the minimum
// opacity required for its RGB values. Reusing the ink on a different cheek
// then leaves that cheek visible through the original skin and highlights.
function coverage(v,b){
  if(Math.abs(v-b)<=1)return 0
  return v<b?(b-v)/Math.max(1,b):(v-b)/Math.max(1,255-b)
}
export function composite(a,atlas,out,parts){
  const t=anchors(a),eye=anchors(a,'eyeShape'),nose=anchors(a,'nose'),mouth=anchors(a,'mouth')
  const sources=[t,eye,nose,mouth],starts=sources.map(offsets)
  const skin=rgb(tint(a,'skin')),iris=rgb(tint(a,'eyes'))
  const happy=a.expression==='happy',sad=a.expression==='sad',stern=a.expression==='stern'
  const move=happy?2.45:sad?-2.65:stern?-.85:0
  const ratio=eye.w/t.w,vertical=Math.min(1.25,Math.max(.85,Math.sqrt(eye.chin/t.chin)))
  const colors=[0,0,0],back=[0,0,0],v=[0,0,0,0,0,0]
  const w=1728
  for(let y=-202;y<210;y++)for(let x=-140;x<140;x++){
    const i=starts[0]+4*(x+y*w)
    if(!atlas[i+3])continue
    const j=4*(340+x+(315+y)*680),r=Math.abs(x)/6,z=y/6
    const type=zone(t,r,z),donor=sources[type]
    const border=type&&atlas[i+3]===255&&atlas[i-20+3]===255&&atlas[i+20+3]===255&&atlas[i+4*w*4+3]
    const strength=border?skinMask(t,x/6,z):0
    // Reconstruct skin only inside the features. Preserve the untouched
    // temples, skull contour, ears and jaw all the way to the alpha edge.
    for(let c=0;c<3;c++){
      const neutral=t.tone[c]-(r/t.w)**2*(c===0?7:13)-Math.max(0,z)*.4
        -(c===0?0:8)*ramp(r,5,14)*ramp(z,0,6)*(1-ramp(z,6,14))
      back[c]=mix(atlas[i+c],neutral,strength)
      colors[c]=atlas[i+c]
    }
    let u=x/6,h=z,n=i,mask=strength
    if(type&&border){
      if(type===1){
        u*=ratio
        h*=vertical
        h+=ramp(-h,.7,3)*(1-ramp(-h,8,12))*(1-ramp(r,14,18))*
          (sad?-(r-10)*.215:stern?(r-10)*.24:happy?.85:0)
      }else if(type===2){
        u*=nose.w/t.w
        h*=nose.nose/t.nose
      }else{
        u*=mouth.w/t.w
        const rise=(t.lip-t.nose)/2
        h=mouth.lip+(z-t.lip)*(z<t.lip?(mouth.lip-mouth.nose)/(rise*2):Math.min(1.6,(mouth.chin-mouth.lip)/(t.chin-t.lip)))
        h+=move*Math.min(1,(r/7)**2)*(1-ramp(r,8,11))*ramp(z,t.lip-3,t.lip-1)*(1-ramp(z,t.lip+2,t.lip+5.8))
      }
      n=starts[type]+4*(Math.round(u*6)+w*Math.round(h*6))
      if(donor!==t||n!==i){
        const good=zone(donor,Math.abs(u),h)===type&&atlas[n+3]>245&&
          atlas[n+4*5+3]&&atlas[n-4*5+3]&&atlas[n+w*4*7+3]
        mask=good?weight(donor,type,Math.abs(u),h):0
        const depth=Math.max(0,donor.tone[1]-atlas[n+1])
        const contrast=Math.max(depth,Math.abs(atlas[n+2]-donor.tone[2]),Math.abs(atlas[n]-donor.tone[0]))
        if(donor!==t){
          mask*=ramp(strength,0,.7)
          mask*=ramp(contrast,4,47)
          if(type===1)mask*=(1-ramp(h,4.7,6.6))*ramp(h,-13,-11)
          if(type===3)mask*=(1-ramp(Math.abs(u),8.6,10.6))*(1-ramp(h,donor.lip+2.7,donor.lip+4.4))
        }
        for(let c=0;c<3;c++){
          const own=donor.tone[c]-(u/donor.w)**2*10-Math.max(0,h)*.4
          const hue=atlas[n]-atlas[n+2]
          const preserve=(1-ramp(hue,25,60))*ramp(atlas[n+2],60,140)+.98*(1-ramp(atlas[n],35,100))
          const adapted=mix(atlas[n+c],atlas[n+c]+(back[c]-own)*(1-clamp(preserve)),donor===t?0:1)
          colors[c]=mix(back[c],adapted,mask)
        }
      }
      if(type===1&&a.eyes!=='source'){
        const opacity=pupil(u,h,eye)*(1-ramp(atlas[n+2],140,210))
        const light=.4*atlas[n]+.45*atlas[n+1]+.15*atlas[n+2]
        for(let c=0;c<3;c++)colors[c]=mix(colors[c],channel(light,iris[c],98),opacity)
      }
    }
    const tone=colors[0]-colors[2]
    const pigment=a.skin==='sand'?0:ramp(tone,6,36)*ramp(colors[0],38,130)
    const ao=a.skin==='sand'?0:ramp(back[0]-back[2],6,36)*ramp(back[0],38,130)
    for(let c=0;c<3;c++){
      v[c]=mix(colors[c],recolor(colors,skin,t.tone,c),pigment)
      if(parts)v[c+3]=mix(back[c],recolor(back,skin,t.tone,c),ao)
      out[j+c]=v[c]
    }
    out[j+3]=atlas[i+3]
    if(parts){
      const base=parts[0],layer=parts[type]
      base[j+3]=atlas[i+3]
      for(let c=0;c<3;c++)base[j+c]=v[c+3]
      if(type){
        const alpha=Math.ceil(255*clamp(Math.max(coverage(out[j],base[j]),coverage(out[j+1],base[j+1]),coverage(out[j+2],base[j+2]))))
        layer[j+3]=alpha
        if(alpha)for(let c=0;c<3;c++)layer[j+c]=base[j+c]+(out[j+c]-base[j+c])*255/alpha
      }
    }
  }
}
