const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('fs'),sharp=require('sharp')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME||undefined,headless:true,args:['--disable-dev-shm-usage','--disable-gpu','--disable-background-networking']})
 try{
 const p=await b.newPage({viewport:{width:375,height:812},acceptDownloads:true}),errs=[]
 p.setDefaultTimeout(15000)
 p.on('pageerror',e=>{errs.push(e.message);console.log(String(e))});p.on('request',req=>{if(req.url().startsWith('http'))errs.push(req.url())})
 fs.mkdirSync('test',{recursive:true})
 await p.goto(require('url').pathToFileURL(path.resolve('Formwright-Trial-15.html')).href)
 const ready=async()=>{await p.waitForSelector('#stage[aria-busy=false]');assert(await p.evaluate(()=>document.body.scrollWidth<=window.innerWidth&&document.querySelectorAll('figure').length&&!document.getElementById('error').textContent))}
 const click=async selector=>{await p.locator(selector).click();await ready()}
 const choose=async(id,value)=>{await p.selectOption('#'+id,value);await ready()}
 const hash=()=>p.evaluate(()=>{let a=document.querySelector('figure:last-child canvas'),d=a.getContext('2d').getImageData(0,0,a.width,a.height).data,k=0;for(let i=0;i<d.length;i+=13)k=Math.imul(31,k)+d[i]|0;return k})
 await ready()
 const plan=require('../routes.json'),fits=require('../balanced.json'),k=fits[0].key,held=plan.find(a=>a.route==='hold')
 await choose('who',k)
 const first=await hash()
 await p.screenshot({path:'test/mobile.png',fullPage:true})
 await click('#compare [data-v=pair]');await click('#camera [data-v=neck]');await click('#bg')
 await p.screenshot({path:'test/neck.png',fullPage:true})
 await click('#camera [data-v=full]')
 for(let [key,value] of [['height','Short'],['build','3'],['neck','longer'],['width','wide']]){
   const h=await hash()
   await choose(key,value);assert.notEqual(h,await hash(),key)
 }
 await click('#reset');assert.equal(first,await hash())
 await click('#prev');await click('#next');assert.equal(await hash(),first)
 for(const f of await p.locator('#filter option').evaluateAll(o=>o.map(v=>v.value))){
   await choose('filter',f);console.log(f,await p.locator('#who option').count())
 }
 await choose('filter','all')
 if(held){await choose('who',held.key);assert(await p.isDisabled('#save'));assert(await p.isHidden('#fitting'));assert.equal(await p.locator('figure').count(),1)}
 await choose('who',k);assert(await p.isVisible('#fitting'))
 await click('#compare [data-v=solo]');assert.equal(await p.locator('figure').count(),1)
 const layers=new Set()
 for(const k of ['body','back','front','together']){await click('#parts [data-v='+k+']');layers.add(await hash())}
 assert.equal(layers.size,4)
 await click('#compare [data-v=ref]');await p.screenshot({path:'test/ref.png',fullPage:true})
 const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('#save').click()])
 let m=await sharp(await dl.path()).metadata();assert.equal(m.width,864);assert.equal(m.height,1280);assert(m.hasAlpha)
 await p.setViewportSize({width:1100,height:840})
 await click('#compare [data-v=pair]');await p.screenshot({path:'test/desktop.png'})
 if(process.env.ALL==='1'){
   for(const g of new Set(plan.map(r=>r.route))){
     await choose('batch',g)
     const keys=await p.locator('#who option').evaluateAll(o=>o.map(v=>v.value))
     for(const k of keys){await choose('who',k);assert(await hash());assert.equal(await p.isDisabled('#save'),g==='hold')}
     console.log('Rendered',g,keys.length)
   }
 }
 assert(!errs.length,errs.join(' '));console.log('Verified')
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1)})


