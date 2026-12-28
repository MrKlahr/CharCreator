const $=id=>document.getElementById(id),make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a}
const who=$('who'),batch=$('batch'),filter=$('filter'),stage=$('stage')
const statusText=['No flag','Review','Cut held','Body held']
const state={compare:'ref',camera:'full',parts:'together'}
let cache={},revision=0,current,rows,view
function prep(){
 filter.options.length=0
 const group=library.filter(a=>batch.value==='all'||a.plan.kind===batch.value)
 filter.add(new Option('All results · '+group.length,'all'))
 for(const status of [...statusText,'Changed fit']){
  const n=group.filter(a=>isMatch(a,status)).length
  if(n)filter.add(new Option(status+' · '+n,status))
 }
 $('summary').textContent=reviewSummary
 list()
}
function isMatch(a,f){return f==='all'||a.action===f||f==='Changed fit'&&!a.plan.hold&&a.plan.adjustment!=='Retained'}
function list(){
 rows=library.filter(a=>(batch.value==='all'||a.plan.kind===batch.value)&&isMatch(a,filter.value))
 who.options.length=0
 for(const a of rows)who.add(new Option(a.key+'   '+a.name,a.key))
 who.selectedIndex=Math.max(0,rows.findIndex(a=>current?current.key===a.key:a.plan.adjustment==='Compact fit'))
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
 stage.className=hold?(view.legacy?'':'single'):(solo?'single ':'')+(state.camera==='neck'?'close':'')
 if(hold){
   frames.push(frame('Source · held',view.ref,true));if(view.legacy)frames.push(frame('Trial 15 only',view.legacy,true))
 }else{
   if(!solo)frames.push(mode==='ref'?frame('OPV neutral',view.ref,true):frame('Trial 15 fit',view.before))
   const layer=solo?state.parts:'together'
   view.selected=layer
   const c=view[layer]
   frames.push(frame(({together:current.action==='Cut held'?'Blocked draft':'Trial 16 fit',back:'Rear hair',body:'Training body',front:'Front cut'})[layer],{art:c,m:view.now.m}))
   $('save').textContent=current.action==='Cut held'?'Export held':layer==='together'?'Save PNG':'Save layer'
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
   const [base,head,ref,back,legacy]=await Promise.all(['study','front','ref','back','legacy'].map(id=>a[id]?photo(a,id):null))
   if(ticket!==revision)return
   if(!h&&!cache.raw)cache.raw=grid(base)
   
   const opts=h?{}:{build:+$('build').value,short:$('height').selectedIndex===1,neck:$('neck').value,neckWidth:$('width').value}
   const before=h?null:Studio.paint(a.prev,cache.raw,head,{...opts,back},make,{Fit,Rig})
   const now=h?null:Studio.paint(r,cache.raw,head,{...opts,back},make,{Fit,Rig})
   let extent=254
   for(const p of h?[]:[now,before]){
     const d=p.art.getContext('2d').getImageData(0,0,864,1280).data
     for(let i=3;i<d.length;i+=4)if(d[i]>84)extent=Math.max(extent,Math.abs(((i>>2)%864)-432))
   }
   view={now,before,ref,legacy,fWidth:Math.min(864,2*extent+30)}
   if(!h){
     view.together=now.art;view.front=now.cap;view.body=now.body.canvas;view.back=Rig.headLayer(Fit,now.m,back,make)
   }
   $('fitting').hidden=h;$('compare').hidden=h;$('camera').hidden=h
   show()
   $('badge').textContent=a.action
   $('badge').style.color=['#94ddc0','#f2ca8b','#ffab9a','#f0b5ac'][statusText.indexOf(a.action)]
   $('delta').textContent=a.plan.kind+'   /   '+a.plan.adjustment
   $('score').textContent=h?'No new fit':a.checks+'/10 checks'
   $('note').textContent=a.notes.join(' ')||(h?a.plan.why:'No automatic warning. Check the likeness and edges visually.')
   $('warn').textContent=h&&!a.notes.length?'':a.plan.why
   $('save').disabled=h||a.action==='Cut held'
   if(h)$('save').textContent='Held'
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
 const link=document.createElement('a');link.download='Formwright-16-'+view.selected+'-'+current.name.replace(/[^\p{L}\p{N}-]/gu,'-')+'.png'
 link.href=view[view.selected].toDataURL();document.body.append(link);link.click();link.remove()
}
document.addEventListener('keydown',e=>{if(e.target.tagName!=='SELECT'&&['ArrowRight','ArrowLeft'].includes(e.key))change(e.key==='ArrowRight'?1:-1)})
for(let kind of Array.from(new Set(library.map(a=>a.plan.kind))).sort())batch.add(new Option(kind,kind))
buttons()
prep()



