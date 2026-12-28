import {catalog} from './catalog.mjs'
export {catalog}
const byId=new Map(catalog.map(r=>[r.id,r]))
export const lookup=id=>byId.get(id)
export const builds=['Lean','Average','Muscular','Stocky']
export const moods=['neutral','happy','determined','angry','sad','surprised']
export const styles=['sailor','captain','ranger','dress','stripe']
export const groups={layers:'Layered',trial:'Whole outfits',fitted:'Fixed looks',portrait:'Portraits',classic:'Original'}
export function defaults(r){
  const s={id:r.id}
  if(r.kind==='portrait')return s
  s.build=r.natural??1
  if(r.kind==='fitted')return {...s,frame:r.frame}
  s.short=false;s.neckWidth='natural';s.neck='natural'
  if(r.kind==='trial')return {...s,expression:'neutral',costume:r.id}
  return {...s,mode:r.family,on:[...r.on]}
}
export function readLook(s){
  const r=lookup(s?.id),bad=()=>{throw Error('Unknown character or layer.')}
  if(!r)bad()
  const t=defaults(r)
  if('build' in t){if(![0,1,2,3].includes(s.build))bad();t.build=s.build}
  if('short' in t){if(typeof s.short!=='boolean')bad();t.short=s.short}
  if('neckWidth' in t){
    for(const [key,allowed] of [['neckWidth',['narrow','natural','wide']],['neck',['shorter','natural','longer']]]){
      if(!Object.hasOwn(s,key))continue
      if(!allowed.includes(s[key]))bad()
      t[key]=s[key]
    }
  }
  if(r.kind==='layers'){
    const modes=r.family==='Human'?['Human']:['Animal','Mink']
    const allow=new Set(r.parts.flatMap(p=>p.when).filter(v=>v[0]!=='!'&&v!=='head'))
    if(!modes.includes(s.mode)||!Array.isArray(s.on)||s.on.length>allow.size||s.on.some(k=>!allow.has(k)))bad()
    t.on=[...new Set(s.on)]
    if(t.on.filter(id=>styles.includes(id)).length>1||t.on.length!==s.on.length)bad()
    t.mode=s.mode
  }
  if(r.kind==='trial'){
    if(!moods.includes(s.expression)||lookup(s.costume)?.kind!=='trial')bad()
    t.expression=s.expression;t.costume=s.costume
  }
  if(r.kind==='fitted'){
    if(![0,1].includes(s.frame))bad()
    t.frame=s.frame
  }
  return t
}
export function editLook(s,field,value){
  let r=lookup(s.id),t=readLook(s)
  if(field==='reset')return defaults(r)
  if(field==='layer'){
    const on=new Set(t.on)
    if(on.has(value))on.delete(value)
    else{
      if(styles.includes(value)){
        for(const z of styles)on.delete(z)
        if(value!=='stripe'){on.delete('sash');on.delete('cape')}
        if(value==='dress'){on.delete('pants');on.delete('slate')}
      }
      if(value==='cape')on.delete('coat')
      if(value==='coat')on.delete('cape')
      if(value==='slate')on.add('pants')
      on.add(value)
    }
    t.on=[...on]
  }else if(['frame','build'].includes(field))t[field]=Number(value)
  else if(field==='short')t.short=value==='true'
  else if(['expression','mode','costume','neck','neckWidth'].includes(field))t[field]=value
  else if(field==='form'){
    if(!r.forms?.includes(value))throw Error('Invalid form')
    t.on=t.on.filter(x=>x!=='sulong')
    if(value==='Sulong')t.on.push('sulong')
  }
  return readLook(t)
}
