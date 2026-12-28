// Mask export + independent landmark registration. No names or per-image overrides.
const fs=require('node:fs'),sharp=require('sharp'),crypto=require('node:crypto'),assert=require('node:assert/strict')
const {createCanvas,loadImage}=require('@napi-rs/canvas')
sharp.cache(false);sharp.concurrency(1)
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),mix=(a,b,k)=>a+(b-a)*k
const mean=a=>a.reduce((x,y)=>x+y,0)/Math.max(1,a.length)
const hash=v=>crypto.createHash('sha256').update(v).digest('hex')
const classes='unassigned hair headwear face eyes eyewear ears earwear nose mouth neck neckwear topwear handwear bottomwear legwear footwear tail wings objects'.split(' ')
const names=['face','ears','hair','headwear','eyewear','earwear','eyes','nose','mouth']
const raw=(b,w,h)=>sharp(b,{raw:{width:w,height:h,channels:4}})
const outPNG=async(b,w,h)=>raw(b,w,h).png({compressionLevel:3}).toBuffer()
const write=(p,x)=>fs.writeFileSync(p,JSON.stringify(x,null,2))
function pct(a,k){return a.length?a[Math.floor(clamp(k,0,1)*(a.length-1))]:0}
function quant(a,k){return pct(a.slice().sort((x,y)=>x-y),k)}
const mid=a=>quant(a,.5)
function guides(data,L,U,w,h,det){
 const heads=det.heads.filter(b=>b[1]<h*.55).sort((a,b)=>b[4]-a[4])
 const f=det.faces[0],k=f?.keypoints||[],fb=f?.bbox,head=heads[0]
 const point=a=>[mean(a.map(p=>p[0])),mean(a.map(p=>p[1]))]
 const l=point(k.slice(11,17)),r=point(k.slice(17,23)),eye=point([l,r]),chin=k[2],dist=r[0]-l[0]
 let line=Math.atan2(r[1]-l[1],dist),land=!!(fb&&fb[4]>=.60&&dist>.03*w&&
  dist<.55*w&&chin[1]>eye[1]+dist*.40&&chin[1]<eye[1]+dist*2.35&&eye[1]<h*.55&&Math.abs(line)<.38)
 const center=land?eye[0]:head?(head[0]+head[2])/2:fb?(fb[0]+fb[2])/2:w*.5
 const search=land?clamp(dist*1.72,.10*w,.44*w):head?clamp((head[2]-head[0])*.65,.14*w,.48*w):.36*w
 const ymax=Math.floor(Math.min(h*.60,land?chin[1]+dist*.35:head?head[3]+search*.22:h*.55))
 const xmin=Math.max(0,Math.floor(center-search)),xmax=Math.min(w,Math.ceil(center+search))
 const xx=[],yy=[],skin=[[],[],[]],ex=[],ey=[]
 let weak=0
 for(let y=0;y<ymax;y+=2)for(let x=xmin;x<xmax;x+=2){
    let i=y*w+x,v=L[i]
    if(data[i*4+3]<100||![3,4,5,8,9].includes(v))continue
    xx.push(x);yy.push(y);weak+=U[i]===1?1:0
    if(v===3)for(let c=0;c<3;c++)skin[c].push(data[i*4+c])
    if(v===4){ex.push(x);ey.push(y)}
 }
 xx.sort((a,b)=>a-b)
 const left=pct(xx,.009),right=pct(xx,.991),base=pct(yy,.996),top=pct(yy,.004),fw=right-left
 const reliable=xx.length>170&&fw>.045*w&&base-top>.042*h
 const fx=land?eye[0]*.78+chin[0]*.22:reliable?(left+right)*.5:center
 const fy=land?eye[1]:ey.length>25?mid(ey):reliable?mix(top,base,.46):head?mix(head[1],head[3],.65):h*.2
 const cy=land?chin[1]:reliable?base:head?head[3]:fy+w*.12
 const width=land?clamp(fw,dist*1.62,dist*2.6):reliable?fw:head?.58*(head[2]-head[0]):w*.24
 const roll=land?line:0
 const shade=skin.map(a=>quant(a,.61)), flags=[]
 if(!head)flags.push('no head box')
 if(!land)flags.push('weak landmarks')
 if(!reliable)flags.push('weak face mask')
 if(land&&Math.abs(chin[0]-eye[0]+(chin[1]-eye[1])*Math.sin(roll))>dist*.19)flags.push('off-axis jaw')
 if(land&&head&&(eye[0]<head[0]||eye[0]>head[2]||eye[1]<head[1]||eye[1]>head[3]))flags.push('detector conflict')
 if(heads.length>1&&heads[1][4]>.58)flags.push('multiple heads')
 if(land&&reliable&&(Math.abs(cy-base)>.22*width||Math.abs((left+right)/2-fx)>.2*width))flags.push('lower face mismatch')
 if(weak/Math.max(1,xx.length)>.14)flags.push('ambiguous mask')
 if(land&&Math.abs(roll)>.115)flags.push('head tilt')
 if(!ex.length||quant(ex,.99)-quant(ex,.01)<width*.38)flags.push('eyes missing or obscured')
 return {fx,fy,cy,width,roll,land,head:head||null,faceScore:fb?.[4]||0,shade,reliable,flags,eye:land?[l,r]:[],jaw:land?chin.slice(0,2):[fx,cy],weakRate:weak/Math.max(1,xx.length)}
}


async function run(key,paths={}){
 const src=paths.src||'inputs/'+key+'.png',dir=paths.dir||'output/'+key
 const d=paths.det||JSON.parse(fs.readFileSync('output/detections.json'))[key]
 const file=fs.readFileSync(src);assert.equal(hash(file),d.input_sha256)
 const {data,info:{width:w,height:h}}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const L=await sharp(dir+'/labels.png').greyscale().raw().toBuffer()
 const U=fs.existsSync(dir+'/uncertain.png')?await sharp(dir+'/uncertain.png').greyscale().raw().toBuffer():Buffer.alloc(w*h)
 assert(L.length===w*h&&U.length===w*h)
 const guide=guides(data,L,U,w,h,d)
 const summary={key,w,h,errors:0,guide,flags:guide.flags}
 write(dir+'/registration.json',summary)
 return summary
}
module.exports={run,classes}
if(require.main===module)(async()=>{for(const {key} of require('../sample.json')){
 while(!fs.existsSync('output/detections.json')||!fs.existsSync('output/'+key+'/uncertain.png'))await new Promise(r=>setTimeout(r,1100))
 const a=await run(key); console.log(key,a.flags.join(', '))
}})().catch(e=>{console.error(e);process.exitCode=1})