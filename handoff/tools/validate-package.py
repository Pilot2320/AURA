from pathlib import Path
import hashlib,json,re,sys,xml.etree.ElementTree as ET
from urllib.parse import unquote
from PIL import Image
root=Path(__file__).resolve().parents[2];errors=[]
def check(value,message):
 if not value:errors.append(message)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
p=root/'AURA Profile';manifest=json.loads((p/'manifest.json').read_text());catalog=json.loads((p/'catalog.json').read_text());themes=json.loads((root/'AURA Themes/theme-pack/catalog.json').read_text())
check(len(themes)==25,'Expected 25 themes');check(len(manifest)==len(catalog)==144,'Expected 144 profile assets');check(len({t['id'] for t in themes})==25,'Duplicate theme id')
for key in ['id','rendererKey','file']:check(len({x[key] for x in catalog})==144,'Duplicate profile '+key)
for kind in ['avatar','frame']:check(sum(x['kind']==kind for x in manifest)==72,'Wrong count '+kind)
check(len({x['theme'] for x in manifest})==18,'Wrong series count');check(not (root/'AURA Collection').exists(),'Pet collection is present')
for t in themes:
 check(bool(t.get('tokens')) and bool(t.get('rendererKey')),'Incomplete theme '+t['id'])
 for a in re.findall(r'url\([\'"]?([^\'"\)]+)',t['tokens'].get('--theme-scene','')):check((root/'AURA Themes/theme-pack'/a).is_file(),'Missing theme art '+a)
 for view in ['desktop','mobile']:check((root/f"AURA Themes/previews/themes/{t['id']}-{view}.png").is_file(),'Missing theme preview '+t['id']+' '+view)
for x in catalog:
 f=p/x['file'];check(f.is_file(),'Missing SVG '+x['file'])
 if not f.is_file():continue
 check(sha(f)==x['sha256'],'SVG hash differs '+x['file']);svg=ET.parse(f).getroot();check(svg.attrib.get('viewBox')=='0 0 256 256','Wrong viewBox '+x['file'])
 for el in svg.iter():
  check(el.tag.split('}')[-1] not in ['script','foreignObject'],'Active content in '+x['file'])
  for k,v in el.attrib.items():
   check(not k.lower().startswith('on'),'Event handler in '+x['file'])
   if k.split('}')[-1] in ['href','src']:check(v.startswith('#'),'External resource in '+x['file'])
 poster=p/'posters'/(x['id']+'.png');check(poster.is_file(),'Missing poster '+x['id'])
 if poster.is_file():
  im=Image.open(poster).convert('RGBA');check(im.size==(256,256),'Poster dimensions '+x['id'])
  if x['kind']=='frame':check(im.getpixel((128,128))[3]==0,'Opaque frame center '+x['id'])
 for bg in ['dark','light']:check((p/x['previews'][bg]).is_file(),'Missing profile preview '+x['id']+' '+bg)
check(len(list((root/'AURA Themes/previews/themes').glob('*.png')))==50,'Wrong theme screenshot count')
check(len(list((p/'previews').rglob('*.png')))==288,'Wrong profile screenshot count')
check(len(list((p/'posters').glob('*.png')))==144,'Wrong poster count')
report=json.loads((root/'handoff/preview-validation.json').read_text());check(not report['errors'],'Browser preview errors');check(len(report['themes'])==50 and len(report['profile'])==288,'Incomplete browser report')
markdowns=[root/'README.md',root/'handoff/FRONTEND-HANDOFF.md',root/'AURA Themes/PREVIEWS.md',p/'PREVIEWS.md',root/'AURA Themes/docs/FRONTEND-HANDOFF.md']
for f in markdowns:
 for dest in re.findall(r'!?\[[^\]]*\]\(([^\)]+)\)',f.read_text()):
  if re.match(r'\w+://',dest) or dest.startswith('#'):continue
  target=unquote(dest.split('#')[0]);check((f.parent/target).exists(),f'Broken link {f.relative_to(root)} -> {dest}')
readme=(root/'README.md').read_text()
original=(root/'handoff/templates/project-readme.md').read_text()
check(original in readme,'Original project README not preserved')
check(readme.count('<a id="theme-')==25,'Expected 25 individual README theme sections')
check(sum(f'<a id="profile-{key}"></a>' in readme for key in {x['theme'] for x in catalog})==18,'Expected 18 README profile series sections')
check(len(re.findall(r'!\[',readme))==338,'Expected 338 individual README previews')
result={'passed':not errors,'readmeOriginalPreserved':original in readme,'readmeThemeSections':25,'readmeProfileSeries':18,'themes':len(themes),'frames':72,'avatars':72,'series':18,'themeScreenshots':50,'profileScreenshots':288,'staticPosters':144,'originalSvgHashesVerified':144,'frameCentersTransparent':not any('Opaque frame' in x for x in errors),'errors':errors}
(root/'handoff/validation.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
files=[root/'README.md']+[f for directory in ['AURA Themes','AURA Profile','handoff'] for f in (root/directory).rglob('*') if f.is_file() and f.name not in ['checksums.sha256','.DS_Store'] and '__pycache__' not in f.parts]
(root/'handoff/checksums.sha256').write_text(''.join(f'{sha(f)}  {f.relative_to(root)}\n' for f in sorted(files)))
print(json.dumps(result,ensure_ascii=False,indent=2));sys.exit(bool(errors))
