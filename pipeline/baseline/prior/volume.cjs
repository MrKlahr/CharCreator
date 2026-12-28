// Fit cylindrical volumes to measured cross sections of the body. Exposure and
// contact are evaluated only on the body pass before the rigid head is added.
const Volume=(()=>{
 const W=864,H=1280,clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x))
 const ease=(x,l,h)=>{const t=clamp((x-l)/(h-l));return t*t*(3-2*t)}
 const bell=t=>Math.max(0,1-t*t)**2
 function scan(a){
  let rows=[]
  for(let y=0;y<H;y++){
   let segments=[],p=y*W*4+3,last=-5,left=-1,right=-1
   for(let x=0;x<W;x++,p+=4)if(a[p]>118){
    if(x-last>3){if(left>=0&&last-left>4)segments.push([left,last]);left=x}
    last=x
   }
   if(left>=0&&last-left>4)segments.push([left,last])
   rows.push(segments)
  }
  return rows
 }
 function paint(proj,m,r){
  const g=proj.canvas.getContext('2d'),img=g.getImageData(0,0,W,H),a=img.data,rows=scan(a)
  const key=r.ref.light[0]-r.ref.light[1]<-6?1:-1
  const shoulder=m.plan.dst[1],waist=m.plan.dst[3],hips=m.plan.dst[4],knee=m.plan.dst[5],ankle=m.plan.dst[6]
  const u=m.units
  for(let y=Math.max(0,m.plan.dst[0]-8);y<1248;y++){
   const cx=m.rows[y].cx,upper=ease(y,shoulder-32,shoulder+46)*(1-ease(y,hips-15,hips+88))
   const leg=ease(y,hips-18,hips+93),neck=1-ease(y,shoulder-31,shoulder+48)
   const nearNeck=clamp((y-(m.bridge?.chin??m.pose.y))/(m.span*.74))
   const kneeT=bell((y-knee)/(u*65)),calf=bell((y-knee-96)/(u*105))
   const deltoid=bell((y-shoulder-48)/(u*85)),elbow=bell((y-waist-6)/(u*57))
   const outline=rows[y];if(!outline.length)continue
   const radius=Math.max(14,cx-outline[0][0],outline.at(-1)[1]-cx)
   for(let [L,R] of outline){
    const len=R-L+1
    if(len<10)continue
    for(let x=L;x<=R;x++){
     const i=(y*W+x)*4
     if(a[i+3]<8)continue
     const dx=x-cx,side=dx>0?1:-1,loc=Math.abs(dx)/radius,part=2*(x-L)/len-1
     const near=upper*ease(loc,.48,.86),isolated=len<radius*.72,px=isolated?part:clamp((loc-.81)/.21,-1,1)*side
     const roll=isolated?part:dx/radius
     const lower=len<radius*1.35?part:side*clamp((loc-.52)*2,-1,1)
     const armShade=near*(.11*px*key+.066-.139*px*px+.061*deltoid-.026*elbow)
     const crotch=ease(y,hips-75,hips+12)*(1-ease(y,knee-70,knee+75))
     const innerLeg=clamp(-side*lower)
     const legShade=leg*(.096*lower*key+.035-.098*lower**2-.09*innerLeg*innerLeg+.035*kneeT+.032*calf)
     const mid=upper*(1-near)
     const rib=bell((y-shoulder-99)/(121*u)),taper=bell((y-waist-4)/(88*u))
     const trunk=mid*(.072+.102*roll*key-.19*roll**2+.031*rib-.044*taper)
     // Contact between upper arm and rib cage and between the two thighs.
     const occlusion=.128*upper*bell((loc-.615)/.14)+.168*crotch*bell(loc/.33)
     const d=dx/Math.max(17,m.span*.56*u),curve=clamp(d,-1,1)
     const neckShade=neck*bell(d*.58)*(.076*curve*key-.105*curve**2-.07*(1-nearNeck))
     const collarY=(r.gorge||62)*u+m.plan.dst[0]-.13*Math.abs(dx)
     const nearCollar=neck*ease(Math.abs(d),.12,.54)*(1-ease(Math.abs(d),1.25,2.4))
     const skin=ease(a[i]-a[i+2],16,55)*ease(a[i],63,155)
     const clavicle=skin*nearCollar*(.063*bell((y-collarY+3)/6)-.068*bell((y-collarY-4)/8))
     const val=clamp(trunk+legShade+armShade+neckShade+clavicle-occlusion,-.24,.184)
     const shine=val>0?Math.min(1,(252-a[i])/78):1
     const bounce=clamp((Math.abs(roll)-.83)*5)*Math.max(0,-key*roll)*.06
     for(let c=0;c<3;c++){
       const source=a[i+c],wt=val>0?[1,.92,.78][c]:[.86,1,1.05][c]
       a[i+c]=source+val*wt*shine*(source+(val>0?23:0))+bounce*[40,74,114][c]
     }
    }
   }
  }
  g.putImageData(img,0,0)
 }
 return {paint}
})()
if(typeof module!=='undefined')module.exports=Volume
