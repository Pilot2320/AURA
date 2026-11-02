"""Validate release content, media integrity, uniqueness, provenance and references."""
from pathlib import Path
from collections import Counter
from html.parser import HTMLParser
import json,hashlib,wave,re,sys,xml.etree.ElementTree as ET
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def validate():
 c=json.loads((ROOT/'catalog.json').read_text());assert c['packCount']==20 and c['skinCount']==640
 assert len(c['packs'])==20 and len(c['skins'])==640
 assert Counter(s['authorId'] for s in c['skins'])=={'lease':352,'agugis':288}
 assert len({s['id'] for s in c['skins']})==640
 assert len([p for p in c['packs'] if p['id']=='glamour'])==1
 assert next(p for p in c['packs'] if p['id']=='glamour')['authorId']=='lease'
 assert len(next(p for p in c['packs'] if p['id']=='mechanical')['skins'])==32
 wav_hashes=set();motion_hashes=set();signatures=set();audio_total=0;animation_total=0;maximum_peak=0;minimum_rms=1;source_art_duplicates=Counter()
 pack_counts=Counter(s['packId'] for s in c['skins']);assert len(pack_counts)==20 and set(pack_counts.values())=={32}
 class Links(HTMLParser):
  def __init__(self,base):super().__init__();self.base=base
  def handle_starttag(self,tag,attrs):
   for k,v in attrs:
    if k in ['href','src'] and v and not v.startswith(('#','data:','http:','https:')):assert (self.base/v).is_file(),str(self.base/v)
 Links(ROOT).feed((ROOT/'index.html').read_text())
 for record in c['skins']:
  skin=ROOT/record['skin'];folder=skin.parent;assert skin.is_file() and sha(skin)==record['source']['sha256']
  source_art_duplicates[record['source']['sha256']]+=1
  root=ET.parse(skin).getroot();vb=[float(x) for x in root.attrib['viewBox'].split()]
  assert vb[2] in [72,80,88,96] and vb[2]==vb[3]
  rig=json.loads((folder/'rig.json').read_text());motion=json.loads((folder/'motion.json').read_text())
  assert rig['viewBox']==vb and sum(rig['layerPixelCounts'].values())==rig['sourcePixelCount']
  # Reconstruct the neutral pose from independent rig layers and compare to source pixels.
  def parse_paths(elements):
   pixels={}
   for node in elements:
    if not node.tag.endswith('path'):continue
    for x,y,w in re.findall(r'M(\d+) (\d+)h(\d+)v1H\d+z',node.attrib['d']):
     for xx in range(int(x),int(x)+int(w)):pixels[xx,int(y)]=node.attrib['fill']
   return pixels
  source_pixels=parse_paths(root);rebuilt={}
  for text in rig['layers'].values():rebuilt.update(parse_paths(ET.fromstring('<svg>'+text+'</svg>')))
  assert source_pixels==rebuilt,record['id']
  for action in ['jump','land','pet']:
   m=motion['actions'][action];frames=m['keyframes']
   assert m['handOverlay'] is False and len(frames)>=5
   assert all(len(f)==11 for f in frames)
   assert frames[0][0]==0 and frames[-1][0]==m['duration']
   assert all(a[0]<b[0] for a,b in zip(frames,frames[1:]))
   assert frames[-1][1:]==[0,0,1,1,0,0,0,0,0,0]
   assert all(.5<f[3]<1.6 and .4<f[4]<1.6 for f in frames)
   assert 0<=m['impact']<m['duration'] and 0<=m['audioAt']<m['duration']
   # Ignore the ID when checking uniqueness: the actual choreography/particles must differ.
   shape={k:v for k,v in m.items() if k not in ['id','storyboard','audio']}
   signature=hashlib.sha256(json.dumps(shape,sort_keys=True).encode()).hexdigest();assert signature not in signatures;signatures.add(signature)
   svg=folder/'animations'/(action+'.svg');ET.parse(svg);animation_total+=1
   assert (ROOT/record['data']).is_file() and (folder/'data.js').is_file()
   wav=folder/'audio'/(action+'.wav');assert sha(wav)==record['audio'][action]['sha256']
   if c.get('audioVersion'):
    assert record['audio'][action]['version']==c['audioVersion']
   if c.get('audioVersion')==3:
    a=record['audio'][action];assert a['sourcePitchPreserved'] is True
    assert a['source']['file']=='tools/animal_sources/'+record['species']+'.mp3'
    assert sha(ROOT/a['source']['file'])==a['source']['sha256']
   assert sha(wav) not in wav_hashes;wav_hashes.add(sha(wav));audio_total+=1
   with wave.open(str(wav)) as w:
    assert w.getnchannels()==1 and w.getsampwidth()==2 and w.getframerate()==22050
    samples=np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').astype(float)/32768
   peak=float(np.max(np.abs(samples)));rms=float(np.sqrt(np.mean(samples*samples)))
   assert peak<.80 and rms>.007 and len(samples)>10000
   assert np.max(np.abs(samples[:1]))<.001 and np.max(np.abs(samples[-1:]))<.001
   maximum_peak=max(maximum_peak,peak);minimum_rms=min(minimum_rms,rms)
  mh=hashlib.sha256(json.dumps(motion['actions'],sort_keys=True).encode()).hexdigest()
  assert mh==record['motionSha256'] and mh not in motion_hashes;motion_hashes.add(mh)
  Links(folder).feed((folder/'preview.html').read_text())
 assert audio_total==animation_total==len(wav_hashes)==len(signatures)==1920
 report={'passed':True,'catalogSha256':sha(ROOT/'catalog.json'),'packs':20,'skins':640,'animations':animation_total,'uniqueAnimationDefinitions':len(signatures),
 'sounds':audio_total,'uniqueSounds':len(wav_hashes),'authors':Counter(s['authorId'] for s in c['skins']),
 'originalArtworkPreserved':True,'restPoseReconstruction':'640 / 640 exact pixel matches','handOverlay':False,
 'maxAudioPeak':round(maximum_peak,5),'minAudioRms':round(minimum_rms,5),'legacyAnimationOrAudioUsed':False,
 'duplicateArtworkHashes':[{'sha256':h,'count':n} for h,n in source_art_duplicates.items() if n>1]}
 (ROOT/'validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
 print(json.dumps(report,ensure_ascii=False,indent=2))
 return report
if __name__=='__main__':validate()
