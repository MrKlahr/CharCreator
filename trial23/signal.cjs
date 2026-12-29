'use strict'
// Compare the candidate eye surrounds with both cheeks, independently of
// the cutter's pupil scores. All distances scale with the proposed eye pair.
// This is a conservative consistency check, not a skin-tone classifier.
function support({w,h,data},[a,b]) {
  const dx=b[0]-a[0], dy=b[1]-a[1]
  function sample(x,y) {
    const u=Math.floor(a[0]+x*dx-y*dy), v=Math.floor(a[1]+x*dy+y*dx)
    if(u<0 || v<0 || u>=w || v>=h) return null
    const i=4*(u+v*w)
    if(data[i+3]<128) return null
    return [data[i],data[i+1],data[i+2]]
  }
  function nearby(rgb,base){
    if (!rgb) return false
    const [r,g,b]=rgb.map((v,i)=>v-base[i])
    return Math.abs(r+g+b)<165 && Math.abs(r-g)<26 && Math.abs(g-b)<26 && Math.abs(r-b)<38
  }
  const cheek=[]
  for(let i=0;i<2;i++) for(let j=0;j<12;j++) for(let k=0;k<8;k++){
    const p=sample(i+(j-5.5)*.032,.40+k*.04)
    if(p) cheek.push(p)
  }
  if(cheek.length<120) return 0
  const base=[0,1,2].map(c=>cheek.map(p=>p[c]).sort((a,b)=>a-b)[cheek.length>>1])
  let supported=0,total=0
  for(let i=0;i<2;i++) for(let j=-10;j<=10;j++) for(let k=-8;k<=8;k++){
    if(Math.hypot(j,k)<5) continue
    total++
    if(nearby(sample(i+j*.033,k*.033),base))supported++
  }
  // Large illustrated eyes can occupy most of the ring. In that case
  // require a dark core surrounded by light on at least three sides of
  // each pupil. A single light-dark hat seam does not provide this.
  function pupil(x){
    let core=0,ink=0,ring=0,light=0
    const quadrants=[0,0,0,0]
    for(let i=-10;i<=10;i++) for(let j=-10;j<=10;j++){
      const radius=i*i+j*j
      if(radius>100) continue
      const p=sample(x+i*.02,j*.02)
      if(!p) return 0
      const l=(p[0]+p[1]+p[2])/3
      if(radius<=9){
        core++
        if(l<100)ink++
      }else{
        ring++
        if(l>181){light++;quadrants[(i>0?1:0)+(j>0?2:0)]++}
      }
    }
    if(ink/core<.8 || light/ring<.36 || quadrants.filter(n=>n>14).length<3) return 0
    return (ink/core+light/ring)/2
  }
  return +Math.max(supported/total,Math.min(pupil(0),pupil(1))).toFixed(3)
}
module.exports={support}
