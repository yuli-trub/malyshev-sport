"""Знак в вектор: фон отделяем заливкой от краёв, затем три плоских слоя.
potrace сравнивает с порогом 127 и инвертирует — подаём 0 там, где нужна заливка."""
import numpy as np, potrace, os
from PIL import Image
from collections import deque

SRC='/Users/yulitrub/Projects/mal_sport/site/img/logo-mark.png'
NAVY=(0x0B,0x2D,0x50); TEAL=(0x2A,0x9D,0x8F); WHITE=(0xFF,0xFF,0xFF)

a=np.asarray(Image.open(SRC).convert('RGBA')).astype(int)
rgb, alpha = a[...,:3], a[...,3]
h,w=alpha.shape

light = (rgb.min(axis=2)>205) | (alpha<=128)
bg=np.zeros((h,w),bool); q=deque()
for y,x in [(y,x) for x in range(w) for y in (0,h-1)]+[(y,x) for y in range(h) for x in (0,w-1)]:
    if light[y,x] and not bg[y,x]: bg[y,x]=True; q.append((y,x))
while q:
    y,x=q.popleft()
    for ny,nx in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
        if 0<=ny<h and 0<=nx<w and light[ny,nx] and not bg[ny,nx]:
            bg[ny,nx]=True; q.append((ny,nx))

mark=~bg
d=np.stack([((rgb-np.array(c))**2).sum(axis=2) for c in (NAVY,TEAL,WHITE)])
cls=d.argmin(axis=0); cls[bg]=-1
layers=[('#0B2D50', mark),
        ('#2A9D8F', mark & ((cls==1)|(cls==2))),
        ('#FFFFFF', mark & (cls==2))]

P=lambda p:(p.x,p.y)
def to_path(mask, turd):
    img=np.where(mask,0,255).astype(np.uint8)
    path=potrace.Bitmap(img).trace(turdsize=turd, alphamax=1.0, opticurve=True, opttolerance=0.2)
    out=[]; n=0
    for curve in path:
        n+=1
        x,y=P(curve.start_point); out.append('M%.1f %.1f'%(x,y))
        for seg in curve:
            ex,ey=P(seg.end_point)
            if seg.is_corner:
                cx,cy=P(seg.c); out.append('L%.1f %.1fL%.1f %.1f'%(cx,cy,ex,ey))
            else:
                a1,b1=P(seg.c1); a2,b2=P(seg.c2)
                out.append('C%.1f %.1f %.1f %.1f %.1f %.1f'%(a1,b1,a2,b2,ex,ey))
        out.append('Z')
    return ''.join(out), n

parts=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" role="img" aria-label="Малышев Спорт">'%(w,h)]
for color,mask in layers:
    dd,n=to_path(mask, 30)
    print('%s: контуров %d, длина %d'%(color,n,len(dd)))
    parts.append('<path fill="%s" fill-rule="evenodd" d="%s"/>'%(color,dd))
parts.append('</svg>')
svg='\n'.join(parts)
open('logo-mark.svg','w').write(svg)
print('SVG %d байт против PNG %d байт'%(len(svg), os.path.getsize(SRC)))
