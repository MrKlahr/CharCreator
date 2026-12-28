import fs from 'node:fs'
import {join,dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage,Path2D} from '@napi-rs/canvas'
import {names} from '../creator/dist/paint.mjs'
import {drawFrame} from './frame.mjs'
import {prepare} from '../creator/dist/draw.mjs'
import {parseRecord,effective} from '../creator/dist/model.mjs'
import {crew} from './cast.mjs'
const here=dirname(fileURLToPath(import.meta.url)),base=resolve(here,'..')
const sha=b=>createHash('sha256').update(b).digest('hex')
const write=(file,bytes)=>fs.writeFileSync(file,bytes,{flag:'wx',mode:0o600})
const manifest=JSON.parse(fs.readFileSync(join(base,'artwork/index.json')))
const known=new Map(manifest.flatMap(pack=>pack.files.map(([n,,,hash])=>[n,hash])))
function asset(name){
  const file='dist/'+name+'.webp'
  const buf=fs.readFileSync(join(base,'creator',file))
  if(known.get(file)!==sha(buf))throw Error('Use restored Formwright 18 art')
  return buf
}
function page(out){
  const imports={}
  // Bundle only the reviewed modules imported by the modular art renderer.
  const allowed=['anatomy','cast','catalog','collection-model','draw','equipment','face-parts','front','landmarks',
    'layered','model','neutral','paint','planes','registered','suits','traits','wardrobe']
  for(const name of allowed){
    const src=fs.readFileSync(join(base,'creator/dist',name+'.mjs'),'utf8').replace(/from '\.\/([a-z-]+)\.mjs'/g,(_,key)=>{
      if(!allowed.includes(key))throw Error('Unexpected module '+key)
      return "from 'studio-"+key+"'"
    })
    imports['studio-'+name]='data:text/javascript;base64,'+Buffer.from(src).toString('base64')
  }
  const frame=fs.readFileSync(join(here,'frame.mjs'),'utf8').replace('../creator/dist/draw.mjs','studio-draw')
  imports['study-frame']='data:text/javascript;base64,'+Buffer.from(frame).toString('base64')
  const art=Object.fromEntries(['forms',...names].map(n=>[n,asset(n==='forms'?n:'art/'+n).toString('base64')]))
  const safe=v=>JSON.stringify(v).replaceAll('<','\\u003c')
  const template=fs.readFileSync(join(here,'studio.html'),'utf8')
  write(join(out,'Breakwater.html'),template.replace('/*MAP*/',()=>safe({imports}))
    .replace('/*DATA*/null',()=>safe({crew,art})))
}
async function build(out){
  fs.mkdirSync(out,{mode:0o700})
  globalThis.Path2D=Path2D
  const images=Object.fromEntries(await Promise.all(names.map(async n=>[n,await loadImage(asset('art/'+n))])))
  prepare(await loadImage(asset('forms')),createCanvas,images)
  const sheet=createCanvas(1600,1140),g=sheet.getContext('2d')
  g.fillStyle='#132e33';g.fillRect(0,0,sheet.width,sheet.height)
  g.fillStyle='#ffde9e';g.font='bold 30px sans-serif';g.fillText('FORMWRIGHT     /     BREAKWATER',32,55)
  const records=[]
  for(const [i,{doc,trade}] of crew.entries()){
    const folder=join(out,doc.name.replaceAll(' ','-'))
    fs.mkdirSync(folder)
    write(join(folder,'recipe.json'),JSON.stringify(doc,null,2)+'\n')
    for(const active of ['base','alternate']){
      const a=effective(parseRecord({...doc,active}))
      for(const [view,w,h] of [['body',1080,1280],['portrait',720,700],['token',108,128]]){
        const c=createCanvas(w,h)
        drawFrame(c,a,view,createCanvas)
        const data=c.getContext('2d').getImageData(0,0,w,h).data
        let minX=w,minY=h,maxX=-1,maxY=-1,n=0
        for(let j=0;j<w*h;j++)if(data[j*4+3]>100){
          const x=j%w,y=Math.floor(j/w)
          minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);n++
        }
        if(n<w*h*.01||n===w*h)throw Error('Missing transparent art for '+doc.name)
        const edge=minX===0||minY===0||maxX===w-1||maxY===h-1
        const png=c.toBuffer('image/png')
        records.push({name:doc.name,active,view,sha256:sha(png),edge,bounds:[minX,minY,maxX,maxY]})
        write(join(folder,active+'-'+view+'.png'),png)
        if(active==='base'&&view==='body'){
          const x=18+(i%5)*314,y=86+Math.floor(i/5)*521
          g.fillStyle=i%2?'#29484f':'#22434a';g.fillRect(x,y,304,508)
          const scale=Math.min(278/(maxX+1-minX),388/(maxY+1-minY))
          g.drawImage(c,minX,minY,maxX+1-minX,maxY+1-minY,
            x+152-(maxX+1-minX)*scale/2,y+405-(maxY+1-minY)*scale,(maxX+1-minX)*scale,(maxY+1-minY)*scale)
          g.fillStyle='#fff9e4';g.font='bold 23px sans-serif';g.fillText(doc.name,x+15,y+446,274)
          g.fillStyle='#ecc382';g.font='18px sans-serif';g.fillText(doc.role+' · '+trade,x+15,y+478,274)
        }
      }
      globalThis.gc?.()
    }
  }
  write(join(out,'Breakwater.png'),sheet.toBuffer('image/png'))
  write(join(out,'checks.json'),JSON.stringify(records,null,2)+'\n')
  console.log(crew.length,records.length,'edge contacts outside portraits',records.filter(r=>r.edge&&r.view!=='portrait').map(r=>[r.name,r.view,r.active]))
  page(out)
}
if(process.argv[2])await build(resolve(process.argv[2]))
else throw Error('Provide a new private output folder.')
