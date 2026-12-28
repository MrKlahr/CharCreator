"""Batch inference only. Save evidence on all sources before making any routing decisions."""
from pathlib import Path
import hashlib, json, os, time
from PIL import Image
import torch
from transformers import AutoProcessor,AutoModelForZeroShotObjectDetection
torch.set_num_threads(3)
torch.manual_seed(42)
net=os.environ.get('DINO_PATH','dino')
proc=AutoProcessor.from_pretrained(net,local_files_only=True)
model=AutoModelForZeroShotObjectDetection.from_pretrained(net,local_files_only=True).eval()
queries={
 'body':'person. man. woman. small child. animal. bird. mouse. monkey. insect. horse. dog. reptile. wings. tail. beak. hoof. rider. mount. creature.',
 'parts':'head. face. beard. mustache. hair. neck. hat. mouth. chin. ears. hand. shoulder. weapon. sword. club. scarf. collar. jacket. arm.'
}
out=Path('detections')
out.mkdir(exist_ok=True)
@torch.inference_mode()
def run():
 for kind,prompt in queries.items():
  for path in sorted(Path('source/inputs').glob('*.png')):
    if not path.stem.isdigit():continue
    dest=out/(path.stem+'-'+kind+'.json')
    t=time.monotonic()
    img=Image.open(path).convert('RGBA')
    pic=Image.alpha_composite(Image.new('RGBA',img.size,'white'),img).convert('RGB')
    batch=proc(images=pic,text=prompt,return_tensors='pt',size={'shortest_edge':512,'longest_edge':768})
    tokens=batch['input_ids'][0].tolist()
    a=model(**batch)
    pred=a.logits[0].sigmoid()
    x,y,w,h=a.pred_boxes[0].T
    box=torch.stack([(x-w/2)*img.width,(y-h/2)*img.height,(x+w/2)*img.width,(y+h/2)*img.height],-1)
    loc={'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'query':prompt}
    start=1
    for name in prompt[:-1].split('. '):
        stop=tokens.index(1012,start)
        scores=pred[:,start:stop].max(1).values
        j=scores.argmax().item()
        loc[name]=[round(v,2) for v in box[j].tolist()]+[round(scores[j].item(),4)]
        start=stop+1
    dest.write_text(json.dumps(loc,indent=2))
    print(kind,path.stem,round(time.monotonic()-t,2),flush=True)
run()
