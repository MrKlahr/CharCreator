from pathlib import Path
import numpy as np
from PIL import Image
import sys, os, json, hashlib
sys.path[:0] = ['models/anime-face-detector-main','models/see-through-main/common']
inputs = Path(os.environ.get('PORTRAITS','inputs'))
out = Path('output')
out.mkdir(exist_ok=True)
paths = sorted(inputs.glob('*.png'))
assert len(paths)>0
def rgb(p):
    original=Image.open(p).convert("RGBA")
    return Image.alpha_composite(Image.new("RGBA",original.size,"white"),original).convert("RGB")
def write(p, data):
    p.write_text(json.dumps(data,indent=2,ensure_ascii=False))
parts = 'hair headwear face eyes eyewear ears earwear nose mouth neck neckwear topwear handwear bottomwear legwear footwear tail wings objects'.split()
