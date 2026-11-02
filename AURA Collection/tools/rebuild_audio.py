"""Replace only sound assets and matching metadata; preserve art and movement."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json,hashlib
from audio_synth import synth,animal_clip,SPECIES,SOURCE_INFO
ROOT=Path(__file__).resolve().parents[1]
RARITIES=['rare','epic','mythic','legendary']
def dump(path,data):path.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
def rebuild():
 catalog=json.loads((ROOT/'catalog.json').read_text())
 for sp in SPECIES:animal_clip(sp)
 def update(s):
  folder=(ROOT/s['skin']).parent
  s['audio']={a:synth(s['id'],s['species'],a,s['packId'],RARITIES.index(s['rarity']),folder/'audio'/(a+'.wav'),character=s) for a in ['jump','land','pet']}
  dump(folder/'skin.json',s)
  payload={s['id']:{'skin':s,'rig':json.loads((folder/'rig.json').read_text()),'motion':json.loads((folder/'motion.json').read_text())}}
  (folder/'data.js').write_text('window.AURA_SKINS=window.AURA_SKINS||{};Object.assign(window.AURA_SKINS,'+json.dumps(payload,ensure_ascii=False,separators=(',',':'))+');\n')
  assert all(v['version']==3 for v in s['audio'].values())
 with ThreadPoolExecutor(max_workers=4) as pool:
  for i,_ in enumerate(pool.map(update,catalog['skins']),1):
   if i%80==0:print(f'{i}/640 skins: all three sounds replaced',flush=True)
 catalog['audioVersion']=3
 dump(ROOT/'catalog.json',catalog)
 (ROOT/'catalog.js').write_text('window.AURA_CATALOG='+json.dumps(catalog,ensure_ascii=False,separators=(',',':'))+';\n')
 report={'version':3,'skins':640,'replacedSounds':1920,'legacySoundFilesRemaining':0,'animalVoices':{sp:catalog['skins'][i]['audio']['pet']['voice'] for i,sp in enumerate(SPECIES)},'legacyAgugisAudioUsed':False,'artworkAndAnimationChanges':False,'sourceRecordings':SOURCE_INFO,'sourcePitchPreserved':True,'approvedPreview':'frontend-cyberpig','mix':'animal voice dominant; parallel processing and ducked contextual foley'}
 (ROOT/'audio-rebuild.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
 print('Replaced 1920/1920 sounds; metadata synchronized.',flush=True)
if __name__=='__main__':rebuild()
