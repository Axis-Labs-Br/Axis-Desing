"""Import complete illustrations, preserving original author credits."""
import concurrent.futures, html, json, pathlib, re, urllib.parse, urllib.request, xml.etree.ElementTree as ET
ROOT=pathlib.Path(__file__).resolve().parents[1]
DEST=ROOT/'public/elements/illustrations'
DEST.mkdir(parents=True,exist_ok=True)
paths=json.loads((ROOT/'.firecrawl/illustrations-tree.json').read_text())
unique={}
for p in paths:
    name=p.split('/')[-1]
    if any(s in name.lower() for s in ['logo','facebook','twitter','google','apple-watch','instagram','dribbble','github']): continue
    unique.setdefault(name,p)
jobs=[('legacy',p) for p in unique.values()]
doodles=json.loads((ROOT/'.firecrawl/doodle-links.json').read_text())
seen=set()
for u in doodles:
    name=u.split('/')[-1].split('_')[-1]
    if any(s in name for s in ['page-','icon-','logo']) or name in seen: continue
    seen.add(name); jobs.append(('doodle',u))
translations={'working':'Trabalhando','sitting':'Pessoa sentada','reading':'Leitura','running':'Corrida','walking':'Caminhada','swinging':'Balanço','meditating':'Meditação','chilling':'Descansando','dancing':'Dança','ballet':'Ballet','loving':'Abraço','jumping':'Pulando','strolling':'Passeio','freelancing':'Trabalho freelancer','work-from-home':'Trabalho em casa','gym-guy':'Treino na academia','girl-with-laptop':'Pessoa com notebook','working-from-home':'Home office','books':'Livros','desktop':'Mesa de trabalho','creative':'Criatividade','video-call':'Videochamada','online-shopping':'Compras online'}
def download(job):
    pack,p=job
    source=p if pack=='doodle' else 'https://raw.githubusercontent.com/realvjy/illlustrations/master/'+urllib.parse.quote(p)
    name=p.split('/')[-1].split('_')[-1].replace('.svg','') if pack=='doodle' else p.split('/')[-1].replace('.svg','')
    clean=re.sub(r'^(day)?\d+[-_]','',name)
    slug=pack+'-'+name
    file=DEST/(slug+'.svg')
    if not file.exists(): file.write_bytes(urllib.request.urlopen(source,timeout=45).read())
    raw=file.read_text(encoding='utf-8')
    if '<script' in raw or 'onload=' in raw: return None
    root=ET.fromstring(raw)
    vb=root.attrib.get('viewBox','0 0 512 512').replace(',',' ').split()
    width,height=float(vb[2]),float(vb[3])
    return dict(id=slug,name=translations.get(clean,clean.replace('-',' ').capitalize()),category='Personagens' if pack=='doodle' else 'Ilustrações',
        tags=[clean,clean.replace('-',' '),'imagem','cena','ilustração','pessoas' if pack=='doodle' else 'objetos','desenho','arte'],
        paths=[],src='/elements/illustrations/'+slug+'.svg',viewBox=[width,height],style='solid',
        credit='Pablo Stanley · Open Doodles · CC0' if pack=='doodle' else 'Vijay Verma · illlustrations (coleção original) · MIT',sourceUrl=source)
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
    assets=[x for x in pool.map(download,jobs) if x]
(ROOT/'public/elements/illustrations.json').write_text(json.dumps(assets,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
license_html=urllib.request.urlopen('https://raw.githubusercontent.com/realvjy/illlustrations/master/license/index.html').read().decode()
license_text=html.unescape(re.sub('<[^>]+>',' ',license_html))
start=license_text.find('The MIT License (MIT)')
end=license_text.find('Brand and Logos',start)
(ROOT/'public/licenses/illlustrations-LICENSE.txt').write_text(license_text[start:end].strip(),encoding='utf-8')
(ROOT/'public/licenses/open-doodles.txt').write_text('Open Doodles by Pablo Stanley. CC0 1.0. Source and permission: https://www.opendoodles.com/about\nhttps://creativecommons.org/publicdomain/zero/1.0/',encoding='utf-8')
print(json.dumps({'total':len(assets),'scenes':sum(x['category']=='Ilustrações' for x in assets),'characters':sum(x['category']=='Personagens' for x in assets)}))
