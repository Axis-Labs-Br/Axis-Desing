"""Import pinned local creative assets with provenance and upstream licenses."""
import concurrent.futures, json, pathlib, urllib.request, urllib.parse, re

ROOT = pathlib.Path(__file__).resolve().parents[1]
DEST = ROOT / 'public' / 'elements' / 'creative'
DEST.mkdir(parents=True, exist_ok=True)
paths = json.loads((ROOT / '.firecrawl/fluent-tree.json').read_text(encoding='utf-8'))
terms = {
    'Animais': 'cat dog bear fox rabbit panda koala lion tiger monkey owl penguin frog turtle butterfly bee octopus whale dolphin shark fish bird chick unicorn dragon dinosaur elephant giraffe zebra hedgehog otter seal squirrel hamster mouse wolf horse cow pig duck flamingo peacock parrot swan raccoon',
    'Natureza': 'flower blossom rose sunflower tulip seedling tree palm cactus leaf clover mushroom sun moon star rainbow cloud snowflake fire water earth globe',
    'Comidas': 'apple orange lemon banana strawberry cherry peach avocado broccoli carrot corn salad pizza hamburger sandwich cake cookie cupcake ice cream coffee tea chocolate donut bread croissant',
    'Objetos': 'rocket laptop computer camera microphone headphones book pencil paint artist palette light bulb trophy medal gift balloon party confetti heart gem diamond crown bell clock calendar magnifying glass briefcase chart money bank gear key lock umbrella backpack graduation',
    'Expressões': 'face smile smiling grin grinning laugh laughing wink winking party partying thinking nerd robot alien ghost eyes sparkles',
}
translations = {'cat':'Gato','dog':'Cachorro','bear':'Urso','fox':'Raposa','rabbit':'Coelho','panda':'Panda','koala':'Coala','lion':'Leão','tiger':'Tigre','monkey':'Macaco','owl':'Coruja','penguin':'Pinguim','frog':'Sapo','turtle':'Tartaruga','butterfly':'Borboleta','bee':'Abelha','octopus':'Polvo','whale':'Baleia','dolphin':'Golfinho','shark':'Tubarão','fish':'Peixe','bird':'Pássaro','unicorn':'Unicórnio','dragon':'Dragão','elephant':'Elefante','giraffe':'Girafa','zebra':'Zebra','flower':'Flor','rose':'Rosa','sunflower':'Girassol','tulip':'Tulipa','seedling':'Broto','cactus':'Cacto','sun':'Sol','moon':'Lua','star':'Estrela','rainbow':'Arco-íris','cloud':'Nuvem','fire':'Fogo','rocket':'Foguete','camera':'Câmera','microphone':'Microfone','headphones':'Fones de ouvido','book':'Livro','pencil':'Lápis','light bulb':'Lâmpada','trophy':'Troféu','gift':'Presente','balloon':'Balão','heart':'Coração','crown':'Coroa','clock':'Relógio','robot':'Robô','ghost':'Fantasma','alien':'Alienígena','eyes':'Olhos','sparkles':'Brilhos','coffee':'Café','pizza':'Pizza','cake':'Bolo','strawberry':'Morango','avocado':'Abacate'}
selected = []
counts = {}
for p in paths:
    name = p.split('/')[1]
    lower = name.lower()
    if any(x in lower for x in ['skin tone', 'flag', 'button', 'sign', 'symbol', 'copyright', 'registered']): continue
    category = next((c for c, words in terms.items() if any(re.search(r'\b'+re.escape(w)+r'\b',lower) for w in words.split())), None)
    if not category or counts.get(category,0) >= 60: continue
    counts[category] = counts.get(category,0)+1
    selected.append((p,name,category))

def fetch(item):
    p,name,category = item
    slug = re.sub(r'[^a-z0-9]+','-',name.lower()).strip('-')
    url = 'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/'+urllib.parse.quote(p)
    target = DEST / (slug+'.svg')
    if not target.exists(): target.write_bytes(urllib.request.urlopen(url,timeout=40).read())
    raw = target.read_text(encoding='utf-8')
    if '<svg' not in raw or '<script' in raw or 'onload=' in raw: return None
    translated = translations.get(name.lower())
    title = translated or name
    related = [v for k,v in translations.items() if re.search(r'\b'+re.escape(k)+r'\b', name.lower())]
    return dict(id='fluent-'+slug,name=title,category=category,tags=[name,*related,'colorido','ilustração','adesivo','fluent'],paths=[],viewBox=[32,32],style='solid',src='/elements/creative/'+slug+'.svg',credit='Microsoft · Fluent Emoji · MIT',sourceUrl=url)

with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
    assets = [asset for asset in pool.map(fetch, selected) if asset]
(ROOT/'public/elements/creative.json').write_text(json.dumps(assets,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
license_dir=ROOT/'public/licenses'
license_dir.mkdir(exist_ok=True)
(license_dir/'fluent-emoji-LICENSE.txt').write_bytes(urllib.request.urlopen('https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/LICENSE').read())
print(json.dumps({'total':len(assets),'categories':counts}))
