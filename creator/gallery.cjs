// Build lightweight control thumbnails offline. No runtime package dependency.
const {createCanvas,Path2D,loadImage}=require('@napi-rs/canvas')
const fs=require('node:fs')
global.Path2D=Path2D
async function start(){
  const {names,kit,eyeLine,profileScale}=await import('./dist/paint.mjs')
  const {prepare,render}=await import('./dist/draw.mjs')
  const {anchors}=await import('./dist/face-parts.mjs')
  const {pose}=await import('./dist/neutral.mjs')
  const {cast,newcomers,portraits,bareTraits}=await import('./dist/cast.mjs')
  const {effective,preset,fresh,change,options}=await import('./dist/model.mjs')
  const art=Object.fromEntries(await Promise.all(names.map(async n=>[n,await loadImage('dist/art/'+n+'.webp')])))
  prepare(await loadImage('dist/forms.webp'),createCanvas,art)
  fs.mkdirSync('dist/tiles',{recursive:true})
  const only=process.argv.slice(2)
  function tile(id,doc,view='face',w=224,h=224,plain=false){
    if(only.includes('--new')){if(!Object.keys(newcomers).some(k=>id.endsWith('-'+k)))return}
    else if(only.length&&!only.some(x=>id.startsWith(x+'-')))return
    const c=createCanvas(w,h)
    const a=effective(doc),guide=anchors(a)
    if(guide&&['eyes','nose','lips'].includes(view)){
      const source=createCanvas(570,910)
      render(source,a,'eyes')
      const cx=285,cy=455+10*(eyeLine(a)-32.5+profileScale(a)*(view==='eyes'?-1.35:view==='nose'?guide.nose-1:guide.lip))
      const width=view==='eyes'?498:view==='nose'?267:338,height=width*h/w
      c.getContext('2d').drawImage(source,cx-width/2,cy-height/2,width,height,0,0,w,h)
    }else render(c,a,view,plain)
    fs.writeFileSync('dist/tiles/'+id+'.webp',c.toBuffer('image/webp',91))
  }
  const clean=change(fresh(),{cloak:'none',hair:'bald',hairColor:'source',eyes:'source'})
  for(const name of portraits){
    const who=preset(name)
    tile('preset-'+name,who,'face',264,264)
    tile('set-'+name,who,'gear',236,357)
    const bare=change(who,{...bareTraits,earrings:'none',hat:'none',eyewear:'none',weapon:'none'})
    tile('features-'+name,bare,'face',264,264)
    if(options.hair.includes(name))tile('hair-'+name,change(clean,{hair:name}))
    const uncovered=change(bare,{hair:'bald'})
    tile('eyeShape-'+name,uncovered,'eyes',262,144)
    tile('nose-'+name,uncovered,'nose',243,162)
    tile('mouth-'+name,bare,'lips',242,156)
    tile('face-'+name,uncovered,'jaw',234,225)
    if(cast.includes(name))tile('ears-'+name,uncovered,'ears',240,146)
    tile('top-'+name,bare,'torso',210,236)
    tile('bottom-'+name,bare,'pants',210,230)
    tile('footwear-'+name,bare,'boots',210,220)
    tile('wrist-'+name,bare,'cuff',220,220)
  }
  for(const field of ['hair','face','eyeShape','nose','mouth','ears','horns','earrings','beard','expression','hat','eyewear','tattoo','goggles','bandage','scar']){
    for(const value of options[field]){
      if(portraits.includes(value)&&!['earrings','hat'].includes(field))continue
      const doc=change(clean,{hair:['hat','eyewear','expression','beard','tattoo','scar','bandage','goggles'].includes(field)?'crop':'bald',[field]:value})
      if(['eyewear','scar','bandage','tattoo'].includes(field))tile(field+'-'+value,doc,'jaw',246,218)
      else if(field==='eyeShape')tile(field+'-'+value,doc,'eyes',262,144)
      else if(field==='face')tile(field+'-'+value,doc,'jaw',234,225)
      else if(field==='nose')tile(field+'-'+value,doc,'nose',243,162)
      else if(field==='mouth')tile(field+'-'+value,doc,'lips',242,156)
      else if(field==='ears')tile(field+'-'+value,doc,['fox','fins','pointed'].includes(value)?'face':'ears',240,146)
      else tile(field+'-'+value,doc)
    }
  }
  for(const frame of ['male','female']){
    const d=change(clean,{frame,hair:frame==='male'?'crop':'bob'})
    for(const build of options.build)tile(frame+'-'+build,change(d,{build}),'torso',250,282,true)
    for(const top of options.top.filter(k=>!portraits.includes(k))){
      const doc=change(d,kit(top))
      tile('set-'+frame+'-'+top,doc,'gear',236,357)
      tile('top-'+frame+'-'+top,doc,'torso',210,236)
      tile('bottom-'+frame+'-'+doc.base.bottom,doc,'pants',210,230)
      tile('footwear-'+frame+'-'+doc.base.footwear,doc,'boots',210,220)
    }
    for(const wrist of options.wrist.filter(k=>!portraits.includes(k))){
      const doc=change(d,{wrist})
      tile('wrist-'+frame+'-'+wrist,doc,'cuff',220,220)
    }
  }
  for(const cloak of options.cloak)tile('cloak-'+cloak,change(clean,{cloak,hair:'crop'}),'bust',210,242)
  for(const weapon of options.weapon)tile('weapon-'+weapon,change(clean,{weapon,hair:'crop'}),'gear',236,357)
}
start().catch(e=>{console.error(e);process.exitCode=1})
