// The atlas includes faces. These contours follow the *inside* of each
// hairstyle, including its fringe and sideburns. Coordinates are in the
// tracing space of each sheet. The lower edge excludes the original jaw.
const styles={
 swept:[12,414,0,338,235.3,230.7,48.7,
  'M162 342 L148 290 Q124 289 111 248 Q104 205 129 222 L161 274 148 248 170 266 Q143 239 153 204 L174 179 199 214 187 193 204 148 Q237 160 273 147 Q316 147 300 203 L317 184 Q333 219 303 264 L324 246 312 278 346 212 Q367 218 350 265 Q331 293 318 290 L307 334'],
 crop:[467,807,10,258,629.3,230.7,48.7,
  'M497 268 L501 204 516 211 535 228 539 198 555 179 557 154 562 165 581 147 587 166 611 144 614 165 623 149 627 164 651 145 647 161 675 143 670 164 683 152 688 165 691 151 707 168 709 188 721 202 722 228 740 211 757 205 757 270'],
 topknot:[37,407,390,737,235.3,650.7,48.7,
  'M134 743 L126 720 Q98 627 121 634 L143 668 146 617 154 667 165 694 Q146 659 157 594 Q179 551 235 578 Q289 550 318 582 L323 671 312 698 342 637 Q369 621 354 683 L323 724 300 741'],
 shag:[424,829,400,781,630,650,48.7,
  'M541 789 L529 719 Q490 653 523 647 L551 703 538 674 564 690 Q548 673 551 621 L574 583 587 614 607 636 596 614 632 659 622 641 621 611 649 629 631 604 630 562 676 567 Q694 593 672 624 L695 597 709 638 Q723 658 692 690 L714 674 695 708 745 634 Q771 648 734 714 L700 735 695 789'],
 bob:[24,401,0,360,216.7,213.3,45.3,
  'M185 366 L175 313 141 259 Q106 250 106 209 L126 204 152 257 Q135 229 137 204 Q207 182 242 122 Q275 120 299 184 L304 210 315 193 Q330 187 323 222 Q313 259 292 259 L254 315 247 366'],
 long:[419,833,0,410,630,213.3,45.3,
  'M598 417 L594 311 557 259 Q518 242 523 203 L534 197 542 209 516 264 540 240 564 180 Q580 103 629 129 Q679 101 694 188 L730 261 718 228 724 201 Q749 186 734 227 L708 258 664 314 657 416'],
 braids:[29,411,410,836,217.3,623.3,45.3,
  'M170 840 L159 708 143 673 Q110 666 108 615 L119 606 130 614 122 683 137 608 Q153 512 217 537 Q277 516 292 606 L309 686 306 618 316 607 Q347 615 296 674 L276 712 261 840'],
 pixie:[446,820,411,777,630,625.3,45.3,
  'M570 782 L556 678 Q524 671 521 615 L530 608 547 628 559 665 548 623 558 578 559 590 599 551 568 593 634 540 620 574 646 537 Q715 525 690 585 L704 577 714 613 705 656 727 608 Q760 610 708 678 L692 719 686 782']
}
const source=name=>['swept','crop','topknot','shag'].includes(name)?'cuts-a':'cuts-b'
export function hairData(name,art,make){
  const [left,right,top,bottom,cx,cy,sep,edge]=styles[name]
  const sheet=source(name),k=1.5
  const w=Math.round((right-left)*k),h=Math.round((bottom-top)*k)
  const c=make(w,h),g=c.getContext('2d',{willReadFrequently:true})
  g.scale(k,k);g.translate(-left,-top)
  const path=new Path2D(edge+' V'+(bottom+8)+' H'+(right+1)+' V'+(top-1)+' H'+(left-1)+' V'+(bottom+8)+' Z')
  g.save();g.clip(path)
  g.drawImage(art[sheet],0,0,art[sheet].width/k,art[sheet].height/k)
  const image=g.getImageData(0,0,w,h)
  g.restore()
  return {image,x:(cx-left)*k,y:(cy-top)*k,sep:sep*k}
}

// The extraction above only identifies usable pixels in a portrait. Those
// outlines never become the silhouette of a wearable. Fit two continuous
// locks behind the head, then lay the crown, fringe and face-framing strands
// over it. Every contour is in the haircut's own eye-line coordinates.
// No head, ear, accessory, body or dye selection enters this step.
const contours={
  feather:'M24 -12 C28 -6 27 2 28 7 L25 4 Q26 12 23 16 L23 12 Q22 17 20 20 L19 16 Q18 18 15 20 L16 16 Q13 18 12 18',
  tousled:'M24 -12 Q29 -3 28 9 L26 6 Q28 13 24 18 L24 14 Q21 22 18 23 L19 18 Q15 19 13 21 Q15 18 13 16',
  pixie:'M22 -11 Q26 -6 25 6 L24 4 Q24 10 21 13 L22 9 Q19 15 16 17 L17 13 Q14 16 12 16',
  spikes:'M22 -11 Q26 -4 27 3 L24 1 L25 4 Q23.5 4 22 2 L21 6 L20 5 L19 9 L16 6',
  tied:'M22 -12 Q25 -3 23 5 C22 10 18 11 15 14',
  bob:'M23 -11 Q29 0 27 10 Q25 18 20 21 L21 18 Q17 22 15 23 L16 19 Q13 21 11 21',
  waves:'M24 -12 Q28 -4 27 7 Q26 17 20 23 L13 25',
  braids:'M22 -11 Q26 -2 25 8 Q24 14 20 17 L13 21',
  conis:'M25 -12 C31 -5 31 7 28 12 Q24 17 15 22 L12 21',
  tight:'M20 -10 Q22 -5 20 1 L17 4',
  side:'M22 -10 C27 -3 25 10 23 16 L20 13 Q19 20 14 22',
  loose:'M26 -10 Q31 -3 29 14 L27 11 Q24 17 20 23 L21 17 Q18 22 13 23',
  cropped:'M23 -11 Q25 -3 23 4 Q22 10 15 12',
  curved:'M25 -12 Q32 1 28 10 Q25 15 15 17'
}
// A foreground boundary is a single sweep along the flow of a lock.
// Short hair exposes the ear plane. Long styles may fall across it.
const placement={
  open:'M28 -9 Q22 -6 20 -1 L17 6 13 13 H0',
  taper:'M28 -9 Q22 -6 20 -1 C19 3 16 7 12 13 H0',
  close:'M28 -9 Q21 -6 20 1 L17 12 H0',
  drape:'M39 -10 L39 45 H0'
}
// Profile, foreground, centre of a clean donor lock, width of that sample.
// Widths describe the artist's silhouette, independent of ear positions.
const layersByCut={
  swept:['feather','taper',24,6], crop:['tight','open',22,4],
  bob:['bob','drape',25,5], long:['waves','drape',24,6],
  topknot:['tied','open',21,4], shag:['tousled','taper',23,6],
  braids:['braids','drape',23,5], pixie:['pixie','taper',22.5,5],
  nami:['waves','taper',24,6], zoro:['spikes','close',23,5],
  carina:['curved','drape',23,5], sanji:['pixie','taper',22,5],
  koby:['spikes','open',23,4], luffy:['pixie','taper',24,6],
  conis:['conis','drape',24,5], isuka:['side','drape',22,6],
  baby5:['loose','drape',24,5], deuce:['loose','taper',22,5],
  monet:['loose','drape',23,6], prodi:['cropped','open',21,3]
}
// End a sample before any skin, earring or shadow from the original
// portrait. The replacement texture is taken from higher on the same lock.
const discard={
  prodi:'M-33 -5 L-26 -5 -24 -3 -20 -6 -14 -5 -14 28 -33 28Z M21 6 L28 0 31 25 15 26Z',
  deuce:'M-29 -2 L-22 0 -17 13 -25 12 -27 10Z',
  bob:'M-24 -2L-18 2 -14 13 -9 23 9 22 17 13 19 13 12 29 -15 29 -21 13Z',
  long:'M-22 -1 L-17 8 -14 14 -11 17 12 17 16 10 22 4 21 9 10 26 -11 26 -20 10Z',
  braids:'M-20 -2 L-17 10 -16 13 -20 11Z M16 -1 L20 -1 20 10 15 13Z',
  conis:'M-33 10 L-30 20 -29 23 -34 22Z M25 17 L35 17 33 25 24 25Z',
  koby:'M-35 5 Q-29 8 -25 6 L-19 6 -14 -3 H14 L20 1 24 5 29 8 34 6 V36 H-35Z',
  baby5:'M-25 8 L-17 9 -15 20 -24 20Z M13 9 L22 10 20 20 12 21Z',
  carina:'M-22 11 L-16 12 -8 19 -8 26 -20 26Z M15 12 L22 10 21 25 8 25Z',
  shag:'M-24 25 L-17 20 -13 21 -10 30 -24 31Z',
  topknot:'M-21 7 L-14 3 H15 L22 7 20 24 H-21Z'
}
const clamp=v=>Math.min(1,Math.max(0,v))
const smooth=(v,a,b)=>{const u=clamp((v-a)/(b-a));return u*u*(3-2*u)}
export function layers({image,x,y,sep},name,make){
  const cfg=layersByCut[name]
  if(!cfg)return {front:image,back:null} // a mohawk or an isolated hat
  const [cut,part,centre,span]=cfg,unit=sep/10
  const {width:w,height:h,data:src}=image
  const work=make(w,h).getContext('2d',{willReadFrequently:true})
  const front=work.createImageData(w,h),back=work.createImageData(w,h)
  front.data.set(src)
  // Red encodes the back silhouette. Green controls the separate fringe.
  // Read once per style. Only work on the band that crosses the temples.
  const path=new Path2D(contours[cut]+' Q10 9 9 1 L0 -1 V-29 Q19 -29 22 -15 Z')
  const over=new Path2D(placement[part]+' V-14 H40 L40 -9 Z')
  work.translate(x,y);work.scale(unit,unit)
  work.fillStyle='#f00'
  for(let i=0;i<2;i++){work.fill(path);work.scale(-1,1)}
  work.globalCompositeOperation='lighter'
  work.fillStyle='#0f0'
  for(let i=0;i<2;i++){work.fill(over);work.scale(-1,1)}
  if(discard[name]){work.fillStyle='#00f';work.fill(new Path2D(discard[name]))}
  const mask=work.getImageData(0,0,w,h).data
  const at=(u,v)=>4*(Math.round(y+unit*v)*w+Math.round(x+unit*u))
  const low=Math.max(0,Math.floor(y-30*unit)),high=Math.min(h,Math.ceil(y+32*unit))
  const left=Math.max(0,Math.floor(x-36*unit)),right=Math.min(w,Math.ceil(x+36*unit))
  const f=front.data,b=back.data
  for(let j=low;j<high;j++){
    const v=(j+.5-y)/unit
    for(let i=left;i<right;i++){
      const n=(j*w+i)*4,u=(i+.5-x)/unit,r=Math.abs(u),sign=u<0?-1:1
      const scale=mask[n+3]/255
      const volume=mask[n]*scale/255
      const drop=mask[n+2]*scale/255
      // Retain original flyaways at the outer edge, ahead of the backing
      // for long locks and behind the face on short cuts.
      const show=v< -8||r<10||v>26?1:mask[n+1]*scale/255
      // Replace the entire transition in the donor, including any shaded
      // outline. A sharp border at the old alpha edge reads as an ear.
      const bend=r-(name==='conis'&&u<0?3:0)
      const band=smooth(bend,18,21)*(1-smooth(bend,24,27))
      const mix=band*smooth(v,-6,-2)*(1-smooth(v,8,15))
      const alpha=src[n+3]/255*(1-drop)*(1-mix*volume)
      if(!volume&&!alpha){f[n+3]=0;continue}
      const sweep=.94*Math.sin((v+6)*.145)+.035*v
      const t=(r-20-sweep)/7
      const col=centre+span*.54*Math.sin(1.72*t+.12*Math.sin(t*8))
      const row=-12+Math.sin(v*.087+.23*t)*5
      let pick=at(col*sign,row)
      if(name==='conis'&&u<0&&v> -8){
        // The uninterrupted lock on the right continues into the braid.
        pick=at(24.26+.5*(r-25)-.07*v,v*.72)
      }
      if(src[pick+3]<205)pick=at(-col*sign,row)
      if(src[pick+3]<205)pick=at(centre*sign,-15)
      if(src[pick+3]<205)pick=at(-centre*sign,-15)
      const shade=(.55+.33*smooth(r,12,26))*(.94+.06*Math.sin(t*12)+.04*Math.cos(t*23))
      const weight=volume*(1-alpha)
      const opacity=alpha+weight
      // A face-framing lock can deliberately cover a whole ear. Let
      // the back reach beneath it without drawing across the cheeks.
      const edge=18.5-.22*Math.max(0,v)-.55*Math.sin((v+2)*.24)
      const cover=part==='drape'?show*smooth(r,edge,edge+.48)*smooth(v,-9,-3)*(1-smooth(v,12,18)):0
      for(let q=0;q<3;q++){
        // Interpolate fine grain and ink in the donor, without leaking a
        // bright isolated highlight across a whole row of the new lock.
        const center=src[pick+q],left=src[pick-4+q],right=src[pick+4+q]
        const donor=(center*.6+(left+right)*.2)*shade
        const base=(src[n+q]*alpha+donor*weight)/opacity
        b[n+q]=base
        f[n+q]=alpha?base:donor
      }
      b[n+3]=255*opacity
      f[n+3]=255*(show*alpha+cover*weight)
    }
  }
  return {front,back}
}
