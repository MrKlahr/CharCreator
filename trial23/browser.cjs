'use strict'
// Run after a local replay. No server, network or browser storage needed.
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs'),path=require('node:path')
async function verify(folder,marksFile){
  const marks=JSON.parse(fs.readFileSync(marksFile))
  const browser=await chromium.launch({executablePath:process.env.CHROME})
  try{
    const errors=[]
    const page=await browser.newPage({viewport:{width:320,height:680},hasTouch:true,offline:true})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',req=>{if(!/^(file|data|blob):/.test(req.url()))errors.push('Unexpected request')})
    await page.goto(pathToFileURL(path.resolve(folder,'Trial-23.html')).href)
    await page.waitForFunction(()=>window.document.getElementById('name').textContent.length)
    const ready=async()=>page.waitForFunction(()=>geometry!==null&&
      ['before','after'].every(id=>!active[id]||($(id).complete&&$(id).naturalWidth>0)))
    const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    await ready()
    const n=await page.locator('#subject option').count()
    assert.equal(n,Object.values(marks).filter(x=>x.outline).length)
    await page.locator('#next').tap()
    await page.locator('#prev').focus()
    await page.keyboard.press('Enter')
    await ready()
    assert.equal(await page.locator('#subject').inputValue(),'0')
    await page.locator('#toggle').tap()
    assert.equal(await page.locator('#toggle').getAttribute('aria-pressed'),'false')
    await page.locator('#toggle').tap()
    await page.locator('#zoom').tap()
    await page.locator('#zoom').tap()
    const first=await page.evaluate(()=>active.sha256)
    await page.locator('summary').tap()
    await page.getByLabel('Move right').tap()
    const exportMarks=async()=>{
      const got=page.waitForEvent('download')
      await page.locator('#save').tap()
      return JSON.parse(fs.readFileSync(await (await got).path()))
    }
    const changed=await exportMarks()
    assert.equal(changed[first].points[0][0],marks[first].points[0][0]+1)
    await page.locator('#reset').tap()
    assert.deepEqual(await exportMarks(),marks)
    const pos=await page.evaluate(()=>{
      const {scale,left,top}=geometry
      const [x,y]=active.points[0]
      return {x:left+x*scale+3,y:top+y*scale}
    })
    await page.locator('#source').tap({position:pos})
    assert.notEqual(await page.locator('#edits').textContent(),'')
    await page.locator('#reset').tap()
    for(const [width,height,size] of [[320,680,100],[320,680,200],[740,320,100],[1300,830,100]]){
      await page.setViewportSize({width,height})
      await page.evaluate(value=>document.documentElement.style.fontSize=value+'%',size)
      await fits()
    }
    await page.locator('summary').tap()
    await page.setViewportSize({width:320,height:680})
    for(const value of await page.locator('#filter option').evaluateAll(nodes=>nodes.map(el=>el.value))){
      await page.selectOption('#filter',value);await ready();await fits()
    }
    await page.selectOption('#filter','1')
    assert.equal(await page.locator('#subject option').count(),100)
    for(let i=0;i<100;i++){
      await page.selectOption('#subject',String(i))
      await ready();await fits()
      assert.equal(await page.evaluate(()=>active.original.approved),false)
    }
    assert.deepEqual(errors,[])
    console.log('100 sources, '+n+' guided comparisons, all filters, touch, keyboard, reset, JSON, 4 layouts passed')
  }finally{await browser.close()}
}
verify(...process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1})
