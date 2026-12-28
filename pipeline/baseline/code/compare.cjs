const fs=require('fs'),{loadImage,createCanvas}=require('@napi-rs/canvas'),sharp=require('sharp')
sharp.cache(false);sharp.concurrency(1)
function block(g,x,y,w,h,color,arc=0){
 g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,arc);g.fill()
}
function label(g,s,x,y,color,size,face='sans-serif',max=900){
 g.fillStyle=color;g.font=size+'px '+face;g.fillText(s,x,y,max)
}
function photo(g,im,x,y,w,h,scale,cx,cy,rad=12){
 g.save();g.beginPath();g.roundRect(x,y,w,h,rad);g.clip()
 const grad=g.createLinearGradient(x,y,x,y+h);grad.addColorStop(0,'#556b7e');grad.addColorStop(.52,'#93a4ae');grad.addColorStop(1,'#526678')
 block(g,x,y,w,h,grad)
 g.imageSmoothingQuality='high';g.drawImage(im,x+w/2-cx*scale,y+h/2-cy*scale,im.width*scale,im.height*scale);g.restore()
}
const paper='#f3efdf',sub='#bccdda',gold='#e9bf86',ink='#101b26'

function center(g,t,x,y,c,s,face='sans-serif',max=900){g.textAlign='center';label(g,t,x,y,c,s,face,max);g.textAlign='left'}
const bg='#1c2b3a'

const old=require('../cal/baseline.json').items,now=require('../cal/report.json').items
async function panel(keys,name,full=false){
 const h=full?359:280,step=h+48,gap=full?246:342,w=gap*3+60,cv=createCanvas(w,step*keys.length+138),g=cv.getContext('2d')
 block(g,0,0,w,cv.height,ink)
 label(g,'FORMWRIGHT     /     TRIAL 15     •     '+(full?'BODY PROPORTIONS':'HEAD AND SHOULDERS'),28,39,gold,20)
 for(let [i,t] of ['OPV reference','Trial 14','Trial 15'].entries())center(g,t,31+gap*(i+.5),89,i===2?gold:sub,24)
 for(const [j,k] of keys.entries()){
   const p=old.find(a=>a.key===k),q=now.find(a=>a.key===k),r=require('../cal/fits.json').find(a=>a.key===k)
   const ims=await Promise.all(['cal/ref/'+k+'.webp','cal/previous/'+k+'.webp','cal/renders/'+k+'-after.webp'].map(f=>loadImage(f)))
   const y=106+step*j
   let z=full?.277:Math.min(.83,(gap-15)/(r.balance.frame*r.balance.width[1]+35),.88*280/(Math.max(120,(r.mat.seat-r.top)*r.balance.faceGain)+68))
   const a=r.ref,rz=full?.42:Math.min((gap-12)/Math.min(545,.57*a.shoulders),z*(r.balance.fwidth/(a.px*.537)))
   label(g,p.name,34,y+24,paper,23,'serif')
   const info=require('../cal/comparison.json').find(z=>z.key===k),a0=info.before,a1=info.after
   const words=full?'Hip to ground   '+a0.leg+' → '+a1.leg+' px':Math.abs(a1.face-a0.face)>1?'Face width   '+Math.round(a0.face)+' → '+Math.round(a1.face)+' px':Math.abs(a1.frame-a0.frame)>5?'Shoulder span   '+a0.frame+' → '+a1.frame+' px':r.balance.frame>380?'Head and shoulder scale retained':'Centre offset   '+Math.round(a0.centre)+' → '+Math.round(a1.centre)+' px'
   g.textAlign='right';label(g,words,w-34,y+24,gold,19,'sans-serif',gap*1.52);g.textAlign='left'
   for(const [i,t] of ims.entries()){
    const m=i===1?p:q, yShift=r.mat.seat-r.top<200&&r.balance.frame>=385?70:-Math.max(3,((r.mat.seat-r.top)*r.balance.faceGain*.84-140)*.54)
    const scale=i?z:rz
    photo(g,t,34+i*gap,y+34,gap-8,h,scale,full?t.width/2:i?m.x:a.fx*.537,full?t.height/2:i?m.y+yShift:a.cy*.537+yShift*z/rz,10)
   }
 }
 fs.writeFileSync(name+'.png',cv.toBuffer('image/png'))
}
;(async()=>{await panel(['17','32','50','45'],'Formwright-Comparison-15');await panel(['04','07','31','47'],'Formwright-Shorter-15',true);if(process.env.EXTRA)await panel(['01','08','26','27','20','39'],'review/more',true)})().catch(err=>{console.error(err);process.exit(1)})


