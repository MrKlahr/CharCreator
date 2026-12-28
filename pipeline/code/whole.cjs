const sharp=require('sharp')
module.exports=async function whole(k){
 const {data,info:{width:w,height:h}}=await sharp('source/layers/'+k+'/reference.webp').ensureAlpha().extractChannel(3).raw().toBuffer({resolveWithObject:true})
 function row(y){let parts=[],last=-1;for(let x=0;x<w;x++){if(data[y*w+x]<127)continue;if(last<0||x-last>4)parts.push([x,x]);else parts.at(-1)[1]=x;last=x}return parts.filter(p=>p[1]-p[0]>.025*w)}
 let y=h-1;while(y>0&&!row(y).length)y--
 if(y<.85*h)return null
 // Allow shoe soles on the bottom edge only if both ankle gaps, toe flare
 // and taper towards the final row support a complete figure.
 const fill=y=>data.subarray(y*w,(y+1)*w).filter(v=>v>127).length
 const toes=fill(Math.floor(.972*h)),ankles=fill(Math.floor(.90*h))
 const flare=ankles<.20*w&&toes>1.3*ankles&&fill(h-1)<toes*.45
 if(y>h-4&&!flare)return null
 let hits=0
 for(let j=2;j<=20;j++){const p=row(y-j);if(p.length===2&&p[0][1]<.5*w&&p[1][0]>.5*w)hits++}
 return hits>=9?y*1024/w:null
}
