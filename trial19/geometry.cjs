'use strict'
// Same frame, foot, neck-overlap and monotonicity checks as pipeline/code/run.cjs.
// The separate cheek check runs in replay.cjs.
const {W,H,G}=require('../pipeline/engine/rig.cjs')
function check(out){
 const {m,soles,art,cap,body}=out
 const a=art.getContext('2d').getImageData(0,0,W,H).data,b=body.data
 let top=H,bottom=-1,left=W,right=-1,empty=0
 for(let y=0;y<H;y++){
   let row=false
   for(let x=0;x<W;x++){
     const i=(y*W+x)*4
     if(a[i+3]<96)continue
     row=true;left=Math.min(left,x);right=Math.max(right,x)
   }
   if(!row)continue
   if(bottom>=0)empty+=y-bottom-1
   top=Math.min(y,top);bottom=y
 }
 const x0=Math.round(m.x0)-22,y0=Math.round(m.pose.y)-31,h=cap.getContext('2d').getImageData(x0,y0,45,65).data
 let overlap=0,best=0,center=0
 for(let y=0;y<65;y++){
   let line=0,yes=0
   for(let x=0;x<45;x++){
     const i=((y0+y)*W+x+x0)*4
     if(h[(y*45+x)*4+3]>127&&b[i+3]>127){overlap++;line++;best=Math.max(best,line)}else line=0
     if(x>=17&&x<=27&&a[i+3]>127)yes++
   }
   if(yes<4)center++
 }
 const edge=Math.min(left,W-right-1),frame=top>2&&G-bottom<=4&&G>=bottom&&edge>2&&!empty
 const join=best>=9&&overlap>=72&&!center
 const plant=soles.every(f=>f.n>18&&G-f.y<=5)
 return {top,bottom,edge,empty,overlap,best,center,left:soles[0].y,right:soles[1].y,frame,join,plant,minStep:+body.minStep.toFixed(3),pass:frame&&join&&plant&&body.minStep>0}
}

const tests=[]
for(let build of [1,0,2,3])for(let short of [false,true])tests.push({build,short,neck:'natural',neckWidth:'natural'})
tests.push({build:0,short:false,neck:'longer',neckWidth:'narrow'},{build:3,short:true,neck:'shorter',neckWidth:'wide'})

module.exports={tests,check}
