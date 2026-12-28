import {castParts,portraits} from './cast.mjs'
import {options,swatches,tint,preset} from './model.mjs'
import {kit} from './paint.mjs'
import {icon} from './icons.mjs'

const upper=x=>x.charAt(0).toUpperCase()+x.slice(1)
const labels={blueblade:'Blue katana',officer:'Officer sword',wire:'Gold wire',glasses:'Round',readers:'Readers',shades:'Shades',mask:'Eye mask',silverbeard:'Silver beard',imperial:'Imperial',tuft:'Chin tuft',bridge:'Nose strip',patch:'Cheek patch',aviators:'Aviators',baby5:'Baby 5',feral:'Animal-like',auto:'Default',finned:'Finned',source:'Original',trio:'Three swords',weather:'Weather staff',back:'On back',straw:'Straw hat',plate:'Plate',base:'Basic'}
export const label=x=>labels[x]||upper(x)
export const row=(text,right='')=>'<div class="row"><h3>'+text+'</h3>'+right+'</div>'
export const block=(title,body,right='')=>'<div class="group">'+row(title,right)+body+'</div>'
const pick=(key,v,a)=>' data-key="'+key+'" data-v="'+v+'" aria-pressed="'+(v===a[key])+'"'
export const check='<i class="check">'+icon('tick')+'</i>'
export function select(key,a,title){
  return '<div class="select"><select data-select="'+key+'" aria-label="'+title+'">'+options[key].map(v=>'<option value="'+v+'" '+(a[key]===v?'selected':'')+'>'+label(v)+'</option>').join('')+'</select>'+icon('down')+'</div>'
}
export function choices(a,key,n=options[key].length,art=false,values=options[key]){
  return '<div class="grid '+(art?'tiles '+key:'')+'" style="--cols:'+n+'">'+values.map(v=>{
    const ref=key==='build'?a.frame+'-'+v:key+'-'+(['set','top','bottom','footwear','wrist'].includes(key)&&!portraits.includes(v)?a.frame+'-':'')+v
    const name=key==='hat'&&v==='randolph'?'Plumed hat':key==='set'&&v==='basic'?'Base layers':label(v)
    const inner=art?'<div class="art"><img src="tiles/'+ref+'.webp" alt="" draggable="false"></div><span class="caption">'+name+'</span>'+(v===a[key]?check:''):(key==='frame'?icon(v):'')+name
    const caption=key==='preset'?castParts(v).title+' · '+castParts(v).description:name
    return '<button class="'+(art?'card':'option')+'" title="'+caption+'"'+pick(key,v,a)+'>'+inner+'</button>'
  }).join('')+'</div>'
}
export function colors(a,key,extra=false){
  const skin=key==='skin',list=options[key]
  const btn=(v,i)=>{
    const sw=v==='source'?tint({...a,[key]:v},key):swatches[key][i]
    const ink=parseInt(sw.slice(3,5),16)>145?'#302116':'#fff'
    return '<button class="swatch" aria-label="'+label(v)+'" title="'+label(v)+'" style="--sw:'+sw+';--ink:'+ink+'"'+pick(key,v,a)+'><i class="tick">'+icon('tick')+'</i></button>'
  }
  const line=(s,n)=>'<div class="swatches" style="--n:'+n+'">'+s+'</div>'
  if(!skin){
    const original=list.includes('source')
    const flat=original?list.slice(0,-1):list
    return line(flat.map(btn).join(''),flat.length)+(original?'<button class="inline original" '+pick(key,'source',a)+'>'+icon('reset')+'Original color</button>':'')
  }
  const alt='<button class="swatch extra" data-do="colors" aria-expanded="'+extra+'" title="Fantasy tones" aria-label="Fantasy tones">'+icon('palette')+'</button>'
  return line(list.slice(0,8).map(btn).join('')+alt,9)+(extra?line(list.slice(8).map((v,i)=>btn(v,i+8)).join(''),9):'')
}
const sets=[...portraits,'scout','guard','wrap','sailor','basic']
export function outfit(name){
  if(!portraits.includes(name))return kit(name)
  const {gear,face:{earrings}}=castParts(name)
  return {...gear,earrings}
}
const fits=(a,p)=>Object.keys(p).every(k=>p[k]===a[k])
export function presets(a,browseButton='<small>New draft</small>'){
  const active=portraits.find(name=>fits(a,preset(name).base))
  return block('Character presets',choices({preset:active},'preset',5,true,portraits),browseButton)
}
export function features(name){
  const {face,eyeShape,ears,nose,mouth,eyes}=castParts(name).face
  return {face,eyeShape,ears,nose,mouth,eyes}
}
const menu=(choices,active)=>'<div class="partmenu" role="group" aria-label="Select a category">'+Object.entries(choices).map(([id,title])=>'<button data-part="'+id+'" aria-pressed="'+(active===id)+'">'+title+'</button>').join('')+'</div>'
const parts={
 hair:{hair:'Hairstyle',beard:'Facial hair'},
 face:{features:'Sets',face:'Shape',eyeShape:'Eyes',nose:'Nose',mouth:'Mouth',ears:'Ears',expression:'Expression',marks:'Details'},
 outfit:{set:'Sets',top:'Tops',bottom:'Bottoms',footwear:'Shoes',wrist:'Wrists',head:'Head',cloak:'Back',weapon:'Gear'}
}
const captions={face:'Face shape',eyeShape:'Eye shape',nose:'Nose',mouth:'Mouth',ears:'Ears',top:'Top',bottom:'Bottoms',footwear:'Footwear',wrist:'Wristwear',cloak:'Neck & back',weapon:'Carried gear',hair:'Hairstyle',set:'Outfit sets'}
function catalog(a,key){
  const choicesFor=key==='set'?sets:options[key]
  const title=captions[key]
  const named=portraits.filter(v=>choicesFor.includes(v))
  const other=choicesFor.filter(v=>!named.includes(v))
  const selected=key==='set'?sets.find(name=>fits(a,outfit(name))):a[key]
  const cols=3
  const grid=values=>choices({...a,[key]:selected},key,cols,true,values)
  const right=selected?'<small>'+label(selected)+'</small>':'<small>Custom</small>'
  if(key==='hair')return block(title,grid(other.filter(v=>v!=='bald')),right)+block('No hair',grid(['bald']))+block('Character styles',grid(named))
  if(!named.length)return block(title,grid(other),right)
  return block(title,grid(named),right)+block('More styles',grid(other))
}
export function designPanel(a,tab,part){
  const field=(title,key,n,art)=>block(title,choices(a,key,n,art))
  const color=(title,key)=>block(title,colors(a,key),'<small>'+label(a[key])+'</small>')
  const bar=menu(parts[tab],part)
  if(tab==='hair')return bar+(part==='beard'?field('Facial hair','beard',3,true):color('Hair color','hairColor')+catalog(a,'hair'))
  if(tab==='face'){
    if(a.template==='skeletal')return '<p class="help">The skeletal template has a fixed skull. Change the body template to edit facial features.</p>'+color('Eye color','eyes')+field('Ears','ears',3,true)
    if(part==='features'){
      const active=portraits.find(name=>fits(a,features(name)))
      return bar+'<p class="help subhelp">Choose a clean face set. Hair, expression and traits stay in place.</p>'+block('Face sets',choices({features:active},'features',3,true,portraits),'<small>'+label(active||'custom')+'</small>')
    }
    if(part==='marks')return bar+field('Age','age')+field('Scars','scar',3,true)
    if(part==='expression')return bar+field('Expression','expression',4,true)+'<p class="help">Expressions keep the features you selected.</p>'
    return bar+(part==='eyeShape'?color('Eye color','eyes'):'')+catalog(a,part)
  }
  if(part==='head')return bar+field('Hat','hat',3,true)+field('Earrings','earrings',3,true)
  return bar+(part==='set'?'<p class="help subhelp">Apply clothing, accessories and weapons together. Your character’s body and face stay the same.</p>':'')+catalog(a,part)+(['cloak','set','top','bottom'].includes(part)?(part==='cloak'&&a.cloak==='compass'?'<p class="help">Compass keeps its emerald fabric and gold trim.</p>':color('Accent color','dye')+'<p class="help">Colors the wrap, scarf, mantle and cape.</p>'):'')
}

export function traitsPanel(a){
  const field=(title,key,n=3)=>block(title,choices(a,key,n,true))
  const clear='<button class="inline" data-do="clearFace">'+icon('reset')+'Clear face traits</button>'
  const gear=block('Eyewear',choices(a,'eyewear',3,true),clear)
  const ink=field('Face tattoos','tattoo')
  return gear+ink+field('Scars','scar')+field('Bandages','bandage')+field('On the head','goggles',2)
}
