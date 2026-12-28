// Estimate an anatomical centre lane, independent of hair, hats, clothing volume
// and stance. Measurements use the frozen angular and body contours.
const fs=require('fs'),sharp=require('sharp'),Fit=require('../prior/fit.cjs'),Base=require('../prior/rig.cjs')
const {smooth:S,clamp:C}=Base
const median=v=>v.length?v.sort((a,b)=>a-b)[v.length>>1]:0
const root=process.argv.includes('--development')?'../v14/':''
sharp.concurrency(1);sharp.cache(false)
async function fit(r){
 const k=r.key,f=root+'layers/'+k+'/',g=r.ref
 const m=Base.model(Fit,r,{}),a=await sharp(f+'study.png').ensureAlpha().raw().toBuffer()
 const loc=(v,x)=>a[((80+v)*688+344+x)*4+3]>125
 function centre(v,limit){
   const centres=[],widths=[]
   for(let y=v-6;y<=v+6;y+=2){
    let l=0,h=0
    while(l<limit&&loc(y,-l))l++
    while(h<limit&&loc(y,h))h++
    if(l>5&&h>5&&Math.abs(l-h)<.60*(l+h)){centres.push((h-l)*.5);widths.push(l+h)}
   }
   return [C(median(centres),-20,20),median(widths)]
 }
 const bands=[12,46,99,144,238,310,418,535],stats=bands.map((v,i)=>centre(v,i<1?94:325))
 const axis=stats.map(t=>t[0]),R=r.profile,fwidth=Math.max(15,g.px*r.mat.scale*m.pose.scale/m.units)
 const ref=g.shoulders/g.px,frame=m.frame*m.shoulder,torso=g.torso/g.px
 const source=JSON.parse(fs.readFileSync(root+'source/output/'+k+'/registration.json')).guide
 const evidence=g.reliable||g.eyes,compact=r.route==='compact'
 const measured=frame/fwidth,robust=(g.px/Math.max(1,source.width)>1.24)
 const small=compact?0:S(measured,3.8,5.25)*S(measured-Math.max(2.92,ref),.05,1.43)
 const faceGain=compact?1+C(.085+(1.45-ref)*.06,.04,.16):1+C(.38*small+.10*Number(robust),0,.49)
 const cap=C(1.0-(Math.max(0,ref-5.4)*.43),.14,1)
 const gap=C(ref/Math.max(measured,.7)-1.04,0,1.08)
 const broad=r.bridge?S(r.bridge.ratio,1.15,1.7):0
 const support=S(torso,1.85,3.1)
 const muscle=S(frame,240,302)*(1-S(frame,332,415))
 const coatTrust=.15+.85*S(frame,257,300)
 const structure=Math.max(.56*broad,(evidence?.83:.64)*cap*coatTrust*Math.max(.32*muscle,support*.74))
 const preserve=S(frame,388,416)*(1-S(gap,.05,.22))
 const chest=compact?1+C((ref-1.13)*.11,-.04,.15):1+(1-preserve)*C(gap*structure+.1*broad,0,.435)
 const thick=S(2*R[4][1]/frame,.57,1.08),belly=S(torso,2.4,3.45)*S(frame,268,354)
 const mass=compact?1.09:1+(1-preserve)*C((chest-1)*.86+.078*belly+.065*thick*S(ref,3.1,4.6),0,.38)
 const shoulders=compact?chest:C(chest+(1-preserve)*(.033*belly+.030*thick*S(ref,3.7,4.6)),1,1.44)
 const extra=compact?S(g.px/Math.max(1,g.shoulders),.38,.86):0
 const faceAxis=source.land?((source.eye[0][0]+source.eye[1][0])*.5*.78+source.jaw[0]*.22):g.fx
 const correction=C((faceAxis-g.fx)*r.mat.scale*m.pose.scale/m.units,-6,6)
 const deep=compact?0:S(g.px/Math.max(g.shoulders,1),.282,.5)*S(frame,256,355)
 const heavy=Math.max(deep,small*.8)
 // Anchor the clavicles to the head, allow more volume across both shoulders.
 const arm=C(.95*(shoulders-1)+.09*heavy,0,.36)
 const move=compact?C(5+extra*2,0,8):C(1+.26*((r.gorge||62)-62)+broad*11+heavy*7,0,16)
 const target=compact?.76-.115*extra:1-.095*heavy
 const safe=C((maxSpan(r)*m.units*1.24)/743,0,1.5)
 const limit=Math.max(1,1/Math.max(.5,safe))
 const width=[1,Math.min(limit,shoulders),Math.min(limit,Math.max(chest,shoulders-.016)),Math.min(limit,mass),Math.min(limit,1+(mass-1)*.75),Math.min(limit,1+arm*.53),1+arm*.4,1+arm*.39]
 return {bands,axis,width,faceGain,correction,move,target,compact,extra,heavy,arm,broad,frame,fwidth,ref,measured,neckDelta:C((mass-1)*.77+Math.max(0,faceGain-1)*.29,0,.29)}
}
function maxSpan(r){return Math.max(...r.profile.map(t=>t[2]*2))}
;(async()=>{
 const fits=JSON.parse(fs.readFileSync(root+'fits.json'))
 for(const r of fits)r.balance=await fit(r)
 fs.writeFileSync(root?'cal/fits.json':'balanced.json',JSON.stringify(fits,null,2))
})().catch(err=>{console.error(err);process.exit(1)})


