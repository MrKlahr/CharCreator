'use strict'
const sharp = require('sharp')
const path = require('node:path')
const fs = require('node:fs')

// A missing mask is unknown. A verified cut with no repairs has an explicit
// zero mask. Never resize a protection mask or turn transparency into a vote.
async function inherited(file, w, h) {
  const image = sharp(file)
  const meta = await image.metadata()
  if (meta.format !== 'png' || meta.width !== w || meta.height !== h ||
      meta.channels !== 1 || meta.depth !== 'uchar' || meta.isPalette || (meta.pages ?? 1) !== 1)
    throw Error('Expected a source-sized grayscale repair mask')
  return image.greyscale().raw().toBuffer()
}

const colours = [[0,0,0], [218,64,96], [14,174,156], [248,156,43], [125,112,226]]
async function compare(dir, input, result) {
  const {w:width, h:height, src, inferred} = input
  const raw = {width,height,channels:4}
  const image = data => sharp(data,{raw})
  const layers = ({front,back}) => image(back).composite([{input:front,raw}])
  const overlay = Buffer.alloc(width*height*4)
  for(let i=0;i<inferred.length;i++) {
    const role = result.edits[i] || (inferred[i] ? 4 : 0)
    if(role) {
      overlay.set(colours[role],4*i)
      overlay[4*i+3]=225
    }
  }
  for(const [name,art] of [
    ['source',image(src)],['previous',layers(input)],['current',layers(result)],
    ['changes',image(src).greyscale().toColourspace('srgb').composite([{input:overlay,raw}])]
  ]) await art.png().toFile(path.join(dir,name+'.png'))
}

async function neck(dir, model) {
  const {x0,bridge,pose}=model
  const y=bridge?.chin ?? pose.y
  const radius=Math.ceil(bridge?.diameter ?? 130)
  for (const stage of ['before','after']) {
    const art=sharp(path.join(dir,stage+'.png'))
    const {width,height}=await art.metadata()
    const left=Math.max(0,Math.floor(x0-radius)),top=Math.max(0,Math.floor(y-radius*.6))
    await art.extract({left,top,width:Math.min(width-left,2*radius),
      height:Math.min(height-top,radius+Math.ceil(radius*.4))})
      .png().toFile(path.join(dir,stage+'-neck.png'))
  }
}

function gallery(group,rows) {
  const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const totals = new Map()
  const cards = rows.map(row=>{
    if(!/^\d{2}$/.test(row.key))throw Error('Invalid review key')
    totals.set(row.action,(totals.get(row.action)??0)+1)
    const photo=(file,title)=>'<figure><figcaption>'+title+'</figcaption><a href="'+row.key+'/'+file+'.png"><img loading="lazy" alt="'+title+'" src="'+row.key+'/'+file+'.png"></a></figure>'
    const cuts=row.cut==='unavailable'?'<p>No cut available.</p>':
      photo('previous','Previous cut')+photo('current','New cut')+photo('changes','Changes')
    const body=row.checks===null?'<p>No fitted body.</p>':
      photo('before-neck','Previous neck')+photo('after-neck','New neck')+
      photo('before','Previous figure')+photo('after','New figure')
    return '<article><h2>'+row.key+' · '+escape(row.name)+'</h2><p>'+escape(row.previous)+' → <strong>'+
      escape(row.action)+'</strong> · '+(row.checks===null?'No geometry':row.checks+'/10 checks')+'</p>'+
      '<p>'+escape(row.changes?.reasons.join(' · ')??'')+'</p><div>'+photo('source','Source')+cuts+'</div><div>'+body+'</div></article>'
  })
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src \'self\' file:; style-src \'unsafe-inline\'">'+
    '<title>Trial 19 review</title><style>body{background:#10222b;color:#f8ecd5;font:1rem/1.5 system-ui;margin:auto;max-width:85rem;padding:1rem}article{border-top:1px solid #769091;margin-top:2rem}div{display:grid;grid-template-columns:repeat(4,1fr);gap:.6rem}figure{margin:0}img{background:#334653;width:100%}strong{color:#f3be75}@media(max-width:50rem){div{grid-template-columns:repeat(2,1fr)}}</style>'+
    '<h1>Trial 19 · '+escape(group)+' · '+rows.length+'</h1><p>'+[...totals].map(([k,v])=>escape(k)+' '+v).join(' · ')+
    '</p><p>All cases need visual review. Open an image at full size. Pink marks removals, teal recovered source, orange estimates and violet prior repairs.</p>'+
    cards.join('')+'</html>'
}
function writeReview(dir,group,rows) {
  fs.writeFileSync(path.join(dir,'review.html'),gallery(group,rows),{flag:'wx'})
}
module.exports={inherited,compare,neck,gallery,writeReview}
