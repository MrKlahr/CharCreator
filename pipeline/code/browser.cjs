const assert=require('node:assert/strict'),{chromium}=require('playwright')
const {pathToFileURL}=require('node:url'),path=require('node:path')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage','--disable-background-networking','--disable-gpu']})
 try{
 const page=await b.newPage({viewport:{width:390,height:844},offline:true})
 const failures=[]
 page.on('pageerror',e=>failures.push(e.message));page.on('request',req=>{if(/^https?:/.test(req.url()))failures.push(req.url())})
 await page.goto(pathToFileURL(path.resolve('Formwright-Trial-16.html')).href)
 const wait=async()=>{await page.waitForSelector('#stage[aria-busy=false]');assert.equal(await page.locator('#error').textContent(),'')}
 await wait()
 const result=await page.evaluate(async()=>{
  let count=0,steps=0,failures=[]
  for(let i=0;i<library.length;i++){
    who.selectedIndex=i;await render()
    const canvases=Array.from(stage.querySelectorAll('canvas'))
    const bad=canvases.some(c=>{const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data
      for(let j=3;j<data.length;j+=32)if(data[j]>120)return false
      return true})
    if(!canvases.length||bad||$('error').textContent||current.key!==library[i].key||document.documentElement.scrollWidth>innerWidth+1||$('save').disabled!==(current.plan.hold||current.action==='Cut held'))failures.push(current.key)
    if(!current.plan.hold){state.compare='pair';show();state.compare='solo';state.parts='front';show();state.compare='ref';state.parts='together';show();steps++}
    count++
  }
  return {count,steps,failures}
 })
 assert.equal(result.count,50);assert.deepEqual(result.failures,[])
 await page.selectOption('#filter',{label:(await page.locator('#filter option').allTextContents()).find(s=>s.startsWith('Changed fit'))})
 await wait();await page.click('[data-v=pair]');await page.screenshot({path:'logs/comparison.jpg'})
 await page.selectOption('#height',{index:1});await wait()
 await page.selectOption('#build',{index:2});await wait()
 await page.click('#reset');await wait()
 await page.selectOption('#filter','No flag');await wait()
 const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#save')]);assert(dl.suggestedFilename().endsWith('.png'))
 await page.selectOption('#filter','Cut held');await wait();await page.click('[data-v=neck]');await page.click('[data-v=solo]');await page.click('[data-v=front]');await page.screenshot({path:'logs/blocked.jpg'})
 await page.selectOption('#filter','Body held');await wait();await page.click('#next');await wait()
 await page.setViewportSize({width:1250,height:940});await page.selectOption('#filter','Review');await wait()
 assert.deepEqual(failures,[]);console.log(result,'Offline render, filters, controls and PNG export passed')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)})
