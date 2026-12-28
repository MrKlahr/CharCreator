import {grips} from './equipment.mjs'
import {loadArt,backLocks,equipmentFit,outfitLayer,sizeNeck,joinNeck,equipmentBack,collar,compass,faceArt,embellish} from './paint.mjs'
import {options,tint} from './model.mjs'
// All drawing coordinates are relative to the centre of the crown.
// Independently measured landmarks keep fitted items on the selected body.
// centre correction, shoulder, ribs, waist, hip, thigh, calf centre, calf radius, wrist, hem
const fits=[
 [2,54,38,34,41,44,31,13,74,330],[2,66,43,39,48,54,36,16,75,330],
 [2,78,50,42,52,61,40,21,97,328],[2,77,52,62,68,70,41,22,101,336],
 [1,51,34,30,44,46,32,14,73,321],[2,58,37,35,51,55,36,16,74,325],
 [2,65,41,37,54,60,38,19,88,324],[1,67,49,56,74,78,39,22,104,332]]
const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v))
const rgb=s=>s.match(/[a-f\d]{2}/gi).map(n=>parseInt(n,16))
const mix=(s,t,k)=>{let b=rgb(t);return '#'+rgb(s).map((v,i)=>Math.round(v+(b[i]-v)*k).toString(16).padStart(2,'0')).join('')}
const dark=(s,k=.42)=>mix(s,'#151326',k), light=(s,k=.34)=>mix(s,'#fff0c5',k)
const ink='#241e2a', gold='#e6b66c',shine='#fff1bc', brass='#956137', hide='#693e2d',leather='#452b28'
const empty={top:'basic',bottom:'shorts',footwear:'bare',hat:'none',earrings:'none',eyewear:'none',goggles:'none',bandage:'none',wrist:'bare',cloak:'none',weapon:'none'}
const atlas=new Map(),layers=new Map()
let sheet,makeCanvas
export function prepare(image,create=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h}),images){
  sheet=image;makeCanvas=create;loadArt(images,create);atlas.clear();layers.clear()
}
const W=288,H=524
function isolate(index){
  if(atlas.has(index))return atlas.get(index)
  const c=makeCanvas(W,H),g=c.getContext('2d',{willReadFrequently:true})
  const x=192+384*(index%4)-fits[index][0],y=index>=4?712:47
  g.drawImage(sheet,x-W/2,y-3,W,H,0,0,W,H)
  const {data}=g.getImageData(0,0,W,H)
  const fabric=new Float32Array(W*H)
  for(let n=0;n<data.length;n+=4){
    let i=n/4,x=Math.abs(i%W-W/2),y=Math.floor(i/W)-3
    let [r,bg,b]=[data[n],data[n+1],data[n+2]]
    // Soft matte against the cool-white card. Keep detail inside the figure.
    let alpha=clamp((225-bg)/36)
    data[n+3]=alpha*255
    if(alpha>0&&alpha<1){
      for(let j=0;j<3;j++)data[n+j]=clamp((data[n+j]-[248,249,251][j]*(1-alpha))/alpha,0,255)
    }
    if(y>=69&&y<=fits[index][9]+5){
      fabric[i]=clamp((36-(r-b))/24)*clamp((200-bg)/43)
      if(y>225 && x<fits[index][5]-1 && y<fits[index][9]-6)fabric[i]=1
    }
  }
  atlas.set(index,{data,fabric})
  return atlas.get(index)
}
function plate(index,a){
  const key=[index,a.skin,a.top,a.bottom,a.face].join('/')
  if(layers.has(key))return layers.get(key)
  const {data,fabric}=isolate(index)
  const c=makeCanvas(W,H),g=c.getContext('2d')
  const pic=g.createImageData(W,H),p=pic.data
  const skin=rgb(tint(a,'skin')),dye=tint(a,'dye')
  const shirt=rgb(({scout:'#364255',guard:'#657487',wrap:dark(dye,.19)})[a.top]||'#807c80')
  const pants=rgb(({trousers:'#404452',ranger:'#42383b'})[a.bottom]||'#7b787c')
  for(let i=0;i<W*H;i++){
    const y=Math.floor(i/W)-3,x=i%W-W/2
    const profile={wide:.135,soft:.08,angular:-.105,classic:0}[a.face]*clamp((y-5)/25)*clamp((64-y)/16)
    const s=i+Math.round(x/(1+profile)-x)
    const n=s*4,m=i*4
    if(!data[n+3])continue
    const cloth=fabric[s]
    const leg=y>=fits[index][9]-6 && Math.abs(x)<85
    const lower=y>=(index<4?228:220)
    const covered=leg&&a.bottom!=='shorts'
    const material=lower?pants:shirt
    const v=data[n+1],skinLight=(v-170)/160,clothLight=(v-122)/115
    for(let k=0;k<3;k++){
      const natural=data[n+k]+(skin[k]-[226,171,139][k])*(1+skinLight*.55)
      const fabricValue=material[k]+clothLight*(material[k]*.60+47)
      const hideLeg=material[k]*.91+skinLight*65
      p[m+k]=cloth*fabricValue+(1-cloth)*(covered?hideLeg:natural)
    }
    p[m+3]=data[n+3]
  }
  g.putImageData(pic,0,0)
  if(layers.size>24)layers.delete(layers.keys().next().value)
  layers.set(key,c)
  return c
}
export function bodyBase(frame,build){
  const index=(frame==='female'?4:0)+options.build.indexOf(build)
  const c=makeCanvas(W,H),g=c.getContext('2d')
  const a={...empty,frame,build,template:'humanoid',face:'classic',skin:'sand',neck:'natural',age:'adult',eyes:'hazel',mouth:'natural',eyeShape:'almond',nose:'natural',expression:'neutral',beard:'none',dye:'oxblood'}
  const body=plate(index,a)
  g.translate(144,3);g.save()
  g.beginPath();g.rect(-144,60,288,464);g.clip();g.drawImage(body,-144,-3);g.restore()
  joinNeck(g,a,body,true)
  return c
}
function brushes(g){
  function path(d,fill=null,stroke=ink,t=1.1){
    const p=new Path2D(d)
    if(fill){g.fillStyle=fill;g.fill(p)}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=t;g.stroke(p)}
  }
  function line(d,color=ink,t=1){path(d,null,color,t)}
  function oval(x,y,w,h,fill,stroke=null,t=1){
    g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fillStyle=fill;g.fill()
    if(stroke){g.lineWidth=t;g.strokeStyle=stroke;g.stroke()}
  }
  function grad(x,y,u,v,...colors){let p=g.createLinearGradient(x,y,u,v);colors.forEach((s,i)=>p.addColorStop(i/(colors.length-1),s));return p}
  function both(fn){for(let side of [-1,1]){g.save();g.scale(side,1);fn(side);g.restore()}}
  return {path,line,oval,grad,both,g}
}
function attachments(b,a,f,h,dye){
  const {g,path:P,line:L,grad:G,oval:O}=b
  const [,sh,r,w,hip]=f, edge=dark(dye,.65)
  if(a.tail!=='none'){
    g.save();g.translate(hip-30,230)
    let color=a.tail==='brush'?h:a.tail==='finned'?'#477a80':dye
    if(a.tail==='brush'){
      P('M-16 0 Q33 65 79 31 C135 -14 86 -61 136 -110 L132 -95 Q148 -121 169 -147 Q174 -85 180 -68 L174 -72 Q189 -25 172 16 L170 9 C151 85 60 136 -22 27Z',G(100,-76,180,51,light(color),color,dark(color,.55)))
      P('M111 -57 Q116 -95 136 -110 L132 -95 Q148 -121 169 -147 Q174 -85 180 -68 L174 -72 Q183 -44 178 -17 L162 -43 L162 -24 L138 -61 L138 -40 Z',G(136,-120,174,-20,'#fff3cf','#ceab81'))
      L('M75 64 Q114 49 127 0 M94 66 Q140 37 148 -8 M103 70 Q156 34 162 0',light(h,.16),1.6)
    }else{
      L('M-19 8 C89 130 153 32 132 -57',ink,18)
      L('M-19 8 C89 130 153 32 132 -57',color,15)
      L('M-20 1 C83 123 143 34 127 -63',light(color),2)
      if(a.tail==='spade')P('M133 -32 L103 -47 L117 -46 L116 -98 L153 -52 L140 -55Z',color)
      else{
        P('M131 -36 Q96 -48 88 -112 Q125 -98 132 -77 Q140 -104 166 -117 Q167 -57 131 -36Z',G(130,-115,130,-35,'#d0ecdb','#60aaab',color))
        L('M131 -40 L131 -78 M132 -44 Q113 -62 99 -92 M135 -49 Q154 -74 159 -99','#2d576b',1.8)
      }
    }
    g.restore()
  }
  equipmentBack(g,a,f,dye)
}
function skullFace(b,a,skin){
  const {path:P,line:L,oval:O,grad:G,both}=b
  const bone=G(-19,11,14,55,light(skin,.75),light(skin,.28),dark(skin,.23))
    P('M-17 45 Q-22 47 -21 37 C-30 -10 30 -10 21 37 Q22 47 16 45 L11 49 L10 60 L0 64 L-11 59 L-12 49Z',bone)
    both(()=>{O(10,33,8,8,ink);O(10,34,2.4,2.4,tint(a,'eyes'));L('M2 41 L4 47 L1 46',ink,2.4);L('M5 51 L5 57 M9 50 L9 55',ink,.85)})
    L('M-11 51 Q1 57 11 51',ink,1)
}
function skeleton(b,a,f){
  const {path:P,line:L,grad:G,oval:O,both,g}=b
  const [,sh,r,w,hip,th,lc,lr,wr]=f,cream=light(tint(a,"skin"),.33),tan=dark(cream,.28)
  const bone=(d,k)=>{L(d,ink,k+2);L(d,tan,k);L(d,cream,k*.6)}
  bone('M0 39 V232',14)
  both(()=>{
    bone('M1 81 L'+(sh-13)+' 101 L'+(wr-10)+' 169 L'+wr+' 237',12)
    bone('M'+(wr-6)+' 167 L'+(wr-6)+' 235',5)
    for(let i=0;i<5;i++)bone('M'+(wr-6+3*i)+' 238 l'+(i-3)+' '+(34-i),3)
    O(wr-10,171,8,7,cream,ink);O(wr,237,8,7,cream,ink)
    bone('M'+(lc*.8)+' 232 L'+lc+' 343 L'+lc+' 487 L'+(lc+17)+' 510',14)
    bone('M'+(lc+9)+' 346 L'+(lc+6)+' 472',5)
    O(lc,346,10,9,cream,ink)
    for(let i=0;i<4;i++)bone('M'+(lc+i*2)+' 486 l'+(i*4-7)+' 25',5)
    g.save();g.scale(r/43,1)
    for(let i=0;i<7;i++)bone('M1 '+(85+i*13)+' q'+(29+Math.sin(i/2)*19)+' -11 36 16 Q32 '+(124+i*12)+' 6 '+(122+i*12),6)
    P('M0 215 Q18 193 44 204 Q46 229 32 247 L0 257Z',cream)
    O(19,235,8,9,ink)
    g.restore()
  })
}
// The optional receiver gets one transparent, aligned plane at a time.
// It consumes the current bitmap synchronously. Normal renders neither
// copy pixels nor change their drawing order.
export function render(canvas,a,view='body',plain=false,receive=null) {
  const g=canvas.getContext('2d'),width=canvas.width,height=canvas.height
  const index=(a.frame==='female'?4:0)+options.build.indexOf(a.build)
  const f=fits[index],d=tint(a,'dye'),skin=tint(a,'skin')
  if(plain)a={...a,...empty}
  let h=tint(a,'hairColor')
  if(a.age==='elder')h=mix(h,'#e1dddb',.8)
  if(a.age==='mature')h=mix(h,'#c9bfb1',.27)
  const giant=a.template==='giant'
  const high=['randolph','conis','baby5','monet','isuka','momonga'].includes(a.face)
  const [ww,hh,top,offsetX=0]=({portrait:a.face==='randolph'?[174,169,-52]:a.horns==='spires'||['straw','randolph'].includes(a.hat)?[166,162,-44]:high?[158,154,-36]:[151,147,-27],face:a.face==='randolph'?[131,134,-52]:['straw','randolph'].includes(a.hat)?[135,134,-46]:high?[117,121,-36]:[109,115,-30],eyes:[57,31,17],lips:[44,28,36],nose:[33,22,32],jaw:[73,70,-4],ears:[91,55,7],cuff:[112,112,175,63],boots:[159,166,356],pants:[184,201,180],arms:[217,180,118],gear:[370,569,-45],torso:[161,181,54],bust:a.cloak==='compass'?[222,213,-33]:[177,204,-31],body:[540,640,-119],token:[540,640,-119],compare:[355,609,-88]})[view]
  g.clearRect(0,0,width,height);g.save()
  const k=Math.min(width/ww,height/hh)
  const whole=['body','token','compare'].includes(view)
  if(!whole&&view!=='gear')a={...a,weapon:['blueblade','harp'].includes(a.weapon)?a.weapon:'none',tail:'none'}
  const gearFit=equipmentFit(a,f)
  g.translate(width/2-k*offsetX,whole?height-ks(521):height/2-ks(hh/2+top))
  function ks(v){return v*k}
  g.scale(k,k)
  if(whole){
    const ratio=(1+(a.height-178)/550)*(view==='compare'&&a.horns==='spires'?.98:1)
    g.translate(0,516);g.scale((giant?1.15:1)*ratio,ratio);g.translate(0,-516)
  }
  g.lineJoin='round';g.lineCap='round'
  const finish=receive?name=>{
    g.save();g.resetTransform()
    receive(name,canvas)
    g.clearRect(0,0,width,height);g.restore()
  }:null
  const b=brushes(g)
  attachments(b,a,gearFit,h,d)
  finish?.('01-equipment-back')
  backLocks(g,a,h,finish)
  finish?.('04-hair-back')
  if(a.cloak==='compass')compass(g,f,true)
  finish?.('05-cape-lining')

  const base=()=>plate(index,{...a,...empty,face:'classic'})
  const skeletal=a.template==='skeletal'
  if(plain){
    if(skeletal)skeleton(b,a,f)
    else {const body=sizeNeck(base(),a);g.save();g.beginPath();g.rect(-144,60,288,464);g.clip();g.drawImage(body,-144,-3);g.restore();joinNeck(g,a,body,true)}
  }else{
    if(skeletal)skeleton(b,a,f)
    const outfit=sizeNeck(outfitLayer(a,f,base),a)
    g.drawImage(outfit,-144,-3,288,524)
    finish?.('06-body-and-outfit')
    collar(g,a,f,d,true)
    finish?.('07-collar-back')
    if(!['torso','boots','arms','pants','cuff'].includes(view))joinNeck(g,a,outfit,false)
    finish?.('08-neck')
    grips(g,a,gearFit,()=>equipmentBack(g,{...a,hat:'none',cloak:'none'},gearFit,d))
    finish?.('09-grips')
    collar(g,a,f,d)
    if(a.cloak==='compass')compass(g,f,false)
    finish?.('10-collar-front')
  }
  if(!['torso','boots','arms','pants','cuff'].includes(view)){
    if(skeletal){skullFace(b,a,skin);embellish(b,a,h,skin)}
    else faceArt(b,a,h,skin,finish)
    finish?.('19-accessories')
  }
  g.restore()
}
