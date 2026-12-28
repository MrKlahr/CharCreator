const {test}=require('node:test'),assert=require('node:assert/strict')
const {checkCut,outcome}=require('./decision.cjs'),{body,adjust}=require('./plan.cjs')
const m={w:1000,h:1500,eyes:true,prior:'standard',extent:[0,0,1000,1500],anchors:{feet:2},face:160,score:.78,headScore:.92,chin:370,reliable:true}
const d=Object.fromEntries(['man','woman','person','small child','bird','animal','monkey','dog','mouse','horse','reptile','insect','tail','wings','beak'].map(t=>[t,[120,0,880,1500,t==='person'?.49:.04]]))
const r={balance:{frame:250,heavy:0}}
test('Full-height single figure',()=>assert.equal(body(m,d,r).kind,'Standard'))
test('Attachment flags cannot bypass a prior hold',()=>assert(body({...m,prior:'hold',holds:['Two heads']},d).hold))
test('Overlapping mount and rider',()=>assert.equal(body(m,{...d,person:[130,10,850,860,.66],horse:[5,669,993,1490,.56]},r).kind,'Multiple bodies'))
test('Wing projects out from upper body',()=>assert(body({...m,face:240},{...d,wings:[720,350,970,720,.58]},r).hold))
test('Low human evidence with animal and round shape',()=>assert(body({...m,eyes:false,closed:true,face:389,chin:725},{...d,mouse:[10,5,990,1490,.72],person:[0,0,250,180,.7],'small child':[0,0,990,1490,.52]},r).hold))
test('Small closed figure',()=>assert.equal(body({...m,closed:true,face:300,chin:688},d,r).kind,'Compact'))
test('Short crop alone is insufficient',()=>assert.equal(body({...m,face:280,chin:535,full:null},d,r).kind,'Standard'))
test('Held body never gets a fit',()=>assert.equal(adjust(null,{hold:true}).fit,null))
const e={meta:m,cut:{horizontal:[.1],vertical:[.03],lost:0,core:0,mouth:0,jaw:0,sides:0,clothes:0,span:.12,far:0}}
const inspect=(overlaps={},x={})=>checkCut(e,{overlaps,trough:0,step:0,...x}).verdict
test('Complete edge',()=>assert.equal(inspect(),'No flag'))
test('Central jaw notch',()=>assert.equal(inspect({},{trough:.65}),'Blocked'))
test('Chopped facial hair',()=>assert.equal(checkCut({...e,cut:{...e.cut,horizontal:[.67]}},{overlaps:{beard:{score:.55,fill:.76}}}).verdict,'Blocked'))
test('Collateral object on shoulder',()=>assert.equal(inspect({weapon:{score:.53,hit:.56,far:.36,fill:.56,dx:1.02,top:-.8}}),'Blocked'))
test('Weapon present but outside mask',()=>assert.equal(inspect({weapon:{score:.89,hit:0,far:0,fill:0,dx:1,top:-.7}}),'No flag'))
test('No geometry override of visual blocker',()=>assert.equal(outcome({hold:false},{verdict:'Blocked'},10),'Cut held'))
test('Both failures remain separately visible',()=>assert.equal(outcome({hold:true},{verdict:'Blocked'},null),'Body held'))
test('No failed build permitted',()=>assert.equal(outcome({hold:false},{verdict:'No flag'},9),'Cut held'))
