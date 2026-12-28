// Accessory coordinates are relative to the current face. The eye donor
// supplies the lens centres. The receiving jaw sets cheek and chin height.
export function faceTraits(g,a,t,eye,finish,art){
  const stroke=(d,color,width)=>{g.strokeStyle=color;g.lineWidth=width;g.stroke(new Path2D(d))}
  const shape=(d,fill,color,width=.27)=>{g.fillStyle=fill;g.fill(new Path2D(d));if(color)stroke(d,color,width)}
  const dot=(x,y,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
  const sides=fn=>{for(const sign of [-1,1]){g.save();g.scale(sign,1);fn();g.restore()}}
  const shade=(y,h,...colors)=>{
    const gradient=g.createLinearGradient(0,y,0,y+h)
    colors.forEach((v,i)=>gradient.addColorStop(i/(colors.length-1),v))
    return gradient
  }
  g.save();g.lineCap='round';g.lineJoin='round'
  const center=eye.eyes*t.w/eye.w
  const cheek=Math.min(t.lip-1,Math.max(7.7,t.nose-.55))
  const blue='#392d47',gold='#ffd992'
  g.save();g.translate(-t.w*.592,cheek)
  if(a.tattoo==='swirl'){
    shape('M-6 -6 Q-5 -3 -1 -3 C5 -3 4 3 -.1 3 C-3.5 3 -3.4 -.8 -1.6 -1.1 Q.1 -1.2 .1 .4 C-1 -.5 -1.8 .7 -.6 1 C1.2 1.4 1.9 -1.4 -.8 -1.6 Q-5 -1 -6 -6Z','#25233c')
    shape('M-6 -4 Q-4 .3 -3.2 2.4 L-5.5 .3Z','#29263f')
  }
  if(a.tattoo==='stars'){
    shape('M0 -3 L.8 -.8 L3 .1 L.8 .8 L0 3 L-.9 .7 L-3 0 L-.8 -.8Z',blue)
    shape('M4 1 L4.5 2 L5.55 2.45 L4.5 2.8 L4 4 L3.55 2.85 L2.45 2.45 L3.55 2Z',blue)
    dot(-3.2,-2.5,.65,blue);dot(1.7,-2.7,.35,blue)
  }
  if(a.tattoo==='diamond'){
    stroke('M0 -3 L2.3 0 L0 3 L-2.3 0Z',blue,.51)
    shape('M0 -1.7 L1.15 0 L0 1.7 L-1.15 0Z',blue)
    dot(0,4,.41,blue)
  }
  if(a.tattoo==='wave'){
    shape('M-4 0 Q-1 -5 1 -2 Q2 -.5 .4 .1 Q.9 -2.7 -1 0 Q-2 2 4 .3 Q1 3 -3 1 Q-4 .6 -4 0Z','#22445a')
    stroke('M-3.4 1.7 Q-.3 3.8 3.8 1.7','#22445a',.42);dot(2,-2.3,.52,'#22445a')
  }
  if(a.tattoo==='sun'){
    dot(0,0,1.55,'#8b3729')
    for(let i=0;i<8;i++){g.rotate(Math.PI/4);shape('M-.52 -2 L0 -3.85 L.52 -2Z','#8b3729')}
  }
  g.restore()
  finish?.('14-a-tattoo')
  if(a.scar==='stitches'){
    g.save();g.translate(center,Math.min(t.lip-2,Math.max(7.5,cheek)))
    stroke('M-3.6 -.35 Q-.7 .68 3.8 -1.12 M-1.1 -1.1 L-.8 1 M1.5 -1.48 L2 .44','#753f2e',.38)
    stroke('M-3.7 -.1 Q-.7 .99 3.8 -.88','#fff1c080',.15)
    g.restore()
  }
  finish?.('14-b-stitches')
  if(a.bandage==='patch'||a.bandage==='bridge'){
    g.save()
    if(a.bandage==='patch'){g.translate(t.w*.603,cheek+.2);g.rotate(-.25)}
    else g.translate(0,t.nose*.62)
    shape('M-3.9 -1.8 H3.9 Q5 -1.8 5 -.75 V.6 Q5 1.8 3.9 1.8 H-3.9 Q-5 1.8 -5 .6 V-.7 Q-5 -1.8 -3.9 -1.8Z',shade(-2,4,'#f3ca8a','#cd9566','#ac6d49'),'#734731')
    shape('M-1.55 -1.36 H1.55 V1.36 H-1.55Z','#e7b888','#966543',.18)
    sides(()=>{for(const y of [-.61,.61])for(const x of [2.4,3.54])dot(x,y,.19,'#79412f')})
    g.restore()
  }
  finish?.('14-c-bandage')
  if(a.beard==='imperial'||a.beard==='silverbeard'){
    g.save();g.translate(0,t.lip);g.scale(t.w/20,(t.chin-t.lip)/(a.beard==='imperial'?14:11))
    g.drawImage(art.whiskers,0,a.beard==='imperial'?0:340,384,340,-32,a.beard==='imperial'?-30.1:-31.2,64,340/6)
    g.restore()
  }else if(['tuft','goatee','full','stubble'].includes(a.beard)){
    g.save();g.translate(0,t.chin);g.scale(t.w/20,(t.chin-t.lip)/11)
    if(a.beard==='tuft'||a.beard==='goatee'){
      if(a.beard==='goatee')shape('M-7 -4 Q0 -2 7 -4 L3.3 .4 L2 .1 L1 1 L-1 .65 L-3.5 .4Z','#482b23')
      shape('M-4 -1.05 L-3 -2 L-2 -1.2 L-1 -3.6 L0 -2.3 L1.3 -3.8 L1.7 -1.3 L3 -2 L4 -.65 L1 0 L-.9 .34Z','#40231e')
    }else{
      if(a.beard==='full')shape('M-17 -17 Q-13 -6 -6 -5 Q-1 -3 6 -5 Q14 -8 17 -17 L15 -7 L9 -.4 L8 -.8 L4 2 L-1 3 L-7 1 L-9 -1 L-15 -6Z',shade(-10,14,'#5e3b2b','#301e18'))
      sides(()=>{for(let i=1;i<76;i++){
        const x=(i*5.32)%13.2,y=-.6-x*x*.045-(i*2.82)%3.5
        stroke('M'+x+' '+y+'l.17 .55',a.beard==='full'?'#af795980':'#57382894',.17)
      }})
    }
    g.restore()
  }
  finish?.('14-d-beard')
  if(a.eyewear!=='none'){
    g.save()
    const wire=a.eyewear==='wire',dark=a.eyewear==='shades',mask=a.eyewear==='mask'
    // Larger or rounder eyes need taller lenses to keep the rim off the pupil.
    const tall=['luffy','koby','conis'].includes(a.eyeShape)
    g.scale(center/10,(tall&&!wire&&a.eyewear!=='glasses')?1.39:1)
    if(mask){
      const p=new Path2D('M-20 -5 Q-10 -6 0 -2 Q10 -6 20 -5 L18 3 Q12 8 3 4 L0 2 L-3 4 Q-12 8 -18 3Z M-17 -1 Q-11 -3 -3 -.5 Q-10 5 -17 -1 M17 -1 Q11 -3 3 -.5 Q10 5 17 -1')
      g.fillStyle=shade(-6,13,'#30354b','#504c60','#171a2c');g.fill(p,'evenodd')
      g.strokeStyle='#141926';g.lineWidth=.32;g.stroke(p)
    }else if(a.eyewear==='glasses'||wire){
      const frame=wire?'#91612e':'#26202a'
      stroke('M-2 -.2 Q0 -2 2 -.2 M-18 -.4 L-20 -1.2 M18 -.4 L20 -1.2',frame,wire?.62:1.6)
      sides(()=>{
        g.strokeStyle=frame;g.lineWidth=wire?.64:1.35;g.beginPath();g.arc(10,0,8,0,2*Math.PI)
        g.fillStyle=shade(-8,16,'#fff6d244','#ffeaee04','#d8e6ff24');g.fill();g.stroke()
        stroke('M4.6 -5.2 Q7 -7.9 10 -7.6',wire?'#ffe9a7':'#9f8490',.26)
        dot(18,-.49,.45,gold);stroke('M14 -5 L15.6 -3.4','#fff4d783',.55)
      })
    }else{
      const frame=dark?'#311d2c':'#512c29'
      stroke('M-3 -.5 Q0 -2 3 -.5 M-17 -2 L-20 -2.6 M17 -2 L20 -2.6',frame,dark?1.15:.57)
      sides(()=>{
        const d=dark?'M2.2 -1 Q2 -3.5 18.8 -3.5 Q18 4.5 12 4.4 Q2.5 5 2.2 -1Z':'M2.1 -1.55 L17.3 -2.15 L16.4 3.51 Q9 4.37 3 3.4Z'
        shape(d,dark?shade(-4,9,'#301725eb','#522837bf','#995464ae'):shade(-3,7,'#e1fbff42','#c2eeff08','#afdfff28'),frame,dark?.84:.39)
        stroke('M11 -1.6 L13 1.75 M12 -1.6 L13 .1','#fff9de5c',.47)
        dot(17.2,-1.85,.29,gold)
      })
    }
    g.restore()
  }
  finish?.('14-e-eyewear')
  g.restore()
}
