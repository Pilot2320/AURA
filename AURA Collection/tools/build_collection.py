"""Build one 20-pack library from static artwork only. Never reads legacy animation/audio."""
from pathlib import Path
from collections import Counter,defaultdict
import sys,json,re,math,random,hashlib,shutil,xml.etree.ElementTree as ET,zipfile,time
from PIL import Image,ImageDraw
from concurrent.futures import ThreadPoolExecutor
from audio_synth import synth

OUT=Path(__file__).resolve().parents[1];WORK=OUT.parent;LEASE=WORK/'Design by Lease';AGUGIS=WORK/'Pets-Unique 2'
from pixel_art import Art,face,Sprite,font

RARITIES=['rare','epic','mythic','legendary'];SPECIES=['bunny','dragon','fox','hamster','hippo','kitten','piglet','puppy']
ANIMALS=['Зайчонок','Дракончик','Лисёнок','Хомячок','Бегемотик','Котёнок','Поросёнок','Щенок']
RARITY_LABELS=['Редкий','Эпический','Мифический','Легендарный']
TITLES={'military':'Милитари','ww2':'Вторая мировая','bubbles':'Пузырьки','crystals':'Кристаллы','elements':'Хроники стихий','glamour':'Гламур',
 'storybook':'Мультсказка','racing':'Автогонщики','space_operation':'Космонавты мира','anime_animal_girls':'Аниме · зверокостюмы',
 'default':'Профессии и костюмы','aurora':'Полярное сияние','cyberpunk':'Неоновый город','ocean':'Океан','forest':'Лесные духи',
 'formal-suits':'Классические костюмы','hackers':'Хакеры','ninja':'Ниндзя','electric':'Электрические питомцы','mechanical':'Механические питомцы'}
LEASE_PACKS=['military','ww2','bubbles','crystals','elements','glamour','storybook','racing','space_operation','anime_animal_girls']
AGUGIS_PACKS=['default','aurora','cyberpunk','ocean','forest','formal-suits','hackers','ninja','electric']
AUTHORS=[{'id':'lease','name':'Design by Lease'},{'id':'agugis','name':'Agugis'}]
FIELDS=['time','x','y','scaleX','scaleY','roll','head','leftEar','rightEar','tail','wing']

def write_json(path,obj):path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':')))
def digest(data):return hashlib.sha256(data).hexdigest()
def save_js(path,name,obj):path.write_text(f'window.{name}=window.{name}||{{}};Object.assign(window.{name},'+json.dumps(obj,ensure_ascii=False,separators=(',',':'))+');\n')

def make_mechanical():
 pal=[('#a9bfcd','#506879','#e7e7cc'),('#8cab9f','#466264','#d7d9ad'),('#c3a582','#786254','#f2dbab'),('#c5b37b','#80704d','#f0e3b2'),('#929eb6','#535e7b','#d9e2e7'),('#a798bd','#625474','#e7d9eb'),('#c4a0aa','#806274','#f3d9d4'),('#aaa995','#676953','#e2dfbb')]
 roles=['Заводной связист','Мастер турбин','Часовой следопыт','Хранитель пружин','Тяжёлый механик','Кибернетическая ловкость','Паровой садовник','Ремонтный навигатор']
 skin_names=[['Пружинные уши','Пружинный курьер','Хронометр дозора','Архитектор сигналов'],['Угольный мотор','Турбинный мастер','Гироскоп огня','Дракон вечного хода'],
 ['Латунный след','Механик троп','Часовой лис','Янтарный автомат'],['Пружинный шар','Мастер шестерён','Хранитель маховика','Сердце мастерской'],
 ['Железный шаг','Сборщик платформ','Стальной бастион','Титан мастерской'],['Искра схемы','Ночная механика','Пружинная тень','Кошка точных механизмов'],
 ['Паровой носик','Медный садовник','Гидравлический мастер','Сердце парового сада'],['Малый ремонтник','Мастер сервиса','Страж механизмов','Командир ремонтного цеха']]
 items=[]
 for t,r in enumerate(RARITIES):
  for i,sp in enumerate(SPECIES):
   a,b,l=pal[i];p=Art()
   if i in [1,4]:
    for x in [20,46]:p.box(x,36,7,18,b);p.rect(x+2,38,3,9,a)
   if i in [2,5,7]:p.poly([(44,42),(51,38),(54,44),(50,51),(44,49)],a,'#263442')
   if t>=2:
    p.box(21,37,7,17,b);p.rect(23,40,3,8,l)
   face(p,i,(a,b,l),True)
   p.box(29,41,16,13,a);p.box(26,42,5,9,b);p.box(43,42,5,9,b)
   p.box(28,53,8,5,b);p.box(38,53,8,5,b);p.rect(29,55,6,1,l);p.rect(39,55,6,1,l)
   p.box(31,43,12,8,b);p.rect(33,44,8,5,a);p.disc(36,46,3,l);p.disc(36,46,1,b)
   for x,y in [(28,43),(45,43),(30,51),(43,51)]:p.rect(x,y,1,1,l)
   if t==0:p.rect(23,40,2,8,b);p.box(21,41,6,3,l)
   elif t==1:
    p.box(48,44,7,9,b);p.rect(49,46,5,1,l);p.rect(50,48,3,3,a)
    p.rect(29,28,15,2,b);p.rect(32,29,3,1,l)
   elif t==2:
    p.box(23,40,7,5,a);p.box(43,40,7,5,a);p.rect(25,41,3,1,l);p.rect(45,41,3,1,l)
    p.box(49,36,6,19,b);p.rect(50,38,4,12,a);p.rect(51,40,2,3,l)
   else:
    if i==0:p.box(47,32,7,21,b);p.rect(49,34,3,15,a);p.rect(24,16,2,16,l)
    elif i==1:
     for x in [15,50]:p.poly([(x+6,32),(x,27),(x+1,48),(x+7,45)],a,'#263442');p.rect(x+2,34,2,9,l)
    elif i==2:
     for x,y in [(47,39),(51,35),(55,37)]:p.poly([(45,49),(x,y),(x+4,y+4),(50,53)],a,'#263442')
    elif i==3:p.box(18,40,10,15,b);p.disc(23,46,4,l);p.disc(23,46,2,a)
    elif i==4:p.box(17,35,12,22,b);p.box(44,35,12,22,b);p.rect(19,38,8,3,a);p.rect(46,38,8,3,a)
    elif i==5:p.box(17,41,7,16,b);p.box(50,39,7,18,b);p.rect(19,43,3,10,l);p.rect(52,41,3,10,l)
    elif i==6:p.box(47,39,11,16,a);p.rect(49,41,7,7,l);p.rect(52,42,1,5,b)
    else:p.box(17,40,9,16,b);p.box(48,41,9,15,b);p.rect(19,42,5,8,a);p.rect(50,43,5,6,l)
   if t==1:
    p.poly([(28,40),(45,40),(48,49),(43,54),(28,54),(25,48)],a,'#263442')
    p.box(31,42,12,10,b);p.rect(33,44,8,5,l);p.rect(34,45,6,3,a)
    p.box(26,52,10,7,b);p.box(39,52,10,7,b);p.rect(28,54,5,1,l);p.rect(41,54,5,1,l)
   elif t>=2:
    p.box(25,38,8,7,a);p.box(42,38,8,7,a);p.rect(26,39,6,2,l);p.rect(43,39,6,2,l)
    p.box(28,42,18,13,b);p.disc(37,48,5,l);p.disc(37,48,3,a);p.rect(36,46,2,4,b)
    p.box(25,53,12,8,b);p.box(38,53,12,8,b);p.rect(27,55,7,2,a);p.rect(40,55,7,2,a)
    if t==3:
     p.box(23,40,6,15,a);p.box(46,40,6,15,a);p.rect(25,42,2,9,l);p.rect(48,42,2,9,l)
     p.box(23,56,13,6,b);p.box(39,56,13,6,b);p.rect(24,58,10,1,l);p.rect(40,58,10,1,l)
   names=skin_names[i]
   f=OUT/'packs/mechanical/skins'/r/sp/'skin.svg';f.parent.mkdir(parents=True,exist_ok=True)
   title=names[t];f.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="576" height="576" viewBox="0 0 72 72" shape-rendering="crispEdges" role="img"><title>{ANIMALS[i]} — {title}</title>{p.path()}</svg>')
   items.append({'source':f,'pack':'mechanical','rarity':r,'species':sp,'author':'lease','meta':{'name':title,'role':roles[i],'design':'Собственный механический корпус, шарниры, пружины и функциональное снаряжение.'}})
 return items

def inventory():
 if not LEASE.exists() or not AGUGIS.exists():
  # A released archive can be rebuilt from its own static skins alone.
  existing=json.loads((OUT/'catalog.json').read_text())
  return [{'source':OUT/r['skin'],'pack':r['packId'],'rarity':r['rarity'],'species':r['species'],
           'author':r['authorId'],'meta':r,'originalSource':r['source']} for r in existing['skins']]
 master=json.loads((AGUGIS/'manifest.json').read_text());rootmeta={(m['theme'],m['rarity'],m['species']):m for m in master}
 items=[]
 for author,base,packs in [('lease',LEASE,LEASE_PACKS),('agugis',AGUGIS,AGUGIS_PACKS)]:
  for pack in packs:
   metadata={}
   mp=base/pack/'manifest.json'
   if mp.exists():
    data=json.loads(mp.read_text())
    if isinstance(data,list):metadata={(m.get('rarity'),m.get('species')):m for m in data}
   for r in RARITIES:
    for sp in SPECIES:
     f=base/pack/r/(sp+'.svg');assert f.exists(),f
     m=metadata.get((r,sp),rootmeta.get((pack,r,sp),{}))
     items.append({'source':f,'pack':pack,'rarity':r,'species':sp,'author':author,'meta':m})
 return items+make_mechanical()

def pixels_from_svg(path):
 root=ET.parse(path).getroot();vb=[int(float(x)) for x in root.attrib['viewBox'].split()];pixels={}
 for n in root:
  if not n.tag.endswith('path'):continue
  d=n.attrib.get('d','');assert re.fullmatch(r'(M\d+ \d+h\d+v1H\d+z)+',d),path
  for x,y,w in re.findall(r'M(\d+) (\d+)h(\d+)v1H\d+z',d):
   for xx in range(int(x),int(x)+int(w)):pixels[xx,int(y)]=n.attrib['fill']
 return pixels,vb,root.findtext('{http://www.w3.org/2000/svg}title','')

def paths(points):
 # Imported artwork also uses 80/88/96 grids; never clip it to the Lease 72 grid.
 grouped=defaultdict(list);rows=defaultdict(list)
 for (x,y),c in points.items():rows[y].append((x,c))
 for y,row in sorted(rows.items()):
  row.sort();start=last=None;color=None
  for x,c in row:
   if start is not None and (x!=last+1 or c!=color):
    grouped[color].append(f'M{start} {y}h{last-start+1}v1H{start}z');start=None
   if start is None:start=x;color=c
   last=x
  if start is not None:grouped[color].append(f'M{start} {y}h{last-start+1}v1H{start}z')
 return ''.join(f'<path fill="{c}" d="{"".join(runs)}"/>' for c,runs in grouped.items())

def rig_for(pixels,vb,item):
 size=vb[2];off=(size-72)/2;cx=size/2;anime=item['pack']=='anime_animal_girls'
 x0=min(x for x,y in pixels);x1=max(x for x,y in pixels);y0=min(y for x,y in pixels);bottom=max(y for x,y in pixels)+1
 head_top=(18 if anime else 28)+off;head_bottom=(34 if anime else 41)+off
 layers={k:{} for k in ['body','head','leftEar','rightEar','tail','leftWing','rightWing']}
 rigid=item['pack'] in ['military','ww2','space_operation','racing','formal-suits']
 for (x,y),c in pixels.items():
  xx=x-off;yy=y-off
  if not rigid and 26<=xx<=34 and yy<head_top-off:layer='leftEar'
  elif not rigid and 39<=xx<=47 and yy<head_top-off:layer='rightEar'
  elif 25<=xx<=47 and head_top<=y<head_bottom:layer='head'
  elif not rigid and item['species']=='dragon' and 28<=yy<46 and xx<25:layer='leftWing'
  elif not rigid and item['species']=='dragon' and 28<=yy<46 and xx>48:layer='rightWing'
  elif not rigid and item['species'] in ['fox','kitten','puppy','piglet'] and xx>=48 and 37<=yy<=55:layer='tail'
  else:layer='body'
  layers[layer][x,y]=c
 # Overlay closed eyes only inside the face; helmet frames and the rest of the drawing are preserved.
 closed={};head=layers['head'];skin_candidates=[]
 for (x,y),c in head.items():
  if cx-7<=x<=cx+6 and head_top+2<=y<head_bottom-2:
   rgb=[int(c[k:k+2],16) for k in [1,3,5]]
   if sum(rgb)>330:skin_candidates.append(c)
 fur=Counter(skin_candidates).most_common(1)[0][0] if skin_candidates else '#c4b8ba'
 mono=item['meta'].get('color_mode')=='monochrome'
 ink='#343434' if mono else '#45334f'
 if anime:rects=[(30+off,24+off,5,6),(38+off,24+off,6,6)]
 else:rects=[(30+off,32+off,4,5),(40+off,32+off,4,5)]
 for xx,yy,w,h in rects:
  for y in range(int(yy),int(yy+h)):
   for x in range(int(xx),int(xx+w)):
    if (x,y) in pixels:closed[x,y]=fur
  cy=int(yy+2)
  for dx,dy in [(0,-1),(1,0),(2,0),(3,-1)]:
   if (int(xx)+dx,cy+dy) in pixels:closed[int(xx)+dx,cy+dy]=ink
 face_colors=[c for (x,y),c in head.items() if 29+off<=x<=43+off and 34+off<=y<=38+off]
 accent=Counter(c for c in pixels.values() if c not in ['#222a2b','#292330','#293047']).most_common(5)
 bright=[]
 for c,n in accent:
  rgb=[int(c[k:k+2],16) for k in [1,3,5]]
  if max(rgb)-min(rgb)>25 and sum(rgb)>250:bright.append(c)
 colors=['#bcbcbc','#dedede','#929292'] if mono else (bright+['#90c7d4','#e7c99b','#c9a9d8'])[:3]
 reconstructed={}
 for p in layers.values():reconstructed.update(p)
 assert reconstructed==pixels
 return {'viewBox':vb,'bounds':[x0,y0,x1+1,bottom],'anchor':[cx,bottom],
 'headPivot':[cx,head_bottom-2],'earPivots':[[30+off,head_top],[43+off,head_top]],'tailPivot':[46+off,46+off],
 'wingPivots':[[25+off,38+off],[48+off,38+off]],'rigidHeadwear':rigid,
 'layers':{k:paths(v) for k,v in layers.items()},'closedEyes':paths(closed),'colors':colors,
 'displayScale':round(min(1.5,52/(bottom-y0),76/(x1-x0+1)),5),'sourcePixelCount':len(pixels),'layerPixelCounts':{k:len(v) for k,v in layers.items()}}

EFFECTS={'military':'brass','ww2':'canvas','bubbles':'bubble','crystals':'crystal','elements':'element','glamour':'pearl','storybook':'storybook',
 'racing':'tire','space_operation':'orbit','anime_animal_girls':'ribbon','default':'profession','aurora':'aurora','cyberpunk':'neon',
 'ocean':'water','forest':'leaf','formal-suits':'silk','hackers':'code','ninja':'smoke','electric':'bolt','mechanical':'gear'}
SPEC_MOVES={
 'bunny':('поджимает лапки и пружинит ушами','мягко садится с двойным отскоком','складывает уши и тянется головой'),
 'dragon':('раскрывает крылья и чуть планирует','гасит скорость крыльями','дышит ровнее, расправляет крылья'),
 'fox':('скользит по дуге, балансируя хвостом','пружинит задними лапками и хвостом','наклоняет голову и оборачивает хвост'),
 'hamster':('быстро подбирает лапки и подпрыгивает','коротко перекатывается на лапках','довольно покачивается, прячет лапки'),
 'hippo':('неторопливо отталкивается всем телом','садится тяжело и широко пружинит','медленно прикрывает глаза и сопит'),
 'kitten':('собирается в комок и ловко вытягивается','приземляется поочерёдно на лапки','трётся головой и покачивает хвостом'),
 'piglet':('коротко подпрыгивает, двигая пятачком','пружинит животиком и лапками','наклоняет пятачок и довольно похрюкивает'),
 'puppy':('радостно отталкивается и виляет хвостом','делает два быстрых упругих отскока','активно виляет хвостом и подставляет голову')}

def motion_for(item,rig):
 seed=int.from_bytes(hashlib.sha256(item['id'].encode()).digest()[:8],'big');rng=random.Random(seed)
 sp=item['species'];theme=item['pack'];tier=RARITIES.index(item['rarity']);si=SPECIES.index(sp)
 amp={'bunny':31,'dragon':25,'fox':24,'hamster':21,'hippo':13,'kitten':30,'piglet':19,'puppy':25}[sp]*(.92+rng.random()*.18)
 dur={'bunny':1.58,'dragon':1.9,'fox':1.48,'hamster':1.28,'hippo':1.87,'kitten':1.48,'piglet':1.54,'puppy':1.62}[sp]+rng.random()*.18
 stretch={'bunny':.16,'dragon':.07,'fox':.11,'hamster':.10,'hippo':.17,'kitten':.18,'piglet':.15,'puppy':.14}[sp]
 horizontal=(rng.random()*2-1)*(3+si%3)
 if theme in ['bubbles','ocean','aurora']:dur*=1.12;amp*=.93
 if theme=='ninja':dur*=.86;amp*=1.05
 vehicle=theme=='racing' and tier==3
 if vehicle:amp=3.4+rng.random()*2;stretch=.035;dur=1.35+rng.random()*.15
 if theme=='space_operation':dur*=1.26;amp*=.77;stretch*=.45;horizontal*=1.6
 if theme=='mechanical':stretch=.025;dur*=1.03
 rigid=rig['rigidHeadwear'];ear=(0 if rigid else 12+rng.random()*11)
 tail=(8+rng.random()*10)/(1+rig['layerPixelCounts']['tail']/700);wing=10+rng.random()*9
 land=round(dur*.64,4)
 def f(t,x=0,y=0,sx=1,sy=1,roll=0,head=0,el=0,er=0,ta=0,wi=0):return [round(v,5) for v in [t,x,y,sx,sy,roll,head,el,er,ta,wi]]
 frames={}
 frames['jump']=[f(0),f(dur*.12,y=0,sx=1+stretch,sy=1-stretch*1.2,head=-2,el=-ear*.4,er=ear*.5,ta=-tail*.5),
  f(dur*.22,x=horizontal*.3,y=-amp*.43,sx=1-stretch*.4,sy=1+stretch,roll=-2 if sp in ['fox','kitten'] else 0,el=ear,er=-ear,ta=tail,wi=wing),
  f(dur*.40,x=horizontal,y=-amp,sx=1,sy=1,roll=si%3-1,head=2,el=-ear*.4,er=ear*.5,ta=-tail,wi=-wing),
  f(dur*.54,x=horizontal*.55,y=-amp*.67,sx=1-stretch*.3,sy=1+stretch*.5,head=-1,el=-ear,er=ear,ta=tail*.8,wi=wing*.8),
  f(land,sx=1+stretch*1.35,sy=1-stretch*1.55,roll=horizontal*.5,head=2,el=ear,er=-ear,ta=-tail,wi=-wing*.4),
  f(dur*.75,y=-amp*.09,sx=1-stretch*.3,sy=1+stretch*.45,head=-2,el=-ear*.5,er=ear*.6,ta=tail*.5),
  f(dur*.88,sx=1+stretch*.12,sy=1-stretch*.16,el=ear*.15,er=-ear*.2),f(dur)]
 ld=.95+rng.random()*.32+(si==4)*.22
 frames['land']=[f(0,y=-amp*.26,sy=1.03,el=-ear*.4,er=ear*.4),f(ld*.23,sx=1+stretch*1.4,sy=1-stretch*1.6,roll=horizontal*.4,el=ear,er=-ear,ta=-tail,wi=-wing*.4),
 f(ld*.43,y=-amp*.07,sx=1-stretch*.4,sy=1+stretch*.5,head=-2,el=-ear*.6,er=ear*.7,ta=tail*.4),f(ld*.67,sx=1+stretch*.15,sy=1-stretch*.2,el=ear*.3,er=-ear*.3),f(ld)]
 pd=1.65+rng.random()*.5+(si==4)*.4;frames['pet']=[f(0)]
 cycles=6 if sp=='puppy' else 4 if sp in ['kitten','fox'] else 3
 for k in range(1,cycles+1):
  q=k/(cycles+1);sign=(-1)**k
  frames['pet'].append(f(pd*q,x=sign*.4,y=-abs(math.sin(q*math.pi))*(1.2 if sp!='hippo' else .5),sx=1+.018*math.sin(q*math.pi),sy=1-.025*math.sin(q*math.pi),
   head=sign*(4+rng.random()*4) if sp!='hippo' else sign*2,el=-ear*(.5+rng.random()*.5),er=ear*(.3+rng.random()*.6),ta=sign*tail*(1.7 if sp=='puppy' else 1),wi=sign*wing*.3))
 frames['pet'].append(f(pd))
 # Choreography and motif depend on the actual role/element, not just the pack label.
 motif=EFFECTS[theme]
 if theme=='elements':motif=['water','ember','wind','crystal','stone','bolt','leaf','star'][si]
 if theme=='default':motif=['flour','wind','clue','orbit','brass','flash','note','ember'][si]
 if theme=='storybook':motif=['star','flour','ribbon','gear','water','silk','leaf','letter'][si]
 if theme=='anime_animal_girls':motif=['petal','ember','leaf','star','pearl','star','petal','letter'][si]
 modes={}
 for action in ['jump','land','pet']:
  impact=land if action=='jump' else round(ld*.23,4) if action=='land' else .15
  count=7+tier*2+(4 if action=='pet' else 0)
  particles=[]
  for k in range(count):
   particles.append({'delay':round(impact+rng.random()*.20+(k*.028 if action=='pet' else 0),4),'life':round(.50+rng.random()*.55,4),
    'x':round(80+(rng.random()-.5)*(24 if action=='pet' else 14),3),'y':round(73+rng.random()*9 if action=='pet' else 104,3),
    'vx':round((rng.random()-.5)*(13 if action=='pet' else 47),3),'vy':round(-13-rng.random()*(12 if action=='pet' else 17),3),
    'gravity':0 if action=='pet' or theme in ['space_operation','aurora'] else 28,'size':round(1.2+rng.random()*1.7,3),'rotation':round(rng.random()*160,2),'color':rig['colors'][k%3]})
  for p in particles:p['life']=round(min(p['life'],max(.12,frames[action][-1][0]-p['delay']-.025)),4)
  name=item['name'];verb=SPEC_MOVES[sp][['jump','land','pet'].index(action)]
  if vehicle:verb={'jump':'подвеска подбрасывает автомобиль, шлем реагирует с инерцией','land':'шины принимают удар, подвеска гасит два колебания','pet':'героиня или питомец радуется, автомобиль мягко покачивается'}[action]
  if theme=='space_operation':verb={'jump':'плавно отталкивается с небольшим боковым дрейфом','land':'мягко возвращается к опоре и гасит инерцию','pet':'довольно наклоняет голову внутри шлема'}[action]
  modes[action]={'id':item['id']+'/'+action,'duration':frames[action][-1][0],'keyframes':frames[action],'impact':impact,'motif':motif,'particles':particles,
   'rings':action!='pet' and theme in ['bubbles','ocean','forest','aurora','crystals','electric','mechanical'],
   'closedEyes':action=='pet','audio':'audio/'+action+'.wav','audioAt':round(dur*.16,4) if action=='jump' else impact if action=='land' else .09,
   'storyboard':f'«{name}»: {verb}.',
   'handOverlay':False}
 return {'version':1,'fields':FIELDS,'skinId':item['id'],'vehicle':vehicle,'actions':modes,'voiceSpecies':sp,'concept':item['name']}

def svg_animation(item,rig,motion,action):
 m=motion['actions'][action];kf=m['keyframes'];duration=m['duration'];times=';'.join(str(round(x[0]/duration,5)) for x in kf)
 def animation(kind,vals,attr='transform'):
  tag='animateTransform' if attr=='transform' else 'animate';typ=f' type="{kind}"' if attr=='transform' else ''
  return f'<{tag} attributeName="{attr}"{typ} dur="{duration}s" values="{";".join(vals)}" keyTimes="{times}" calcMode="linear" fill="freeze"/>'
 ax,ay=rig['anchor'];scale=rig['displayScale'];hp=rig['headPivot'];layer=rig['layers']
 def joint(mark,pivot,column):
  vals=[f'{f[column]} {pivot[0]} {pivot[1]}' for f in kf]
  return f'<g>{animation("rotate",vals)}{layer[mark]}</g>'
 content=joint('tail',rig['tailPivot'],9)+joint('leftWing',rig['wingPivots'][0],10)+joint('rightWing',rig['wingPivots'][1],10)
 content+=layer['body']
 head=layer['head']+joint('leftEar',rig['earPivots'][0],7)+joint('rightEar',rig['earPivots'][1],8)
 if action=='pet':head+=f'<g opacity="0">{rig["closedEyes"]}<animate attributeName="opacity" dur="{duration}s" values="0;1;1;0" keyTimes="0;.12;.85;1" fill="freeze"/></g>'
 content+=f'<g>{animation("rotate",[f"{f[6]} {hp[0]} {hp[1]}" for f in kf])}{head}</g>'
 content=f'<g transform="translate({ax} {ay})"><g>{animation("scale",[f"{f[3]} {f[4]}" for f in kf])}<g transform="translate({-ax} {-ay})">{content}</g></g></g>'
 content=f'<g transform="translate(80 104) scale({scale}) translate({-ax} {-ay})">{content}</g>'
 content=f'<g>{animation("rotate",[f"{f[5]} 80 104" for f in kf])}{content}</g>'
 content=f'<g>{animation("translate",[f"{f[1]} {f[2]}" for f in kf])}{content}</g>'
 fx=[]
 for p in m['particles']:
  motif=m['motif'];color=p['color'];sz=p['size']
  if motif in ['bubble','water','pearl','orbit']:mark=f'<circle r="{sz}" fill="none" stroke="{color}" stroke-width=".5"/><rect x="{-sz*.5}" y="{-sz*.5}" width=".6" height=".6" fill="{color}"/>'
  elif motif in ['crystal','stone']:mark=f'<path d="M0 {-sz*1.4}L{sz} 0 0 {sz*1.4} {-sz} 0Z" fill="{color}"/>'
  elif motif in ['leaf','petal']:mark=f'<path d="M{-sz} {sz}Q{-sz*1.3} {-sz*1.4} {sz} {-sz}Q{sz*1.4} {sz*1.3} {-sz} {sz}" fill="{color}"/>'
  elif motif in ['wind','silk','ribbon','aurora']:mark=f'<path d="M{-sz*2} {sz}Q{-sz} {-sz*1.5} 0 0T{sz*2} {-sz}" fill="none" stroke="{color}" stroke-width=".7"/>'
  elif motif=='bolt':mark=f'<path d="M0 {-sz*2}L{-sz} 0H0L{-sz*.4} {sz*2} {sz} 0H0Z" fill="{color}"/>'
  elif motif=='gear':mark=f'<circle r="{sz}" fill="none" stroke="{color}" stroke-width=".7"/><path d="M0 {-sz*1.4}V{sz*1.4}M{-sz*1.4} 0H{sz*1.4}" stroke="{color}" stroke-width=".5"/>'
  elif motif in ['star','flash','clue']:mark=f'<path d="M0 {-sz*1.5}L{sz*.4} {-sz*.4} {sz*1.5} 0 {sz*.4} {sz*.4} 0 {sz*1.5} {-sz*.4} {sz*.4} {-sz*1.5} 0 {-sz*.4} {-sz*.4}Z" fill="{color}"/>'
  else:mark=f'<rect x="{-sz*.5}" y="{-sz*.5}" width="{sz}" height="{sz}" fill="{color}"/>'
  positions=[]
  for age in [0,p['life']/2,p['life']]:positions.append(f'{round(p["x"]+p["vx"]*age,3)} {round(p["y"]+p["vy"]*age+.5*p["gravity"]*age*age,3)}')
  fx.append(f'<g opacity="0">{mark}<animate attributeName="opacity" begin="{p["delay"]}s" dur="{p["life"]}s" values="0;.8;0" fill="freeze"/><animateTransform attributeName="transform" type="translate" begin="{p["delay"]}s" dur="{p["life"]}s" values="{";".join(positions)}" keyTimes="0;.5;1" fill="freeze"/></g>')
 return f'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="520" viewBox="0 0 160 130" role="img"><title>{item["name"]} · {action}</title><ellipse cx="80" cy="105" rx="19" ry="3" fill="#566e7b" opacity=".15"/><g shape-rendering="crispEdges">{content}</g>{"".join(fx)}</svg>'

def build_skin(item):
 source=item['source'];data=source.read_bytes();pixels,vb,title=pixels_from_svg(source)
 pack,r,sp=item['pack'],item['rarity'],item['species'];skin_id=f'{pack}/{r}/{sp}';meta=item['meta']
 name=meta.get('name') or meta.get('concept') or meta.get('design') or title.split(' — ')[-1]
 name=name.replace(' — РЕДКИЙ','').replace(' — ЭПИЧЕСКИЙ','')
 item={**item,'id':skin_id,'name':name}
 folder=OUT/'packs'/pack/'skins'/r/sp;folder.mkdir(parents=True,exist_ok=True)
 if source.resolve()!=(folder/'skin.svg').resolve():(folder/'skin.svg').write_bytes(data)
 rig=rig_for(pixels,vb,item);motion=motion_for(item,rig)
 write_json(folder/'rig.json',rig);write_json(folder/'motion.json',motion)
 sounds={}
 for action in ['jump','land','pet']:
  sounds[action]=synth(skin_id,sp,action,pack,RARITIES.index(r),folder/'audio'/(action+'.wav'),character={**meta,'name':name})
  ad=folder/'animations';ad.mkdir(exist_ok=True);(ad/(action+'.svg')).write_text(svg_animation(item,rig,motion,action))
 record={'id':skin_id,'packId':pack,'authorId':item['author'],'rarity':r,'species':sp,'character':meta.get('character',ANIMALS[SPECIES.index(sp)]),
  'name':name,'role':meta.get('role') or meta.get('concept') or TITLES[pack],'design':meta.get('design',''),
  'skin':f'packs/{pack}/skins/{r}/{sp}/skin.svg','data':f'packs/{pack}/skins/{r}/{sp}/data.js',
  'source':item.get('originalSource') or {'collection':'Design by Lease' if item['author']=='lease' else 'Pets-Unique 2','file':str(source.relative_to(WORK)),'sha256':digest(data)},
  'audio':sounds,'motionSha256':digest(json.dumps(motion['actions'],sort_keys=True).encode()),'pixelCount':len(pixels)}
 for key in ['country','age','color_mode','costume','equipment','weapon','edition']:
  if key in meta:record[key]=meta[key]
 write_json(folder/'skin.json',record)
 save_js(folder/'data.js','AURA_SKINS',{skin_id:{'skin':record,'rig':rig,'motion':motion}})
 # Standalone per-skin view uses the same local player and its three WAV assets.
 relative='../../../../../'
 page=f'<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{name}</title><link rel="stylesheet" href="{relative}runtime/styles.css"><main class="single"><a href="{relative}index.html">← Все 20 паков</a><h1>{name}</h1><div id="single-stage"></div></main><script src="{relative}runtime/player.js"></script><script src="data.js"></script><script>AuraPlayer.mount(document.getElementById("single-stage"),window.AURA_SKINS[{json.dumps(skin_id)}],{json.dumps(relative)});</script></html>'
 (folder/'preview.html').write_text(page)
 return record,pixels,vb

def contact_sheet(pack,items):
 W,H=1680,1335;im=Image.new('RGB',(W,H),'#18232e');d=ImageDraw.Draw(im)
 d.text((28,22),TITLES[pack].upper(),font=font(30,True),fill='#f6eddd')
 author=next(x for x in AUTHORS if x['id']==items[0][0]['authorId'])['name']
 d.text((28,64),f'{author} · 32 скина · прыжок, приземление, поглаживание и звук у каждого',font=font(17),fill='#aebecb')
 for rec,pixels,vb in items:
  i=SPECIES.index(rec['species']);t=RARITIES.index(rec['rarity']);x=28+i*205;y=108+t*300
  d.rounded_rectangle((x,y,x+192,y+284),radius=9,fill='#2c3846')
  canvas=Image.new('RGBA',(vb[2],vb[3]));
  for (px,py),c in pixels.items():canvas.putpixel((px,py),tuple(int(c[k:k+2],16) for k in [1,3,5])+(255,))
  sz=176;tile=canvas.resize((sz,sz),Image.Resampling.NEAREST);im.paste(tile,(x+8,y+20),tile)
  text=rec['name'];fs=14
  while d.textlength(text,font=font(fs,True))>167 and fs>10:fs-=1
  if d.textlength(text,font=font(fs,True))>167:text=text[:27]+'…'
  d.text((x+12,y+202),text,font=font(fs,True),fill='#f6eddd')
  d.text((x+12,y+230),ANIMALS[i],font=font(13),fill='#c5d2dc')
  d.text((x+12,y+253),RARITY_LABELS[t],font=font(12),fill=['#91bcec','#d2a8ee','#efa594','#e8d69b'][t])
 im.save(OUT/'packs'/pack/'preview.png')

def main():
 started=time.time();source_items=inventory();assert len(source_items)==640
 counts=Counter(x['pack'] for x in source_items);assert len(counts)==20 and set(counts.values())=={32}
 print('Static-only inventory: 20 packs, 640 skins. Authors: Design by Lease, Agugis.',flush=True)
 result=[];by_pack=defaultdict(list)
 # Parallel numeric DSP is independent per skin; filesystem outputs are disjoint.
 with ThreadPoolExecutor(max_workers=4) as pool:
  for n,(record,pixels,vb) in enumerate(pool.map(build_skin,source_items),1):
   result.append(record);by_pack[record['packId']].append((record,pixels,vb))
   if n%32==0:print(f'{n}/640: {record["packId"]} built',flush=True)
 packs=[]
 for pack,items in by_pack.items():
  author=items[0][0]['authorId'];data={'id':pack,'name':TITLES[pack],'authorId':author,'skinCount':32,'skins':[x[0]['id'] for x in items],'preview':f'packs/{pack}/preview.png'}
  write_json(OUT/'packs'/pack/'pack.json',data);packs.append(data);contact_sheet(pack,items)
 catalog={'schemaVersion':1,'audioVersion':3,'title':'AURA · единая коллекция','packCount':20,'skinCount':640,'animationCount':1920,'audioCount':1920,
 'authors':AUTHORS,'rarities':[{'id':r,'name':RARITY_LABELS[t]} for t,r in enumerate(RARITIES)],'species':[{'id':sp,'name':ANIMALS[i]} for i,sp in enumerate(SPECIES)],'packs':packs,'skins':result}
 write_json(OUT/'catalog.json',catalog);(OUT/'catalog.js').write_text('window.AURA_CATALOG='+json.dumps(catalog,ensure_ascii=False,separators=(',',':'))+';\n')
 write_json(OUT/'provenance.json',{'authors':AUTHORS,'sourceCollections':['Design by Lease','Pets-Unique 2'],'excluded':['Agugis/glamour — по выбору пользователя сохранён только Гламур Design by Lease'],
 'newPack':'mechanical','legacyMediaUsed':False,'skinSources':[{'id':r['id'],**r['source']} for r in result]})
 print(f'All assets built in {time.time()-started:.1f}s. Run validate_collection.py before cleanup and release.',flush=True)

if __name__=='__main__':main()
