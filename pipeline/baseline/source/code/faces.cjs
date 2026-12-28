const sharp=require('sharp'),fs=require('fs'),{execFileSync:run}=require('child_process')
sharp.cache(false);sharp.concurrency(1)
;(async()=>{
 for(const {key,name} of require('../sample.json')){
   const file='vault/'+key+'.zip',dir='site/collection/n'+key+'/'
   fs.mkdirSync(dir,{recursive:true})
   const list=run('unzip',['-Z1',file],{encoding:'utf8'}).split('\n')
   for(const mood of ['neutral','happy','determined','angry','sad','surprised']){
     const entry=list.find(a=>a.toLowerCase().endsWith(mood+'.png'))
     if(!entry)throw Error(key+' '+mood)
     const raw=run('unzip',['-p',file,entry],{maxBuffer:10e6})
     if(mood==='neutral'){
       if(!raw.equals(fs.readFileSync('inputs/'+key+'.png')))throw Error('wrong neutral')
       await sharp(raw).extract({left:110,top:0,width:804,height:846}).resize(184).webp({quality:90}).toFile(dir+'thumb.webp')
     }
     await sharp(raw).resize(800,1000,{fit:'inside',withoutEnlargement:true}).webp({quality:mood==='neutral'?95:91,alphaQuality:100,effort:2}).toFile(dir+mood+'.webp')
   }
   console.log(key,name)
 }
})().catch(err=>{console.error(err);process.exit(1)})
