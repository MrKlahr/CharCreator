import {textureRefs,garment} from './suits.mjs'
import {innerSleeve} from './wardrobe.mjs'
import {planes} from './planes.mjs'
import {temple,earStyle,earArt} from './anatomy.mjs'
import {anchors,composite} from './face-parts.mjs'
import {faceTraits} from './traits.mjs'
import {allGuides as guides,pose,widthOf,split} from './neutral.mjs'
import {sideGear} from './equipment.mjs'
import {portraits} from './cast.mjs'
import {tint,options} from './model.mjs'

const cache=new Map()
const clamp=(v,l=0,h=1)=>v<l?l:v>h?h:v
const rgb=s=>s.match(/[a-f\d]{2}/gi).map(n=>parseInt(n,16))
const blend=(a,b,k)=>a+(b-a)*k
const soft=(v,l,h)=>{const a=clamp((v-l)/(h-l));return a*a*(3-2*a)}
let make,art,atlas
export const names=['gear-m','gear-f','compass-lining','compass-front','collars','heads','aviators','whiskers','props','details','tousled',...Array.from('cdefgijklmn',id=>'cut-'+id),'extras','carina-ear',...portraits.map(k=>'neutral-'+k),...Object.keys(planes).map(k=>'hair-'+k)]
export function loadArt(images,create){
  art=images;make=create;atlas={};cache.clear()
}
function pixels(name){
  if(atlas[name])return atlas[name]
  const image=art[name],c=make(image.width,image.height),g=c.getContext('2d',{willReadFrequently:true})
  g.drawImage(image,0,0)
  return atlas[name]=g.getImageData(0,0,c.width,c.height)
}
function texture(id,width,height,paint){
  if(cache.has(id)){const value=cache.get(id);cache.delete(id);cache.set(id,value);return value}
  const c=make(width,height),g=c.getContext('2d'),img=g.createImageData(width,height)
  paint(img.data)
  g.putImageData(img,0,0)
  if(cache.size>=14)cache.delete(cache.keys().next().value)
  cache.set(id,c);return c
}
// Material remapping retains the original highlights and deepest shadow values.
function dyed(v,target,base){
  return v<base?v*target/base:target+(255-target)*(v-base)/(255-base)
}
// Use a single luminance ramp for skin across the different cutout sheets.
// Red-channel highlights often saturate in the originals. Independent channel
// remapping would preserve those as small bright orange patches on dark tones.
function complexion(r,g,b,target,j){
  const tone=.25*r+.6*g+.15*b
  const depth=target[1]/255
  const shade=tone<=190?target[j]*Math.pow(tone/190,1.32):
    target[j]+(255-target[j])*(tone-190)/65*(.34+.55*depth)
  return shade+(j===0?r-g-52:j===2?b-g+30:0)*.10
}
function curve(t,keys,seq){
  let j=0
  while(j<keys.length-2&&t>keys[j+1])j++
  return blend(seq[j],seq[j+1],clamp((t-keys[j])/(keys[j+1]-keys[j])))
}
// Each costume maps its own neck, belt, wrist, knee and shoe landmarks to the
// eight body fits. Hands and sleeves are sampled independently of the legs.
const tops=['scout','guard','wrap','sailor'],legs=['ranger','plate','trousers','shorts'],feet=['boots','greaves','travel','deck'],wrists=['leather','steel','linen','watch']
const parts={scout:['scout','ranger','boots'],guard:['guard','plate','greaves'],wrap:['wrap','trousers','travel'],sailor:['sailor','shorts','deck'],basic:['basic','base','bare']}
export function kit(key){const [top,bottom,footwear]=parts[key];return {top,bottom,footwear,wrist:'matched',cloak:'none',weapon:'none',earrings:'none',hat:'none'}}
const sprite=(name,arr,sex)=>garment(name,sex?'female':'male')||
  (arr.includes(name)?textureRefs[4*sex+arr.indexOf(name)]:null)
// Fit one set of body landmarks per build. A cape or a skirt can protrude
// outside the landmarks, but neither can relocate the other items or hands.
export function equipmentFit(a,f){
  const fit=f.slice()
  fit[10]=176
  return fit
}
function rowFit(t,f,y,sex){
  const [,shoulder,,waist,hip,,calf,,palm]=f
  const belt=176,fingers=274,knee=330
  // Different boots end at different heights on the same pair of legs.
  const shoe=knee+(516-knee)*(t.s-t.k)/(t.b-t.k)
  const sy=Math.round(curve(y,[48,belt,fingers,knee,516],[t.n,t.w,t.a,t.k,t.b]))
  const base=(t.b-t.n)/468
  const sh=t.shoulder||base*(sex?57:65)
  const reach=t.hip||base*(sex?50:53)
  const ankle=t.ankle||[74,74,74,74,63,63,63,63][t.id]
  const neck=t.neck||base*(sex?10:12)
  const nw=(sex?9:11.2)+.066*(shoulder-(sex?54:63))
  const scale=base*(sex?57:65)/(shoulder*.8+.2*(sex?57:65))
  const fitted=v=>clamp(v,scale*.86,scale*1.15)
  const chest=fitted(sh/(shoulder+3))
  const waistFit=waist>=55?scale*.76:fitted(t.wa/(waist+4))
  const width=waist>=55?scale*.84:fitted(reach/(hip+4))
  const draped=['isuka','prodi','momonga','deuce','randolph','monet'].includes(t.key)
  const arm=waist>=55?scale*.84:fitted(t.palm/palm)
  const shin=fitted(base*(sex?.93:1)*16/f[7])
  // A fixed stroke through the palms avoids warping individual fingers.
  // Limit how much space can be taken from the gap between hand and hip.
  const armRate=blend(chest,arm,soft(y,96,212))
  const mid=curve(y,[48,54,78,110,174,225,249,335],
    [neck/nw,neck/nw,chest,chest,waistFit,width,width,scale])
  const limb=blend(mid,armRate,soft(y,58,98))
  const inner=curve(y,[74,128,172,221,273],[14,waist,waist+1,hip+2,hip])
  const outer=Math.max(inner+14,palm-13)
  const depth=clamp(mid-limb,-.38*limb*(outer-inner)/inner,.44*limb*(outer-inner)/inner)
  const lower=soft(y,254,369)
  const bootAxis=clamp(ankle/scale,calf-5,calf+5)
  return {sy,shoe,at(x){
     const u=x*limb+Math.min(inner,x)*depth*clamp((outer-x)/(outer-inner))
     const offset=ankle+(x-bootAxis)*shin
     const leg=x<=bootAxis?Math.max(x*ankle/bootAxis,offset):offset
     const transition=draped?lower*(1-soft(x,hip-6,palm+3)):lower
     return blend(u,leg,transition)
  }}
}
// Tint only exposed skin in each specific design. The map uses normalized
// distance from the neck, hand axis, belt and ankle to allow alternate cuts.
function exposed(t,sx,y,d,i){
 const x=Math.abs(sx),h=(y-t.n)/(t.b-t.n),ax=x/t.palm,u=x/t.neck
 const hand=y>t.a-.102*(t.b-t.n)&&y<t.a+3&&ax>.76&&ax<1.24
 const r=d[i],g=d[i+1],b=d[i+2]
 if(r-g<12||g-b<6||r<114||g<58||r-g>98||g-b>64||r<g*1.08||g<b*1.07)return false
 if(t.key==='randolph')return false
 if(h<.045&&u<1.05&&t.key!=='conis'&&t.key!=='baby5')return true
 switch(t.key){
 case 'conis':return h<.018&&u<1||h<.47&&ax>.53&&h>.038||h>.425&&ax<.8
 case 'baby5':return h<.122&&u<3.15||hand||h>.39&&y<t.s+13&&ax<.8&&g>107
 case 'monet':return h<.12&&u<2.12||hand||y<t.w+21&&y>t.w-25&&ax<.64
 case 'isuka':return h<.105&&u<1.8||h>.26&&h<.40&&ax>.62&&ax<1.24||h>.42&&y<t.s+14&&ax<.86||hand&&g>125
 case 'momonga':case 'prodi':case 'sanji':return hand
 case 'deuce':return hand||h<(t.variant?.13:.296)&&ax<.45&&g>98
 case 'nami':return h<.16||h<.46&&ax>.54&&g>123||hand||h>.404&&y<t.s+24&&ax<.84
 case 'zoro':return h<.21&&u<1.75||h>.18&&y<t.a+3&&ax>.61
 case 'carina':return h<.18&&u<1.9||h>.235&&ax>.64&&y<t.a+3
 case 'koby':return h<.075&&u<1.05||h>.202&&y<t.a+4&&ax>.64||h>.60&&y<t.s+24
 case 'luffy':return h<.16&&u<1.62||ax>.6&&y<t.a+3||h>.6&&g>107
 }
 return false
}
// Sleeve edges are registered once in the source space of each garment.
// A new pair of trousers cannot influence the shape of the hands.
export function sleeve(t,sign,row){
  const edge=innerSleeve[t.id][sign>0?1:0]
  return edge[clamp(row-t.w,0,edge.length-1)]
}
function isSkin(id,x,v,arm,foot){
  if(foot)return false
  if(arm){
    if(v>249)return true
    if(id===1||id===5)return false
    if(id===3||id===7)return v<222||v>238
    return v<197
  }
  if(v<57)return true
  if(v>=200)return (id===3||id===7)&&v>279
  if(v<103&&x<30)return true
  if(id===1||id===5)return false
  return x>=(id>3?74:88)
}
// Dresses and coats have panels below the seam. Side panels stay with
// the upper garment even when changing boots or trousers.
export function region(t,u,sy){
 if(sy<t.w)return 0
 const x=Math.abs(u),a=Math.sign(u)||1
 const hand=sy<=t.a+5&&x>=sleeve(t,a,sy)
 if(hand){
   if(['prodi','momonga','isuka','randolph'].includes(t.key)&&x>t.palm*1.23)return 0
   return sy>=Math.round(t.w+.22*(t.a-t.w))?1:0
 }
 const tail=(sy-t.a)/(t.b-t.a)
 if(t.key==='monet'&&sy>t.a){
   const wing=t.variant?curve(tail,[0,.2,.44],[96,98,118]):curve(tail,[0,.17,.29,.43],[102,75,83,98])
   if(x>wing&&tail<.48)return 1
 }
 if(t.key==='isuka'&&sy>t.a&&sy<t.s+132){
   const a=t.variant?80:50,r=curve(tail,[0,.19,.3,.43],[46,33,35,34])
   return Math.abs(x-a)>r?0:sy>=t.s?3:2
 }
 if(t.key==='baby5'&&u<0&&sy>=t.w&&sy<t.a+6){
   const len=(sy-t.w)/(t.a-t.w)
   if(len>.65&&x>t.palm+23)return 2
 }
 if(['isuka','momonga','prodi','deuce','randolph'].includes(t.key)){
   const limit=curve(tail,[-.5,0,.26,.56,.86],[t.wa,t.hip,t.ankle*1.56,t.ankle*1.55,t.ankle*1.49])
   if(x>limit&&tail<.86||tail>.05&&tail<.86&&x<t.ankle*clamp(tail*1.5,0,.44))return 0
 }
 return sy>=t.s?3:2
}
export function inColumn(t,ix,sy){
  if(ix<t.l||ix>=t.r)return false
  // The tails of Isuka's long coat and Baby 5's apron extend beyond
  // their column at the hem. Follow the empty gutters between figures.
  if(t.name==='cut-j'){
    const left=sy<555?402:sy<642?399:Math.max(350,396-(sy-642)*.20)
    const right=sy<555?854:sy<642?859:Math.min(902,859+(sy-642)*.17)
    if(t.key==='nami'&&ix>=left||t.key==='carina'&&ix<=right||
      t.key==='isuka'&&(ix<=left||ix>=right))return false
  }
  if(t.name==='cut-i'&&(t.key==='conis'?sy>301&&ix>408:sy<306&&ix<446))return false
  if(t.name==='cut-g'&&t.key==='zoro'&&ix<430)return false
  return true
}
export function outfitLayer(a,f,base){
  const sex=+(a.frame==='female')
  const key=['suit',a.frame,a.build,a.top,a.bottom,a.footwear,a.wrist,a.skin,a.dye,a.template].join(':')
  return texture(key,576,1048,p=>{
    const sk=a.template==='skeletal',skin=sk?[231,220,200]:rgb(tint(a,'skin')),dye=rgb(tint(a,'dye'))
    const top=sprite(a.top,tops,sex),bottom=sprite(a.bottom,legs,sex),boot=sprite(a.footwear,feet,sex)
    const wrist=a.wrist==='matched'?top:sprite(a.wrist,wrists,sex)
    const all=[top,wrist,bottom,boot]
    const old=all.includes(null)&&!sk?base().getContext('2d').getImageData(0,0,288,524).data:null
    const [,,r,wa,hip,th]=f
    const colors=a.skin!=='sand'||sk
    const sources=new Map(all.filter(Boolean).map(t=>[t,pixels(t.name)]))
    const crimson=[152,46,54]
    function put(t,sx,sy,dest,y,part){
      const ix=Math.round(t.c+sx)
      if(!inColumn(t,ix,sy))return
      const src=sources.get(t),n=(sy*src.width+ix)*4,d=src.data
      if(d[n+3]<45)return
      let k=0
      if(colors){
        if(t.key)k=exposed(t,sx,sy,d,n)?soft(d[n]-d[n+2],16,43):0
        else if(isSkin(t.id,Math.abs(sx),y,part===1,part===3)&&d[n]-d[n+1]>5&&d[n+1]-d[n+2]>-4&&d[n+1]-d[n+2]<84)
          k=soft(d[n],50,108)*soft(d[n+1],20,60)*soft(d[n]-d[n+1],5,18)
      }
      const red=part!==1&&(t.id===2||t.id===6)&&d[n]>d[n+1]*1.4&&d[n+2]>d[n+1]*.77&&a.dye!=='oxblood'
      for(let j=0;j<3;j++){
        const v=d[n+j]
        p[dest+j]=red?dyed(v,dye[j],crimson[j]):k?blend(v,complexion(d[n],d[n+1],d[n+2],skin,j),k):v
      }
      p[dest+3]=clamp((d[n+3]-45)/196)*255
    }
    const intact=top&&all.every(t=>t===top)
    for(let row=102;row<=1038;row++){
      const y=row*.5-3
      const v=curve(y,[48,176,274,330,516],[48,200,282,330,516])
      const fit=new Map()
      for(const t of sources.keys())fit.set(t,rowFit(t,f,y,sex))
      const edge=curve(v,[125,160,184,212,230,260,282],[r+2,wa+3,wa+5,hip+5,th+4,th+3,th+3])
      const shoe=boot?fit.get(boot).shoe:332
      const core=y>=shoe?3:y>=176?2:0
      const lower=all[core]
      const passes=intact||y<176?[top]:[...new Set([top,lower,wrist])]
      for(const t of passes){
        if(!t&&!old)continue
        const map=fit.get(t)
        for(let i=0;i<288;i++){
          const x=i*.5,u=map?map.at(x):x
          for(let sign=1;sign>=-1;sign-=2){
            if(i===0&&sign===-1)continue
            const dest=(row*576+288+sign*i)*4
            if(!t){
              const slot=y>=176&&y<274&&x>=edge?y>=198?1:0:core
              if(all[slot]!==null)continue
              const n=(Math.floor(v+3)*288+144+Math.round(x*sign))*4
              for(let j=0;j<4;j++)p[dest+j]=old[n+j]
              continue
            }
            const sx=u*sign,sy=map.sy
            const part=intact?core:region(t,sx,sy)
            if(!intact&&(part<2?all[part]!==t:t!==lower))continue
            put(t,sx,sy,dest,v,part)
          }
        }
      }
    }
  })
}
const jaw={classic:[1,1,1],angular:[1.02,.85,1.08],soft:[1.025,1.12,.93],wide:[1.125,1.29,1],heart:[1.075,.82,.955],long:[.945,.94,1.135]}
function sourcePart(name){
  const key='source/'+name
  return atlas[key]||(atlas[key]=split(name,art['neutral-'+name],make,art['carina-ear']))
}
// The face determines the distances from the eye line. A new haircut has
// no access to the face texture, its landmark positions or its transform.
Object.assign(jaw,{nami:[.985,.99,1],zoro:[1.035,1.08,1],carina:[1.01,1.025,1],sanji:[.975,.98,1],koby:[1.025,1.04,1],luffy:[.99,1.025,1]})
export const profileScale=a=>({nami:1.02,zoro:1.01,carina:1.045,sanji:.985,koby:1.045,luffy:1.07})[a.face]||.985
// Set the jaw's resting height in body coordinates and move the whole
// head as a unit. Longer faces keep their natural eye-to-chin distance.
const restChin={conis:58,baby5:58,isuka:58,deuce:58.3,momonga:58,monet:58,prodi:60,randolph:58,nami:57.9,zoro:57.4,carina:57.8,sanji:58.4,koby:58,luffy:60.2}
export function eyeLine(a){
  const offset=a.neck==='longer'?-2.4:a.neck==='shorter'?2.4:0
  return (restChin[a.face]??58.5)+offset-anchors(a).chin*profileScale(a)
}
// Hair assets are keyed only by the style. Behind-shoulder lengths, the
// hair at the back of the head and the foreground are distinct planes.
// Full aligned surfaces are only needed by the asset exporter and tests.
// The editor draws the tight rectangles directly to avoid retaining copies
// of every transparent canvas on a phone.
export function hairLayers(name){
  const reg=planes[name],{x,y,sep,size:[w,h]}=reg
  const result={x,y,sep}
  for(const slot of ['tail','back','front'])if(reg[slot]){
    const [sx,sy,sw,sh,l,t]=reg[slot]
    const g=make(w,h).getContext('2d')
    g.drawImage(art['hair-'+name],sx,sy,sw,sh,l,t,sw,sh)
    result[slot]=g.getImageData(0,0,w,h)
  }
  return result
}
function paintHair(g,a,hairColor,plane='front'){
  const style=planes[a.hair]
  if(!style?.[plane])return
  let [sx,sy,w,h,l,t]=style[plane],{x,y,sep}=style
  const freeCut=plane==='front'&&a.hair==='luffy'&&a.hat!=='straw'
  // Project the uncompressed fringe onto the same eye-line grid as the
  // original under-hat cut. The visible head never participates in the cut.
  if(freeCut){sx=sy=x=y=0;w=570;h=455;l=-285;t=-370;sep=90}
  const sheet=freeCut?art.tousled:art['hair-'+a.hair]
  const target=guides[a.face],source=guides[a.hair]
  const width=target?widthOf(target):4*jaw[a.face][0]
  const fit=a.hair===a.face?1:source?clamp(width/widthOf(source),.9,1.12):width/4
  const k=10/sep*fit
  g.save()

  if(a.hat==='straw'||a.hat==='randolph'){
    // Underlap the brim by two units. No bun or antenna can break the crown.
    g.beginPath();g.moveTo(-145,250)
    if(a.hat==='straw'){
      g.lineTo(-145,-10);g.lineTo(-56,-10);g.quadraticCurveTo(0,-43,56,-10)
    }else{
      const y=a.face==='randolph'?-13:-23
      g.lineTo(-145,y);g.lineTo(145,y)
    }
    g.lineTo(145,250);g.closePath();g.clip()
  }
  if(a.hair==='conis')g.translate(0,2.4)
  if(!freeCut)g.rotate(pose(a.hair).turn)
  if(a.hair==='conis')g.scale(1,.915)
  g.scale(k,k)
  if(plane==='tail'&&a.hair==='monet')g.transform(1,0,.096,1,-.096*sep*1.12,0)
  const natural=a.hairColor==='source'&&a.age==='adult'
  if(natural){
    g.drawImage(sheet,sx,sy,w,h,l-x,t-y,w,h)
  }else{
    const [u,v]=[l,t]
    const [cw,ch]=[w,h]
    const layer=texture('hair/'+plane+'/'+a.hair+'/'+freeCut+'/'+hairColor,cw,ch,out=>{
      const ctx=make(cw,ch).getContext('2d')
      ctx.drawImage(sheet,sx,sy,w,h,l-u,t-v,w,h)
      const d=ctx.getImageData(0,0,cw,ch).data
      const pigment=source?.pigment||[101,55,38]
      const mid=pigment[0]*.4+pigment[1]*.45+pigment[2]*.15
      const tone=rgb(hairColor)
      for(let i=0;i<out.length;i+=4){
        if(!d[i+3])continue
        const light=d[i]*.4+d[i+1]*.45+d[i+2]*.15
        for(let j=0;j<3;j++)out[i+j]=dyed(light,tone[j],mid)
        out[i+3]=d[i+3]
      }
    })
    g.drawImage(layer,u-x,v-y)
  }
  g.restore()
}
export function backLocks(g,a,hairColor,finish){
  if(a.template==='skeletal'){
    if(a.hat==='straw'){g.save();g.translate(0,33);straw(g,false);g.restore()}
    return
  }
  const k=profileScale(a)
  g.save();g.translate(0,eyeLine(a));g.scale(k,k)
  paintHair(g,a,hairColor,'tail')
  finish?.('02-hair-length')
  if(a.hat==='straw')straw(g,false)
  finish?.('03-hat-back')
  paintHair(g,a,hairColor,'back')
  g.restore()
}
export function faceTexture(a){
  const key=['face',a.face,a.eyeShape,a.nose,a.mouth,a.eyes,a.skin,a.expression,a.frame].join('/')
  return texture(key,680,680,out=>composite(a,pixels('heads').data,out))
}
export function faceLayers(a){
  const canvases=Array.from({length:4},()=>make(680,680))
  const data=canvases.map(c=>c.getContext('2d').createImageData(680,680))
  composite(a,pixels('heads').data,new Uint8ClampedArray(680*680*4),data.map(d=>d.data))
  canvases.forEach((c,i)=>c.getContext('2d').putImageData(data[i],0,0))
  return {base:canvases[0],eyes:canvases[1],nose:canvases[2],mouth:canvases[3]}
}
export const items={
  'scarf-rear':[0,0,407,358],'scarf-fold':[407,0,407,358],
  'mantle-rear':[0,358,418,290],'mantle-fold':[418,358,418,290],
  sword:[117,487,212,762],staff:[536,486,172,762],bow:[917,482,187,765],
  scarf:[1,106,407,358],mantle:[416,107,418,290],cape:[811,4,443,478],
  pointed:[73,73,314,305],fox:[453,25,364,378],fins:[874,51,353,345],
  crown:[68,444,305,363],ram:[433,453,387,349],spires:[890,418,344,394],
  hoops:[102,952,113,176],sapphire:[556,864,141,347],ruby:[945,933,199,215]
}
function prop(g,key,x,y,w,h,tone){
  const [sx,sy,sw,sh]=items[key]
  const source=key.includes('-')?'collars':['sword','staff','bow','scarf','mantle','cape'].includes(key)?'props':'details'
  if(!tone)return g.drawImage(art[source],sx,sy,sw,sh,x,y,w,h)
  const target=rgb(tone)
  const tex=texture('item'+key+tone,sw,sh,out=>{
    const ref=pixels(source),d=ref.data
    const base=key==='pointed'?[232,171,140]:key==='fox'?[174,87,41]:[154,49,49]
    for(let i=0;i<sw*sh;i++){
      const ix=i%sw,iy=Math.floor(i/sw);if(key==='cape'&&ix<26&&iy<353)continue;const n=4*((sy+iy)*ref.width+sx+ix)
      if(!d[n+3])continue
      let k=key==='pointed'?1:key==='fox'?1-soft(d[n+2],83,149):soft(d[n+2]/(d[n+1]||1),.68,.9)
      for(let j=0;j<3;j++)out[i*4+j]=blend(d[n+j],dyed(d[n+j],target[j],base[j]),k)
      out[i*4+3]=d[n+3]
    }
  })
  g.drawImage(tex,x,y,w,h)
}
export function equipmentBack(g,a,f,dye){
  const sh=f[1],wr=f[8]
  if(a.hat==='back')g.drawImage(art.extras,1055,518,419,435,-66,32,132,137)
  if(a.cloak==='cape'){
    const w=2*sh+175
    prop(g,'cape',-w/2,64,w,395,dye)
  }
  sideGear(g,a,f)
  g.save()
  if(a.weapon==='harp'){
    g.translate(-sh+9,33);g.rotate(-.08)
    g.drawImage(art['cut-m'],96,81,510,1135,-13,-10,86,192)
  }
  if(a.weapon==='blueblade'){
    g.translate(sh-9,35);g.rotate(.34)
    g.drawImage(art['cut-m'],745,33,111,1183,-11,-13,22,241)
  }
  if(a.weapon==='officer'){
    g.translate(f[4]+9,188);g.rotate(-.35)
    g.drawImage(art['cut-m'],991,32,158,1186,-17,-61,34,258)
  }
  if(a.weapon==='sword'){
    g.translate(sh+9,70);g.rotate(.66);prop(g,'sword',-56,-92,112,427)
  }
  if(a.weapon==='staff'){
    g.translate(-wr-18,0);g.rotate(-.048);prop(g,'staff',-58,-28,116,543)
  }
  if(a.weapon==='bow'){
    g.translate(0,182);g.rotate(.6);prop(g,'bow',-58,-194,116,421)
  }
  g.restore()
}
export function compass(g,f,back){
  const sx=(f[1]*2+50)/1240,sy=Math.sqrt(.124*sx)
  const tip=77-196*sy
  if(back)g.drawImage(art['compass-lining'],-627*sx*.744,tip-94*sy,1254*sx*.744,390*sy)
  else g.drawImage(art['compass-front'],-627*sx,tip-105*sy,1254*sx,824*sy)
}
export function collar(g,a,f,dye,back=false){
  const plane=back?'-rear':'-fold'
  if(a.cloak==='scarf')prop(g,'scarf'+plane,-104,52,153,124,dye)
  if(a.cloak==='mantle'||a.cloak==='cape'){
    const w=f[1]*2+43
    prop(g,'mantle'+plane,-w/2,50,w,95,dye)
  }
}
// Continue the costume's neck behind the head. Sample the skin just below
// the open top edge so even a short chin can sit above a high collar.
const chinProfiles=new WeakMap()
function contour(data){
  const depth=new Float32Array(241)
  for(let x=0;x<=240;x++){
    let row=239
    while(row>0&&data[4*(row*241+x)+3]<128)row--
    depth[x]=row/6
  }
  return depth
}
function chinProfile(face,name){
  if(chinProfiles.has(face))return chinProfiles.get(face)
  // The neck strip is sampled on the original artwork, while its contact
  // shadow must follow the corrected silhouette in body coordinates.
  const native=contour(face.getContext('2d').getImageData(220,315,241,240).data)
  const aligned=native
  const profile={native,aligned}
  chinProfiles.set(face,profile)
  return profile
}
const fittingShoulder=a=>(a.frame==='female'?[51,58,65,67]:[54,66,78,77])[options.build.indexOf(a.build)]
// Deform the source and its matching neck bridge together, with zero influence at the shoulders.
const widthsBySource=new WeakMap()
const spread=a=>a.neckWidth==='wide'?.18:a.neckWidth==='narrow'?-.16:0
export function sizeNeck(body,a){
  const k=spread(a)
  if(!k||a.template==='skeletal')return body
  const variants=widthsBySource.get(body)||{}
  if(variants[a.neckWidth])return variants[a.neckWidth]
  const u=body.width/288,cv=make(body.width,body.height),g=cv.getContext('2d')
  g.drawImage(body,0,0)
  const l=116*u,t=36*u,w=56*u,h=36*u,img=g.getImageData(l,t,w,h),src=img.data.slice()
  for(let i=0;i<h;i++)for(let j=0;j<w;j++){
    const x=(j+.5)/u-28,y=(i+.5)/u+33
    const scale=1+k*(1-soft(y,52,68))*(1-soft(Math.abs(x),14,27))
    const v=clamp(w/2+x*u/scale-.5,0,w-1),f=v%1,off=4*(i*w+Math.floor(v))
    for(let b=0;b<4;b++)img.data[4*(i*w+j)+b]=f?blend(src[off+b],src[off+b+4],f):src[off+b]
  }
  g.putImageData(img,l,t);variants[a.neckWidth]=cv;widthsBySource.set(body,variants)
  return cv
}
export function joinNeck(g,a,body,plain){
  if(a.template==='skeletal')return
  const id=['neck',a.cloak,a.top,a.frame,a.build,a.face,a.skin,a.template,a.neck,a.neckWidth,plain].join('/')
  const layer=texture(id,208,184,p=>{
    const unit=body.width/288,center=body.width/2
    const band=body.getContext('2d').getImageData(center-26*unit,37*unit,52*unit,46*unit)
    const source=band.data
    const index=(x,y)=>4*(Math.floor((y-34)*unit)*band.width+Math.floor((x+26)*unit))
    const {native,aligned}=chinProfile(faceTexture(a),a.face),scale=profileScale(a),sy=eyeLine(a)
    const edge=x=>sy+aligned[clamp(120+Math.round(x/scale*6),0,240)]*scale
    const tall=plain||a.top==='basic'
    const origin=tall?60:a.top==='koby'?55.5:54
    const limit=(dir)=>{
      let u=0
      const max=tall?18:(a.frame==='female'?9:11.2)+.066*(fittingShoulder(a)-(a.frame==='female'?54:63))+.5
      while(u<max*(1+spread(a))&&source[index(dir*u,origin)+3]>145)u+=.25
      return u
    }
    const left=limit(-1),right=limit(1)
    // Sample the neck just above the collar. Carry some of the complexion
    // of the face onto that skin, fading back to the original at the clavicles.
    const target=a.skin==='sand'?anchors(a).tone:rgb(tint(a,'skin'))
    const bridge=target.map((c,j)=>{
      const sample=[-6,-3,3,6].reduce((v,x)=>v+source[index(x,origin+2)+j],0)/4
      return clamp(c-sample,-16,10)*.47
    })
    const ref=guides[a.face]?.packed?null:guides[a.face],originalSkin=ref&&pixels('neutral-'+a.face)
    const highCollar=!plain&&['mantle','cape'].includes(a.cloak)
    const strong=a.top==='zoro'&&!plain&&a.build==='muscular'
    for(let i=0;i<208;i++){
      const x=(i+.5)/4-26,r=Math.abs(x)
      const base=Math.max(1,x<0?left:right)
      const chin=edge(x)
      // Soft penumbra cast to the right by the warm light on the left.
      const fall=.25*edge(x-3.1)+.5*edge(x-1.5)+.25*edge(x)
      const slope=r/base
      for(let j=0;j<184;j++){
        const y=34+(j+.5)/4
        const muscle=strong?.6*(1-soft(y,51,58)):0
        const width=base*(1+.06*(1-soft(y,origin-14,origin)))+muscle
        const original=index(x*base/width,Math.max(origin,y))
        const opacity=source[original+3]
        if(!opacity)continue
        const extension=1-soft(y,origin+(strong?4:0),origin+6)
        const reach=(1-soft(y,62,77))*(1-soft(slope,.86,1.28))
        const contact=Math.exp(-Math.max(0,y-chin)*.63)
        const castShadow=1-soft(y,fall+1.4,fall+9.5)
        const tendon=Math.abs(r-Math.max(0,(73-y)*.57))
        const hollow=(1-soft(tendon,0,3.8))*soft(y,chin,chin+5)
        const cuff=highCollar?.14*soft(y,65,72):0
        const shade=(.20*contact+.225*castShadow+.06*hollow+cuff)*reach
        const strength=Math.max(soft(reach,0,.45),extension)
        if(!strength)continue
        const n=(j*208+i)*4
        const light=soft(-x,2,10)*soft(y,chin,chin+3)*(1-soft(y,58,68))*8
        // Fit a strip of the actual neck between the jaw and collar.
        // The contour follows the face, but cannot move the shoulders.
        let sample=0,mix=0
        if(ref&&y>chin&&slope<1){
          const [l,r,bottom]=ref.neck
          const u=Math.round((l+r)/2+x/base*(r-l)*.455)
          const canonical=(u-ref.center[0])*10/ref.sep
          const jaw=ref.center[1]+native[clamp(120+Math.round(6*canonical),0,240)]*ref.sep/10
          const v=Math.round(jaw+2+(y-chin)*ref.sep/10)
          if(v<bottom){
            sample=4*(originalSkin.width*v+u)
            mix=.77*(1-soft(slope,.65,1))*(1-soft(y,58,70))*(1-soft(v,bottom-13,bottom))
            mix*=originalSkin.data[sample+3]/255
          }
        }
        for(let q=0;q<3;q++){
          const color=source[original+q]+bridge[q]*reach
          let value=color*(1-shade*[.84,1.06,1.08][q])+light
          if(mix){
            const d=originalSkin.data
            const native=a.skin==='sand'?d[sample+q]:complexion(d[sample],d[sample+1],d[sample+2],target,q)
            value=blend(value,native,mix)
          }
          p[n+q]=value
        }
        p[n+3]=opacity*strength*soft(y,34,37)
      }
    }
  })
  g.drawImage(layer,-26,34,52,46)
}
function tallEars(g,offset){
  const t=sourcePart('randolph')
  g.save()
  g.translate(0,offset);g.rotate(pose('randolph').turn);g.scale(10/t.sep,10/t.sep)
  g.drawImage(t.props.tall,-t.center[0],-t.center[1])
  g.restore()
}
function drawEars(g,a){
  const key=earStyle(a)
  if(a.face==='randolph'&&a.ears==='round'){
    // The ear roots can sit beneath ordinary hair. The ears that come
    // through the top of Randolph's hat are painted over its crown below.
    if(a.hat!=='randolph')tallEars(g,15)
    return
  }
  if(!key)return
  const p=atlas['ear-'+key]??=earArt(key,art,make)
  const {image,ew,eh,flip}=p
  const target=a.skin==='sand'?anchors(a).tone:rgb(tint(a,'skin'))
  const source=guides[key].tone
  const layer=texture('ear/'+key+'/'+a.face+'/'+a.skin,image.width,image.height,out=>{
    const d=image.data
    for(let i=0;i<d.length;i+=4)if(d[i+3]){
      for(let q=0;q<3;q++)out[i+q]=key==='koby'?d[i+q]*target[q]/[250,211,175][q]:d[i+q]*target[q]/source[q]
      out[i+3]=d[i+3]
    }
  })
  const small=a.ears==='small',h=eh*(small?.74:1),w=ew*(small?.8:1)
  const root=(guides[a.face]?temple(a.face):(jaw[a.face]?.[0]||1)*20)-(small?3.2:3.75)
  for(const sign of [-1,1]){
    g.save();g.scale(sign,1);g.translate(root+w/2,4.7)
    // The part hidden by the side of the face continues to the lobe.
    g.fillStyle='rgb('+target.map(x=>Math.round(x*.78)).join(',')+')'
    g.beginPath();g.ellipse(-w*.26,h*.12,w*.48,h*.34,0,0,Math.PI*2);g.fill()
    g.scale(flip?1:-1,1)
    g.drawImage(layer,-w/2,-h/2,w,h)
    g.restore()
  }
}

export function faceArt(b,a,hairColor,skin,finish){
  const {g,line:L,path:P,both}=b
  const side=(jaw[a.face]||jaw.classic)[0],sy=eyeLine(a)
  const scale=profileScale(a)
  g.save();g.translate(0,sy-33)
  g.save();g.translate(0,33);g.scale(scale,scale)
  drawEars(g,a)
  finish?.('11-ears')
  if(finish){
    for(const [index,[name,part]] of Object.entries(faceLayers(a)).entries()){
      g.drawImage(part,-340/6,-315/6,680/6,680/6)
      finish('12-'+index+'-'+name)
    }
  }else g.drawImage(faceTexture(a),-340/6,-315/6,680/6,680/6)
  faceTraits(g,a,anchors(a),anchors(a,'eyeShape'),finish,art)
  g.restore()
  if(a.age!=='adult')both(()=>{
    L('M14 36 L17 37 M15 38 L17 39 M6 45 L9 50','#69372b88',.36)
    if(a.age==='elder')L('M5 36 Q13 40 16 37 M4 22 H13 M3 25 H9 M16 40 L18 42 M5 56 L9 54','#68322280',.46)
  })
  const scar={brow:'M-16 19 L-12 30 M-11 35 L-7 46',cheek:'M8 46 L20 38',cross:'M-18 37 L-7 48 M-17 47 L-9 38'}[a.scar]
  if(scar){L(scar,'#ffded7b8',1.45);L(scar,'#943928bb',.86)}
  if(a.template==='feral'){
    both(()=>L('M14 42 L19 40 M14 45 L18 44','#53372abf',.78))
    P('M-3 43 Q0 42 3 43 L0 45Z','#53372a',null)
  }
  finish?.('15-marks')
  earDetails(b,a,skin,side)
  finish?.('16-ear-details')
  g.save();g.translate(0,33);g.scale(scale,scale);paintHair(g,a,hairColor);g.restore()
  finish?.('17-hair-front')
  g.save();g.translate(0,33);g.scale(scale,scale)
  headwear(g,a)
  g.restore()
  finish?.('17-hat-front')
  if(a.face==='randolph'&&a.ears==='round'&&a.hat==='randolph'){
    g.save();g.translate(0,33);g.scale(scale,scale);tallEars(g,0);g.restore()
  }
  finish?.('18-tall-ears')
  if(a.goggles==='aviators'&&!['straw','randolph'].includes(a.hat)){
    g.save();g.translate(0,33);g.scale(scale,scale);g.drawImage(art.aviators,-25,a.hair==='bald'?-anchors(a).crown:-43,50,18.9);g.restore()
  }
  finish?.('18-top-glasses')
  embellish(b,a,hairColor,skin,side)
  g.restore()
}
// The same isolated woven hat supplies both planes for every head.
export function straw(g,front){
  g.save()
  if(front){
    g.beginPath();g.moveTo(-56,-61);g.lineTo(-56,-8)
    g.quadraticCurveTo(0,-41,56,-8);g.lineTo(56,-61);g.closePath();g.clip()
  }
  g.drawImage(art['cut-n'],-56,-54,112,68)
  g.restore()
}
export function headwear(g,a){
  if(a.hat==='straw')straw(g,true)
  if(a.hat==='randolph'){
    const {x,y,sep,front:[sx,sy,w,h,l,t]}=planes.randolph
    g.save()
    if(a.face!=='randolph'){g.translate(-1,-10);g.scale(.9,.9)}
    g.rotate(pose('randolph').turn);g.scale(10/sep,10/sep)
    g.drawImage(art['hair-randolph'],sx,sy,w,h,l-x,t-y,w,h)
    g.restore()
  }
}
function drawPart(g,a,name,kind){
  const t=sourcePart(name)
  const target=guides[a.face]
  const fit=target?widthOf(target)/widthOf(t):4/widthOf(t)
  const k=10/t.sep*(name===a.face?1:clamp(fit,.9,1.12))
  g.save();g.rotate(pose(name).turn);g.scale(k,k)
  g.drawImage(t.props[kind],-t.center[0],-t.center[1])
  g.restore()
}
// Ears and earlobe accessories sit between the back and the fringe.
// Eyewear, horns and headwear remain in front.
function earDetails(b,a,skin,side){
  if(a.ears==='none')return
  const {both,g}=b
  const original=a.template!=='skeletal'&&a.face===a.earrings&&a.ears===a.face
  if(original){
    g.save();g.translate(0,33);g.scale(profileScale(a),profileScale(a))
    if(a.face==='zoro')g.translate(.05,-3.6)
    if(a.face==='nami')g.translate(0,-1.7)
    if(a.face==='carina')g.translate(0,-2.4)
    drawPart(g,a,a.face,'jewel')
    g.restore()
  }
  both(()=>{
    if(a.ears==='pointed')prop(g,'pointed',17*side,22,25,24,skin)
    if(a.ears==='fins')prop(g,'fins',17*side,21,31,30)
    let ex=(a.ears==='small'?17.4:20)*side
    if(!original&&a.earrings==='nami')g.drawImage(art.extras,210,202,117,120,ex-1.6,41.5,3.2,3.3)
    if(!original&&a.earrings==='carina')g.drawImage(art.extras,1190,84,143,354,ex-4,41,4.4,11)
    if(a.earrings==='hoops')prop(g,'hoops',ex-2.6,42,5.2,8.5)
    if(a.earrings==='sapphire')prop(g,'sapphire',ex-3.1,42,6.2,16)
    if(a.earrings==='ruby')prop(g,'ruby',ex-2.7,41.5,5.4,6)
  })
  if(!original&&a.earrings==='zoro'){
    const lobe=a.face==='zoro'&&a.ears!=='small'
    g.drawImage(art.extras,680,92,160,342,lobe?15.6:16.2*side,lobe?42.1:40.5,6.6,14.2)
  }
}
export function embellish(b,a,hairColor,skin,side=1){
  const {both,g}=b
  const head=a.template!=='skeletal'
  if(!head)earDetails(b,a,skin,side)
  if(head){
    g.save();g.translate(0,33);g.scale(profileScale(a),profileScale(a))
    if(a.face==='sanji'&&a.mouth==='sanji')drawPart(g,a,'sanji','smoke')
    g.restore()
  }
  both(()=>{
    if(a.ears==='fox')prop(g,'fox',12,-28,31,37,hairColor)
    if(a.horns==='ram')prop(g,'ram',13,-6,36,35)
    if(a.horns==='spires')prop(g,'spires',10,-37,38,50)
    if(a.horns==='crown')prop(g,'crown',10,-14,21,29)
  })
  if(!head&&a.eyewear==='glasses'){
    const w=a.face==='koby'?47:44
    g.drawImage(art.extras,46,642,449,205,-w/2,34-w*.226,w,w*.452)
  }
  if(!head){
    g.save();g.translate(0,33);headwear(g,a);g.restore()
  }
}
