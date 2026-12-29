'use strict'
// Test the offline review and a round trip through its correction file.
const fs=require('node:fs')
const {join,resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {apply}=require('./correct.cjs')
const {read}=require('./train.cjs')
const sharp=require('sharp')

async function browserCheck(root,out,dest){
  const review=pathToFileURL(resolve(out,'Trial-24.html')).href
  const report=read(join(out,'report.json'))
  fs.mkdirSync(dest,{mode:0o700})
  const browser=await chromium.launch({executablePath:process.env.CHROME})
  try{
    const failures=[]
    const page=await browser.newPage({offline:true,viewport:{width:320,height:680},hasTouch:true})
    page.on('pageerror',e=>failures.push(e.message))
    page.on('request',req=>{if(/^https?:/.test(req.url()))failures.push(req.url())})
    await page.goto(review)
    const ready=id=>page.waitForFunction(id=>document.getElementById('views').dataset.id===id,id)
    await page.waitForSelector('#views[data-id]')
    await page.locator('#pick').selectOption('0')
    await ready('01')
    async function layout(){
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow')
      assert.deepEqual(await page.locator('button:visible,select:visible').evaluateAll(all=>
        all.filter(el=>el.offsetWidth<44||el.offsetHeight<44).map(el=>el.id)),[])
    }
    await layout()
    await page.locator('#next').tap()
    await ready('02')
    await page.locator('#prev').tap()
    await ready('01')
    await page.locator('#filter').selectOption('extra')
    assert.equal(await page.locator('#pick option').count(),report.rows.filter(t=>!t.points.some(p=>p.expected)&&t.pixels).length)
    await page.locator('#filter').selectOption('npc')
    assert.equal(await page.locator('#pick option').count(),25)
    await page.locator('#filter').selectOption('char')
    await ready('02')
    assert.equal(await page.locator('#pick option').count(),25)
    await page.locator('#filter').selectOption('all')
    await page.locator('#pick').selectOption('0')
    await ready('01')
    await page.locator('#points').tap()
    await page.locator('#zoom').tap()
    for(const mode of ['old','rest','hair','ink'])await page.locator('[data-mode='+mode+']').tap()
    await page.setViewportSize({width:740,height:360})
    await layout()
    await page.locator('#brush summary').tap()
    await page.locator('#clear').tap()
    await page.locator('#undo').tap()
    await page.locator('[data-tool=add]').tap()
    await page.locator('#layer').tap()
    await page.locator('#undo').tap()
    await page.locator('#layer').focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Space')
    await page.locator('#choice').selectOption('broad')
    await page.evaluate(()=>document.documentElement.style.fontSize='200%')
    await page.setViewportSize({width:320,height:680})
    await layout()
    const file=join(dest,'edits.json')
    const save=page.waitForEvent('download')
    await page.locator('#save').tap()
    await (await save).saveAs(file)
    const {edits}=read(file)
    assert.equal(edits.length,1)
    assert.equal(edits[0].strokes.length,1)
    assert.equal(edits[0].choice,'broad')
    const corrected=join(dest,'corrections')
    await apply(root,out,file,corrected)
    assert.equal(read(join(corrected,'choices.json'))[0].body,'broad')
    assert.equal(read(join(corrected,'choices.json'))[0].approved,false)
    await page.setViewportSize({width:1360,height:940})
    await page.reload()
    await page.waitForSelector('#views[data-id]')
    await layout()
    await page.evaluate(()=>window.scrollTo(0,0))
    await page.screenshot({path:join(dest,'preview.png')})
    const notes=fs.existsSync(join(root,'visual.json'))?read(join(root,'visual.json')):null
    for(const [i,t] of report.rows.entries()){
      await page.locator('#pick').selectOption(String(i))
      await ready(t.id)
      assert.equal(await page.locator('#name').textContent(),t.name)
      if(notes)assert.equal(await page.locator('#note').textContent(),notes[i].note)
      const counts=await page.evaluate(()=>masks.map(m=>{
        const a=m.getContext('2d').getImageData(0,0,1024,1536).data
        let n=0
        for(let i=3;i<a.length;i+=4)if(a[i]>127)n++
        return n
      }))
      assert.equal(counts[1],t.pixels,'Displayed mask differs for '+t.id)
      const old=await sharp(join(out,t.id+'-baseline.png')).extractChannel('alpha').raw().toBuffer()
      let n=0
      for(const a of old)if(a)n++
      assert.equal(counts[0],n,'Displayed baseline differs for '+t.id)
    }
    await page.goto(review+'?board#sheet')
    await page.waitForSelector('#sheet[data-done=yes]',{timeout:120000})
    await page.locator('#sheet').screenshot({path:join(dest,'board.png')})
    assert.deepEqual(failures,[])
    console.log('Offline Chromium passed · 50 portraits, both masks, touch, keyboard, 320px, text zoom, landscape, export and replay')
  }finally{await browser.close()}
}
if(require.main===module)browserCheck(...process.argv.slice(2))
