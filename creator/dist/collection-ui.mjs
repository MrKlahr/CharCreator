import {catalog,lookup,groups,builds,moods,styles} from './collection-model.mjs'
import {portraits,castParts} from './cast.mjs'
import {block,label} from './panels.mjs'
import {icon} from './icons.mjs'
const classic=portraits.map(id=>({id,name:castParts(id).title,kind:'classic'}))
const order=['classic','layers','trial','fitted','portrait']
const items=order.flatMap(k=>[...catalog,...classic].filter(x=>x.kind===k))
const counts=Object.fromEntries(order.map(k=>[k,items.filter(r=>r.kind===k).length]))
const fold=str=>str.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')
const thumb=r=>r.kind==='classic'?'tiles/preset-'+r.id+'.webp':'collection/'+r.id+'/thumb.webp'
const browserButton='<button class="inline browse" data-do="browse">'+icon('people')+'Browse '+items.length+'</button>'
export const browseButton=browserButton
const badge=r=>r.kind==='layers'?('Separate clothing'):r.kind==='trial'?(r.check?'One piece · Check fit':'Whole outfit'):r.kind==='portrait'?'Portrait only':r.kind==='fitted'?'Fixed outfit':'Full editor'
let scope='all'
export function browser(open,modal,selected){
  open('Character presets','<input type="search" class="findCast" placeholder="Search all characters" aria-label="Search all characters" autocomplete="off" maxlength="60"><div class="castScopes">'+['all',...order].map(k=>'<button data-group="'+k+'">'+(groups[k]||'All')+' '+(counts[k]||items.length)+'</button>').join('')+'</div><div class="castList"></div>')
  modal.classList.add('browsing')
  const input=modal.querySelector('.findCast'),list=modal.querySelector('.castList')
  function refresh(){
    const search=fold(input.value)
    for(const b of modal.querySelectorAll('[data-group]'))b.setAttribute('aria-pressed',scope===b.dataset.group)
    const shown=items.filter(r=>(scope==='all'||r.kind===scope)&&(!search||fold(r.name+' '+(r.species||'')).includes(search)))
    list.innerHTML=shown.map(r=>'<button class="card castChoice" aria-pressed="'+(selected===r.id)+'" data-pick="'+r.id+'"><img loading="lazy" decoding="async" alt="" src="'+thumb(r)+'"><span>'+r.name+'</span><small>'+badge(r)+'</small></button>').join('')||'<p class="help">No matching characters.</p>'
    list.scrollTop=0
  }
  input.oninput=()=>{scope='all';refresh()}
  for(const b of modal.querySelectorAll('[data-group]'))b.onclick=()=>{scope=b.dataset.group;input.value='';refresh()}
  refresh()
}
const help=text=>'<p class="help">'+text+'</p>'
const opt=(key,v,text,sel)=>'<button data-look="'+key+'" data-value="'+v+'" class="option" aria-pressed="'+sel+'">'+text+'</button>'
const group=(n,body)=>'<div class="grid" style="--cols:'+n+'">'+body+'</div>'
const select=(key,values,selected,n=2)=>group(n,values.map(([k,t])=>opt(key,k,t,String(selected)===String(k))).join(''))
const reset='<button class="inline" data-look="reset">Reset look</button>'
const names={sailor:'Sailor',captain:'Captain',ranger:'Ranger',dress:'Dress',stripe:'Striped top',pants:'Trousers',boots:'Boots',coat:'Coat',scarf:'Headscarf',sash:'Sash',sword:'Sword',cape:'Cape',bow:'Bow',noTail:'Hide tail',slate:'Slate fabric'}
const caption={layers:'Separate clothing',fitted:'Fixed outfit',trial:'Whole outfit',portrait:'Portrait only'}
export function available(s){
 const r=lookup(s?.id)
 if(!r)return {body:'Body',face:'Face',hair:'Hair',outfit:'Outfit',traits:'Traits'}
 return {body:'Body',...r.kind==='trial'?{face:'Expressions'}:r.forms?.length>1?{face:'Form'}:{},...['layers','trial'].includes(r.kind)?{outfit:'Outfit'}:{},traits:'Details'}
}
export function lookPanel(s,tab){
  const r=lookup(s.id),layers=r.kind==='layers',trial=r.kind==='trial',form=r.forms?.length>1,wanda=r.id==='wanda'
  const layer=(keys,n=3)=>group(n,keys.map(k=>opt('layer',k,names[k],s.on.includes(k))).join(''))
  let html=block('Character presets','<div class="castBar"><img src="'+thumb(r)+'" alt=""><span>'+r.name+'<small>'+caption[r.kind]+(trial&&r.check?' · Check fit':'')+'</small></span>'+reset+'</div>',browserButton)
  if(tab==='traits')return html+block('Character details','<button class="outline" data-do="identity">'+icon('pen')+'Edit name, role and lore</button>'+help('Save keeps this character in your roster on this device. Export a recipe to move it to another device.'))
  if(tab==='face'&&trial)return html+block('Portrait expression',select('expression',moods.map(x=>[x,label(x)]),s.expression,3)+help('These portraits use your expression art. The standing figure keeps its neutral face.'))
  if(tab==='face'&&form)return html+block('Form',select('form',r.forms.map(x=>[x,x]),s.on.includes('sulong')?'Sulong':'Regular')+help('Both forms keep your build and clothing choices.'))+block('Accessories',layer(wanda?['scarf','noTail']:['bow'],2))
  if(tab==='outfit'&&trial){
    const options=catalog.filter(t=>t.kind==='trial')
    return html+block('Body and outfit',help('The body and clothes are one piece. Switching changes both together.')+'<div class="grid suitsGrid" style="--cols:3">'+options.map(t=>'<button class="card" data-look="costume" aria-pressed="'+(s.costume===t.id)+'" data-value="'+t.id+'"><img loading="lazy" src="collection/'+t.id+'/outfit.webp" alt=""><span>'+t.name+'</span></button>').join('')+'</div>',opt('costume',r.id,'Original',s.costume===r.id))
  }
  if(tab==='outfit'&&layers){
    html+=block('Clothing',layer(styles.filter(k=>wanda||k!=='stripe'),2)+help('Tap a selected piece to take it off.'))
    html+=block('Layers',layer(wanda?['pants','slate','boots','sash','cape','coat','sword',...s.on.includes('sulong')?[]:['scarf'],'noTail']:['pants','boots','coat',...r.id==='carrot'?['bow']:[]]))
    return html
  }
  if(r.kind==='portrait')return html+help('The earlier full-body cut needs work. You can use the original portrait, edit its details and save it to your roster.')
  if(form)html+=block('Form',select('form',r.forms.map(x=>[x,x]),s.on.includes('sulong')?'Sulong':'Regular'))
  if(layers&&r.family!=='Human')html+=block(r.species,select('mode',[['Animal','Animal'],['Mink','Mink']],s.mode))
  if(r.kind==='fitted')html+=block('Frame',select('frame',[[0,'Male'],[1,'Female']],s.frame))
  html+=block('Build',select('build',builds.map((b,i)=>[i,b]),s.build,4))
  if('short' in s)html+=block('Height',select('short',[[false,'Standard'],[true,'Short']],s.short))
  if(layers||trial){
    html+=block('Neck width',select('neckWidth',[['narrow','Narrow'],['natural','Natural'],['wide','Wide']],s.neckWidth||'natural',3))
    html+=block('Neck length',select('neck',[['shorter','Shorter'],['natural','Natural'],['longer','Longer']],s.neck||'natural',3))
  }
  if(trial)html+=help((r.check?'Check the head and garment edges. ':'')+'The neutral head and clothed body are separate. Changing the outfit also changes the body.')
  if(r.kind==='fitted')html+=help('The eight standing fits include their clothing. Portrait shows the original illustration.')
  return html
}
