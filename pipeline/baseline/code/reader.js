const $=id=>document.getElementById(id),make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a}
const who=$('who'),batch=$('batch'),filter=$('filter'),stage=$('stage')
const statusText=['Promising','Needs work','Rebuild','Held for review']
const state={compare:'ref',camera:'full',parts:'together'}
let cache={},revision=0,current,rows,view
function prep(){
 const group=library.filter(a=>batch.value==='all'||a.route===batch.value)
 filter.options.length=0
 filter.add(new Option('All results','all'))
 for(let i=0;i<4;i++){
   const n=group.filter(a=>a.rating===i).length
   if(n)filter.add(new Option(statusText[i]+' · '+n,i))
 }
 if(group.some(a=>a.change==='Better'))filter.add(new Option('Improved fit','Better'))
 if(group.some(a=>a.change==='Worse'))filter.add(new Option('Worse fit','Worse'))
 if(group.some(a=>a.ok!==null&&a.ok<10))filter.add(new Option('Check failed','test'))
 $('summary').textContent=reviewSummary
 list()
}
function list(){
 const f=filter.value
 rows=library.filter(a=>(batch.value==='all'||a.route===batch.value)&&(f==='all'||a.change===f||String(a.rating)===f||f==='test'&&a.ok!==null&&a.ok<10))
 who.options.length=0
 for(const a of rows)who.add(new Option(a.key+'   '+a.name,a.key))
 if(!current)who.selectedIndex=Math.max(0,rows.findIndex(a=>a.route!=='hold'))
 render()
}
function change(n){who.selectedIndex=(who.selectedIndex+n+rows.length)%rows.length;render()}
function photo(a,id){
 if(cache.item!==a)cache={item:a}
 if(!cache[id]){
   const img=new Image()
   img.src=a[id]
   cache[id]=img.decode().then(()=>img)
 }
 return cache[id]
}
function frame(title,p,ref=false){
 const f=document.createElement('figure'),l=document.createElement('figcaption')
 const im=ref?p:p.art
 l.textContent=title
 let w=im.width,h=im.height,x=0,y=0
 if(state.camera==='neck'&&current.route!=='hold'){
   const a=current,scale=ref?im.width/a.w:1
   const span=ref?Math.min(im.width,Math.max(145,a.r.ref.px*3.15*scale)):Math.min(722,Math.max(265,Math.round(3.15*a.r.jaw)))
   w=Math.round(span);h=Math.round(w*.95)
   x=Math.round((ref?a.r.ref.fx*scale:p.m.x0)-w/2)
   y=Math.round((ref?a.r.ref.cy*scale:p.m.pose.y)-h*.59)
 }else if(!ref){
   w=view.fWidth;x=(864-w)/2
 }
 const c=make(w,h)
 c.getContext('2d').drawImage(im,-x,-y)
 f.append(l,c)
 return f
}
function show(){
 const mode=state.compare,solo=mode==='solo',hold=current.route==='hold'
 $('parts').hidden=hold||!solo
 const frames=[]
 stage.className=(solo||hold?'single ':'')+(state.camera==='neck'?'close':'')
 if(hold){
   frames.push(frame('Source · held for review',view.ref,true))
 }else{
   if(!solo)frames.push(mode==='ref'?frame('OPV neutral',view.ref,true):frame('Trial 14 fit',view.before))
   const layer=solo?state.parts:'together'
   view.selected=layer
   const c=view[layer]
   frames.push(frame(({together:'Trial 15 fit',back:'Rear hair',body:'Training body',front:'Front cut'})[layer],{art:c,m:view.now.m}))
   $('save').textContent=layer==='together'?'Save PNG':'Save layer'
 }
 stage.replaceChildren(...frames)
}
function buttons(){
 for(const id of ['compare','camera','parts'])for(const b of $(id).children)b.setAttribute('aria-pressed',String(state[id]===b.dataset.v))
}
const grid=im=>{const c=make(688,1080),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);return g.getImageData(0,0,688,1080)}
async function render(){
 const ticket=++revision,a=rows[who.selectedIndex],r=a.r,h=a.route==='hold'
 current=a
 $('count').textContent=(who.selectedIndex+1)+' / '+rows.length
 $('save').disabled=true
 document.body.classList.add('loading');stage.setAttribute('aria-busy','true');$('error').textContent=''
 try{
   const [base,head,ref,back]=await Promise.all(['study','front','ref','back'].map(id=>a[id]?photo(a,id):null))
   if(ticket!==revision)return
   if(!h&&!cache.raw)cache.raw=grid(base)
   
   const opts=h?{}:{build:+$('build').value,short:$('height').selectedIndex===1,neck:$('neck').value,neckWidth:$('width').value}
   const before=h?null:oldStudio.paint(r,cache.raw,head,{...opts,back},make,{Fit,Rig:oldRig})
   const now=h?null:Studio.paint(r,cache.raw,head,{...opts,back},make,{Fit,Rig})
   let extent=254
   for(const p of h?[]:[now,before]){
     const d=p.art.getContext('2d').getImageData(0,0,864,1280).data
     for(let i=3;i<d.length;i+=4)if(d[i]>84)extent=Math.max(extent,Math.abs(((i>>2)%864)-432))
   }
   view={now,before,ref,fWidth:Math.min(864,2*extent+30)}
   if(!h){
     view.together=now.art;view.front=now.cap;view.body=now.body.canvas;view.back=Rig.headLayer(Fit,now.m,back,make)
   }
   $('fitting').hidden=h;$('compare').hidden=h;$('camera').hidden=h
   show()
   $('badge').textContent=statusText[a.rating]
   $('badge').style.color=['#94ddc0','#f2ca8b','#ffab9a','#bbccdf'][a.rating]
   $('note').textContent=a.note
   $('delta').textContent=(h?'':a.change+'  ·  ')+a.group+'   /   '+({compact:'Compact proportions',broad:'Broad jaw',standard:'Standard fit',hold:'No fit attempted'})[a.route]
   $('score').textContent=h?'':a.ok+'/10 checks'
   $('warn').textContent=a.flags.length?a.flags.join(' · '):''
   $('save').disabled=h;if(h)$('save').textContent='Held'
 }catch(e){if(ticket===revision){stage.replaceChildren();$('error').textContent='Could not load this result. '+e.message;console.error(e)}}
 finally{if(ticket===revision){document.body.classList.remove('loading');stage.setAttribute('aria-busy','false')}}
}
for(const id of ['compare','camera','parts'])for(const b of $(id).children)b.onclick=()=>{state[id]=b.dataset.v;buttons();if(view&&!document.body.classList.contains('loading'))show()}
for(const id of ['build','height','neck','width','who'])$(id).onchange=render
$('prev').onclick=()=>change(-1);$('next').onclick=()=>change(1)
batch.onchange=prep;filter.onchange=list
$('bg').onclick=()=>{$('bg').textContent=document.body.classList.toggle('night')?'Light backdrop':'Dark backdrop'}
$('reset').onclick=()=>{$('build').value=1;for(let id of ['height','neck','width'])$(id).selectedIndex=0;render()}
$('save').onclick=()=>{
 const link=document.createElement('a');link.download='Formwright-15-'+view.selected+'-'+current.name.replace(/[^\p{L}\p{N}-]/gu,'-')+'.png'
 link.href=view[view.selected].toDataURL();document.body.append(link);link.click();link.remove()
}
document.addEventListener('keydown',e=>{if(e.target.tagName!=='SELECT'&&['ArrowRight','ArrowLeft'].includes(e.key))change(e.key==='ArrowRight'?1:-1)})
buttons()
prep()



