from common_test import *
import onnxruntime as rt
import cv2
import torch
from anime_face_detector.detector import LandmarkDetector
torch.manual_seed(42)
torch.set_num_threads(2)
cv2.setNumThreads(1)
rt.disable_telemetry_events()
so=rt.SessionOptions()
so.intra_op_num_threads=2
session=rt.InferenceSession('weights/heads.onnx',so,providers=['CPUExecutionProvider'])
def detect_heads(image):
    data=np.asarray(image.resize((640,640)),dtype=np.float32).transpose(2,0,1)[None]/255.
    pred=session.run(None,{'images':data})[0][0].T
    boxes=pred[pred[:,4]>.40].copy()
    boxes[:,:2]-=.5*boxes[:,2:4]
    if not len(boxes):return [],float(pred[:,4].max())
    idx=cv2.dnn.NMSBoxes(boxes[:,:4].tolist(),boxes[:,4].tolist(),0.4,0.7)
    boxes[:,2:4]+=boxes[:,:2]
    boxes[:,:4]*=np.array([*image.size,*image.size])/640.
    return boxes[np.array(idx,dtype=int).ravel()].tolist(),float(pred[:,4].max())
model=LandmarkDetector('weights/hrnetv2.safetensors','yolov3','weights/yolov3.safetensors',device='cpu')
results={}
with torch.inference_mode():
    for path in paths:
        im=rgb(path)
        heads,maximum=detect_heads(im)
        preds=model(cv2.cvtColor(np.asarray(im),cv2.COLOR_RGB2BGR))
        faces=sorted([{k:v.tolist() for k,v in pred.items()} for pred in preds],key=lambda f:-f['bbox'][4])
        results[path.stem]=dict(input_sha256=hashlib.sha256(path.read_bytes()).hexdigest(),heads=heads,head_peak=maximum,faces=faces)
        print(path.stem,heads,maximum,[f['bbox'] for f in faces],flush=True)
write(out/'detections.json',results)
