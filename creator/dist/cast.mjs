// Named designs live in a replaceable world pack. They supply defaults, never permissions.
export const cast=['nami','zoro','carina','sanji','koby','luffy']
export const namesBySlot=['hair','face','eyeShape','ears','nose','mouth','top','bottom','footwear','wrist']
export const profiles={
 nami:['Nami','female','lean','Navigator','nami','none','none'],
 zoro:['Zoro','male','muscular','Before the duel','zoro','none','none'],
 carina:['Carina','female','average','Thief','carina','none','none'],
 sanji:['Sanji','male','lean','After two years','none','none','none'],
 koby:['Koby','male','lean','Marine recruit','none','none','none'],
 luffy:['Luffy','male','average','Neutral','none','none','straw']
}
export function castParts(name){
 if(Object.hasOwn(newcomers,name))return newParts(name)
 const [title,frame,build,description,earrings,,hat]=profiles[name]
 const body={frame,build,skin:'sand'}
 const face={face:name,eyeShape:name,nose:name,ears:name,mouth:name,eyes:'source',expression:'neutral',earrings}
 const hair={hair:name,hairColor:'source'}
 const gear={top:name,bottom:name,footwear:name,wrist:name,cloak:'none',weapon:({zoro:'trio',nami:'weather'})[name]||'none',hat}
 return {title,description,body,face,hair,gear,look:{...body,...face,...hair,...gear,...traitsFor(name)}}
}

// The v15 wardrobe keys are read only when reopening unmodified placeholder outfits.
export const previousWardrobe={
  conis:    ['Conis','female','lean','carina','shorts','boots','none','none','ivory'],
  isuka:    ['Isuka','female','average','sailor','nami','nami','cape','sword','ivory'],
  baby5:    ['Baby 5','female','average','wrap','carina','travel','none','none','oxblood'],
  deuce:    ['Deuce','male','lean','scout','sanji','boots','none','none','ochre'],
  monet:    ['Monet','female','lean','nami','shorts','boots','mantle','none','forest'],
  momonga:  ['Momonga','male','muscular','sanji','sanji','sanji','cape','sword','ivory'],
  prodi:    ['Prodi','male','stocky','sanji','trousers','sanji','cape','none','ivory'],
  randolph: ['Randolph','male','lean','guard','ranger','boots','mantle','sword','violet']
}
export const newcomers=Object.fromEntries(Object.entries(previousWardrobe).map(([id,[title,frame,build,,,,,weapon,dye]])=>
 [id,[title,frame,build,id,id,id,'none',({conis:'harp',momonga:'officer',baby5:'blueblade',randolph:'none',isuka:'none'})[id]||weapon,dye]]))
export const portraits=[...cast,...Object.keys(newcomers)]
function newParts(name){
 const [title,frame,build,top,bottom,footwear,cloak,weapon,dye]=newcomers[name]
 const body={frame,build,skin:'sand',height:({randolph:148,momonga:198,prodi:191})[name]||178}
 const face={face:name,eyeShape:name,nose:name,
   mouth:name,eyes:'source',expression:'neutral',ears:'round',
   earrings:'none'}
 const hair={hair:name,hairColor:'source'}
 if(name==='randolph')hair.hair='bald'
 const gear={top,bottom,footwear,wrist:name,cloak,weapon,hat:name==='randolph'?'randolph':'none',dye}
 return {title,description:'Signature outfit',body,face,hair,gear,look:{...body,...face,...hair,...gear,...traitsFor(name)}}
}

// A whole preset supplies these defaults. Picking a face or a wardrobe
// never equips or clears a personal marking.
export const bareTraits={eyewear:'none',tattoo:'none',bandage:'none',scar:'none',goggles:'none',beard:'none'}
const signature={
  koby:{eyewear:'glasses'},luffy:{scar:'stitches'},baby5:{eyewear:'shades'},
  monet:{eyewear:'readers'},deuce:{eyewear:'mask',tattoo:'swirl'},
  isuka:{bandage:'patch',goggles:'aviators'},sanji:{beard:'tuft'},
  momonga:{beard:'imperial'},prodi:{beard:'silverbeard'}
}
export const traitsFor=name=>({...bareTraits,...signature[name]})
