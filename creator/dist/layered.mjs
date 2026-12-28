// Planes in the packed WebP share one coordinate system. The first three
// are the face, hair and reconstructed skin. The last contains three mattes
// in RGB, plus the foreground/back split of the outer locks in alpha.
export function unpack(name,t,img,make){
  const w=img.width/2,h=img.height/2
  function section(x,y){
    const c=make(w,h),g=c.getContext('2d',{willReadFrequently:true})
    g.drawImage(img,x*w,y*h,w,h,0,0,w,h)
    return c
  }
  const canvas=section(0,0),hair=section(1,0),bare=section(0,1)
  const mattes=section(1,1).getContext('2d').getImageData(0,0,w,h).data
  let back
  if(t.rear){
    back=make(w,h)
    const g=hair.getContext('2d'),onTop=g.getImageData(0,0,w,h),behind=g.getImageData(0,0,w,h)
    for(let i=3;i<mattes.length;i+=4){
      if(mattes[i]>127)behind.data[i]=0
      else onTop.data[i]=0
    }
    back.getContext('2d').putImageData(behind,0,0)
    g.putImageData(onTop,0,0)
  }
  const props={}
  if(name==='randolph'){
    const tall=make(w,h),g=tall.getContext('2d')
    const ears='M235 267 C192 187 160 102 199 21 Q228 20 258 201 L244 251Z M338 257 C326 179 361 76 400 24 Q425 16 420 106 C413 161 375 213 354 262 Q345 273 338 257Z'
    g.clip(new Path2D(ears));g.drawImage(hair,0,0)
    props.tall=tall
    // Store a closed hat underneath the ears when worn by another head.
    const hat=make(w,h),u=hat.getContext('2d')
    u.drawImage(hair,0,0)
    u.globalCompositeOperation='destination-out'
    u.fill(new Path2D('M144 0H429V165 C398 168 384 181 367 198 Q322 159 288 175 L268 186 C254 215 250 242 240 252 L216 244 156 238Z'))
    u.globalCompositeOperation='source-atop'
    const cloth=u.createLinearGradient(319,0,373,13)
    for(const [at,color] of [[0,'#1d151b'],[.46,'#392933'],[.65,'#25151c'],[1,'#140c14']])cloth.addColorStop(at,color)
    u.fillStyle=cloth
    u.fill(new Path2D('M208 229L261 234 231 282 224 254Z M329 157L407 166 Q364 220 355 281 L318 247Z'))
    u.fillStyle='#5e4650'
    u.fill(new Path2D('M318 175 Q336 184 362 225 Q353 203 338 185Z M216 246 L237 261 238 265Z'))
    props.hatOnly=hat
  }
  return {...t,name,canvas,hair,back,bare,mattes,props}
}

const channels={eyeShape:0,nose:1,mouth:2}
export function cutFeature(g,donor,k){
  const {width:w,height:h}=donor.canvas
  const pixels=donor.canvas.getContext('2d').getImageData(0,0,w,h)
  for(let i=0;i<pixels.data.length;i+=4){
    pixels.data[i+3]*=donor.mattes[i+channels[k]]/255
  }
  g.putImageData(pixels,0,0)
}

export function clearFeatures(g,base,changed){
  const {width:w,height:h}=base.canvas,idx=changed.filter(k=>k in channels).map(k=>channels[k])
  const pixels=g.getImageData(0,0,w,h),skin=base.bare.getContext('2d').getImageData(0,0,w,h)
  for(let i=0;i<pixels.data.length;i+=4){
    if(!pixels.data[i+3])continue
    for(const ch of idx)if(base.mattes[i+ch]){
      for(let j=0;j<3;j++)pixels.data[i+j]=skin.data[i+j]
      break
    }
  }
  g.putImageData(pixels,0,0)
}
