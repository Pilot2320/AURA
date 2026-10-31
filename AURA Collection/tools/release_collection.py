"""User-authorized removal of old Agugis animation/audio, then package the verified library."""
from pathlib import Path
from collections import Counter
import json,hashlib,shutil,zipfile,sys
from PIL import Image,ImageDraw
from pixel_art import font
from build_collection import pixels_from_svg,TITLES

ROOT=Path(__file__).resolve().parents[1];WORK=ROOT.parent;AGUGIS=WORK/'Pets-Unique 2'
def overview(catalog):
 im=Image.new('RGB',(1600,1250),'#18232e');d=ImageDraw.Draw(im)
 d.text((30,24),'AURA / DESIGN BY LEASE × AGUGIS',font=font(31,True),fill='#f3eddf')
 d.text((30,72),'20 паков · 640 скинов · 1 920 анимаций · 1 920 звуков',font=font(21),fill='#b9ccd5')
 authors={a['id']:a['name'] for a in catalog['authors']}
 for n,p in enumerate(catalog['packs']):
  x=30+(n%5)*314;y=128+(n//5)*273;d.rounded_rectangle((x,y,x+296,y+252),radius=12,fill='#293747')
  for j,sp in enumerate(['bunny','fox','kitten']):
   rec=next(r for r in catalog['skins'] if r['packId']==p['id'] and r['species']==sp and r['rarity']=='legendary')
   pix,vb,title=pixels_from_svg(ROOT/rec['skin']);tile=Image.new('RGBA',(vb[2],vb[3]))
   for (xx,yy),color in pix.items():tile.putpixel((xx,yy),tuple(int(color[k:k+2],16) for k in [1,3,5])+(255,))
   tile=tile.resize((102,102),Image.Resampling.NEAREST);im.paste(tile,(x-5+j*96,y+22),tile)
  fs=20
  while d.textlength(p['name'],font=font(fs,True))>268:fs-=1
  d.text((x+14,y+150),p['name'],font=font(fs,True),fill='#f3eddf')
  d.text((x+14,y+183),authors[p['authorId']],font=font(14),fill='#a6d2d1')
  d.text((x+14,y+211),'32 скина · 96 анимаций · 96 звуков',font=font(12),fill='#bdc8d4')
 im.save(ROOT/'preview-all-packs.png')

def main():
 validation=json.loads((ROOT/'validation.json').read_text());assert validation['passed'] and validation['skins']==640
 assert validation['catalogSha256']==hashlib.sha256((ROOT/'catalog.json').read_bytes()).hexdigest(),'Validate the latest build first.'
 c=json.loads((ROOT/'catalog.json').read_text());assert len(c['skins'])==640
 report={'userRequested':True,'author':'Agugis','oldMediaUsedForNewAssets':False,'removed':[],'sanitizedArchives':[]}
 # Reconfirm the actual source SVGs before deleting media-only directories.
 for rec in c['skins']:
  if rec['authorId']!='agugis':continue
  src=WORK/rec['source']['file'];assert src.exists()
  assert hashlib.sha256(src.read_bytes()).hexdigest()==rec['source']['sha256']
 for name in ['animations','sounds','Pets-Sounds.zip']:
  p=AGUGIS/name
  if not p.exists():continue
  files=[q for q in p.rglob('*') if q.is_file()] if p.is_dir() else [p]
  report['removed'].append({'path':str(p.relative_to(WORK)),'fileCount':len(files),'bytes':sum(q.stat().st_size for q in files)})
  if p.is_dir():shutil.rmtree(p)
  else:p.unlink()
 # Remove stale copies of the same media inside the import archive, preserving static artwork.
 archive=WORK/'Pets-Unique 2 2.zip'
 if archive.exists():
  temp=archive.with_suffix('.clean.zip');removed=0;kept=0
  with zipfile.ZipFile(archive) as src,zipfile.ZipFile(temp,'w',zipfile.ZIP_DEFLATED) as dst:
   for info in src.infolist():
    parts=Path(info.filename).parts
    excluded=any(p in ['animations','sounds','Pets-Sounds.zip','__MACOSX'] for p in parts)
    if excluded:removed+=1;continue
    dst.writestr(info,src.read(info.filename));kept+=1
  with zipfile.ZipFile(temp) as z:
   assert z.testzip() is None
   static=[n for n in z.namelist() if n.endswith('.svg') and any('/'+r+'/' in n for r in ['rare','epic','mythic','legendary'])]
   assert len(static)==288
  temp.replace(archive);report['sanitizedArchives'].append({'path':archive.name,'removedEntries':removed,'keptEntries':kept,'staticSkinsPreserved':288})
 (ROOT/'legacy-cleanup.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
 overview(c)
 for p in ROOT.rglob('__pycache__'):shutil.rmtree(p)
 target=WORK/'AURA Collection — 20 packs.zip'
 with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for f in sorted(ROOT.rglob('*')):
   if f.is_file():z.write(f,'AURA Collection/'+str(f.relative_to(ROOT)))
 with zipfile.ZipFile(target) as z:assert z.testzip() is None
 print(json.dumps({'cleanup':report,'release':str(target),'archiveBytes':target.stat().st_size},ensure_ascii=False,indent=2))
if __name__=='__main__':main()
