// Locate the four minimum-cost vertical seams. Crossing an opaque region costs
// more than deviating from the equal grid. Prefer ink edges where sleeves touch.
const sharp=require('sharp'),fs=require('fs')
sharp.cache(false);sharp.concurrency(1)
function boundary(a,w,h,mid,stride){
 const pad=Math.floor(stride*.39),n=2*pad,start=mid-pad
 const prev=new Float64Array(n),next=new Float64Array(n),back=new Int8Array(n*h)
 const alpha=(x,y)=>a[(w*y+x)*4+3]
 for(let y=0;y<h;y++){
  for(let j=0;j<n;j++){
   let x=j+start,i=4*(y*w+x)
   const op=Math.min(alpha(x,y),alpha(x-1,y))
   const edge=Math.abs(a[i]-a[i-4])+Math.abs(a[i+1]-a[i-3])+Math.abs(a[i+2]-a[i-2])
   const brightness=(a[i]+a[i+1]+a[i+2]+a[i-4]+a[i-3]+a[i-2])/1530
   let c=Infinity,at=0
   for(let d=Math.max(-3,-j);d<=Math.min(3,n-j-1);d++){
    const cost=prev[j+d]+Math.abs(d)*.16+d*d*.064
    if(cost<c){c=cost;at=d}
   }
   next[j]=c+.22*((x-mid)/pad)**2+Math.min(alpha(x-2,y),alpha(x+1,y))*.001+op/255*(2.5+3*brightness-Math.min(2,edge/170))
   back[y*n+j]=at
  }
  prev.set(next)
 }
 let j=prev.indexOf(Math.min(...prev)),path=[],cut=0
 for(let y=h-1;y>=0;y--){
   const x=j+start;path[y]=x
   if(Math.min(alpha(x,y),alpha(x-1,y))>120)cut++
   j+=back[y*n+j]
 }
 return {path,cut}
}
function biggest(data,w,h){
 const queue=new Int32Array(w*h),used=new Uint8Array(w*h)
 let total=0,bx=w,by=h,rx=0,ry=0
 for(let p=0;p<used.length;p++){
  if(used[p]||data[4*p+3]<30)continue
  let size=1;queue[0]=p;used[p]=1
  for(let j=0;j<size;j++){
    const q=queue[j]
    for(const i of [q-1,q+1,q-w,q+w])if(i>=0&&i<w*h&&!used[i]&&data[i*4+3]>=30){queue[size++]=i;used[i]=1}
  }
  for(let j=0;j<size;j++){
    const q=queue[j],x=q%w,y=(q/w)|0
    if(size<420){data[4*q+3]=0;continue}
    bx=Math.min(x,bx);rx=Math.max(x,rx);by=Math.min(y,by);ry=Math.max(y,ry);total++
  }
 }
 for(let p=0;p<used.length;p++)if(!used[p]&&!used[p-1]&&!used[p+1]&&!used[p+w]&&!used[p-w])data[p*4+3]=0
 return {left:bx,top:by,width:rx-bx+1,height:ry-by+1,total}
}
;(async()=>{
 const result={};fs.mkdirSync('wardrobe',{recursive:true})
 for(const {sheet,sources} of require('../generation.json')){
   const {data:a,info:{width:w,height:h}}=await sharp('masters/'+sheet+'.png').ensureAlpha().raw().toBuffer({resolveWithObject:true}),stride=w/sources.length
   const seams=Array.from({length:6},(_,i)=>i===0||i===5?{path:Array(h).fill(i===0?0:w),cut:0}:boundary(a,w,h,Math.round(stride*i),stride))
   for(let j=0;j<sources.length;j++){
    const k=sources[j],L=seams[j],R=seams[j+1],start=Math.min(...L.path),width=Math.max(...R.path)-start
    const to=Buffer.alloc(width*h*4)
    for(let y=0;y<h;y++)a.copy(to,4*(width*y+L.path[y]-start),4*(w*y+L.path[y]),4*(w*y+R.path[y]))
    const box=biggest(to,width,h)
    let seed=(j+.5)*stride-start,stack=[]
    for(let y=box.top;y<box.top+85;y++){
      let row=[]
      for(let x=Math.round(seed-78);x<=seed+78;x++){
       let i=(y*width+x)*4
       if(to[i+3]>=200&&to[i]>163&&to[i+1]>92&&to[i]>to[i+2]*1.18&&to[i+1]<to[i]*.90)row.push(x)
      }
      if(row.length>=18&&row.length<102&&row.at(-1)-row[0]<row.length*1.35)stack.push([y,(row[0]+row.at(-1))/2,row.length])
      if(stack.length===12)break
    }
    const median=c=>stack.map(t=>t[c]).sort((a,b)=>a-b)[Math.floor(stack.length/2)]
    const neck=stack.length>4?median(1):seed,nw=stack.length>4?median(2):50,y0=stack[0]?.[0]??box.top
    const b={x:neck-box.left,y:y0-box.top,nw,w:box.width,h:box.height,cut:Math.max(L.cut,R.cut),detected:stack.length>4}
    const {total,...rect}=box
    await sharp(to,{raw:{width,height:h,channels:4}}).extract(rect).png().toFile('wardrobe/'+k+'.png')
    result[k]=b;console.log(k,Math.round(b.x-b.w*.5),b.y,nw,b.cut,b.detected)
   }
 }
 fs.writeFileSync('wardrobe/map.json',JSON.stringify(result,null,2))
})().catch(err=>{console.error(err);process.exit(1)})
