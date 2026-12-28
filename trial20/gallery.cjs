'use strict'
const fs=require('node:fs'),path=require('node:path')
const assert=require('node:assert/strict')
const sharp=require('sharp')
const {sha,prepared,lock}=require('./run.cjs')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const picture=async image=>(await image.webp({quality:92,alphaQuality:100,effort:1}).toBuffer()).toString('base64')
const clip=(x,y,w,h,r)=>{
  const left=Math.max(0,Math.floor(x-r)),top=Math.max(0,Math.floor(y-r*.75))
  return {left,top,width:Math.min(w-left,Math.ceil(2*r)),height:Math.min(h-top,Math.ceil(1.5*r))}
}
async function card(source,item,dir,g,before){
  const one={key:item.key,name:item.name,action:item.action,previous:item.previous,checks:item.checks,
    source:await picture(sharp(source).resize(480)),notes:[...(item.notes||[]),...(item.changes?.reasons||[])]}
  if(!g)return one
  const {width:w,height:h}=await sharp(source).metadata()
  const box=clip(g.x,g.chin-.22*g.f,w,h,1.08*g.f)
  one.detail=await picture(sharp(source).extract(box))
  if(!before)return one
  const files=(name)=>fs.readFileSync(path.join(dir,name+'.png'))
  const union=async(front,back)=>sharp(back).composite([{input:front}]).png().toBuffer()
  const a=await union(before.front,before.back)
  const b=await union(files('front'),files('back'))
  const edits=await sharp(files('edits')).greyscale().raw().toBuffer()
  assert.equal(edits.length,w*h)
  const ink=Buffer.alloc(w*h*4)
  let left=w,top=h,right=0,bottom=0
  const alpha=await sharp(a).extractChannel(3).raw().toBuffer()
  for(let i=0;i<edits.length;i++){
    if(edits[i])ink.writeUInt32BE(edits[i]===1?0xff8069ff:0x39f6d1ff,i*4)
    if(edits[i]||alpha[i]){
      const x=i%w,y=i/w|0
      left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom)
    }
  }
  const whole={left,top,width:right+1-left,height:bottom+1-top}
  const map=await sharp(source).greyscale().toColourspace('srgb')
    .composite([{input:ink,raw:{width:w,height:h,channels:4}}]).png().toBuffer()
  for(const [key,bytes] of Object.entries({before:a,after:b,changes:map})){
    one[key]=await picture(sharp(bytes).extract(box))
    one[key+'Head']=await picture(sharp(bytes).extract(whole).resize({width:540,height:620,fit:'inside',withoutEnlargement:true}))
  }
  if(item.center){
    one.fit=await picture(sharp(files('after')).resize(450))
    one.neck=await picture(sharp(files('after')).extract(clip(item.center[0],item.center[1]-20,864,1280,145)))
  }
  one.restored=item.changes.restored
  one.removed=item.changes.removed
  one.effects=Object.keys(item.changes.effects).filter(k=>item.changes.effects[k])
  return one
}
function publish(out,rows,title,legend){
  const data=JSON.stringify({rows,title,legend}).replaceAll('<','\\u003c')
  const template=fs.readFileSync(path.join(__dirname,'compare.html'),'utf8')
  fs.writeFileSync(out,template.replace('/*DATA*/null',()=>data),{flag:'wx',mode:0o600})
}
async function gallery(root,dir,out){
  sharp.cache(false);sharp.concurrency(1)
  const data=prepared(root),summary=read(path.join(dir,'complete.json'))
  assert.deepEqual(summary.code,lock())
  assert.equal(summary.inputs,sha(fs.readFileSync(path.join(root,'complete.json'))))
  const rows=[]
  for(const [i,t] of read(path.join(dir,'results.json')).entries()){
    const k=t.key,at=path.join(dir,k),g=data.quality[k].guides
    assert.equal(data.sample[i].key,k)
    assert.equal(t.sha256,data.hashes[k])
    const cut=name=>data.file('cuts/'+k+'/'+name+'.png')
    if(t.changes){
      const receipt=read(path.join(at,'receipt.json'))
      for(const file of ['front.png','back.png','edits.png','after.png','item.json']){
        assert.equal(receipt[file],sha(fs.readFileSync(path.join(at,file))))
      }
      assert.deepEqual(t,read(path.join(at,'item.json')))
    }
    rows.push(await card(data.file('source/inputs/'+k+'.png'),t,at,g,t.changes?{front:cut('front'),back:cut('back')}:null))
    globalThis.gc?.()
  }
  assert.equal(rows.length,50)
  publish(out,rows,'Trial 20','Original 50 · 18R and Trial 20 · '+summary.changed+' revised cuts · '+summary.pass+'/'+summary.checks+' fit checks')
}
module.exports={card,publish}
if(require.main===module)gallery(...process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1})
