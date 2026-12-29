'use strict'
const titles=['Body','Clothes','Face','Hair']
const colors=[[24,177,150],[67,118,219],[255,172,54],[189,87,195]]
const shade=c=>'rgb('+c.join(',')+')'
const chip=(color,title)=>'<span><i style="background:'+shade(color)+'"></i>'+title+'</span>'
const areaLabel=s=>s.hit+s.miss+s.leak?pct(score(s))+' F1':'No scored area'
let inParts=!!expressions&&location.hash!=='#hair',part=1,view='all',draft='solo'
const pressed=(button,active)=>button.setAttribute('aria-pressed',String(active))
function setPanel(active){
 inParts=active
 $('parts').hidden=$('partRatings').hidden=!active
 $('comparison').hidden=$('hairTools').hidden=$('stats').hidden=active
 $('bodyButtons').closest('.rating').hidden=active
 $('rateGuide').textContent=active?'Rate the four script cuts. F1 measures overlap with the trace. Tap a score again to clear it.':'Rate both from 1 to 5. Tap the same score to clear it.'
 pressed($('openParts'),active);pressed($('openHair'),!active)
}
function initParts(){
 if(!expressions)return
 const deepLink=rows.findIndex(r=>location.hash==='#parts-'+r.id)
 if(deepLink>=0)pos=deepLink
 $('switcher').hidden=false
 for(const [key,flag] of [['openHair',false],['openParts',true]]){
   $(key).onclick=()=>{setPanel(flag);refresh()}
 }
 for(const [i,title] of titles.entries()){
   const button=document.createElement('button')
   button.dataset.part=i
   button.onclick=()=>{
     part=i;draft='solo'
     if(view==='all')view='pick'
     drawParts()
   }
   $('partBar').append(button)
   if(i===3)continue
   const key=['surface','clothes','face'][i]
   const panel=document.createElement('div')
   panel.className='rating'
   panel.innerHTML='<div class="line"><b>'+(i?title:'Visible body')+'</b><span id="'+key+'Score"></span></div>'+
     '<div class="buttons" role="group" aria-label="Your '+title+' rating" id="'+key+'Buttons"></div>'
   $('partRatings').append(panel)
 }
 for(const button of $('views').children)button.onclick=()=>{view=button.dataset.view;drawParts()}
 for(const key of ['solo','bald','stack'])$(key).onclick=()=>{
   draft=key
   if(key==='bald'){part=2;if(view==='all')view='pick'}
   drawParts()
 }
 for(const button of document.querySelectorAll('#triptych button'))button.onclick=()=>{
   const source=button.querySelector('canvas'),out=$('large')
   out.width=source.width;out.height=source.height
   out.getContext('2d').drawImage(source,0,0)
   $('zoomTitle').textContent=button.nextElementSibling.textContent
   $('zoom').showModal()
 }
 $('closeZoom').onclick=()=>$('zoom').close()
 $('png').onclick=()=>{
   const a=document.createElement('a')
   a.href=$('asset').toDataURL()
   a.download='Trial-25-'+rows[pos].id+'-draft-'+(draft==='solo'?titles[part]:draft)+'.png'
   a.click()
 }
 $('sizes').ontoggle=()=>{if($('sizes').open)showSizes()}
 setPanel(inParts)
}
function stamp(target,source,w=512,h=768){
 target.width=w;target.height=h
 const g=target.getContext('2d')
 if(source)g.drawImage(source,0,0,w,h)
 return g
}
async function loadParts(row){
 if(!row.parts||!inParts)return null
 const {grid,refs,preview}=row.parts
 const backing=key=>preview[key]?image('data:image/webp;base64,'+preview[key]):null
 const [map,sheet,...assets]=await Promise.all([image(grid),image(refs),...titles.map(t=>backing(t.toLowerCase())),...(preview.contact?[backing('contact')]:[])])
 const g=stamp(canvas(256,384),map,256,384)
 return {map:g.getImageData(0,0,256,384).data,sheet,assets}
}
function thumbnail(id,label,w,h){
 const el=document.createElement('figure'),pic=canvas(w,h),caption=document.createElement('figcaption')
 caption.textContent=label
 el.append(pic,caption);$(id).append(el)
 return pic.getContext('2d')
}
function prepareLayers(){
 const {proof,pic}=current
 if(proof.layers)return
 const context=stamp($('neutral'),pic)
 const pixels=context.getImageData(0,0,512,768).data
 proof.pixels=pixels
 proof.layers=proof.assets.map(img=>{
   const layer=canvas(512,768)
   stamp(layer,img)
   return layer
 })
 $('refs').replaceChildren()
 for(const [i,name] of expressions.entries()){
   thumbnail('refs',name,152,152).drawImage(proof.sheet,i%4*152,Math.floor(i/4)*152,152,152,0,0,152,152)
 }
 $('variants').replaceChildren()
}
function showSizes(){
 if(!current?.proof?.layers||!inParts||!$('sizes').open)return
 const {sizes}=rows[pos].parts
 $('variants').replaceChildren()
 const image=$('asset')
 for(const {build,short,src,dst,factors,shift} of sizes){
   const label=['Lean','Average','Muscular','Stocky'][build]+' · '+(short?'short':'regular')
   const g=thumbnail('variants',label,320,384)
   // Interpolate the release plan on the review canvas. The face and
   // scalp stay rigid above the neck. Each output row samples one pose.
   for(let y=0,j=0;y<384;y++){
     const v=(y+.5)*1248/384
     while(j<dst.length-2&&v>dst[j+1])j++
     const t=(v-dst[j])/(dst[j+1]-dst[j])
     const sy=t<0?v-shift:src[j]+t*(src[j+1]-src[j])
     if(sy<0||sy>=1248)continue
     const f=t<0?1:factors[j]+t*(factors[j+1]-factors[j])
     g.drawImage(image,0,Math.floor(sy*768/1248),512,2,160-128*f,y,256*f,1)
   }
 }
}
function drawParts(){
 if(!inParts||!current?.proof)return
 const row=rows[pos],{scores,counts,sizes}=row.parts
 prepareLayers()
 const {proof}=current,fit=sizes.length>0
 if(!fit&&draft==='bald')draft='solo'
 $('parts').style.visibility=''
 $('parts').dataset.id=row.id
 $('bald').hidden=$('sizes').hidden=!fit
 const title=titles[part]
 const s=scores[part]
 for(const [i,button] of [...$('partBar').children].entries()){
   button.innerHTML=chip(colors[i],titles[i])+'<small>'+areaLabel(scores[i])+'</small>'
   pressed(button,part===i)
 }
 for(const button of $('views').children)pressed(button,view===button.dataset.view)
 for(const key of ['solo','bald','stack'])pressed($(key),draft===key)
 const g=stamp($('prediction')),img=new ImageData(new Uint8ClampedArray(proof.pixels),512,768)
 const p=img.data,m=proof.map
 const good=[4,209,159],miss=[210,46,137],extra=[255,127,12]
 for(let i=0;i<p.length;i+=4){
   const j=4*((i>>12)*256+((i%2048)>>3)),guess=m[j]/80,truth=m[j+1]/80
   const on=guess===part
   if(view==='only'){if(!on)p[i+3]=0;continue}
   const tint=view==='all'?colors[guess]:view==='pick'?on?colors[part]:null:
     m[j+2]?null:truth===part?on?good:miss:on?extra:null
   if(tint)for(let k=0;k<3;k++)p[i+k]=.34*p[i+k]+.66*tint[k]
 }
 g.putImageData(img,0,0)
 $('predictionLabel').textContent='Script · '+(view==='all'?'all parts':title.toLowerCase())
 $('partLegend').innerHTML=view==='all'?titles.map((t,i)=>chip(colors[i],t)).join(''):
   view==='errors'?chip(good,'Correct')+chip(miss,'Missed')+chip(extra,'Extra')+'Uncertain edges omitted':
   view==='pick'?chip(colors[part],'Script selection · '+title):'Checkerboard shows transparent areas.'
 const fmt=n=>n.toLocaleString('en')
 $('partTotals').textContent=title+' · '+areaLabel(s)+' · '+fmt(s.hit)+' correct, '+fmt(s.miss)+' missed, '+fmt(s.leak)+' extra grid cells.'+
   (!counts[part]?' The script returned an empty layer.':'')
 const target=stamp($('asset'))
 const stack=proof.layers.length===5?[0,1,4,2]:[0,1,2]
 const keys=draft==='stack'?[...stack,3]:draft==='bald'?stack:[part]
 for(const k of keys){
   target.drawImage(proof.layers[k],0,0)
   if(!k&&keys.length>1){
     target.globalCompositeOperation='destination-in'
     target.drawImage($('neutral'),0,0)
     target.globalCompositeOperation='source-over'
   }
 }
 $('assetLabel').textContent='Draft · '+(draft==='stack'?'all layers':draft==='bald'?'without hair':part===2&&fit?'bald head':title.toLowerCase())
 $('partNote').textContent=fit?'Drafts follow the hand trace. The scalp and covered body under clothes are reconstructed. Only visible areas are scored.':
   'Special anatomy · visible pieces only. The scalp, hidden body and size variants need individual fitting.'
 if(proof.layers.length===5)$('partNote').textContent+=' Fabric under the hand is estimated from the surrounding folds.'
 if($('sizes').open)showSizes()
}
