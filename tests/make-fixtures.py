from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
import random, json
root=Path(__file__).resolve().parents[1];out=root/'samples';out.mkdir(exist_ok=True)
r=random.Random(829);im=Image.new('RGB',(3000,1000));d=ImageDraw.Draw(im)
for y in range(1000):d.line((0,y,3000,y),fill=(40+y//14,85+y//18,100+y//22))
for i in range(1600):
 x=r.randrange(3000);y=r.randrange(1000);s=r.randrange(3,35);c=tuple(r.randrange(25,240) for _ in range(3));d.rectangle((x,y,x+s,y+s),fill=c)
for i in range(80):
 x=r.randrange(3000);y=r.randrange(1000);d.text((x,y),f'GR {i:03d}',fill='white',stroke_width=1)
# Distinct landmarks and non-repeating texture, no personal photographs.
for x in range(100,3000,280):d.ellipse((x,300,x+100,400),outline='white',width=5)
for name,x,gain in [('left',0,1),('middle',700,.85),('right',1400,1.1)]:
 photo=ImageEnhance.Brightness(im.crop((x,0,x+1600,1000))).enhance(gain);photo.save(out/f'{name}.jpg',quality=95)
# A portrait EXIF orientation fixture, plus an invalid file for error handling.
im.crop((0,0,600,900)).save(out/'orientation-6.jpg',quality=95,exif=Image.Exif({}) if False else b'')
exif=Image.Exif();exif[274]=6
im.crop((0,0,600,900)).save(out/'orientation-6.jpg',quality=95,exif=exif)
(root/'tests'/'invalid.jpg').write_text('not a jpeg')
# Raw analysis fixtures are ignored temporary test inputs.
tmp=root/'tests'/'generated';tmp.mkdir(exist_ok=True)
for name in ['left','middle','right']:
 photo=Image.open(out/f'{name}.jpg').convert('RGBA');photo.thumbnail((1300,1300));(tmp/f'{name}.rgba').write_bytes(photo.tobytes());(tmp/f'{name}.json').write_text(json.dumps({'w':photo.width,'h':photo.height}))
# Ideal cylindrical camera sweep: remap a known panorama to three rectilinear views.
import numpy as np
scene=np.array(im,dtype=np.float32);yy,xx=np.mgrid[:1000,:1600];f=1600*28/36;theta=np.arctan((xx-799.5)/f)
for name,centre in [('cylinder-left',800),('cylinder-middle',1500),('cylinder-right',2200)]:
 u=np.clip(centre+f*theta,0,2998.999);v=np.clip(499.5+(yy-499.5)*np.cos(theta),0,998.999)
 ix=u.astype(int);iy=v.astype(int);fx=(u-ix)[...,None];fy=(v-iy)[...,None]
 rgb=((1-fy)*((1-fx)*scene[iy,ix]+fx*scene[iy,ix+1])+fy*((1-fx)*scene[iy+1,ix]+fx*scene[iy+1,ix+1])).astype(np.uint8)
 photo=Image.fromarray(rgb);photo.save(tmp/f'{name}.jpg',quality=95);photo.thumbnail((1300,1300));(tmp/f'{name}.rgba').write_bytes(photo.convert('RGBA').tobytes());(tmp/f'{name}.json').write_text(json.dumps({'w':photo.width,'h':photo.height}))
