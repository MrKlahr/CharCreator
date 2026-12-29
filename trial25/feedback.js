'use strict'
// Content is always plain text. Changes are keyed by both slot and source.
const online=['http:','https:'].includes(location.protocol)
const pending=new Set(),busy=new Set(),faults=new Map(),timers=new Map()
let hydrated=false,dirtyFile=false,notice=''
const reviewed=e=>!!(e.hair&&(inParts?e.surface&&e.clothes&&e.face:e.body))
const hasEdit=e=>!!(e.note||e.hair||e.body||e.surface||e.clothes||e.face||e.frame||e.pick)
const differs=(r,e)=>!!((e.hair&&e.hair!==r.ratings.hair)||(e.body&&e.body!==r.ratings.body))
function indicators(){
 const n=edits.filter(reviewed).length
 $('progress').value=n
 $('done').textContent=n+' of '+rows.length+' rated'
 $('skip').disabled=n===rows.length
 for(const el of $('tiles').children){
  const i=+el.value,a=edits[i]
  const detail=el.querySelector('small')
  const ratings=inParts?[a.surface,a.clothes,a.face,a.hair]:[a.hair,a.body]
  detail.textContent=(ratings.some(Boolean)?'You · '+ratings.map(n=>n||'–').join(' / '):'Unrated')+(a.note?' · Note':'')
  el.classList.toggle('rated',reviewed(a))
 }
 $('length').textContent=edits[pos].note.length+' / 4000'
 for(const opt of $('filter').options){
  const [name,test]=filters[+opt.value],count=rows.filter(test).length
  opt.textContent=name+' ('+count+')'
  opt.disabled=!count
 }
 $('retry').hidden=!(faults.size||!hydrated)
 $('status').textContent=notice||(!hydrated?'Opening saved reviews…':
   faults.size?[...faults.values()][0]:
   online?(busy.size||pending.size?'Saving changes…':'Saved in your private Codespace'):
   dirtyFile?'Unsaved local edits. Export a copy before closing.':'Offline copy · save your ratings as JSON.')
 $('status').classList.toggle('alert',!!(notice||faults.size))
}
function showScores(){
 const entry=edits[pos],r=rows[pos]
 for(const key of ['hair','body','surface','clothes','face']){
   if(!$(key+'Buttons'))continue
   if(key==='hair'||key==='body')$(key+'Score').textContent=r.ratings[key]+' / 5'
   else $(key+'Score').textContent=areaLabel(r.parts.scores[['surface','clothes','face'].indexOf(key)])
   for(const btn of $(key+'Buttons').children){
     const n=+btn.value
     btn.setAttribute('aria-pressed',String(n===entry[key]))
     btn.classList.toggle('on',n<=entry[key])
   }
 }
 $('noteText').value=entry.note
 $('frame').value=entry.frame
 $('pick').value=entry.pick
 indicators()
}
function restore(list){
 const taken=new Set()
 const all=list.map(t=>{
   const i=rows.findIndex(r=>r.id===t.id&&r.sha256===t.sha256)
   if(i<0||taken.has(i)||![t.hair,t.body,...['surface','clothes','face'].map(k=>t[k]===undefined?0:t[k])].every(v=>Number.isInteger(v)&&v>=0&&v<=5)||
     typeof t.note!=='string'||t.note.length>4000||!['','hold','standard','broad','compact'].includes(t.frame)||
     !['','before','after','clear','hold'].includes(t.pick))throw Error('Different trial')
   if(online&&(!Number.isSafeInteger(t.version)||t.version<0))throw Error('Invalid version')
   taken.add(i)
   const {hair,body,note,frame,pick}=t
   return [i,{hair,body,note,frame,pick,surface:t.surface||0,clothes:t.clothes||0,face:t.face||0,version:online?t.version:0}]
 })
 for(const [i,t] of all)Object.assign(edits[i],t)
}
async function loadFeedback(){
 if(online){
   try{
    const response=await fetch('/feedback',{cache:'no-store'})
    if(!response.ok)throw Error()
    const saved=await response.json()
    if(saved.trial!==25)throw Error()
    restore(saved.entries)
   }catch{
    notice='Could not open your saved reviews. Retry to enable editing.'
    indicators();return
   }
 }
 hydrated=true;notice=''
 $('inputs').disabled=false
 $('load').hidden=online
 $('privacy').textContent=online?'Saved privately. I can read these notes here when you ask me to review them.':
    'Offline file. Export your notes and share the JSON with me to use them.'
 showScores()
}
async function flush(i){
 if(!online||!hydrated||!pending.has(i)||busy.has(i))return
 busy.add(i);pending.delete(i);faults.delete(i);indicators()
 try{
  const entry=edits[i]
  const response=await fetch('/feedback/'+entry.id,{
   method:'PUT',headers:{'Content-Type':'application/json','X-Creator-Review':'25'},
   body:JSON.stringify(entry)
  })
  if(response.status===409){
    faults.set(i,'Portrait '+entry.id+' changed in another tab. Export your copy, then reload to see the newer review.')
  }else{
    if(!response.ok)throw Error()
    const result=await response.json()
    if(result.sha256!==entry.sha256||result.version!==entry.version+1)throw Error()
    entry.version=result.version
  }
 }catch{
   faults.set(i,'Unsaved review on '+rows[i].id+'. Check the connection and retry.')
 }finally{
   busy.delete(i);indicators()
   if(pending.has(i)&&!faults.has(i))flush(i)
 }
}
function changedEntry(key,value){
 if(!hydrated)return
 const i=pos
 edits[i][key]=value
 notice=''
 if(online){
  pending.add(i);clearTimeout(timers.get(i))
  timers.set(i,setTimeout(()=>flush(i),key==='note'?450:0))
 }else dirtyFile=true
 indicators()
}
function installFeedback(){
 for(const [key,label] of [['hair','hair mask'],['body','body decision'],['surface','visible body'],['clothes','clothes'],['face','face']]){
   if(!$(key+'Buttons'))continue
   for(let n=1;n<=5;n++){
    const b=document.createElement('button')
    b.value=n;b.textContent=n
    b.setAttribute('aria-label','Rate '+label+' '+n+' out of 5')
    b.onclick=()=>{changedEntry(key,edits[pos][key]===n?0:n);showScores()}
    $(key+'Buttons').append(b)
   }
 }
 for(const k of ['frame','pick'])$(k).onchange=()=>changedEntry(k,$(k).value)
 $('noteText').oninput=()=>changedEntry('note',$('noteText').value)
 $('noteText').onblur=()=>flush(pos)
 $('retry').onclick=()=>{
   if(!hydrated)return loadFeedback()
   for(const i of faults.keys())pending.add(i)
   for(const i of [...pending])flush(i)
 }
 $('skip').onclick=()=>{
   for(let j=1;j<=rows.length;j++){
    const i=(pos+j)%rows.length
    if(!reviewed(edits[i])){
     $('filter').value='0';pos=i;refresh();scrollTo(0,0);return
    }
   }
 }
 $('save').onclick=()=>{
    const link=document.createElement('a')
    const data={trial:25,edits:edits.filter(hasEdit)}
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
    link.download='Creator-Review-25.json';link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),3000)
    dirtyFile=false;indicators()
 }
 $('load').onclick=()=>$('file').click()
 $('file').onchange=async()=>{
  if(online)return
  try{
   const f=$('file').files[0]
   if(!f||f.size>2000000)throw Error()
   const data=JSON.parse(await f.text())
   if(data.trial!==25)throw Error()
   if(dirtyFile&&!confirm('Replace the current edits for the portraits in this file?'))return
   restore(data.edits)
   dirtyFile=false;notice='';showScores()
  }catch{notice='Could not load this file. Select a Trial 25 review JSON.';indicators()}
  finally{$('file').value=''}
 }
 addEventListener('beforeunload',event=>{
  if(pending.size||busy.size||faults.size||dirtyFile){event.preventDefault();event.returnValue=true}
 })
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden)for(const i of [...pending])flush(i)
 })
 loadFeedback()
}
