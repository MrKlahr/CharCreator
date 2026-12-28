// Independent of the fitter. A rejected cut never becomes a selectable preset.
function checkCut(evidence,region){
 const {meta:m,cut:c}=evidence,block=[],review=[]
 if(!c||!region)return {verdict:'Unavailable',block,review}
 const {overlaps:z,step,trough}=region
 const flat=c.horizontal[0],wall=c.vertical[0]
 if(c.core>.055||c.jaw>.18||c.mouth>.1||c.lost>.13&&c.faceSupport>.15)block.push('An area expected inside the face is transparent.')
 if(trough>.40)block.push('The centre of the chin is missing between two long side strips.')
 if(step>.15&&wall>.15)block.push('A rectangular notch cuts across the cheek.')
 if(flat>.39&&wall>.33)block.push('Long horizontal and vertical cuts meet around the face or neck.')
 else if(wall>.61)block.push('A long vertical cut runs through the side of the head.')
 if(z.beard?.score>.38&&z.beard.fill>.34&&flat>.48)block.push('The bottom of the facial hair ends in a straight cut.')
 if(z.mouth?.score>.46&&Math.abs(z.mouth.dx)<.28&&z.mouth.height<.8&&z.mouth.width<1.1&&z.mouth.fill<.60)block.push('The cutout is missing part of the detected mouth.')
 const object=['club','weapon','sword','hand'].find(tag=>{
   const a=z[tag]
   return a&&a.score>=(tag==='hand'?.42:.30)&&a.hit>.058&&a.far>.035&&a.fill>.085&&(Math.abs(a.dx)>.51||a.width>1.8)&&a.top<.07
 })
 if(object)block.push('Part of a '+object+' appears inside the head layer.')
 if(c.clothes>.58&&wall>.26 || (c.sides>.31&&c.span>1.0&&flat>.36))block.push('The cutout extends into the shoulder or garment area.')
 if(c.lost>.038&&c.faceSupport>.04)review.push('Check the facial outline against the original.')
 if(flat>.325)review.push('A straight lower edge may leave a visible seam.')
 if(c.clothes>.16||c.sides>.085&&flat>.30||z.collar?.score>.30&&z.collar.far>.13&&z.collar.fill>.28)review.push('Check for clothing or a collar attached to the head.')
 if(z.hair?.score>.35&&z.hair.below>.82&&z.hair.height>1.55&&z.hair.fill<.4)review.push('Some hair may end too early.')
 if(z.face?.score>.35&&Math.abs(z.face.dx)<.4&&z.face.below>.15)review.push('The estimated face continues below the cut.')
 if(c.span>2.65||c.far>2)review.push('Inspect the outermost hair and accessory edges.')
 if(!m.reliable&&!m.eyes)review.push('The face location is uncertain.')
 return {verdict:block.length?'Blocked':review.length?'Review':'No flag',block,review}
}
function outcome(plan,cut,checks){
 if(plan.hold)return 'Body held'
 if(cut.verdict==='Blocked'||cut.verdict==='Unavailable'||checks!==10)return 'Cut held'
 if(cut.verdict==='Review'||plan.kind==='Compact'||plan.adjustment!=='Retained')return 'Review'
 return 'No flag'
}
module.exports={checkCut,outcome}
