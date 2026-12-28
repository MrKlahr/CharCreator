import {render} from '../creator/dist/draw.mjs'
// A two-pixel gutter keeps skeletal toes and boot highlights off the edge
// of the small map bitmap. Preserve full canvas size for the exported token.
export function drawFrame(target,look,view,make){
  if(view!=='token')return render(target,look,view)
  const {width:w,height:h}=target
  const art=make(w-4,h-4)
  render(art,look,'token')
  const g=target.getContext('2d')
  g.clearRect(0,0,w,h)
  g.drawImage(art,2,2)
}
