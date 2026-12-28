import {finishHead} from './anatomy.mjs'
import {registered} from './registered.mjs'
import {unpack,cutFeature,clearFeatures} from './layered.mjs'
import {front} from './front.mjs'
// Local coordinates on six registered portraits. One registration unit
// is 1/10 of sep. The outline follows the jaw rather than the neck.
export const guides={
 ...front,
 carina:{
  center:[431,259],sep:54,eyes:[[371,259],[492,258]],nose:[434,323],mouth:[433,347],chin:395,
  tone:[251,187,154],pigment:[166,117,166],temples:[326,537],top:66,
  fringe:'M377 380 L369 365 337 329 Q300 329 283 265 L303 292 291 269 324 314 307 285 337 318 354 333 Q331 300 327 268 L343 308 Q316 236 331 216 L377 168 358 215 410 177 389 212 Q438 179 454 148 L421 215 Q456 202 480 165 L458 205 Q495 182 506 140 Q554 221 521 296 L534 281 512 329 Q548 308 567 274 Q560 324 522 328 L491 360 481 377',
  hairEnds:'L490 390 514 349 533 335 567 326 622 292 618 0 202 0 208 345 320 334 362 373Z',
  ears:[['M279 263 Q322 307 342 331 Q303 343 279 263Z',324,302],['M524 323 L572 265 Q563 331 520 331Z',535,301]],
  eyeShape:'M327 218 Q367 217 414 245 L411 271 Q385 294 342 278Z M449 243 L509 212 535 214 529 266 Q491 294 454 274Z',
  noseMask:'M422 264 L443 258 452 304 445 332 426 334 419 316Z',mouthMask:'M395 339 L470 332 473 353 438 365 395 355Z',
  jewel:'M315 324 Q322 310 329 321 L326 337 336 351 326 377 320 378 311 353 320 337Z M530 318 L537 316 542 323 539 336 548 353 538 378 531 377 522 353 531 336Z',
  neck:[377,480,455]
 },
 sanji:{
  center:[427,216],sep:47,eyes:[[376,220],[478,212]],nose:[428,267],mouth:[434,293],chin:345,
  tone:[233,163,125],pigment:[217,155,66],temples:[336,516],top:50,
  fringe:'M370 326 L361 290 Q321 300 318 246 L340 274 326 245 356 282 343 258 363 277 355 262 371 274 Q328 221 334 142 Q334 111 359 114 L374 109 Q400 191 419 215 L413 192 439 242 438 228 461 261 451 231 480 266 477 242 488 268 489 246 498 266 508 240 505 260 517 226 515 255 530 218 Q539 191 545 213 Q554 245 524 271 L510 275 507 324',
  hairEnds:'L578 287 602 0 210 0 227 298 344 306Z',
  ears:[['M316 237 L346 264 363 291 Q313 299 316 237Z',344,260],['M509 268 L535 196 Q559 217 538 259 L520 278 508 276Z',516,239]],
  eyeShape:'M333 163 Q368 148 371 192 L406 199 411 221 Q384 243 347 232Z M439 198 L505 186 506 223 444 229Z',
  noseMask:'M408 222 L425 219 447 258 439 278 414 278 404 259Z',mouthMask:'M394 284 L474 282 474 303 431 317 395 306Z',
  smoke:'M401 295 L416 292 421 294 374 334 367 338 362 335 363 330Z',neck:[375,504,395]
 },
 koby:{
  center:[424,338],sep:59,eyes:[[362,343],[483,332]],nose:[427,393],mouth:[431,430],chin:485,
  tone:[218,166,130],pigment:[210,118,134],temples:[299,546],top:114,
  fringe:'M387 484 L384 471 Q341 453 330 433 Q266 422 268 368 Q271 348 294 364 L293 333 307 357 301 310 313 332 306 292 315 318 Q307 271 326 216 Q325 253 340 281 Q322 245 342 193 L351 187 362 189 357 185 373 186 369 181 385 185 383 181 399 185 411 179 408 184 424 178 421 182 438 177 436 181 452 178 Q480 222 473 265 Q483 227 470 190 Q514 247 507 290 L510 268 525 301 526 270 538 320 543 295 545 322 551 298 558 335 Q584 313 588 353 Q594 391 550 414 L534 414 Q523 440 496 456 L491 477',
  hairEnds:'L514 451 601 408 670 308 670 40 170 40 163 328 277 440 365 475Z',
  ears:[['M263 350 L296 355 333 435 Q267 446 263 350Z',307,390],['M547 335 Q597 294 594 363 Q587 414 533 418Z',542,376]],
  eyeShape:'M305 292 Q342 261 393 277 L399 329 393 365 Q350 396 322 366Z M428 270 Q486 249 533 278 L526 343 Q502 378 462 361 L443 340Z',
  noseMask:'M406 348 L427 346 448 388 435 406 404 402Z',mouthMask:'M389 423 L473 416 471 444 420 454 389 444Z',
  glasses:'M293 347 L305 343 Q306 309 347 301 C375 295 401 311 406 341 Q420 330 435 337 C434 309 454 291 481 289 Q526 285 536 324 L558 327 560 337 536 341 Q530 379 491 383 Q446 388 435 348 Q416 340 407 355 Q402 390 363 396 Q319 401 306 363 L294 365Z M313 349 C313 399 399 403 398 348 C398 295 313 298 313 349Z M444 338 C446 390 532 386 529 333 C526 283 442 288 444 338Z',
  neck:[389,490,526]
 },
 luffy:{
  center:[430,284],sep:52.5,eyes:[[378,289],[483,278]],nose:[433,323],mouth:[438,351],chin:408,
  tone:[239,170,130],pigment:[33,25,30],temples:[329,535],top:89,
  fringe:'M379 399 L375 390 359 366 Q337 377 314 349 Q297 333 307 310 Q315 297 337 331 L333 315 350 344 Q327 300 325 262 L340 298 Q332 271 342 208 Q347 252 361 271 Q342 222 376 149 Q371 210 402 253 Q377 201 394 140 Q404 167 452 242 L456 272 Q469 229 455 176 Q480 219 488 255 Q485 212 471 180 Q508 229 515 274 Q513 233 509 216 Q537 264 522 308 L534 283 527 317 Q552 264 561 304 Q565 344 521 355 L515 353 502 378 496 396',
  hairEnds:'L512 378 518 365 526 371 520 349 562 327 556 310 583 322 568 282 599 291 576 256 Q591 268 617 266 Q590 257 573 225 Q601 227 618 216 Q594 221 554 180 L579 192 Q530 159 481 142 Q399 116 313 163 L274 163 303 173 Q265 205 229 195 Q251 211 278 209 Q251 249 218 247 Q246 260 273 249 L237 295 Q260 294 296 274 Q285 313 264 333 Q287 321 296 309 L290 350 305 323 Q309 357 345 370 L353 385 359 372 369 386Z',
  ears:[['M304 300 L332 310 358 368 Q300 377 304 300Z',331,329],['M518 352 L545 280 Q579 291 557 334 L538 355Z',527,317]],
  eyeShape:'M337 246 Q368 239 405 254 L411 302 Q388 336 348 314Z M444 244 L496 226 520 232 522 293 Q496 321 459 303Z',
  noseMask:'M422 288 L438 286 451 323 434 334 418 328Z',mouthMask:'M388 343 L487 333 489 356 420 374 387 365Z',
  neck:[383,495,462]
 }
}

// Close each silhouette above the temples, through the hair. The actual
// visible upper edge is defined by the fringe. The chin remains unscaled.
const bounds={
 nami:front.nami.bounds,zoro:front.zoro.bounds,
 carina:'M285 262 L323 133 510 98 567 257 Q575 308 524 330 Q516 344 500 356 C472 381 447 396 431 395 C411 395 376 373 358 355 L341 331 Q300 334 285 262Z',
 sanji:'M316 246 L337 112 391 79 531 157 551 207 Q554 249 524 273 L511 274 504 293 Q482 321 457 341 Q447 346 426 346 L414 342 375 314 361 291 Q313 296 316 246Z',
 koby:'M265 366 L300 181 522 164 591 335 Q602 392 547 415 L534 414 C522 448 481 473 443 484 Q431 489 405 481 C377 472 346 462 330 434 Q311 446 274 411 Q262 400 265 366Z',
 luffy:'M304 329 L302 308 348 172 410 139 494 165 562 296 Q568 334 535 351 L519 356 508 375 Q452 417 428 407 Q365 396 356 369 Q315 373 304 329Z'
}
// Fine shadow shapes under the fringe are separated too. Keeping them
// on the bare forehead would leave the outline of the old hairstyle.
const folds={
 luffy:'M307 125 H552 V266 L499 216 490 247 480 246 461 219 457 257 438 229 409 184 412 247 394 238 369 199 366 263 354 262 342 249 339 302 321 292Z',
 nami:front.nami.fold,zoro:front.zoro.fold,
 carina:'M300 75 H545 V185 L510 163 461 211 454 207 413 221 419 204 379 221 383 205 351 221 362 199 314 227Z M317 262 L356 334 318 310Z M539 252 L512 329 545 304Z',
 koby:'M300 100 H550 V292 L517 291 503 262 493 230 481 264 465 263 458 191 359 198 347 222 345 276 331 273 320 230 307 297Z',
 sanji:'M316 67 H556 L539 196 510 269 472 271 437 257 413 203 379 126 345 134 335 179Z M316 224 L343 228 375 280 354 285Z'
}
const bridge={
 nami:front.nami.bridge,zoro:front.zoro.bridge,
 carina:'M325 242 Q310 301 351 345 L369 361 488 361 518 337 542 291 536 240Z',
 sanji:'M335 219 L329 263 Q341 286 363 290 L390 313 482 312 504 287 525 241 519 207Z',
 koby:'M297 330 L315 401 328 408 364 450 493 447 535 403 552 334Z',
 luffy:'M327 280 L338 351 358 358 381 382 480 380 521 350 537 288 533 273Z'
}
export const allGuides={...guides,...registered}
const angle=t=>Math.atan2(t.eyes[1][1]-t.eyes[0][1],t.eyes[1][0]-t.eyes[0][0])
export const roll=name=>allGuides[name]?angle(allGuides[name]):0
// Undo the source tilt as a rigid rotation. Each neutral has a slightly
// different registration origin. Balance the eye midpoint and the tip of
// the chin over the collar, keeping the jaw at its original resting height.
const chinX={zoro:front.zoro.chinX,nami:front.nami.chinX,carina:431,sanji:437,koby:432,luffy:439}
const upright=Object.fromEntries(Object.entries(allGuides).map(([name,t])=>{
 const turn=-roll(name),c=Math.cos(turn),s=Math.sin(turn),unit=10/t.sep
 const [x,y]=t.center,[[x1,y1],[x2,y2]]=t.eyes
 const eyeX=c*((x1+x2)/2-x)-s*((y1+y2)/2-y)
 const tipX=c*((t.chinX??chinX[name])-x)-s*(t.chin-y)
 const drop=s*((t.chinX??chinX[name])-x)+c*(t.chin-y)
 return [name,{turn,dx:t.packed?Math.min(.46,Math.max(-.46,-tipX*unit*.33)):-(eyeX+tipX)*unit/2,drop:drop*unit}]
}))
const level={turn:0,dx:0,drop:0}
export const pose=name=>upright[name]||level
export const widthOf=t=>(t.temples[1]-t.temples[0])/t.sep
const anchor=(t,k)=>k==='eyeShape'?t.center:k.startsWith('ear')?t.ears[+k[3]].slice(1):t[k]
const region=(t,k)=>k==='eyeShape'?t.eyeShape:k.startsWith('ear')?t.ears[+k[3]][0]:t[k+'Mask']
const clip=(g,path,draw)=>{
 g.save();g.clip(new Path2D(path),'evenodd');draw();g.restore()
}
const skinColor=(tone,k=1)=>'rgb('+tone.map(n=>Math.min(255,Math.round(n*k))).join(',')+')'

// Find a substitute for pixels hidden by an accessory, using neighbouring
// skin on this same face. Boundaries are in the source image, before fitting.
function cover(g,t,paths,make){
 if(!paths.length)return
 const {width:w,height:h}=g.canvas,mask=make(w,h).getContext('2d')
 for(const path of paths){
   mask.fill(new Path2D(path),'evenodd')
   mask.lineWidth=path===t.glasses?6:2;mask.stroke(new Path2D(path))
 }
 const alpha=mask.getImageData(0,0,w,h).data
 const frame=g.getImageData(0,0,w,h),d=frame.data
 const inside=i=>i>=0&&i<d.length&&alpha[i+3]>0
 for(let i=0;i<d.length;i+=4){
   if(!inside(i)||!d[i+3])continue
   let r=0,b=0,v=0,weight=0
   for(const step of [-w*4,w*4,-4,4]){
     let j=i
     while(inside(j))j+=step
     if(d[j+3]<220||!d[j+3]||d[j]<100||d[j]-d[j+2]<22)continue
     const f=1/(4+Math.abs((j-i)/step))
     weight+=f;r+=d[j]*f;v+=d[j+1]*f;b+=d[j+2]*f
   }
   const k=alpha[i+3]/255
   for(let q=0;q<3;q++)d[i+q]+=k*((weight?[r,v,b][q]/weight:t.tone[q])-d[i+q])
 }
 // Smooth the replacement skin without softening surrounding ink.
 const scratch=make(w,h).getContext('2d')
 scratch.putImageData(frame,0,0)
 const blur=make(w,h).getContext('2d')
 blur.filter='blur(4px)';blur.drawImage(scratch.canvas,0,0)
 const softened=blur.getImageData(0,0,w,h).data
 for(let i=0;i<d.length;i+=4)if(inside(i)&&softened[i+3]>218){
   for(let j=0;j<3;j++)d[i+j]=softened[i+j]
 }
 g.putImageData(frame,0,0)
}
export function split(name,img,make,neighbour){
 if(registered[name])return finishHead(unpack(name,registered[name],img,make),pose(name).turn)
 const t=guides[name],{width:w,height:h}=img
 const canvas=()=>make(w,h).getContext('2d',{willReadFrequently:true})
 const hair=canvas(),face=canvas(),props={}
 const path=t.fringe+' '+t.hairEnds
 clip(hair,path,()=>hair.drawImage(img,0,0))
 const [x,y]=t.center,[l,r]=t.temples
 if(name==='luffy'){
   // Cut the last warm straw pixels where dark tufts cross the hat.
   const layer=hair.getImageData(0,0,w,h),d=layer.data
   for(let i=0;i<d.length;i+=4)if(d[i+3]&&(d[i]-d[i+2]>35||i/4/w>355))d[i+3]=0
   hair.putImageData(layer,0,0)
 }
 // Keep small, disjoint accessories movable, even if they cross the jaw.
 for(const k of ['jewel','smoke','glasses']){
   if(!t[k])continue
   const c=canvas()
   clip(c,t[k],()=>c.drawImage(img,0,0))
   props[k]=c.canvas
 }
 // The coverage behind the hair is deliberately separate from the visible face.
 const skin=face.createLinearGradient(l,0,r,0)
 for(const [p,f] of [[0,.76],[.13,1.05],[.45,1.01],[.75,.97],[1,.73]])skin.addColorStop(p,skinColor(t.tone,f))
 face.fillStyle=skin
 const top=Math.max(t.top,y-3.26*t.sep)
 const scalp='M'+l+' '+(y+11)+' C'+(l-12)+' '+(y-2*t.sep)+' '+(l+10)+' '+top+' '+x+' '+top+' S'+(r+14)+' '+(y-2*t.sep)+' '+r+' '+(y+10)+' Q'+x+' '+(y+t.sep)+' '+l+' '+(y+11)+'Z'
 face.fill(new Path2D(scalp))
 face.fill(new Path2D(bridge[name]))
 face.lineWidth=1.6;face.strokeStyle=skinColor(t.tone,.42);face.stroke(new Path2D(scalp))
 face.fill(new Path2D(bridge[name]))
 const skinOnly=canvas()
 clip(skinOnly,bounds[name],()=>skinOnly.drawImage(img,0,0))
 skinOnly.globalCompositeOperation='destination-out'
 skinOnly.fill(new Path2D(path),'evenodd')
 skinOnly.globalCompositeOperation='source-over'
 // Keep only the shaded transition on the matching original fringe.
 const edge=canvas()
 const shadow=canvas()
 shadow.fill(new Path2D(folds[name]),'evenodd')
 // Feather into clean forehead skin. The narrow transition still retains
 // the fine details of the source when the original hair is selected.
 shadow.lineJoin='round'
 shadow.strokeStyle='rgba(0,0,0,.2)'
 for(const w of [4,8,13,18,24,32]){
   shadow.lineWidth=w
   shadow.stroke(new Path2D(folds[name]))
 }
 // Keep the full original alpha at the hairline, including ink that falls
 // in the feathered margin. Never expose a translucent gap at the temples.
 edge.fill(new Path2D(folds[name]),'evenodd')
 edge.lineJoin='round';edge.lineWidth=34;edge.stroke(new Path2D(folds[name]))
 edge.globalCompositeOperation='source-in'
 edge.drawImage(skinOnly.canvas,0,0)
 props.edge=edge.canvas
 skinOnly.globalCompositeOperation='destination-out'
 shadow.globalCompositeOperation='destination-in'
 shadow.drawImage(face.canvas,0,0)
 skinOnly.drawImage(shadow.canvas,0,0)
 skinOnly.globalCompositeOperation='source-over'
 face.drawImage(skinOnly.canvas,0,0)
 if(name==='sanji'){
   // The visible eye supplies the missing eye behind the fringe. Preserve
   // the original spiral on its own side only.
   const other=canvas()
   other.translate(478,212);other.rotate(2*angle(t));other.scale(-1,1);other.translate(-376,-220)
   other.drawImage(face.canvas,0,0)
   clip(face,'M444 190 L508 182 511 220 488 233 456 224Z',()=>face.drawImage(other.canvas,0,0))
 }
 const clean={
   luffy:'M499 221 L506 217 529 267 530 291 518 264Z M500 208 L485 216 490 237 495 230Z M525 302 L531 266 541 289 528 317Z',

   koby:'M298 301 L310 297 318 327 300 328Z M519 296 L532 292 552 328 524 329Z'
 }
 cover(face,t,[t.glasses,t.smoke,t.jewel,clean[name]].filter(Boolean),make)
 // These fine eyebrow segments remain visible beneath gaps in the fringe.
 // They belong to the eyes, and must stay with them when the hair is removed.
 const eyebrows={
   luffy:'M343 251 Q375 244 403 259 L402 262 Q361 249 344 255Z M458 247 Q478 234 500 233 L501 236 Q475 237 459 252Z',
   nami:front.nami.eyebrows
 }
 if(eyebrows[name])clip(face,eyebrows[name],()=>face.drawImage(img,0,0))
 return finishHead({...t,name,canvas:face.canvas,hair:hair.canvas,props},pose(name).turn)
}

// For named and generic heads alike, map donor pieces to recipient landmarks
// with one rotation, one scale, and a translation. Never stretch an eye or chin.
export function genericGuide(canvas,chin,tone){
 const y=315,m=y+chin*3.66,n=y+chin*2.4
 return {canvas,center:[340,y],sep:60,eyes:[[280,y],[400,y]],nose:[340,n],mouth:[340,m],chin:315+chin*6,tone,
  eyeShape:'M231 250 H449 V301 L433 350 356 352 340 333 324 352 247 350Z',
  noseMask:'M320 328 H360 L371 '+n+' 356 '+(n+23)+' H318 L309 '+n+'Z',
  mouthMask:'M276 '+(m-26)+' H404 V'+(m+40)+' H276Z',
  ears:[['M145 291 H231 V408 H145Z',231,346],['M449 291 H535 V408 H449Z',449,346]]}
}
function transfer(ctx,base,donor,k,make){
 const [x,y]=anchor(base,k),[dx,dy]=anchor(donor,k)
 const c=make(donor.canvas.width,donor.canvas.height),part=c.getContext('2d')
 const mask=region(donor,k)
 if(donor.packed)cutFeature(part,donor,k)
 else clip(part,mask,()=>part.drawImage(donor.canvas,0,0))
 // Feather the perimeter in the donor's skin. Leave original ink intact.
 if(!donor.packed){
   part.globalCompositeOperation='destination-out'
   part.strokeStyle='rgba(0,0,0,.32)'
   for(const w of [2,5,8]){part.lineWidth=w;part.stroke(new Path2D(mask))}
 }
 const bitmap=part.getImageData(0,0,c.width,c.height),d=bitmap.data
 const delta=base.tone.map((v,i)=>v-donor.tone[i])
 for(let i=0;i<d.length;i+=4)if(d[i+3]){
   const f=Math.max(0,Math.min(1,(d[i]-d[i+2]-18)/42,(d[i]-65)/80))
   for(let j=0;j<3;j++)d[i+j]+=delta[j]*f
 }
 part.putImageData(bitmap,0,0)
 const kScale=base.sep/donor.sep
 const s=k==='eyeShape'?Math.min(kScale*1.07,Math.hypot(base.eyes[1][0]-base.eyes[0][0],base.eyes[1][1]-base.eyes[0][1])/Math.hypot(donor.eyes[1][0]-donor.eyes[0][0],donor.eyes[1][1]-donor.eyes[0][1])):kScale
 ctx.save();ctx.translate(x,y);ctx.rotate(angle(base)-angle(donor));ctx.scale(s,s)
 ctx.drawImage(c,-dx,-dy)
 ctx.restore()
}
export function assemble(base,parts,make){
 const changed=Object.keys(parts).filter(k=>k!=='ears'&&parts[k]!==base)
 if(!changed.length)return base.canvas
 const {width:w,height:h}=base.canvas,ctx=make(w,h).getContext('2d',{willReadFrequently:true})
 ctx.drawImage(base.canvas,0,0)
 const masks=changed.map(k=>region(base,k))
 if(base.packed)clearFeatures(ctx,base,changed)
 else cover(ctx,base,masks,make)
 for(const k of changed)transfer(ctx,base,parts[k],k,make)
 return ctx.canvas
}

// Export the same donor mattes that the feature picker uses. A nose or
// mouth hidden by facial hair stays on the base when no clean donor exists.
export function featurePlates(t,make){
  const w=t.canvas.width,h=t.canvas.height
  const keys=['eyeShape','nose','mouth'].filter(k=>!t.packed||k==='eyeShape'||t.features.includes(k))
  const g=make(w,h).getContext('2d')
  g.drawImage(t.canvas,0,0)
  if(t.packed)clearFeatures(g,t,keys)
  else cover(g,t,keys.map(k=>region(t,k)),make)
  const result={base:g.canvas}
  for(const k of keys){
    const part=make(w,h).getContext('2d')
    if(t.packed)cutFeature(part,t,k)
    else clip(part,region(t,k),()=>part.drawImage(t.canvas,0,0))
    result[k==='eyeShape'?'eyes-and-brows':k]=part.canvas
  }
  return result
}
