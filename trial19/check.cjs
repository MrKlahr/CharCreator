'use strict'
const {refine}=require('./boundary.cjs')
const {blend}=require('./join.cjs')
const {cohorts,decision}=require('./policy.cjs')
const roster=require('./cohorts.json'),archives=require('./archives.json')
function ensure(value,msg){if(!value)throw Error(msg)}
let count=0
function test(name,fn){fn();count++;console.log('ok',name)}
function sample(){
  const w=144,h=132,N=w*h
  const arr=()=>new Uint8Array(N*4)
  const fg=arr(),bg=arr(),src=arr(),a=new Uint8Array(N),b=new Uint8Array(N)
  const input={w,h,src,front:fg,back:bg,a,b,meta:{w,h,face:60,fx:72,fy:42,chin:70,eyes:true,reliable:true},parts:{collar:[15,60,132,110,.7]},inferred:new Uint8Array(N)}
  function box(x0,y0,x1,y1,label,plane,rgb=[82,47,19]){
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const i=y*w+x;a[i]=b[i]=label
      src.set([...rgb,255],i*4);if(plane)plane.set([...rgb,255],i*4)
    }
  }
  box(51,26,93,70,4,fg,[204,112,89])
  return {input,w,fg,bg,box}
}
test('checks both manifests',()=>cohorts(roster,archives))
test('rejects repeated archive digest',()=>{
  let failed=false
  try{cohorts(roster,{...archives,'04':archives['33']})}catch{failed=true}
  ensure(failed,'accepted duplicate')
})
test('identity with intact face',()=>{
  const {input,fg}=sample(),z=refine(input)
  ensure(z.front.every((v,i)=>v===fg[i])&&!z.edits.some(Boolean),'intact image changed')
})
test('skin mislabelled as fabric remains locked on both sides',()=>{
  const {input,fg,bg,box}=sample()
  box(40,61,52,71,12,fg);box(90,61,104,72,12,bg)
  const z=refine(input)
  ensure(z.report.removed===0&&!z.report.protectedLoss,'cheek loss')
})
test('rear lapel removed without editing face or input',()=>{
  const {input,bg,fg,box,w}=sample()
  box(17,70,26,78,13,bg)
  const z=refine(input)
  ensure(z.report.removed===90&&bg[4*(72*w+19)+3]===255&&!z.back[4*(72*w+19)+3]&&
    z.front.every((v,i)=>v===fg[i]),'lapel')
})
test('helmet, beard and reconstructed patches win over clothes',()=>{
  const {input,box,fg,bg,w}=sample()
  input.parts.hat=[21,52,36,82,.61];input.parts.beard=[45,58,108,119,.7]
  box(25,65,30,75,12,fg);box(97,77,104,82,13,bg)
  box(112,91,117,96,12,bg)
  for(let y=91;y<=96;y++)input.inferred.fill(1,y*w+112,y*w+118)
  ensure(!refine(input).report.removed,'protected trim')
})
test('internal clothing votes cannot punch holes',()=>{
  const {input,box,fg}=sample()
  box(13,66,34,88,10,fg);box(17,71,28,80,11,fg)
  ensure(!refine(input).report.removed,'internal trim')
})
test('an uncertain registration is retained',()=>{
  const {input,box,bg}=sample();box(16,71,29,81,12,bg)
  input.meta.eyes=input.meta.reliable=false
  const z=refine(input);ensure(!z.report.removed&&z.report.review,'uncertain face')
})
test('original strands precede inference and keep their plane',()=>{
  const {input,box,bg,w}=sample()
  box(14,48,29,74,1,bg);box(14,75,29,78,1,null)
  const z=refine(input),i=76*w+20
  ensure(z.report.restored===64&&z.edits[i]===2&&z.back[4*i+3]===255&&!z.front[4*i+3]&&!z.report.estimated,'source recovery')
})
test('estimated tips are tapered, labelled and never cleared automatically',()=>{
  const {input,box,fg}=sample()
  box(17,49,32,74,1,fg);box(17,75,32,92,12,null)
  const z=refine(input)
  ensure(z.report.estimated>0&&!z.report.restored&&z.report.review&&z.edits.includes(3),'unmarked estimate')
})
test('prop pixels cannot become hair',()=>{
  const {input,box,fg}=sample()
  box(17,49,32,74,1,fg);box(17,75,32,93,1,null)
  input.parts.sword=[16,75,35,100,.9]
  const z=refine(input);ensure(!z.edits.some(Boolean)&&z.report.unresolvedEdges===1,'prop')
})
test('neck blend respects geometry, transparency and clothing',()=>{
  const w=120,h=120,body=new Uint8Array(4*w*h),head=new Uint8Array(body.length)
  for(let i=0;i<w*h;i++){
    const y=i/w|0
    if(y<55)head.set([218,167,122,255],4*i)
    if(y>=50)body.set(y<73?[194,150,106,255]:[20,16,34,255],4*i)
  }
  const old=body.slice(),out=blend({head,body,w,h,chin:55,width:68,x0:60,skin:[210,160,119]})
  ensure(out.painted>0,'missing join')
  ensure(body.every((v,k)=>k%4===3||k>=73*4*w||k<55*4*w?v===old[k]:Math.abs(v-old[k])<=12),'leak')
})
test('missing skin support leaves colours intact',()=>{
  const a=new Uint8Array(100*100*4).fill(255)
  ensure(!blend({head:a,body:a.slice(),w:100,h:100,x0:50,width:70,chin:40,skin:[32,30,20]}).painted,'false blend')
})
test('never promote an existing hold or review',()=>{
  for(const s of ['Body held','Cut held','Review'])ensure(decision(s,{},10)===s,'unsafe promotion')
  ensure(decision('No flag',{estimated:1},10)==='Review','estimate')
  ensure(decision('No flag',{},9)==='Cut held','geometry')
})
console.log(count,'checks passed. Synthetic fixtures and manifests only.')
