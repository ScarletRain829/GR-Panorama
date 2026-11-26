from pathlib import Path
from PIL import Image
import numpy as np
out=Path(__file__).resolve().parent/'generated'
for p in out.glob('jpeg-*.jpg'):
 im=Image.open(p);im.load();w,h=im.size
 original=np.frombuffer(p.with_suffix('.rgba').read_bytes(),dtype=np.uint8).reshape(h,w,4)[:,:,:3]
 diff=np.abs(np.array(im).astype(float)-original);assert diff.mean()<5,(p,diff.mean());print(p.name, im.size, 'MAE',round(diff.mean(),3))
for p in out.glob('tiff-*.tif'):
 im=Image.open(p);im.load();assert im.getpixel((0,0))==(23,97,211);assert im.getpixel((im.width-1,im.height-1))==(23,97,211);print(p.name,im.size,'RGB exact')
