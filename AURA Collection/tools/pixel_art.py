"""Local pixel-art primitives; shared authoring utilities from Design by Lease."""
from collections import defaultdict
from PIL import ImageFont
INK="#293047"
BOX_INK="#222a2b"
WHITE="#fff7e3"
FUR=[('#eee5d3', '#c3b5ab'), ('#74ae9c', '#467c78'), ('#e99a53', '#b75c39'), ('#d9b478', '#ac8256'), ('#b3a4c7', '#807596'), ('#b9c3cd', '#818d9f'), ('#e7a9b6', '#b9718c'), ('#c6946d', '#8d5d4b')]

class Sprite:
 def __init__(self): self.p = {}
 def rect(self,x,y,w,h,c):
  for yy in range(y,y+h):
   for xx in range(x,x+w):
    if 0<=xx<72 and 0<=yy<72: self.p[xx,yy]=c
 def box(self,x,y,w,h,c):
  self.rect(x,y,w,h,BOX_INK); self.rect(x+1,y+1,w-2,h-2,c)
 def path(self):
  groups=defaultdict(list)
  for y in range(72):
   x=0
   while x<72:
    c=self.p.get((x,y)); start=x; x+=1
    while x<72 and self.p.get((x,y))==c: x+=1
    if c: groups[c].append(f'M{start} {y}h{x-start}v1H{start}z')
  return ''.join(f'<path fill="{c}" d="{"".join(ds)}"/>' for c,ds in groups.items())

class Art(Sprite):
 def line(self,x0,y0,x1,y1,c,w=1):
  n=max(abs(x1-x0),abs(y1-y0),1)
  for k in range(n+1): self.rect(round(x0+(x1-x0)*k/n),round(y0+(y1-y0)*k/n),w,w,c)
 def poly(self,pts,c,outline=None):
  for y in range(min(p[1] for p in pts),max(p[1] for p in pts)+1):
   for x in range(min(p[0] for p in pts),max(p[0] for p in pts)+1):
    inside=False; j=len(pts)-1
    for k,(xx,yy) in enumerate(pts):
     xj,yj=pts[j]
     if (yy>y+.1)!=(yj>y+.1) and x+.1<(xj-xx)*(y+.1-yy)/(yj-yy)+xx: inside=not inside
     j=k
    if inside: self.rect(x,y,1,1,c)
  if outline:
   for a,b in zip(pts,pts[1:]+pts[:1]): self.line(*a,*b,outline)
 def disc(self,cx,cy,r,c):
  for y in range(cy-r,cy+r+1):
   for x in range(cx-r,cx+r+1):
    if (x-cx)**2+(y-cy)**2<=r*r: self.rect(x,y,1,1,c)
 def orb(self,x,y,r,p):
  a,b,l=p; self.disc(x,y,r,b); self.disc(x,y,r-1,a)
  self.line(x-r+2,y+1,x-r+3,y+r-2,'#e9a9df')
  self.rect(x-r+2,y-r+3,1,max(1,r//2),l); self.rect(x-r+3,y-r+2,max(1,r//2),1,WHITE)
  self.rect(x+r-2,y+1,1,2,l)
 def shard(self,x,y,w,h,p):
  a,b,l=p; mid=x+w//2
  self.poly([(mid,y),(x+w,y+h//3),(x+w-1,y+h-2),(mid,y+h),(x,y+h-2),(x,y+h//3)],b,INK)
  self.poly([(mid,y+1),(mid,y+h-2),(x+1,y+h-3),(x+1,y+h//3)],a)
  self.poly([(mid,y+1),(x+w-1,y+h//3),(mid,y+h//2)],l)
  self.line(mid,y+2,mid,y+h-3,l)
 def sparkle(self,x,y,c): self.rect(x,y,1,5,c); self.rect(x-2,y+2,5,1,c)

def face(s,i,p=None,crystal=False):
 fur,shade=FUR[i]; inner='#e9a3b0'
 if crystal: fur,shade,inner=p
 # Distinct ear and horn structures keep all eight species readable.
 if i==0:
  s.box(28,15,5,15,fur); s.box(40,13,5,17,fur); s.rect(30,17,1,10,inner); s.rect(42,15,1,12,inner)
 elif i==1:
  s.poly([(27,29),(26,20),(31,22),(33,29)],'#e4d2a1',INK); s.poly([(40,29),(43,20),(46,22),(45,30)],'#e4d2a1',INK)
  s.box(34,23,4,6,shade)
 elif i in [2,5]:
  s.poly([(25,30),(26,21),(34,29)],fur,INK); s.poly([(39,29),(46,21),(47,32)],fur,INK)
  s.poly([(28,28),(28,24),(31,28)],inner); s.poly([(42,28),(45,24),(45,29)],inner)
 elif i in [3,4,6]:
  for x in [28,43]:
   s.disc(x,27,4 if i!=4 else 3,INK); s.disc(x,27,3 if i!=4 else 2,fur); s.rect(x-1,26,2,2,inner)
 else:
  s.box(24,28,6,14,shade); s.box(44,28,6,14,shade); s.rect(25,30,2,7,fur)
 s.poly([(28,28),(44,28),(47,31),(47,37),(43,41),(29,41),(25,37),(25,31)],fur,INK)
 s.rect(26,34,2,3,shade); s.rect(44,34,2,4,shade)
 for x in [30,40]: s.rect(x,32,2,4,INK); s.rect(x,32,1,1,WHITE)
 if i==4:
  s.box(25,36,22,7,fur); s.rect(28,38,2,2,shade); s.rect(42,38,2,2,shade)
 elif i==6:
  s.box(32,36,9,5,inner); s.rect(34,38,1,1,shade); s.rect(38,38,1,1,shade)
 else:
  muzzle=p[2] if crystal else '#fff0d2'
  s.rect(29,37,15,3,muzzle); s.rect(34,36,5 if i==2 else 3,2,shade if crystal else '#674554'); s.rect(36,39,1,1,INK)
 if crystal:
  s.poly([(32,29),(36,28),(37,31),(33,31)],p[2]); s.rect(42,30,2,1,p[1])

def font(size,bold=False):
 candidates=['/System/Library/Fonts/Supplemental/Arial'+(' Bold' if bold else '')+'.ttf','DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf']
 for path in candidates:
  try:return ImageFont.truetype(path,size)
  except OSError:pass
 return ImageFont.load_default()
