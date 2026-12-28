// Conservative relief from the silhouette and material boundaries, in the resting body grid.
const {smooth,clamp,mix,A:w,B:h,C}=require('./rig.cjs'),n=w*h
function box(a,r){
 const v=new Float32Array(n),b=new Float32Array(n)
 const k=1/(2*r+1)
 for(let y=0;y<h;y++){
   let s=0,p=y*w
   for(let x=-r;x<w;x++){
     if(x+r<w)s+=a[p+x+r]
     if(x-r>0)s-=a[p+x-r-1]
     if(x>=0)v[p+x]=s*k
   }
 }
 for(let x=0;x<w;x++){
   let s=0
   for(let y=-r;y<h;y++){
     if(y+r<h)s+=v[(y+r)*w+x]
     if(y-r>0)s-=v[(y-r-1)*w+x]
     if(y>=0)b[y*w+x]=s*k
   }
 }
 return b
}
const blur=(a,r)=>box(box(a,r),r)
function fitSkin(r,d,skin,i,isBase){
 const ref=r.ref,from=isBase?ref.base:ref.skin,t=ref.refColor
 if(!skin||!ref.reliable)return
 const k=.74*smooth(d[i],30,138)*smooth(d[i]-d[i+2],16,67)
 for(let j=0;j<3;j++){
   const shift=clamp(t[j]-from[j],-33,26)
   d[i+j]=d[i+j]+shift*k*(1-.5*smooth(d[i+j],219,253))
 }
}
function light(r,input,labels,base){
 const a=Uint8ClampedArray.from(input)
 const alpha=new Float32Array(n),fore=new Float32Array(n),cloth=new Float32Array(n),limb=new Float32Array(n)
 const key=r.ref.light[0]-r.ref.light[1]<-6?1:-1
 for(let j=0;j<n;j++){
   const i=j*4,t=labels[j],x=Math.abs(j%w-C),v=(j/w|0)-80
   const skin=t===21
   alpha[j]=a[i+3]/255
   if(!alpha[j])continue
   fitSkin(r,a,skin,i,base)
   if(!skin)cloth[j]=alpha[j]
   if(t===13||skin&&v>106&&v<560&&x>.64*r.profile[4][2])limb[j]=alpha[j]
   if(t!==1&&t!==2&&t!==17&&t!==18&&t!==19)fore[j]=alpha[j]
 }
 const outer=blur(alpha,22),rim=blur(alpha,5),mass=blur(alpha,45),local=blur(fore,14),arm=blur(limb,12),under=blur(cloth,7)
 // Surrounding material depth, directional light and reflected edge light.
 const read=(arr,x,y)=>arr[clamp(x,0,w-1)+w*clamp(y,0,h-1)]
 for(let j=0;j<n;j++){
   if(!alpha[j])continue
   const x=j%w,y=j/w|0,i=4*j,dx=x-C,v=y-80,skin=labels[j]===21
   const side=dx*key,edge=1-outer[j],dist=1-mass[j]
   const nx=(read(outer,x-12,y)-read(outer,x+12,y))*1.02+(read(mass,x-28,y)-read(mass,x+28,y))*.62
   const ny=(read(outer,x,y-14)-read(outer,x,y+14))*.86
   const ax=(read(arm,x-8,y)-read(arm,x+8,y))*limb[j]
   const roll=fore[j]*(1-local[j])
   const width=r.profile[v<350?4:6][2]*.74
   const muscle=clamp(side/width,-1,1)
   const torso=(1-limb[j])*(1-smooth(v,480,660))*(.4+.6*fore[j])
   const cast=skin?Math.max(0,read(under,x+key*2,y-6)-.12*under[j]):0
   const seam=(1-limb[j])*read(arm,x+key*5,y-7)*fore[j]
   const angular=key*nx-.64*ny+key*ax*.70
   const highlight=(.045+.048*muscle-.08*muscle**2)*torso
   const fall=.035+highlight+.17*angular-.135*edge-.067*dist-.09*roll
   const occlusion=.235*cast+.185*seam
   const reverse=(1-rim[j])*smooth(-key*nx,.06,.75)
   const gloss=(1-rim[j])*smooth(key*nx-ny*.6,.08,.56)
   const strength=skin?.82:1
   const adj=clamp(fall*strength-occlusion,-.32,.19)
   for(let k=0;k<3;k++){
      const c=a[i+k],gain=adj*(adj>=0?[1.03,.96,.85][k]:[.85,1.0,1.07][k])
      const gleam=gloss*[40,32,20][k]+reverse*[18,26,34][k]
      a[i+k]=c+gain*(gain>0?Math.min(c+22,(255-c)*1.25):c)+gleam*clamp((c-12)/46)
   }
 }
 return Buffer.from(a.buffer)
}
module.exports={light,box,blur}
