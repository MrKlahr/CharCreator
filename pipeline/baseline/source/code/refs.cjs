const sharp=require('sharp'),fs=require('fs');sharp.cache(false);sharp.concurrency(1)
;(async()=>{
fs.mkdirSync('refs',{recursive:true})
for (let {sources,sheet} of require('../generation.json')){
 let tiles=[]
 for(let [i,k] of sources.entries()){
  let path='inputs/'+k+'.png'
  while(!fs.existsSync(path))await new Promise(r=>setTimeout(r,1500))
  const input=await sharp(path).resize(440,780,{fit:'contain',background:'#e7ecec'}).flatten({background:'#e7ecec'}).png().toBuffer()
  tiles.push({input,top:0,left:448*i+4})
 }
 await sharp({create:{width:2240,height:780,channels:3,background:'#fff'}}).composite(tiles).png().toFile('refs/'+sheet+'.png')
 await sharp('refs/'+sheet+'.png').resize(560).jpeg({quality:90}).toFile('refs/'+sheet+'.jpg')
 console.log(sheet)
}
})()
