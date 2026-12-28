const {createCanvas:make,loadImage}=require('@napi-rs/canvas'),fs=require('fs'),sharp=require('sharp')
const group=''
sharp.cache(false);sharp.concurrency(1)
async function run(){
 const people=require('../report.json').items
 for(let j=0;j<people.length;j+=10){
   const roster=people.slice(j,j+10),c=make(1140,Math.ceil(roster.length/2)*350),g=c.getContext('2d')
   g.fillStyle='#32404e';g.fillRect(0,0,c.width,c.height)
   for(let [i,r] of roster.entries()){
     const x=i%2*570,y=(i>>1)*350,d='renders/'+r.key
     const [im,ref]=await Promise.all([loadImage(d+'-after.webp'),loadImage('source/layers/'+r.key+'/reference.webp')])
     g.fillStyle='#1b2832';g.fillRect(x,y,569,30);g.font='17px sans-serif';g.fillStyle='white'
     g.fillText(r.key+'   '+r.name+'    '+r.defaultOK+' fit   '+(r.eyes?'':'?')+'   '+(r.reference?'':'weak'),x+10,y+22)
     for(let [src,u,w,s,cx,cy] of [[ref,0,155,Math.min(153/ref.width,318/ref.height),ref.width/2,ref.height/2],[im,155,171,.25,432,640],[im,326,243,.95,r.x,r.y-35]]){
       g.save();g.fillStyle='#778691';g.fillRect(x+u,y+31,w-1,317)
       g.beginPath();g.rect(x+u,y+31,w-1,317);g.clip();g.drawImage(src,x+u+w/2-cx*s,y+190-cy*s,src.width*s,src.height*s);g.restore()
     }
   }
   await sharp(c.toBuffer('image/png')).jpeg({quality:91}).toFile('review/'+group+j+'.jpg')
   global.gc?.()
 }
}
run().catch(e=>{console.error(e);process.exit(1)})

