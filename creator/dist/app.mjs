import {cast,portraits,bareTraits} from './cast.mjs'
import {names} from './paint.mjs'
import {label,block,select,choices,colors,presets,designPanel,check,outfit,features,traitsPanel} from './panels.mjs'
import {options,fresh,current,effective,change,changeForm,parseRecord,heightCm,preset} from './model.mjs'
import {prepare,render} from './draw.mjs'
import {catalog,lookup,defaults,editLook,groups} from './collection-model.mjs'
import {browser,browseButton,lookPanel,available} from './collection-ui.mjs'
import {renderLook,invalidate,packLook} from './collection-render.mjs'
import {icon} from './icons.mjs'
const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)]
const act=k=>$('[data-do="'+k+'"]')
const upper=x=>x.charAt(0).toUpperCase()+x.slice(1)
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const modal=$('#modal'),hero=$('#hero'),panel=$('#panel'),tabs=['body','face','hair','outfit','traits']
const rosterKey='formwright.v1.roster',draftKey='formwright.v1.draft'
const panelPart={hair:'hair',face:'face',outfit:'set'}
let doc=preset('nami'),id=null,tab='body',view='body',extra=false,toastTimer,sliding
let undo=[],redo=[],roster=[],canStore=true
try{
  const saved=JSON.parse(localStorage.getItem(rosterKey)||'[]')
  roster=saved.map(x=>({id:x.id,doc:parseRecord(x.doc)}))
  const draft=JSON.parse(localStorage.getItem(draftKey)||'null')
  if(draft){doc=parseRecord(draft.doc);id=draft.id}
}catch{canStore=false}
function note(msg){clearTimeout(toastTimer);$('#toast').textContent=msg;$('#toast').hidden=false;toastTimer=setTimeout(()=>$('#toast').hidden=true,3200)}
function stash(){
  if(!canStore)return
  try{localStorage.setItem(draftKey,JSON.stringify({id,doc}))}catch{canStore=false;note('Storage unavailable. Export JSON to keep your work.')}
}
function saveRoster(next){
  try{if(!canStore)throw Error();localStorage.setItem(rosterKey,JSON.stringify(next));roster=next;return true}
  catch{modal.close();note('Local save failed. Export JSON to keep your work.');return false}
}
function record(next,nextID=id){
  if(JSON.stringify(doc)===JSON.stringify(next)&&nextID===id)return
  undo.push({doc,id});if(undo.length>60)undo.shift()
  redo=[];id=nextID;doc=next;sliding=null;paint()
}
function step(from,to){
  if(!from.length)return
  to.push({doc,id});({doc,id}=from.pop());paint()
}
function setView(v){
  const kind=lookup(doc.look?.id)?.kind
  view=v=kind==='portrait'?'portrait':kind==='fitted'&&v==='plain'?'body':v
  document.querySelector('.stage').classList.toggle('portrait',view==='portrait')
  for(const el of all('[data-view]'))el.setAttribute('aria-pressed',el.dataset.view===view)
  drawHero()
}
function drawHero(){
  const item=lookup(doc.look?.id)
  hero.classList.toggle('collectionArt',!!item)
  if(item?.kind==='portrait'&&view!=='portrait')return setView('portrait')
  if(item?.kind==='fitted'&&view==='plain')return setView('body')
  $('[data-view="body"]').hidden=item?.kind==='portrait'
  const plainButton=$('[data-view="plain"]')
  plainButton.hidden=['portrait','fitted'].includes(item?.kind)
  plainButton.lastChild.textContent=item?.kind==='trial'?'Outfit only':'Base layers'
  act('random').hidden=item?.kind==='portrait'
  const a=effective(doc),plain=view==='plain'
  const portrait=view==='portrait'
  const dim=portrait?[720,700]:[1080,1280]
  if(hero.width!==dim[0]){hero.width=dim[0];hero.height=dim[1]}
  if(item){
    renderLook(hero,doc.look,view).catch(()=>{hero.getContext('2d').clearRect(0,0,hero.width,hero.height);note('Artwork could not load. Select the view to retry.')})
  }else{
    invalidate(hero)
    render(hero,a,portrait?'portrait':'body',plain)
  }
  hero.setAttribute('aria-label',item?[doc.name,groups[item.kind],view].join(', '):[doc.name,a.frame,a.build,a.template,plain?'base layers':view].join(', '))
  $('#name span').textContent=doc.name
  $('#altBadge').hidden=doc.active==='base'
  act('undo').disabled=!undo.length;act('redo').disabled=!redo.length
}
function heightControl(a){
  const slider='<div class="slider"><button class="square" aria-label="Decrease height" data-do="minus">'+icon('minus')+'</button><input id="height" type="range" min="145" max="215" step="1" value="'+a.height+'" style="--pos:'+((a.height-145)/.7)+'%" aria-label="Height" aria-valuetext="'+heightCm(a)+' centimetres"><button class="square" aria-label="Increase height" data-do="plus">'+icon('plus')+'</button></div>'
  return block('Height',slider,'<strong id="cm">'+heightCm(a)+' cm</strong>')
}
function formControls(){
  const alt=doc.active==='alternate'
  return block('Transformation','<div class="grid" style="--cols:2"><button class="option" data-do="base" aria-pressed="'+!alt+'">Base form</button><button class="option" data-do="alt" aria-pressed="'+alt+'">Alternate form</button></div><p class="help">'+(alt?'Changes here apply only to this form. Everything else follows the base.':'Try a second appearance. Shared features carry over from the base form.')+'</p>'+(alt?'<button class="inline" data-do="inherit">Reset alternate to base</button>':''))
}
// Show the current character wearing each hairstyle. Reuse the canvases
// when moving among cuts. The selected face is already in the texture cache.
const previews=new Map()
let previewJob
function hairPreviews(){
  const a=effective(doc),queue=[]
  for(const button of all('button[data-key="hair"],button[data-key="beard"],button[data-key="hat"]')){
    const {key:slot,v}=button.dataset
    const hair=slot==='hair'?v:a.hair,token=slot+'/'+v
    const hairColor=portraits.includes(hair)&&hair!==a.hair?'source':a.hairColor
    const appearance={...a,hair,hairColor,[slot]:v}
    const key=JSON.stringify(appearance),image=button.querySelector('img')
    const cached=previews.get(token)
    if(cached?.key===key){image.replaceWith(cached.canvas);continue}
    queue.push(()=>{
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=224
      canvas.setAttribute('aria-hidden','true')
      render(canvas,appearance,'face')
      previews.set(token,{key,canvas})
      image.replaceWith(canvas)
    })
  }
  function next(){
    if(!queue.length)return
    queue.shift()()
    if(queue.length)previewJob=requestAnimationFrame(next)
  }
  if(queue.length)previewJob=requestAnimationFrame(next)
}
function controls(){
  const active=available(doc.look)
  if(!active[tab])tab='body'
  $('#tabs').style.gridTemplateColumns='repeat('+Object.keys(active).length+',1fr)'
  for(const b of all('[data-tab]')){
    const name=active[b.dataset.tab]
    b.hidden=!name
    if(name)b.querySelector('span').textContent=name
    b.setAttribute('aria-pressed',tab===b.dataset.tab)
  }
  if(doc.look){
    cancelAnimationFrame(previewJob)
    panel.innerHTML=lookPanel(doc.look,tab)
    return
  }
  const a=current(doc)
  const field=(title,key,n,art)=>block(title,choices(a,key,n,art))
  const color=(title,key)=>block(title,colors(a,key,extra),'<small>'+label(a[key])+'</small>')
  let out=''
  if(tab==='body'){
    out=presets(a,browseButton)+block('Body template',choices(a,'frame'),select('template',a,'Body template'))+
      block('Build',choices(a,'build',4,'torso'),'<button class="inline compareButton" data-do="compare">'+icon('people')+'Compare all</button>')+color(a.template==='skeletal'?'Bone tone':'Skin tone','skin')+heightControl(a)
    if(a.template!=='skeletal')out+=field('Neck width','neckWidth',3)+field('Neck length','neck',3)
    const ref=cast.includes(a.face)?'?name='+upper(a.face):''
    out+=block('Original six portraits','<a class="inline" href="inspection/review.html'+ref+'">Review cut lines and proportions</a>')
  }else if(tab==='traits'){
    out=(a.template==='skeletal'?block('Eyewear',choices(a,'eyewear',2,true,['none','glasses'])):traitsPanel(a))+formControls()+field('Ears','ears',3,true)+field('Horns','horns',4,true)+field('Tail','tail')+block('World & role','<button class="outline" data-do="identity">'+icon('pen')+'Edit character details</button>','<small>'+doc.role+'</small>')
  }else{
    out=designPanel(a,tab,panelPart[tab])
  }
  cancelAnimationFrame(previewJob)
  panel.innerHTML=out
  if(tab==='hair'||tab==='outfit'&&panelPart.outfit==='head')hairPreviews()
  if(tab==='body'){
    act('minus').disabled=a.height<=145;act('plus').disabled=a.height>=215
  }
  for(const b of all('[data-tab]'))b.setAttribute('aria-pressed',tab===b.dataset.tab)
}
function paint(){
  const el=document.activeElement,was=panel.contains(el),scroll=$('#scroll').scrollTop
  const target=was?(el.dataset.key?'[data-key="'+el.dataset.key+'"][data-v="'+el.dataset.v+'"]':el.dataset.select?'[data-select="'+el.dataset.select+'"]':el.id?'#'+el.id:'[data-do="'+el.dataset.do+'"]'):null
  drawHero();controls();stash()
  if(target)panel.querySelector(target)?.focus({preventScroll:true})
  $('#scroll').scrollTop=scroll
}
function showPanel(k){
  tab=k
  if(doc.look){
    if(k!=='traits')setView(k==='face'?'portrait':'body')
    controls();$('#scroll').scrollTop=0;return
  }
  if(k==='face'||k==='hair'||k==='traits'||k==='outfit'&&panelPart.outfit==='head')setView('portrait')
  else if(view==='portrait'||k==='outfit')setView('body')
  controls();$('#scroll').scrollTop=0
}
function adjust(key,v){
  if(key==='height')v=Math.max(145,Math.min(215,v))
  if(key==='preset'){
    const previousView=view
    const scroll=$('#scroll').scrollTop
    load(preset(v),null)
    if(previousView==='portrait')setView('portrait')
    $('#scroll').scrollTop=scroll
    return
  }
  if(view==='plain'&&tab==='outfit')setView('body')
  if(key==='features'){record(change(doc,features(v)));return}
  if(key==='set'){record(change(doc,outfit(v)));return}
  const patch={[key]:v}
  if(key==='hair'&&portraits.includes(v)&&current(doc).hair!==v)patch.hairColor='source'
  if(key==='eyeShape'&&portraits.includes(v)&&current(doc).eyeShape!==v)patch.eyes='source'
  record(change(doc,patch))
}
function shuffle(){
  if(doc.look){
    const s=doc.look
    if(!('build' in s))return
    const next=editLook(s,'build',(s.build+1+Math.floor(Math.random()*3))%4)
    if('frame' in next)next.frame=Math.round(Math.random())
    if('short' in next)next.short=Math.random()<.5
    setView('body');record({...doc,look:next});return
  }
  const choose=arr=>arr[Math.floor(Math.random()*arr.length)]
  const a={...current(doc)}
  for(const key of ['frame','build','face','eyeShape','nose','mouth','ears','eyes','hair','hairColor','top','bottom','footwear','cloak','weapon','dye']){
    a[key]=choose(key==='ears'?options.ears.filter(v=>v!=='none'):options[key])
  }
  a.skin=choose(options.skin.slice(0,8));a.height=155+Math.floor(Math.random()*45)
  record(change(doc,a))
}
function open(title,html){
  modal.classList.remove('comparing','browsing')
  $('#shell').innerHTML='<div class="title"><h2 id="modalHeading">'+title+'</h2><button aria-label="Close" class="square" data-do="close">'+icon('close')+'</button></div>'+html
  if(!modal.open)modal.showModal()
}
function details(save=false,adding=false){
  const d=adding?fresh():doc
  const field=(title,key,value,max=60)=>'<label class="field">'+title+(max>100?'<textarea name="'+key+'" rows="3" maxlength="'+max+'">'+safe(value)+'</textarea>':'<input name="'+key+'" maxlength="'+max+'" value="'+safe(value)+'" '+(key==='name'?'required':'')+'>')+'</label>'
  open(adding?'New character':save?'Save character':'Character details','<form id="details">'+field('Name','name',adding?'':d.name,36)+'<div class="row"><span>Role</span><div class="select"><select name="role" aria-label="Role"><option>Player</option><option '+(d.role==='NPC'?'selected':'')+'>NPC</option></select>'+icon('down')+'</div></div><details><summary>World content · optional</summary><p class="help">These details travel with the character and never change the art.</p>'+field('World','setting',d.world.setting)+field('Race or lineage','lineage',d.world.lineage)+field('Lore','lore',d.world.lore,500)+field('Abilities','abilities',d.world.abilities,500)+'</details>'+(save?'<p class="help">Saved in this browser. Export JSON to move between devices.</p>':'')+'<div class="actions">'+(save&&id?'<button class="outline" type="button" id="savecopy" value="copy">Save as copy</button>':'')+'<button class="primary" value="apply">'+(adding?'Create':save?'Save character':'Apply changes')+'</button></div></form>')
  const form=$('#details')
  let saveCopy=false
  const copy=$('#savecopy')
  if(copy)copy.onclick=()=>{saveCopy=true;form.requestSubmit();saveCopy=false}
  form.elements.name.oninput=e=>e.target.setCustomValidity('')
  form.onsubmit=e=>{
    e.preventDefault()
    const {name,role,...world}=Object.fromEntries(new FormData(form))
    if(!name.trim()){form.elements.name.setCustomValidity('Enter a character name.');form.reportValidity();return}
    const next=parseRecord({...d,name,role,world})
    let target=adding?null:id
    if(save){
      if(!target||saveCopy)target=crypto.randomUUID()
      const rest=roster.filter(x=>x.id!==target)
      if(!saveRoster([{id:target,doc:next},...rest]))return
    }
    modal.close();record(next,target)
    if(adding){showPanel('body');setView('body')}
    if(save)note(next.name+' saved to your roster.')
  }
  if(!save)form.elements.name.focus()
}
function list(){
  open('Roster','<p class="muted">Characters saved in this browser</p><div class="actions"><button data-do="import" class="outline">'+icon('upload')+'Import JSON</button><button class="primary" data-do="new">'+icon('plus')+'New character</button></div><div class="list">'+
  (roster.length?roster.map(({doc:d},i)=>'<div class="item"><button class="load" data-load="'+i+'"><canvas data-mini="'+i+'" width="152" height="152"></canvas><span>'+safe(d.name)+'<small>'+d.role+' · '+(d.look?groups[lookup(d.look.id).kind]:label(current(d).template))+'</small></span></button><button aria-label="Duplicate '+safe(d.name)+'" data-duplicate="'+i+'">'+icon('copy')+'</button><button class="danger" aria-label="Remove '+safe(d.name)+'" data-delete="'+i+'">'+icon('trash')+'</button></div>').join(''):'<p class="help">Use Save character to add your first player or NPC.</p>')+'</div>')
  for(const c of all('[data-mini]')){
    const d=roster[+c.dataset.mini].doc
    if(d.look)renderLook(c,d.look,'portrait',true).catch(()=>{})
    else render(c,effective(d),'portrait')
  }
}
function exportsMenu(){
  const item=(v,ic,title,body)=>'<button class="item" data-export="'+v+'">'+icon(ic)+'<span>'+title+'<small>'+body+'</small></span></button>'
  if(doc.look){
    const r=lookup(doc.look.id),full=r.kind!=='portrait',kit=['trial','layers'].includes(r.kind)
    open('Export character','<p class="muted">'+safe(doc.name)+'</p><div class="list">'+
      item('json','code','Character recipe','JSON · appearance and character details')+
      item('portrait','portrait','Portrait','Transparent PNG · 720 × 700')+
      (full?item('body','body','Full body','Transparent PNG · 1080 × 1280')+item('token','form','Map sprite','Transparent PNG · 108 × 128'):'')+
      (kit?item('layers','export','PNG layers','ZIP · aligned head and dressed body')+item('plain','shirt',r.kind==='trial'?'Outfit only':'Base layers','Transparent PNG · 1080 × 1280'):'')+'</div>')
    return
  }
  open('Export character','<p class="muted">'+safe(doc.name)+' · '+upper(doc.active)+' form</p><div class="list">'+item('json','code','Character recipe','JSON · both forms, outfit and world details')+item('body','body','Full body','Transparent PNG · 1080 × 1280')+item('layers','export','PNG layers','ZIP · aligned parts of the active form')+item('plain','shirt','Base layers','Transparent PNG · 1080 × 1280')+item('portrait','portrait','Portrait','Transparent PNG · 720 × 700')+item('token','form','Map sprite','Transparent PNG · 108 × 128')+'</div>')
}
async function download(v){
  const file=doc.name.replace(/[^\p{L}\p{N}-]+/gu,'-')+'-'+(v==='json'?'character.json':v==='layers'?doc.active+'-layers.zip':doc.active+'-'+v+'.png')
  const go=blob=>{
    if(!blob){note('Could not export. Try again.');return}
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  }
  modal.close()
  if(doc.look&&v!=='json'){
    const s=doc.look
    try{
      if(v==='layers')return go(await packLook(s))
      const c=document.createElement('canvas')
      ;[c.width,c.height]=v==='portrait'?[720,700]:v==='token'?[108,128]:[1080,1280]
      await renderLook(c,s,v)
      c.toBlob(go)
    }catch{note('Could not export. Try again.')}
    return
  }
  if(v==='layers'){
    const appearance=effective(doc)
    note('Preparing transparent layers…')
    try{
      const {layerArchive}=await import('./export.mjs')
      go(await layerArchive(appearance))
    }catch(error){console.error(error);note('Could not export the layers. Try again.')}
    return
  }
  if(v==='json')return go(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}))
  const c=document.createElement('canvas');[c.width,c.height]=v==='portrait'?[720,700]:v==='token'?[108,128]:[1080,1280]
  render(c,effective(doc),v==='plain'?'body':v,v==='plain');c.toBlob(go)
}
function load(d,k){modal.close();record(d,k);showPanel('body');setView('body');extra=options.skin.indexOf(current(doc).skin)>=8;controls()}
function compare(dressed=false){
  const a=effective(doc),list=options.frame.flatMap(frame=>options.build.map(build=>({...a,frame,build})))
  let content='<div class="grid mode" style="--cols:2"><button class="option" data-do="compare" aria-pressed="'+!dressed+'">Base layers</button><button class="option" data-do="dressed" aria-pressed="'+dressed+'">Current outfit</button></div><div class="allbuilds">'
  for(const [i,t] of list.entries()){
    if(i%4===0)content+='<h3>'+upper(t.frame)+'</h3>'
    let selected=t.build===a.build&&t.frame===a.frame
    content+='<button class="card" data-pair="'+i+'" aria-pressed="'+selected+'" aria-label="'+upper(t.frame)+' '+label(t.build)+'"><canvas width="355" height="609"></canvas><span class="caption">'+label(t.build)+'</span>'+(selected?check:'')+'</button>'
  }
  open('Compare builds',content+'</div>')
  modal.classList.add('comparing')
  for(const el of all('[data-pair]')){
    const appearance=list[+el.dataset.pair]
    if(!dressed)Object.assign(appearance,{hair:'bald',beard:'none',horns:'none',tail:'none',ears:'round',expression:'neutral'})
    render(el.querySelector('canvas'),appearance,'compare',!dressed)
  }
}

function chooseCharacter(key){
  const r=lookup(key),priorView=view
  if(!r){
    if(portraits.includes(key))load(preset(key),null)
    return
  }
  const d=fresh()
  load({...d,name:r.name,role:'NPC',look:defaults(r),world:{...d.world,setting:'One Piece',lineage:r.family==='Mink'||r.family==='Animal'?r.species+' '+r.family:''}},null)
  if(priorView==='portrait'&&r.kind!=='layers')setView('portrait')
}
const actions={
 browse:()=>browser(open,modal,doc.look?.id),
 clearFace:()=>{const {beard,...clean}=bareTraits;record(change(doc,clean))},
 compare:()=>compare(false),dressed:()=>compare(true),
 undo:()=>step(undo,redo),redo:()=>step(redo,undo),random:shuffle,identity:()=>details(),
 save:()=>details(true),roster:list,new:()=>details(false,true),export:exportsMenu,close:()=>modal.close(),
 plus:()=>adjust('height',current(doc).height+1),minus:()=>adjust('height',current(doc).height-1),
 colors:()=>{extra=!extra;paint()},import:()=>$('#import').click(),
 base:()=>{if(doc.active!=='base')actions.toggle()},alt:()=>{if(doc.active!=='alternate')actions.toggle()},
 toggle:()=>{setView('body');record(changeForm(doc))},inherit:()=>record({...doc,alternate:{}})
}
function onClick(e){
  const button=e.target.closest('button');if(!button)return
  const d=button.dataset
  if(d.pick)return chooseCharacter(d.pick)
  if(d.look&&doc.look){
    if(d.look==='expression')setView('portrait')
    else if(d.look==='costume'||d.look==='layer'&&tab==='outfit'||view==='portrait'&&['build','short','frame'].includes(d.look))setView('body')
    record({...doc,look:editLook(doc.look,d.look,d.value)})
    panel.querySelector('[data-look="'+d.look+'"][data-value="'+d.value+'"]')?.focus({preventScroll:true})
    return
  }
  if(d.do)actions[d.do]?.()
  if(d.tab)showPanel(d.tab)
  if(d.part){panelPart[tab]=d.part;showPanel(tab);panel.querySelector('[data-part="'+d.part+'"]')?.focus({preventScroll:true})}
  if(d.view)setView(d.view)
  if(d.key)adjust(d.key,d.v)
  if(d.export)download(d.export)
  if(d.pair){modal.close();record(change(doc,{frame:options.frame[Math.floor(+d.pair/4)],build:options.build[+d.pair%4]}))}
  if(d.load){const item=roster[+d.load];load(item.doc,item.id)}
  if(d.duplicate){
    const copy=roster[+d.duplicate].doc
    load({...copy,name:copy.name.slice(0,30)+' copy'},null);details(true)
  }
  if(d.delete){
    const item=roster[+d.delete]
    open('Remove character?','<p>Remove '+safe(item.doc.name)+' from this browser’s roster?</p><div class="actions"><button data-do="roster">Cancel</button><button class="outline danger" id="remove">Remove</button></div>')
    $('#remove').onclick=()=>{if(saveRoster(roster.filter(row=>row.id!==item.id))){if(id===item.id){id=null;stash()}list()}}
  }
}
function init(){
  all('[data-i]').forEach(x=>x.innerHTML=icon(x.dataset.i))
  $('#tabs').innerHTML=tabs.map(t=>'<button data-tab="'+t+'">'+icon(t)+'<span>'+upper(t)+'</span></button>').join('')
  extra=options.skin.indexOf(current(doc).skin)>=8
  setView('body');paint()
  if(!canStore)note('Storage unavailable. Export JSON to keep your work.')
  document.addEventListener('click',onClick)
  panel.addEventListener('change',e=>{
    if(e.target.dataset.select)adjust(e.target.dataset.select,e.target.value)
    if(e.target.id==='height'&&sliding){sliding=null;stash()}
  })
  panel.addEventListener('input',e=>{
    if(e.target.id!=='height')return
    if(!sliding){sliding=doc;undo.push({doc,id});if(undo.length>60)undo.shift();redo=[]}
    const height=Number(e.target.value)
    doc=change(doc,{height})
    $('#cm').textContent=heightCm(current(doc))+' cm'
    e.target.style.setProperty('--pos',(height-145)/.7+'%')
    e.target.setAttribute('aria-valuetext',$('#cm').textContent)
    act('minus').disabled=height===145;act('plus').disabled=height===215
    drawHero()
  })
  $('#import').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';if(!f)return
    try{
      if(f.size>100000)throw Error()
      const d=parseRecord(JSON.parse(await f.text()))
      load(d,null);note('Recipe loaded. Save to add it to the roster.')
    }catch{modal.close();note('Choose a valid Formwright JSON file.')}
  }
  document.addEventListener('keydown',e=>{
    if(modal.open||!e.ctrlKey&&!e.metaKey||e.key.toLowerCase()!=='z')return
    e.preventDefault();e.shiftKey?actions.redo():actions.undo()
  })
}

async function start(){
  const loader=$('#loading')
  let loaded=0
  async function decode(uri){
    const img=new Image()
    img.src=uri
    await img.decode()
    loader.querySelector('progress').value=++loaded
    return img
  }
  try{
    loader.querySelector('progress').max=names.length+1
    const [base,...assets]=await Promise.all([decode('forms.webp'),...names.map(n=>decode('art/'+n+'.webp'))])
    prepare(base,undefined,Object.fromEntries(names.map((n,i)=>[n,assets[i]])))
    init()
    loader.remove()
    document.querySelector('header').inert=false
    document.querySelector('main').inert=false
  }catch(err){
    console.error(err)
    loader.innerHTML='<span>Could not load the studio artwork.</span><button class="outline">Retry</button>'
    loader.querySelector('button').onclick=()=>location.reload()
  }
}
start()
