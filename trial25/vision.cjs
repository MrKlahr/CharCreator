'use strict'
const sharp = require('sharp')
const {analyze,frame} = require('../creator/tools/portrait-cutter/lib/detect.cjs')
const W=256, H=384, N=W*H
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const mean=a=>a.reduce((s,n)=>s+n,0)/(a.length||1)

// The 4:1 sampling grid preserves the portrait's aspect ratio.
async function prepare(bytes){
  const image=sharp(bytes,{limitInputPixels:1024*1536})
  const m=await image.metadata()
  if(m.width!==1024||m.height!==1536||m.format!=='png'||!m.hasAlpha||m.depth!=='uchar')
    throw Error('Expected an 8-bit 1024 x 1536 portrait with transparency')
  const rgba=await image.ensureAlpha().raw().toBuffer()
  const data=await image.resize(W,H).ensureAlpha().raw().toBuffer()
  const detection=analyze({width:1024,height:1536,data:rgba})
  const face=detection?frame(detection.eyes):null
  const rows=[],columns=Array(W).fill(H)
  let top=H,end=0,area=0
  for(let y=0;y<H;y++){
    let left=W,right=-1,count=0,runs=0,inside=false,center=0,asym=0
    for(let x=0;x<W;x++){
      const on=data[(W*y+x)*4+3]>100
      if(on){
        left=Math.min(x,left);right=x;count++
        if(!inside)runs++
        if(Math.abs(x-W/2)<20)center++
        if(data[(W*y+W-1-x)*4+3]<=100)asym++
        if(columns[x]===H)columns[x]=y
      }
      inside=on
    }
    const width=count?right-left+1:0
    if(count>4){area+=count;top=Math.min(top,y);end=y}
    rows.push({left,right,width,count,runs,center,asym,mid:count?(left+right)/2:W/2})
  }
  if(area<N*.03||area>N*.99||end-top<90)throw Error('Missing transparent silhouette')
  const height=end+1-top
  const band=(a,b)=>rows.slice(top+Math.floor(a*height),top+Math.ceil(b*height))
  const avg=(a,b,k)=>mean(band(a,b).map(r=>r[k]))
  const head=avg(.07,.2,'width'),chest=avg(.31,.43,'count')
  const span=face?face.d/4:0,level=face?face.cy/4-top:0
  const signal=detection?.signal.score||0,white=detection?.signal.white||0
  const offset=face?Math.abs(face.cx/4-W/2):W/2
  const reliable=offset<16&&signal>3.5&&level>.08*height&&level<height*(signal>5 ? .34 : .24)
  const eye=reliable?{x:face.cx/4,y:face.cy/4,d:span}:
    {x:W/2,y:top+.15*height,d:clamp(head*.17,14,24)}
  const body={height,top,end,head,chest,span,level,offset,signal,white,area:area/N,
    ratio:chest/(head||1),scale:chest/(span||1),aspect:area/height,
    legShift:Math.abs(avg(.87,.99,'mid')-avg(.36,.58,'mid'))}
  // Preserve the contour of a single taper, gap or curl below the waist.
  for(const [j,[a,b]] of [[0,.09],[.09,.2],[.2,.3],[.3,.45],[.45,.65],
    [.65,.8],[.8,.91],[.91,1],[.98,1]].entries()){
    const s=band(a,b)
    for(const k of ['width','count','runs','asym','center'])body[k+j]=avg(a,b,k)
    body['gap'+j]=mean(s.map(r=>r.width-r.count))
    body['bend'+j]=mean(s.slice(1).map((r,i)=>Math.abs(r.mid-s[i].mid)))
  }
  return {rgba,data,eye,top,end,rows,columns,body}
}

// Summed areas for local texture and direction. Transparent neighbours
// contribute no colour. Vertical locks differ from stripes on hats and coats.
function integral(values){
  const stride=W+1,table=new Float64Array((H+1)*stride)
  for(let y=0;y<H;y++){
    let sum=0
    for(let x=0;x<W;x++){
      sum+=values[y*W+x]
      table[(y+1)*stride+x+1]=sum+table[y*stride+x+1]
    }
  }
  return (l,t,r,b)=>table[b*stride+r]-table[t*stride+r]-table[b*stride+l]+table[t*stride+l]
}
function texture(q){
  const {data,eye,top,rows,columns}=q
  const planes=Array.from({length:8},()=>new Float32Array(N))
  const [ink,light,square,warm,cool,gx,gy,grain]=planes
  const hist=Array.from({length:5},()=>new Uint32Array(4096))
  const bins=new Uint16Array(N)
  for(let i=0;i<N;i++){
    const p=i*4
    if(data[p+3]<32)continue
    const r=data[p],g=data[p+1],b=data[p+2],x=i%W,y=i>>8
    ink[i]=1;light[i]=(r+2*g+b)/4;square[i]=light[i]**2
    warm[i]=r-g;cool[i]=g-b
    const k=bins[i]=((r>>4)<<8)+((g>>4)<<4)+(b>>4)
    const v=(y-eye.y)/eye.d,u=Math.abs(x-eye.x)/eye.d
    hist[0][k]++
    if(v<-.5)hist[1][k]++
    if(v>-.4&&v<.85&&u<.72)hist[2][k]++
    if(v>-.4&&v<1&&u>1&&u<1.6)hist[3][k]++
    if(v>1.8)hist[4][k]++
  }
  for(let i=W+1;i<N-W-1;i++){
    if(!ink[i]||!(i%W)||i%W===W-1)continue
    const delta=j=>ink[j]?light[j]-light[i]:0
    const a=delta(i-1),b=delta(i+1),c=delta(i-W),d=delta(i+W)
    gx[i]=(Math.abs(a)+Math.abs(b))/2;gy[i]=(Math.abs(c)+Math.abs(d))/2
    grain[i]=Math.abs(a+b)+Math.abs(c+d)
  }
  const sums=planes.map(integral)
  return function pixel(x,y){
    const i=y*W+x,p=i*4,r=data[p],g=data[p+1],b=data[p+2]
    const v=(y-eye.y)/eye.d,u=Math.abs(x-eye.x)/eye.d
    const row=rows[y],edge=Math.min(x-row.left,row.right-x)
    const count=hist[0][bins[i]]||1
    const f=[y-top,Math.abs(x-W/2),u,v,u*u+v*v,edge,edge/(row.width||1),
      row.width,row.runs,y-columns[x],row.width/(q.body.head||1),eye.d,
      r,g,b,light[i],warm[i],cool[i],Math.max(r,g,b)-Math.min(r,g,b),
      count,...hist.slice(1).map(h=>h[bins[i]]/count)]
    for(const k of [3,9,20]){
      const l=Math.max(x-k,0),t=Math.max(y-k,0),right=Math.min(x+k+1,W),bottom=Math.min(y+k+1,H)
      const value=j=>sums[j](l,t,right,bottom)
      const n=value(0)||1,avg=value(1)/n,ex=value(5)/n,ey=value(6)/n
      f.push(n/((right-l)*(bottom-t)),avg,value(2)/n-avg*avg,
        value(3)/n,value(4)/n,ex,ey,(ex-ey)/(ex+ey+1),value(7)/n)
    }
    return f
  }
}
function contains(path,x,y){
  let inside=false
  for(let i=0,j=path.length-2;i<path.length;j=i,i+=2){
    const a=path[i],b=path[i+1],c=path[j],d=path[j+1]
    if((b>y)!==(d>y)&&x<a+(c-a)*(y-b)/(d-b))inside=!inside
  }
  return inside
}
function label(polys,x,y){
  return polys.some(p=>contains(p,(x+.5)*270/W,(y+.5)*404/H))
}
module.exports={W,H,N,prepare,texture,contains,label,clamp}
