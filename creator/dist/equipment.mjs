// Scalable side-mounted pieces, positioned from the build's wrist and hip.
function glaze(g, radius, stops) {
  const gradient = g.createLinearGradient(-radius,0,radius,0)
  stops.forEach((v,i)=>gradient.addColorStop(i/(stops.length-1),v))
  return gradient
}
const brass=['#55261c','#b97934','#ffe59b','#e2a543','#8c4921','#452019']
const steel=['#161f38','#4d78a1','#c4f9ff','#689bc8','#28345a']
function band(g, y, width, height, colors=brass) {
  const x = width/2
  g.beginPath()
  g.roundRect(-x,y,width,height,Math.min(height/2,1.3))
  g.fillStyle=glaze(g,x,colors)
  g.fill()
  g.lineWidth=.65
  g.strokeStyle='#281925'
  g.stroke()
}
function blade(g, angle, shift, colors, silk, guard){
  g.save()
  g.translate(shift,0)
  g.rotate(angle)
  g.strokeStyle='#160f20'
  g.lineWidth=1.15
  g.beginPath()
  g.moveTo(-6,0)
  g.quadraticCurveTo(-9,119,5,222)
  g.quadraticCurveTo(10,226,15,222)
  g.quadraticCurveTo(4,119,6,0)
  g.closePath()
  g.fillStyle=glaze(g,9,colors)
  g.fill()
  g.stroke()
  g.beginPath()
  g.moveTo(-3,4)
  g.quadraticCurveTo(-6,119,8,219)
  g.strokeStyle='#ffedc07a'
  g.lineWidth=1
  g.stroke()
  g.save();g.translate(10,218);g.rotate(-.128);band(g,0,11,6);g.restore()
  band(g,-79,10,78,colors)
  for(let i=0;i<9;i++){
    const y=-77+i*8
    for(const s of [-1,1]){
      g.beginPath()
      g.moveTo(s*4.5,y)
      g.lineTo(-s*4.5,y+7)
      g.strokeStyle=s===1?silk:colors[1]
      g.lineWidth=3.1
      g.stroke()
    }
  }
  band(g,-83,12,5);band(g,-8,12,9)
  band(g,3,14,8);band(g,13,13,2)
  if(guard===0)band(g,-3,31,6)
  else {
    g.beginPath()
    g.ellipse(0,0,guard===1?18:16,guard===1?4.8:3.3,0,0,2*Math.PI)
    g.fillStyle=glaze(g,17,guard===1?brass:colors)
    g.fill();g.strokeStyle='#231727';g.lineWidth=.95;g.stroke()
    band(g,-2,18,3)
  }
  for(let j=0;j<6;j++)band(g,24+j*3,14,3,guard===2?steel:colors)
  g.restore()
}
export function sideGear(g,a,f){
  g.save()
  if(a.weapon==='weather'){
    g.translate(-f[8],255)
    g.rotate(-.034)
    const blue=['#081635','#2367b9','#88efff','#3385dd','#174283','#0d192f']
    band(g,-222,9,445,blue)
    for(const y of [-221,-77,73,217]){
      band(g,y-3,12,9,steel)
      band(g,y+6,10,2,brass)
      band(g,y-5,10,2,brass)
    }
    for(const y of [-234,232]){
      const glow=g.createRadialGradient(-4,y-5,.4,1,y,13)
      ;['#fff','#b7ffff','#2ab6f6','#1755bd','#111935'].forEach((c,i)=>glow.addColorStop(i*.25,c))
      g.fillStyle=glow;g.beginPath();g.arc(0,y,11.8,0,2*Math.PI);g.fill()
      g.lineWidth=1;g.strokeStyle='#0c243a';g.stroke()
    }
  }else if(a.weapon==='trio'){
    g.translate(f[4]+10,(f[10]||200)+9)
    blade(g,-.082,-7,['#381327','#882338','#d64a44','#57182e','#30132a'],'#c43736',0)
    blade(g,-.225,1,['#0f1020','#42283c','#724058','#221726','#151024'],'#231620',1)
    blade(g,-.365,7,['#8b664f','#d7c6af','#fff9da','#eccdaf','#977972'],'#fffcea',2)
  }
  g.restore()
}

// Place the grips on the near side of the sash. The scabbards stay behind the hand.
export function grips(g,a,f,officer){
  if(a.weapon==='officer'){
    g.save()
    g.beginPath();g.rect(0,104,f[4]+46,115);g.clip()
    // The hilt sits on the sash, the lower scabbard behind the coat.
    officer(g,f)
    g.restore()
    return
  }
  if(a.weapon!=='trio')return
  g.save()
  g.beginPath()
  g.rect(-10,(f[10]||200)-110,f[4]+100,134)
  g.clip()
  sideGear(g,a,f)
  g.restore()
  g.save()
  g.translate(f[4]+10,(f[10]||200)+22)
  g.rotate(-.18)
  for(const y of [-7,-2,3]){
    g.beginPath()
    g.moveTo(-24,y-5)
    g.quadraticCurveTo(-3,y+3,18,y)
    g.strokeStyle='#281320';g.lineWidth=5;g.stroke()
    g.strokeStyle=y===-2?'#a95b54':'#572d3b';g.lineWidth=3.5;g.stroke()
  }
  g.restore()
}
