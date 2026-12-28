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


const rows=require('../source/sample.json'),fit=require('../balanced.json'),plan=require('../routes.json'),shapes=require('../comparison.json')
const palette=['#8cddc4','#f3c88a','#ff9b90','#c4cce1'],rates=['Promising','Needs work','Rebuild','Held']
const notes=process.argv.includes('--review')?null:fs.readFileSync('review/notes.txt','utf8').trim().split(/\r?\n/)
async function imgs(k,held){
 const p=['source/layers/'+k+'/reference.webp']
 if(!held)p.push('old/'+k+'.webp','renders/'+k+'-after.webp')
 return await Promise.all(p.map(f=>loadImage(f)))
}
function reach(im){
 let r=205,ts=createCanvas(864,1280),g=ts.getContext('2d')
 g.drawImage(im,0,0)
 let d=g.getImageData(0,0,864,1280).data
 for(let i=3;i<d.length;i+=4)if(d[i]>84)r=Math.max(r,Math.abs((i>>2)%864-432))
 return r
}
async function preview(){
 for(let off=0;off<50;off+=10){
    const c=createCanvas(1552,1710),g=c.getContext('2d')
    block(g,0,0,1552,1710,ink)
    for(let i=0;i<10;i++){
       const r=rows[off+i],route=plan[off+i],k=r.key,x=i%2*776,y=(i>>1)*342
       const q=fit.find(a=>a.key===k),m=shapes.find(a=>a.key===k),[ref,old,now]=await imgs(k,!q)
       label(g,k+'   '+r.name+'   '+route.route+'   '+(route.reasons.join(', ')||route.checks.join(', ')),x+12,y+22,gold,18,'sans-serif',750)
       photo(g,ref,x+2,y+30,182,308,.335,275,412,3)
       if(!q){photo(g,ref,x+191,y+30,580,308,.49,275,330,3);continue}
       const z=Math.min(.24,73/Math.max(reach(old),reach(now)))
       for(let [j,u] of [old,now].entries())photo(g,u,x+186+j*152,y+30,151,308,z,432,1261-152/z,2)
       const t=m.after,zoom=Math.min(1.48,235/Math.max(135,t.face*1.95))
       photo(g,now,x+492,y+30,279,308,zoom,t.headX,t.headY-38,3)
    }
    await sharp(c.toBuffer('image/png')).resize(1120).jpeg({quality:92}).toFile('review/batch'+off+'.jpg')
    global.gc?.()
 }
}
async function all(){
 const width=2310,height=4182,c=createCanvas(width,height),g=c.getContext('2d')
 const totals=rates.map((t,i)=>notes.filter(r=>+r[3]===i).length)
 block(g,0,0,width,height,ink)
 label(g,'FORMWRIGHT     /     FIT STUDY    15',37,51,gold,25)
 label(g,'50 new characters',35,121,paper,57,'serif')
 label(g,'Read each row from left to right. The reference is followed by the same artwork fitted with the old and new rules.',36,170,sub,25)
 for(let i=0;i<4;i++){block(g,1110+i*289,62,273,58,bg,12);center(g,totals[i]+'    '+rates[i],1246+i*289,101,palette[i],25)}
 for(let i=0;i<50;i++){
   const k=rows[i].key,x=35+i%5*451,y=202+Math.floor(i/5)*391,n=+notes[i][3],held=n===3
   const [ref,old,now]=await imgs(k,held)
   block(g,x,y,437,379,bg,16)
   label(g,k,x+13,y+32,gold,19)
   label(g,rows[i].name,x+48,y+32,paper,22,'sans-serif',224)
   g.textAlign='right';label(g,rates[n],x+423,y+31,palette[n],19);g.textAlign='left'
   if(!held){
     const z=Math.min(.22,66/Math.max(reach(old),reach(now)))
     photo(g,ref,x+10,y+47,137,284,.247,275,412,6)
     for(const [j,o] of [old,now].entries())photo(g,o,x+150+j*140,y+47,137,284,z,432,1268-141/z,6)
     for(let [j,l] of ['Source','Trial 14','Trial 15'].entries())center(g,l,x+78+j*140,y+361,j===2?gold:sub,18)
   }else{
     photo(g,ref,x+10,y+47,417,284,.334,275,412,6)
     center(g,'Source only   ·   '+plan[i].reasons[0],x+218,y+361,sub,18,'sans-serif',390)
   }
   global.gc?.()
 }
 label(g,'Manual review of the default poses    /    These are training bodies. Held entries are included in the total of 50.',38,4154,sub,23)
 fs.writeFileSync('Formwright-Trial-15.png',c.toBuffer('image/png'))
}
;(notes?all():preview()).catch(err=>{console.error(err);process.exit(1)})
