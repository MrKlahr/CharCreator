from common_test import *
import time,resource
import torch, accelerate
from modules.semanticsam import SemanticSam
torch.set_num_threads(6)
torch.manual_seed(42)
weights=torch.load('weights/seg.pt',map_location='cpu',weights_only=True,mmap=True)
with accelerate.init_empty_weights(include_buffers=False):
    model=SemanticSam(class_num=19)
print(model.load_state_dict(weights,strict=True,assign=True))
model.float().eval()
del weights
# 28 tokens = 2 complete 14-token ViT windows per axis.
size=448
grid=size//16
img=model.img_adapter.sam_img_encoder
prompt=model.prompt_adapter.sam_prompt_encoder
img.img_size=size
prompt.image_embedding_size=(grid,grid)
prompt.input_image_size=(size,size)
img.pos_embed=torch.nn.Parameter(torch.nn.functional.interpolate(
    img.pos_embed.permute(0,3,1,2),size=(grid,grid),mode='bicubic',align_corners=False
    ).permute(0,2,3,1).contiguous(),requires_grad=False)
print('model ready',model.img_size)
with torch.inference_mode():
    for ix in range(1,51):
        path=inputs/('%02d.png'%ix)
        while not path.exists(): time.sleep(2)
        if (out/path.stem/'labels.png').exists():continue
        t=time.monotonic()
        im=rgb(path)
        logits=model.inference(np.array(im))[0]
        assert torch.isfinite(logits).all()
        scores,winner=logits.topk(2,dim=0)
        labels=((winner[0]+1)*(scores[0]>0)).numpy().astype(np.uint8)
        d=out/path.stem
        d.mkdir(exist_ok=True)
        Image.fromarray(labels).save(d/'labels.png')
        uncertain=(scores[0]-scores[1].clamp(min=0)<0.6).numpy().astype('uint8')
        Image.fromarray(uncertain).save(d/'uncertain.png')
        print(path.stem,round(time.monotonic()-t,2),resource.getrusage(resource.RUSAGE_SELF).ru_maxrss//1024, np.bincount(labels.flatten(),minlength=20).tolist(),flush=True)
        del logits,scores,winner
