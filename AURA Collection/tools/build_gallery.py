"""Generate GitHub-friendly PNG portraits and a browsable gallery from native SVGs."""
from pathlib import Path
import json,re,html,xml.etree.ElementTree as ET
from PIL import Image,ImageDraw

ROOT=Path(__file__).resolve().parents[1]
DESCRIPTIONS={
'military':'Современный милитари: форма, снаряжение, оружие и собственные роли — от кадета до командира.',
'ww2':'Образы Второй мировой войны: национальная форма, снаряжение и вооружённые офицеры легендарной редкости.',
'bubbles':'Питомцы лагуны с пузырьками, пеной, перламутровыми деталями и водяными эффектами.',
'crystals':'Кристаллические питомцы разных цветов с индивидуальными гранями, наростами и звоном кристаллов.',
'elements':'Авторское фэнтези стихий: вода, огонь, воздух, лёд, камень, молнии, растения и звёзды.',
'glamour':'Гламур Design by Lease: вечерние наряды, шёлк, жемчуг, сцена и салонные аксессуары.',
'storybook':'Авторская мультсказка: выразительные силуэты, сказочные профессии и отдельные чёрно-белые образы.',
'racing':'Автогонщики с контрастными шлемами, экипировкой и собственными гоночными машинами у легендарных персонажей.',
'space_operation':'Космонавты разных стран: тренировочная форма, стартовые скафандры, подготовка к выходу и работа за бортом.',
'anime_animal_girls':'Миниатюрные женские персонажи в зверокостюмах: пиксельное аниме с ушками, хвостами и тематическими деталями.',
'default':'Профессии и костюмы: повар, пилот, детектив, участник космической экспедиции, механик, фотограф, музыкант и спасатель.',
'aurora':'Полярные световые образы: ленты сияния, дымчатые силуэты, облака, искры и световые хвосты.',
'cyberpunk':'Неоновый город: курьер, дрон, перехватчик, лаборатория, карьерный мех, сетевой архитектор, басовая станция и спасатель-киборг.',
'ocean':'Морские образы: парус, глубинный угорь, крылатка, раковина, батискаф, пиратский капитан, рифовый иглобрюх и серфер.',
'forest':'Лесные духи: папоротники, кора, осенние листья, грибы, мох, крылья мотылька, жёлуди и луговые травы.',
'formal-suits':'Классические костюмы, смокинги, фраки и вечерние жакеты с разными силуэтами и аксессуарами.',
'hackers':'Хакерские роли: радиосети, архитектура систем, красная команда, ретрокод, серверы, приватность и цифровая криминалистика.',
'ninja':'Ниндзя разных специализаций: лазутчики, воздушные разведчики, клинки, дым, стражи, акробаты и следопыты.',
'electric':'Электрические питомцы с молниями, плазмой, катушками, статическим зарядом и генераторами.',
'mechanical':'Механические питомцы с собственными корпусами, шарнирами, пружинами, часами, приводами и паровыми узлами.'}
COLORS={'rare':'#6faeea','epic':'#b88be6','mythic':'#ee967e','legendary':'#e9c768'}

def esc(s):return str(s).replace('|','\\|').replace('\n',' ').replace('[','\\[').replace(']','\\]')
def url(s):return str(s).replace(' ','%20')
def portrait(source,target,rarity):
 svg=ET.parse(source).getroot();vb=[int(float(x)) for x in svg.attrib['viewBox'].split()]
 sprite=Image.new('RGBA',(vb[2],vb[3]))
 for node in svg:
  if not node.tag.endswith('path'):continue
  color=node.attrib['fill'];rgba=tuple(int(color[k:k+2],16) for k in [1,3,5])+(255,)
  for x,y,w in re.findall(r'M(\d+) (\d+)h(\d+)v1H\d+z',node.attrib['d']):
   for xx in range(int(x),int(x)+int(w)):sprite.putpixel((xx,int(y)),rgba)
 canvas=Image.new('RGB',(256,256),'#18232e');draw=ImageDraw.Draw(canvas)
 draw.rounded_rectangle((3,3,252,252),radius=18,fill='#263442',outline=COLORS[rarity],width=3)
 sprite=sprite.resize((224,224),Image.Resampling.NEAREST);canvas.paste(sprite,(16,16),sprite)
 target.parent.mkdir(parents=True,exist_ok=True);canvas.save(target,optimize=True)

def gallery(c,prefix=''):
 authors={a['id']:a['name'] for a in c['authors']};skins={s['id']:s for s in c['skins']}
 species={s['id']:s['name'] for s in c['species']};rarities={r['id']:r['name'] for r in c['rarities']}
 out=['<a id="pack-index"></a>','','## Оглавление · 20 паков','']
 for i,p in enumerate(c['packs'],1):out.append(f"{i}. [{p['name']}](#pack-{p['id']}) · {authors[p['authorId']]} · 32 скина")
 out+=['',f"![Все 20 паков]({url(prefix+'preview-all-packs.png')})",'']
 for i,p in enumerate(c['packs'],1):
  pid=p['id'];rows=[skins[sid] for sid in p['skins']]
  out +=[f'<a id="pack-{pid}"></a>','',f"## {i:02d}. {p['name']}",'',f"**{authors[p['authorId']]} · 32 скина · 8 животных × 4 редкости.**",'',DESCRIPTIONS[pid],'',f"![{p['name']} — обзор всех 32 скинов]({url(prefix+p['preview'])})",'',f"[Описания всех персонажей и файлы пака]({url(prefix+'packs/'+pid+'/README.md')})",'', '<details>', '<summary>Показать всех 32 персонажей: изображения, имена и редкость</summary>','', '| Персонаж | '+' | '.join(rarities.values())+' |','|---|---|---|---|---|']
  for sp,label in species.items():
   cells=[label]
   for rarity in rarities:
    s=next(s for s in rows if s['species']==sp and s['rarity']==rarity)
    image=prefix+str(Path(s['skin']).with_name('portrait.png'))
    base=prefix+str(Path(s['skin']).parent)+'/'
    files=f"<br>Папка: <code>{html.escape(base)}</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code>"
    cells.append(f"[<img src=\"{url(image)}\" width=\"112\" height=\"112\" alt=\"{html.escape(s['name'],quote=True)}\">]({url(prefix+s['skin'])})<br>{esc(s['name'])}"+files)
   out.append('| '+' | '.join(cells)+' |')
  out+=['','</details>','','[↑ К оглавлению](#pack-index)','']
 return '\n'.join(out)

def main():
 c=json.loads((ROOT/'catalog.json').read_text());authors={a['id']:a['name'] for a in c['authors']};species={s['id']:s['name'] for s in c['species']};rarities={r['id']:r['name'] for r in c['rarities']};skins={s['id']:s for s in c['skins']}
 for s in c['skins']:portrait(ROOT/s['skin'],(ROOT/s['skin']).with_name('portrait.png'),s['rarity'])
 for p in c['packs']:
  pid=p['id'];out=[f"# {p['name']}",'',f"**Автор: {authors[p['authorId']]} · 32 скина · 96 анимаций · 96 звуков.**",'',DESCRIPTIONS[pid],'','[← Все 20 паков](../../GALLERY.md) · [Локальный проигрыватель](../../index.html)','','![Обзор пака](preview.png)','','У каждого скина есть прыжок, приземление и реакция на поглаживание без руки. Голос животного взят из фронтенда AURA; обработка и эффекты связаны с образом персонажа.','','| Изображение | Имя и животное | Редкость | Описание | Файлы |','|---|---|---|---|---|']
  for sid in p['skins']:
   s=skins[sid];base='skins/'+s['rarity']+'/'+s['species']+'/'
   desc=s.get('design') or s.get('role') or s['name']
   extra=[]
   for k,label in [('country','Страна'),('equipment','Снаряжение'),('weapon','Оружие')]:
    if s.get(k):extra.append(label+': '+str(s[k]))
   if extra:desc+=' '+'. '.join(extra)+'.'
   file_paths=f"<br>Папка: <code>AURA Collection/packs/{pid}/{base}</code><br>Звуки: <code>audio/jump.wav</code>, <code>audio/land.wav</code>, <code>audio/pet.wav</code><br>Анимации: <code>animations/jump.svg</code>, <code>animations/land.svg</code>, <code>animations/pet.svg</code>"
   out.append(f"| ![{esc(s['name'])}]({base}portrait.png){file_paths} | **{esc(s['name'])}**<br>{species[s['species']]} | {rarities[s['rarity']]} | {esc(desc)} | [SVG]({base}skin.svg) · [Данные]({base}skin.json) · [Движения]({base}motion.json) · [Прыжок]({base}audio/jump.wav) · [Приземление]({base}audio/land.wav) · [Погладить]({base}audio/pet.wav) |")
  (ROOT/'packs'/pid/'README.md').write_text('\n'.join(out).rstrip()+'\n')
 (ROOT/'GALLERY.md').write_text('# AURA Design · галерея всех персонажей\n\n**20 паков · 640 скинов · Design by Lease и Agugis.**\n\n'+gallery(c).rstrip()+'\n')
 print('Generated 640 PNG portraits, 20 pack READMEs and a 20-pack gallery.')
if __name__=='__main__':main()
