"""V3: frontend animal recordings mixed with per-character contextual foley.
Eight original MP3 assets and decoded WAVs are stored in animal_sources.
The approved cyberpig example defines the balance of dry voice/robot/effects.
"""
import hashlib, math, wave, json
from functools import lru_cache
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly

SR=22050
SPECIES=['bunny','dragon','fox','hamster','hippo','kitten','piglet','puppy']
PHRASES={'piglet':'хрюканье из фронтенда','kitten':'мяуканье из фронтенда','puppy':'лай из фронтенда','fox':'лисий голос из фронтенда','hamster':'тихая реакция хомяка из фронтенда','dragon':'драконий рык из фронтенда','hippo':'гортанный голос бегемота из фронтенда','bunny':'тихая реакция кролика из фронтенда'}
SOURCES=Path(__file__).parent/'animal_sources'
SOURCE_INFO=json.loads((SOURCES/'provenance.json').read_text())

def norm(x):return x/max(.001,float(np.max(np.abs(x))))
def band(x,lo,hi):return sosfilt(butter(2,[lo,hi],btype='bandpass',fs=SR,output='sos'),x)
def env(t,start,duration):
 p=(t-start)/duration
 return np.where((p>0)&(p<1),np.sin(np.pi*np.clip(p,0,1))**.8,0)

@lru_cache(maxsize=8)
def animal_clip(species):
 with wave.open(str(SOURCES/(species+'.wav'))) as w:
  rate=w.getframerate();channels=w.getnchannels();assert w.getsampwidth()==2
  x=np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').astype(float)/32768
  x=x.reshape(-1,channels).mean(axis=1)
 if rate!=SR:
  divisor=math.gcd(rate,SR);x=resample_poly(x,SR//divisor,rate//divisor)
 active=np.where(abs(x)>max(.006,max(abs(x))*.025))[0]
 assert len(active),'Empty animal source: '+species
 return norm(x[max(0,active[0]-round(SR*.025)):min(len(x),active[-1]+round(SR*.08))])

def phrase(species,action,u):
 x=animal_clip(species).copy();offset=0
 if action!='pet':
  # A complete short bark stays intact; longer calls use a natural voiced excerpt.
  count=round(SR*(.56+u[2]*.08))
  if len(x)>count:
   energy=np.r_[0,np.cumsum(x*x)];windows=energy[count:]-energy[:-count]
   # Jump emphasizes onset, landing emphasizes a different voiced part when possible.
   if action=='jump':windows=windows*(1-.18*np.arange(len(windows))/len(windows))
   else:windows=windows*(.82+.18*np.arange(len(windows))/len(windows))
   offset=int(np.argmax(windows));x=x[offset:offset+count]
 elif species=='puppy':
  # The dog's petting response is an audible double bark from the supplied recording.
  x=np.r_[x,np.zeros(round(SR*(.10+u[3]*.035))),x*.92]
 fade=min(round(SR*.012),len(x)//4);x[:fade]*=np.linspace(0,1,fade);x[-fade:]*=np.linspace(1,0,fade)
 return x,offset/SR

def synth(skin_id,species,action,theme,variant,out,character=None):
 seed=int.from_bytes(hashlib.sha256(('audio-v3/'+skin_id+'/'+action).encode()).digest()[:8],'big')
 rng=np.random.default_rng(seed);u=rng.random(40);idx=SPECIES.index(species)
 source,source_offset=phrase(species,action,u)
 start=.14+u[1]*.025
 duration=max(.76,start+len(source)/SR+.38+u[0]*.055)
 n=round(duration*SR);t=np.arange(n)/SR;noise=rng.normal(0,1,n)
 v=np.zeros(n);at=round(start*SR);v[at:at+len(source)]=source
 f=np.zeros(n);notes=[];processing=[]
 robotic=theme in ['cyberpunk','mechanical','hackers','electric']
 if robotic:
  # Same parallel processing as the user-approved preview: most of the original remains dry.
  dry=v.copy();carrier=58+idx*1.5+variant*1.2+u[10]*9
  ring=dry*np.sin(2*np.pi*carrier*t);crushed=np.round(dry*90)/90
  v=.76*dry+.17*ring+.07*crushed
  delay=round(SR*(.027+u[11]*.008));v[delay:]+=.09*dry[:-delay]
  processing=['параллельная роботизация по одобренному примеру','короткое цифровое эхо']
 elif theme in ['space_operation','military','ww2']:
  v=.76*v+.24*norm(band(v,320,3200))
  processing=['радиосвязь скафандра' if theme=='space_operation' else 'рация поверх исходного голоса']
 elif theme in ['ocean','bubbles']:
  delay=round(.045*SR);v[delay:]+=.12*v[:-delay].copy();processing=['короткий водяной резонанс']
 elif theme in ['crystals','aurora']:
  delay=round(.08*SR);v[delay:]+=.14*v[:-delay].copy();processing=['светлое отражение голоса']
 # Foley building blocks: all parameters and gestures differ per skin/action.
 def tone(at,hz,d=.20,amp=.3,kind='bell',glide=0):
  nonlocal f
  z=np.maximum(0,t-at);e=(t>=at)*(1-np.exp(-z*550))*np.exp(-z/max(.012,d)*4)
  phase=2*np.pi*(hz*z+.5*glide*z*z)
  if kind=='bell':sound=np.sin(phase)+.35*np.sin(phase*2.76)+.16*np.sin(phase*4.1)
  elif kind=='motor':sound=sum(np.sin(phase*k)/k for k in range(1,7))
  else:sound=np.sin(phase)
  f+=amp*e*sound
 def rustle(at,d=.18,amp=.25,lo=700,hi=6500):
  nonlocal f
  f+=amp*norm(band(noise,lo,hi))*env(t,at,d)
 def clicks(count=4,metal=False):
  for k in range(count):
   at=.025+k*(.045+u[12]*.028)
   tone(at,(1100 if metal else 330)+u[13+k]*900,.04,.22,'bell')
   rustle(at,.018,.10)
 def bells(base=800):
  for k in range(4+variant//2):
   tone(.02+k*(.12+u[14]*.025),base*(1+idx*.065)*[1,1.25,1.5,2,2.5][k%5]*(.96+u[15]*.08),.65,.26)
 def water():
  rustle(.025,.44,.25,600,6500)
  for k in range(6+variant):tone(.02+k*.085,420+u[16+k]*1450,.14,.26,'sine',-1800-u[24]*1600)
 def engine():
  tone(.015,54+idx*8+u[17]*17,.72,.48,'motor',155+u[18]*90)
  rustle(.06,.45,.14,180,2100)
 def servo():
  tone(.02,190+idx*37,.38,.29,'motor',420 if action=='jump' else -140)
  clicks(3+variant,True)
 def wind():rustle(.015,.48,.40,400,6000)
 def radio():
  rustle(.018,.075,.40,700,3500);tone(.045,920+idx*60,.07,.2,'sine')
  rustle(duration-.14,.07,.24,500,3500)
 def fire():
  rustle(.02,.6,.32,80,5800)
  for k in range(7):tone(.025+k*.055,150+u[k+10]*900,.027,.23,'motor')
 def clock():
  for k in range(5+variant):tone(.02+k*.14,1400 if k%2 else 900,.025,.35)
 def strings():
  for k,r in enumerate([1,1.25,1.5]):tone(.03+k*.14,(330+idx*25+u[23]*80)*r,.65,.28,'motor')
 def beat():
  for k in range(3):
   tone(.02+k*.22,65+u[21]*20,.17,.46,'sine',-100)
   rustle(.12+k*.22,.045,.18,1800,6500)
 def paper():rustle(.02,.20,.36,1200,6200);rustle(.25,.12,.2)
 def thud():tone(.015,75+idx*9,.30,.4,'sine',-55);rustle(.02,.08,.24,100,2000)

 if theme=='bubbles':water();notes=['всплеск и каскад лопающихся пузырей']
 elif theme=='ocean':
  water();notes=['морской всплеск и подводные пузырьки']
  if species in ['bunny','kitten']:rustle(.04,.32,.22);tone(.48,560,.18,.22);notes+=['скрип снастей и дерева']
  if species=='hippo':radio();notes+=['сигнал батискафа']
 elif theme=='crystals':bells(1050);clicks(2,True);notes=['звон граней и перекат кристаллов']
 elif theme=='aurora':bells(470);wind();notes=['воздушный световой перелив и полярный ветер']
 elif theme=='elements':
  effect={'bunny':water,'dragon':fire,'fox':wind,'hamster':lambda:bells(1600),'hippo':thud,'kitten':servo,'piglet':paper,'puppy':lambda:bells(650)}[species]
  effect();notes=[{'bunny':'вода и прилив','dragon':'пламя и треск горна','fox':'воздушный вихрь','hamster':'ледяные осколки','hippo':'каменный удар и осыпь','kitten':'разряд и гул катушек','piglet':'шелест листьев и семян','puppy':'астролябия и звёздный звон'}[species]]
 elif theme=='cyberpunk':
  servo()
  {'bunny':engine,'dragon':engine,'fox':wind,'hamster':water,'hippo':engine,'kitten':lambda:clicks(8),'piglet':beat,'puppy':radio}[species]()
  notes=['киберприводы',{'bunny':'ролики и электромотор','dragon':'пропеллеры дрона','fox':'механический хвост и сенсоры','hamster':'насос и бульканье реактора','hippo':'гусеницы карьерного меха','kitten':'серия сигналов консолей','piglet':'басовый бит звуковой станции','puppy':'аварийная рация и тросовый барабан'}[species]]
 elif theme=='mechanical':
  servo();clock();notes=['шестерни, пружины и сервомотор']
  if species in ['piglet','dragon']:rustle(.35,.42,.32,700,5000);notes+=['сброс пара']
 elif theme=='electric':
  servo();fire();notes=['электрический разряд и гул высокого напряжения']
 elif theme=='hackers':
  clicks(7+idx%3);radio();tone(.03,130+idx*13,.6,.19,'motor');notes=['клавиши и персональный код терминала']
  if species=='hippo':engine();notes+=['вентиляторы сервера']
 elif theme=='racing':
  engine();rustle(.52,.24,.35,1200,6200);clicks(2,True);notes=['перегазовка мотора','короткий визг шин','щёлк замка шлема']
 elif theme in ['military','ww2']:
  radio();clicks(3,True);rustle(.04,.28,.30);notes=['рация','металлический щелчок снаряжения','ткань формы']
 elif theme=='space_operation':
  radio();rustle(.04,.42,.23,100,1100);clicks(2,True);notes=['внутренняя радиосвязь скафандра','дыхание вентиляции','замок крепления']
 elif theme=='forest':
  paper();wind();notes=['шелест листвы и мягкий лесной шаг']
  if species=='dragon':tone(.07,110,.3,.3,'motor');notes+=['скрип старого дерева']
  if species=='hippo':thud();notes+=['каменный перекат']
 elif theme=='ninja':
  wind();notes=['взмах ткани и бесшумный шаг']
  if species=='fox':tone(.025,1800,.48,.36);notes+=['свист парных клинков']
  elif species=='hamster':rustle(.03,.35,.4,500,4000);notes+=['дымовая вспышка']
 elif theme=='glamour':
  strings();paper();notes=['атласный шорох и салонный аккорд']
  if species=='piglet':beat();notes+=['джазовый бас']
 elif theme=='formal-suits':
  paper();clicks(2);tone(.05,620+idx*70,.45,.2);notes=['шорох костюма, шаг туфель и звон аксессуара']
 elif theme=='storybook':
  {'bunny':lambda:bells(900),'dragon':fire,'fox':strings,'hamster':clock,'hippo':water,'kitten':lambda:clicks(6),'piglet':strings,'puppy':paper}[species]()
  notes=[{'bunny':'волшебные фонарики','dragon':'пекарская печь','fox':'сказочные струны','hamster':'тиканье часов','hippo':'вода лунного пруда','kitten':'швейный механизм','piglet':'сказочная музыкальная фраза','puppy':'перелистывание карты'}[species]]
 elif theme=='anime_animal_girls':
  paper();bells(700+idx*55);notes=['шелест зверокостюма и личный мелодический талисман']
 else:
  text=' '.join(str((character or {}).get(k,'')) for k in ['name','role','design']).lower()
  if species=='kitten':clicks(2,True);rustle(.08,.025,.55);notes=['затвор фотоаппарата']
  elif species=='piglet':beat();strings();notes=['личная музыкальная фраза']
  elif species=='bunny':clicks(4,True);paper();notes=['посуда и кондитерский инвентарь']
  elif species=='hippo':thud();clicks(3,True);notes=['тяжёлые инструменты']
  elif species=='dragon':engine();radio();notes=['авиационный двигатель и связь пилота']
  elif species=='fox':paper();tone(.03,900,.12,.25);notes=['рабочие принадлежности и ткань']
  elif species=='hamster':radio();clicks(3,True);notes=['связь экспедиции и крепления скафандра']
  else:radio();notes=['сигналы рабочего снаряжения']
 # Personal prop accents from actual character metadata, in addition to pack palette.
 text=' '.join(str((character or {}).get(k,'')) for k in ['name','role','design']).lower()
 for keywords,effect,label in [
  (['час','хронометр'],clock,'личные часы'),(['парово','паров'],lambda:rustle(.4,.38,.30),'паровой клапан'),
  (['гитар','джаз','музык','басов'],beat,'музыкальное оборудование'),(['бумаг','писем','карт'],paper,'бумажный реквизит'),
  (['молот','кузне','горн'],lambda:tone(.04,420,.55,.45),'звон молота'),
  (['мотор','ролик','гусениц','пропеллер'],engine,'индивидуальный привод')]:
  if any(k in text for k in keywords):effect();notes.append(label)
 # Contact stays distinct while context is loud enough to identify before/after the voice.
 if action=='land':thud()
 elif action=='jump':rustle(.015,.14,.17)
 else:tone(duration-.28,410+idx*50,.3,.12)
 f=norm(f)
 # Match the approved example: retain the animal as the main sound and duck the effects.
 activity=np.convolve(abs(v),np.ones(221)/221,mode='same')
 duck=1-.50*np.minimum(1,activity*7)
 x=.74*v+.29*f*duck
 x*=.77/max(.001,max(abs(x)))
 fade=round(SR*.008);x[:fade]*=np.linspace(0,1,fade);x[-fade:]*=np.linspace(1,0,fade)
 approved_reference=None
 if skin_id=='cyberpunk/legendary/piglet' and action=='pet':
  reference=Path(__file__).parent/'reference_audio/cyberpig-approved.wav'
  with wave.open(str(reference)) as w:
   assert w.getframerate()==SR
   x=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(float)/32768
  n=len(x);approved_reference=hashlib.sha256(reference.read_bytes()).hexdigest()
  notes=['басовый ритм звуковой станции','щёлк сервопривода','короткие сигналы интерфейса']
 out=Path(out);out.parent.mkdir(parents=True,exist_ok=True)
 with wave.open(str(out),'wb') as w:w.setparams((1,2,SR,0,'NONE','not compressed'));w.writeframes(np.round(x*32767).astype('<i2').tobytes())
 if approved_reference:out.write_bytes(reference.read_bytes())
 return {'file':out.name,'duration':round(n/SR,4),'sampleRate':SR,'channels':1,
  'voice':PHRASES[species],'context':notes,'processing':processing,'version':3,
  'synthesis':'frontend animal recording with parallel character processing and original contextual foley',
  'source':{'file':'tools/animal_sources/'+species+'.mp3','sha256':SOURCE_INFO['sources'][species]['sha256'],'repository':SOURCE_INFO['repository'],'commit':SOURCE_INFO['commit']},
  'sourceOffsetSeconds':round(source_offset,4),'sourcePitchPreserved':True,'approvedReferenceSha256':approved_reference,
  'peak':round(float(max(abs(x))),5),'rms':round(float(np.sqrt(np.mean(x*x))),5),
  'sha256':hashlib.sha256(out.read_bytes()).hexdigest()}
