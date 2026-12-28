import {readLook} from './collection-model.mjs'
import {cast,namesBySlot,castParts,previousWardrobe,newcomers,bareTraits,traitsFor,portraits} from './cast.mjs'
// The appearance record uses stable identifiers only. Character IDs, setting,
// narrative role and lore never participate in resolving a visual.
export const options = {
  template:['humanoid','giant','feral','aquatic','skeletal'],
  frame:['male','female'], build:['lean','average','muscular','stocky'],
  neck:['shorter','natural','longer'], neckWidth:['narrow','natural','wide'],
  skin:['porcelain','peach','sand','honey','bronze','umber','clay','ebony','ocean','sage','lilac','slate'],
  face:['classic','angular','soft','wide','heart','long'], eyeShape:['almond','round','sharp','hooded','lifted','gentle'], mouth:['natural','full','slim','wide','small','bow'], eyes:['hazel','blue','green','grey','amber','violet'],
  age:['adult','mature','elder'], expression:['neutral','happy','stern','sad'],
  hair:['swept','crop','bob','long','topknot','shag','braids','pixie','breeze','bald'],
  hairColor:['ink','chestnut','auburn','wheat','silver','snow','copper','denim','moss','plum'],
  beard:['none','stubble','goatee','full','tuft','imperial','silverbeard'], scar:['none','stitches','brow','cheek','cross'],
  ears:['auto','round','small','pointed','fox','fins','none'], earrings:['none','hoops','sapphire','ruby'], wrist:['matched','leather','steel','linen','watch','bare'], horns:['none','crown','ram','spires'],
  tail:['auto','none','brush','spade','finned'],
  top:['basic','scout','guard','wrap','sailor'], bottom:['shorts','trousers','ranger','plate','base'],
  footwear:['bare','boots','greaves','travel','deck'], cloak:['none','scarf','mantle','cape','compass'],
  weapon:['none','sword','staff','bow','trio','weather','harp','blueblade','officer'],
  dye:['oxblood','ochre','forest','indigo','marine','onyx','violet','ivory']
}
export const swatches={
skin:['#ffdfc8','#f4c39f','#e3ad8b','#d39766','#b87b51','#945e40','#734635','#4c3029','#6eafb7','#95b293','#bba5cb','#8292ad'],
hairColor:['#272634','#603d30','#904630','#e8c185','#afa7a1','#f4f0e2','#cd6839','#416383','#4b6857','#804c70'],
eyes:['#77513a','#4886ad','#478065','#8595a3','#e5ac4e','#9669be'],
dye:['#a34335','#ce8932','#38645a','#3e507d','#207c8c','#383746','#74517b','#e2d4b8']
}
options.nose=['natural','button','straight','broad','fine','long']
options.eyewear=['none','glasses','readers','shades','mask','wire']
options.tattoo=['none','swirl','stars','diamond','wave','sun']
options.bandage=['none','patch','bridge']
options.goggles=['none','aviators']
options.hat=['none','back','straw','randolph']
options.earrings.push('nami','zoro','carina')
for(const field of namesBySlot)options[field].push(...cast)
for(const name of Object.keys(newcomers)){
 const look=castParts(name).look
 for(const field of ['hair','face','eyeShape','nose','mouth','top','bottom','footwear','wrist'])if(look[field]===name)options[field].push(name)
}
for(const field of ['eyes','hairColor']){options[field].push('source');swatches[field].push('#b78455')}
export const initial={template:'humanoid',frame:'male',build:'average',height:178,neck:'natural',neckWidth:'natural',skin:'sand',
face:'classic',nose:'natural',hat:'none',...bareTraits,eyeShape:'almond',mouth:'natural',earrings:'none',wrist:'matched',eyes:'hazel',age:'adult',expression:'neutral',hair:'swept',hairColor:'chestnut',
ears:'auto',horns:'none',tail:'auto',top:'scout',bottom:'ranger',
footwear:'boots',cloak:'scarf',weapon:'none',dye:'oxblood'}
export const fresh=()=>({version:2,wardrobe:16, name:'Rowan Vale',role:'Player',world:{setting:'',lineage:'',lore:'',abilities:''},base:{...initial},alternate:null,active:'base'})
export function effective(c){
  const a={...c.base,...(c.active==='alternate'?c.alternate:{})}
  if(a.ears==='auto') a.ears=({feral:'fox',aquatic:'fins',giant:'pointed'})[a.template]||'round'
  if(a.ears==='none')a.earrings='none'
  if(a.tail==='auto') a.tail=({feral:'brush',aquatic:'finned'})[a.template]||'none'
  return a
}
export const current=c=>({...c.base,...(c.active==='alternate'?c.alternate:{})})
export function change(c,patch){
  const key=c.active
  return {...c,[key]:{...c[key],...patch}}
}
export function changeForm(c){
  if(c.active==='alternate')return {...c,active:'base'}
  return {...c,active:'alternate',alternate:c.alternate||{template:'feral',tail:'auto',ears:'auto',hairColor:'snow'}}
}
export function parseRecord(data){
  const bad=()=>{throw Error('Choose a valid Formwright JSON file.')}
  const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)
  if(!obj(data)||![1,2].includes(data.version)||!obj(data.world)||!obj(data.base)||!['Player','NPC'].includes(data.role)||!['base','alternate'].includes(data.active))bad()
  const check=(v,n)=>{if(typeof v!=='string'||v.length>n)bad();return v.trim()}
  const out=fresh()
  if(Object.hasOwn(data,'look'))out.look=readLook(data.look)
  out.name=check(data.name,36)
  if(!out.name)bad()
  out.role=data.role
  for(const k in out.world)out.world[k]=check(data.world[k],['lore','abilities'].includes(k)?500:60)
  out.active=data.active
  if(data.alternate!==null){if(!obj(data.alternate))bad();out.alternate={}}
  else if(data.active==='alternate')bad()
  for (const key of ['base','alternate']){
    const value=data[key]
    if(value===null)continue
    for (const k in initial){
      if(key==='alternate'&&!Object.hasOwn(value,k))continue
      if(['neck','neckWidth','bandage','goggles','tattoo'].includes(k)&&!Object.hasOwn(value,k))continue
      if(data.version===1&&!Object.hasOwn(value,k)&&['mouth','eyeShape','earrings','wrist','nose','hat','eyewear'].includes(k))continue
      const v=k==='hair'&&value[k]==='randolph'?'bald':value[k]
      if(k==='height'?(!Number.isInteger(v)||v<145||v>215):!options[k].includes(v))bad()
      out[key][k]=v
    }
  }
  for(const key of ['base','alternate']){
    const v=data[key],dst=out[key]
    if(!v)continue
    if(v.hair==='randolph'&&(!v.hat||v.hat==='none'))dst.hat='randolph'
    if(data.wardrobe>=16||!Object.hasOwn(previousWardrobe,v.face))continue
    const [title,,,top,bottom,footwear,cloak,weapon]=previousWardrobe[v.face]
    if(out.name!==title||v.top!==top||v.bottom!==bottom||v.footwear!==footwear||
       v.wrist!=='matched'||v.cloak!==cloak||v.weapon!==weapon)continue
    Object.assign(dst,{top:v.face,bottom:v.face,footwear:v.face,wrist:v.face,cloak:'none'})
    dst.weapon=castParts(v.face).gear.weapon
  }
  // Earlier versions stored a few parts only as painted details. Upgrade
  // intact original sets once. An explicit None in a new recipe always wins.
  if(!Object.hasOwn(data.base,'tattoo')){
    for(const key of ['base','alternate']){
      if(!out[key])continue
      const a={...out.base,...out[key]},id=a.face
      if(!Object.hasOwn(data[key],'face')||a.eyeShape!==id||!portraits.includes(id))continue
      const def=traitsFor(id)
      for(const field of Object.keys(def))if(def[field]!=='none'&&a[field]==='none'&&
        (field!=='goggles'||a.hair===id)&&!(id==='koby'&&Object.hasOwn(data[key],'eyewear')))
        out[key][field]=def[field]
      if(['prodi','momonga'].includes(id)&&a.nose==='natural')out[key].nose=id
      if(['prodi','randolph'].includes(id)&&a.mouth==='natural')out[key].mouth=id
    }
  }
  return out
}
const hairShades={baby5:'#241b25',conis:'#efbd71',isuka:'#ac392f',deuce:'#4e5565',momonga:'#632439',monet:'#b6bca0',prodi:'#b39a8b',randolph:'#763343',nami:'#de5c1a',zoro:'#656f27',carina:'#ac7aa9',sanji:'#eeb450',koby:'#ec7c8f',luffy:'#382328'}
const irisShades={baby5:'#763f45',conis:'#315779',isuka:'#875337',deuce:'#9f6135',momonga:'#6f4939',monet:'#aa773c',prodi:'#905730',randolph:'#d39738',carina:'#427aa1',nami:'#985521',zoro:'#565043',luffy:'#2d1f24',sanji:'#686564',koby:'#503429'}
export const tint=(a,k)=>a[k]==='source'?(k==='eyes'?(irisShades[a.eyeShape]||'#77513a'):(hairShades[a.hair]||'#653726')):swatches[k][options[k].indexOf(a[k])]
export const heightCm=a=>a.height*(a.template==='giant'?2:1)

export function preset(name){const {title,look}=castParts(name);return {...fresh(),name:title,world:{...fresh().world,setting:'One Piece'},base:{...initial,...look}}}
