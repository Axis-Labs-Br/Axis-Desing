import concurrent.futures,hashlib,html,json,pathlib,re,time,urllib.request,urllib.parse,io
from PIL import Image
ROOT=pathlib.Path(__file__).resolve().parents[1];OUT=ROOT/'public/photos';MAN=OUT/'stock-catalog.json'
HEAD={'User-Agent':'AxisDesignLibrary/1.0 (https://github.com/Axis-Labs-Br/Axis-Desing; open source design editor)'}
TOPICS={'Natureza':'landscape photography','Montanhas':'mountain landscape','Praias':'beach coast landscape','Cidades':'city skyline','Arquitetura':'modern architecture building','Interiores':'interior room furniture','Comida':'food dish photography','Café':'coffee beverage','Plantas':'plant leaves botanical','Animais':'animal wildlife mammal','Transporte':'car vehicle automobile','Tecnologia':'computer technology electronics','Esporte':'sports stadium equipment','Viagens':'travel tourism destination','Flores':'flower photography','Espaço':'NASA space nebula','Negócios':'office workspace','Objetos':'everyday objects still life','Cultura':'museum art building','Texturas':'wood stone texture','Agricultura':'farm agriculture','Música':'musical instrument','Mar':'ocean sailing ship','Ciência':'laboratory scientific instrument'}
def get(url):
 for attempt in range(5):
  try:return urllib.request.urlopen(urllib.request.Request(url,headers=HEAD),timeout=45).read()
  except Exception:
   if attempt==4:raise
   time.sleep(2+attempt*3)
def clean(value):return html.unescape(re.sub('<[^>]+>','',value or '')).strip()[:700]
items=json.loads(MAN.read_text(encoding='utf8')) if MAN.exists() else [];seen={x['source'] for x in items}
for category,query in TOPICS.items():
 if len(items)>=600:break
 params={'action':'query','format':'json','generator':'search','gsrsearch':query+' filetype:bitmap','gsrnamespace':6,'gsrlimit':100,'prop':'imageinfo','iiprop':'url|extmetadata|mime','iiurlwidth':800}
 try:pages=json.loads(get('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(params))).get('query',{}).get('pages',{}).values()
 except Exception as e:print('query failed',category,type(e).__name__,flush=True);continue
 candidates=[]
 for page in pages:
  info=page.get('imageinfo',[{}])[0];meta=info.get('extmetadata',{});license=clean(meta.get('LicenseShortName',{}).get('value',''));src=info.get('descriptionurl','')
  if info.get('mime')!='image/jpeg' or src in seen or not re.match(r'^(CC BY(?:-SA)? [234]|CC0|Public domain)',license):continue
  candidates.append((info,meta,license,src,page.get('title','')))
 def download(c):
  info,meta,license,src,title=c
  name='stock-'+hashlib.sha256(src.encode()).hexdigest()[:18].translate(str.maketrans('0123456789','ghijklmnop'))
  path=OUT/(name+'.jpg')
  if not path.exists():
   data=get(info.get('thumburl',info['url']))
   if len(data)>5_000_000:return None
   image=Image.open(io.BytesIO(data));image.load()
   if min(image.size)<180:return None
   image.thumbnail((1000,1000));image.convert('RGB').save(path,'JPEG',quality=86,optimize=True)
  return {'id':name,'title':clean(title.removeprefix('File:').rsplit('.',1)[0])[:140], 'category':category,'author':clean(meta.get('Artist',{}).get('value','Wikimedia Commons')),'license':license,'licenseUrl':clean(meta.get('LicenseUrl',{}).get('value','')),'source':src,'original':info['url'],'keywords':category+' '+query}
 with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
  for candidate,result in zip(candidates[:600-len(items)],pool.map(lambda c:download(c),candidates[:600-len(items)])):
   if result and result['source'] not in seen and len(items)<600:items.append(result);seen.add(result['source'])
 MAN.write_text(json.dumps(items,ensure_ascii=False,indent=2),encoding='utf8');print(category,len(items),flush=True)
print('total',len(items),flush=True)

(ROOT/'src/data/stock-photos.json').write_text(json.dumps(items,ensure_ascii=False,indent=2),encoding='utf8')
