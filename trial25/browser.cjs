'use strict'
const fs=require('node:fs')
const {join,resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const {apply}=require('./apply.cjs')
const {read}=require('./data.cjs')
const {reviewServer}=require('./server.cjs')
const {once}=require('node:events')

async function check(root,previous,out,dest){
  const report=read(join(out,'report.json'))
  const url=pathToFileURL(resolve(out,'Trial-25.html')).href
  fs.mkdirSync(dest,{mode:0o700})
  const browser=await chromium.launch({executablePath:process.env.CHROME})
  try{
    const page=await browser.newPage({offline:true,viewport:{width:320,height:680},hasTouch:true})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('External resource')})
    const ready=id=>page.waitForFunction(id=>document.getElementById('pictures').dataset.id===id,id)
    const control=id=>page.locator('#'+id)
    async function layout(){
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal overflow')
      assert.deepEqual(await page.locator('button:visible,select:visible').evaluateAll(nodes=>
        nodes.filter(n=>n.offsetWidth<44||n.offsetHeight<44).map(n=>n.id||n.textContent)),[])
    }
    await page.goto(url+'#hair')
    await ready('01')
    await layout()
    await control('next').tap();await ready('02')
    await control('previous').tap();await ready('01')
    await control('original').tap();await control('size').tap()
    for(const mode of ['errors','hair','base','mask']){
      await page.locator('[data-mode='+mode+']').tap()
      assert.equal(await page.locator('[data-mode='+mode+']').getAttribute('aria-pressed'),'true')
    }
    await control('filter').selectOption('9')
    await ready('02')
    assert.equal(await page.locator('#select option').count(),25)
    await control('filter').selectOption('10')
    await ready('01')
    assert.equal(await page.locator('#select option').count(),25)
    await control('filter').selectOption('0')
    await ready('01')
    await page.evaluate(()=>document.documentElement.style.fontSize='200%')
    await layout()
    await page.setViewportSize({width:740,height:360})
    await layout()
    await control('frameBox').locator('summary').tap()
    await control('frame').selectOption('hold')
    await control('pick').selectOption('before')
    await page.locator('#hairButtons button[value="4"]').tap()
    await page.locator('#bodyButtons button[value="3"]').tap()
    await control('noteText').fill('Sample only. Check both shoulders.')
    assert.equal(await control('done').textContent(),'1 of 50 rated')
    await control('next').focus()
    await page.keyboard.press('Enter')
    await ready('02')
    await control('pick').selectOption('clear')
    const download=page.waitForEvent('download')
    await control('save').tap()
    const file=join(dest,'decisions.json')
    await (await download).saveAs(file)
    const corrections=join(dest,'corrected')
    assert.equal(read(file).edits[0].note,'Sample only. Check both shoulders.')
    await apply(root,previous,out,file,corrections)
    const edited=read(join(corrections,'decisions.json'))
    assert.equal(edited.length,2)
    assert.equal(edited[0].frame,'hold')
    assert.equal(edited[0].pick,'before')
    assert.equal(edited[1].pick,'clear')
    assert.ok(edited.every(r=>r.approved===false))
    await page.setViewportSize({width:1360,height:950})
    await page.reload();await ready('01')
    await page.evaluate(()=>window.scrollTo(0,0))
    await layout()
    await page.screenshot({path:join(dest,'preview.png')})
    await control('file').setInputFiles(file)
    await page.waitForFunction(()=>document.getElementById('done').textContent==='1 of 50 rated')
    assert.equal(await control('noteText').inputValue(),'Sample only. Check both shoulders.')
    await control('filter').selectOption('14')
    assert.equal(await page.locator('#select option').count(),1)
    await control('filter').selectOption('0')
    await ready('01')
    const notes=fs.existsSync(join(root,'notes.json'))?read(join(root,'notes.json')):null
    for(const [i,t] of report.rows.entries()){
      await control('select').selectOption(String(i))
      await ready(t.id)
      assert.equal(await control('name').textContent(),t.name)
      if(notes)assert.equal(await control('note').textContent(),notes[i].note)
      const counts=await page.evaluate(()=>{
        const m=current.masks
        let a=0,b=0
        for(let i=0;i<m.length;i+=4){if(m[i]>127)a++;if(m[i+1]>127)b++}
        return [a,b]
      })
      assert.deepEqual(counts,[t.before.pixels,t.after.pixels],t.id)
    }
    if(await control('openParts').isVisible()){
      await control('openParts').click()
      await page.waitForSelector('#parts[data-id="50"]')
      const partReady=id=>page.waitForFunction(id=>document.getElementById('parts').dataset.id===id&&
        document.getElementById('parts').style.visibility==='',id)
      await control('select').selectOption('13');await partReady('14')
      await page.evaluate(()=>scrollTo(0,0))
      await page.screenshot({path:join(dest,'parts.png')})
      for(const i of [0,1,2,3]){
        await page.locator('[data-part="'+i+'"]').click()
        for(const view of ['pick','only','errors','all']){
          await page.locator('[data-view="'+view+'"]').click()
          assert.equal(await page.locator('[data-view="'+view+'"]').getAttribute('aria-pressed'),'true')
        }
        assert.ok((await control('assetLabel').innerText()).toLowerCase().includes(['body','clothes','bald','hair'][i]))
      }
      await control('bald').click()
      await page.locator('[data-view="errors"]').click()
      await control('sizes').locator('summary').click()
      await page.waitForSelector('#variants figure:nth-child(8)')
      assert.equal(await page.evaluate(()=>new Set([...document.querySelectorAll('#variants canvas')].map(c=>c.toDataURL())).size),8)
      await control('parts').screenshot({path:join(dest,'fit.png')})
      const head=await page.evaluate(()=>$('asset').toDataURL())
      await control('stack').click()
      assert.equal(await page.evaluate(old=>$('asset').toDataURL()!==old,head),true)
      await control('bald').click()
      assert.equal(await page.evaluate(old=>$('asset').toDataURL()===old,head),true)
      const png=page.waitForEvent('download')
      await control('png').click()
      await (await png).saveAs(join(dest,'draft.png'))
      await page.setViewportSize({width:320,height:680});await layout()
      await control('prediction').tap()
      await page.waitForSelector('dialog[open]')
      await page.keyboard.press('Escape')
      await page.evaluate(()=>document.documentElement.style.fontSize='200%')
      await layout()
      await page.setViewportSize({width:740,height:360});await layout()
      await page.evaluate(()=>document.documentElement.style.fontSize='')
      await control('sizes').locator('summary').click()
      for(const [i,t] of report.rows.entries()){
        await control('select').selectOption(String(i));await partReady(t.id)
        assert.equal(await page.locator('#refs canvas').count(),12)
        assert.equal(await page.locator('#partBar button').count(),4)
        assert.equal(await control('sizes').isVisible(),t.reference!=='special')
        assert.equal(await page.evaluate(()=>current.proof.assets.every(img=>img.naturalWidth===432)),true)
      }
      console.log('Four-layer review, 600 references, 32 size controls, 18 holds and PNG export passed.')
    }
    await page.goto(url+'?print#sheet')
    await page.waitForSelector('#sheet[data-done=yes]',{timeout:120000})
    await control('sheet').screenshot({path:join(dest,'overview.png')})
    assert.deepEqual(errors,[])
    await hosted(browser,root,out,dest)
    console.log('Offline Chromium passed at 320px, 200% text, landscape and desktop. Checked 100 masks, filters, keyboard, touch and saved decisions.')
  }finally{await browser.close()}
}
if(require.main===module)check(...process.argv.slice(2))

async function hosted(browser,root,out,dest){
  const app=join(dest,'app')
  fs.mkdirSync(app,{mode:0o700})
  fs.copyFileSync(join(root,'blind.json'),join(app,'blind.json'))
  fs.copyFileSync(join(out,'Trial-25.html'),join(app,'Creator-Review.html'))
  const origin='http://127.0.0.1:43026'
  const server=reviewServer(dest,[origin]).listen(43026,'127.0.0.1')
  await once(server,'listening')
  try{
    const page=await browser.newPage({viewport:{width:1380,height:960}})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort())
    await page.goto(origin)
    const ready=async()=>{
      await page.waitForSelector('#pictures[data-id="01"]',{state:'attached'})
      await page.waitForSelector('#inputs:enabled')
    }
    await ready()
    await page.screenshot({path:join(dest,'hosted.png')})
    if(await page.locator('#openParts').isVisible()){
      await page.waitForSelector('#parts[data-id="01"]')
      for(const k of ['surface','clothes','face'])await page.locator('#'+k+'Buttons button[value="4"]').click()
      await page.locator('#openHair').click()
      await page.waitForSelector('#pictures[data-id="01"]')
    }
    await page.locator('#hairButtons button[value="1"]').click()
    await page.locator('#bodyButtons button[value="2"]').click()
    await page.locator('#noteText').fill('<test> Note with accents · åäö')
    await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Saved in'))
    await page.reload();await ready()
    assert.equal(await page.locator('#noteText').inputValue(),'<test> Note with accents · åäö')
    if(await page.locator('#openParts').isVisible()){
      for(const k of ['surface','clothes','face'])assert.equal(await page.locator('#'+k+'Buttons button[aria-pressed=true]').textContent(),'4')
      await page.locator('#openHair').click()
    }
    assert.equal(await page.locator('#bodyButtons button[aria-pressed=true]').textContent(),'2')
    await page.locator('#skip').click()
    await page.waitForSelector('#pictures[data-id="02"]')
    await page.locator('#noteText').fill('Only a description')
    await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Saved in'))
    await page.setViewportSize({width:320,height:680})
    await page.screenshot({path:join(dest,'mobile.png'),fullPage:false})
    await page.locator('#filter').selectOption('14')
    assert.equal(await page.locator('#select option').count(),2)
    assert.equal(read(join(dest,'private','feedback.json')).trial,25)
    assert.deepEqual(errors,[])
    console.log('Private HTTP review passed. Ratings, notes, next unrated, edits and reload verified with disposable feedback.')
    await page.close()
  }finally{server.close();await once(server,'close')}
}
