"""Build Axis Iimage's locally bundled, transparent vector catalog."""
import json, pathlib, random, re, tarfile, xml.etree.ElementTree as ET
ROOT=pathlib.Path(__file__).resolve().parents[1]
packages=json.loads((ROOT/'.firecrawl/axis-iimage-packages.json').read_text())
out=[]
def paths(svg):
    root=ET.fromstring(svg)
    result=[]
    for node in root.iter():
        tag=node.tag.split('}')[-1]
        if tag not in ['path','circle','ellipse','rect','polygon','polyline','line']: continue
        if 'transform' in node.attrib: raise ValueError('Transform needs flattening')
        attrs={('fillRule' if k=='fill-rule' else 'clipRule' if k=='clip-rule' else 'strokeWidth' if k=='stroke-width' else k):v for k,v in node.attrib.items() if k in ['d','points','fill','stroke','fill-rule','clip-rule','stroke-width','x','y','width','height','rx','ry','cx','cy','r','x1','x2','y1','y2','opacity']}
        result.append(dict(tag=tag,attrs=attrs))
    return result
def sample(items,count):
    return random.Random(790).sample(items,min(count,len(items)))
translations={'airplane':'Avião','alarm':'Alarme','anchor':'Âncora','apple':'Maçã','arrow':'Seta','baby':'Bebê','backpack':'Mochila','bank':'Banco','bell':'Sino','bird':'Pássaro','book':'Livro','briefcase':'Maleta','building':'Prédio','butterfly':'Borboleta','calendar':'Calendário','camera':'Câmera','car':'Carro','cat':'Gato','chart':'Gráfico','chat':'Conversa','check':'Confirmar','cloud':'Nuvem','coffee':'Café','confetti':'Confetes','crown':'Coroa','desktop':'Computador','diamond':'Diamante','dog':'Cachorro','envelope':'Envelope','eye':'Olho','file':'Arquivo','film':'Filme','flower':'Flor','folder':'Pasta','gift':'Presente','globe':'Globo','graduation':'Formatura','hand':'Mão','heart':'Coração','house':'Casa','image':'Imagem','key':'Chave','leaf':'Folha','lightbulb':'Lâmpada','lightning':'Raio','lock':'Cadeado','map':'Mapa','medal':'Medalha','microphone':'Microfone','moon':'Lua','music':'Música','notebook':'Caderno','paint':'Pintura','palette':'Paleta','pencil':'Lápis','plant':'Planta','rocket':'Foguete','shield':'Escudo','shopping':'Compras','smiley':'Sorriso','sparkle':'Brilho','star':'Estrela','storefront':'Loja','sun':'Sol','tree':'Árvore','trophy':'Troféu','user':'Pessoa','users':'Pessoas','video':'Vídeo','wallet':'Carteira','watch':'Relógio','wave':'Onda','wifi':'Wi-Fi'}
popular='adobe amazon android apple behance canva discord dribbble dropbox facebook figma firefox github gmail google googledrive instagram linkedin microsoft notion nvidia openai paypal pinterest reddit slack shopify spotify stripe telegram threads tiktok uber visa whatsapp windows wordpress youtube zoom'.split()
presentation_groups={
    'Dados': (r'chart|graph|presentation-chart|trend-(up|down)|gauge|database|calculator|function|kanban|table|invoice|receipt|percent|number-(circle|square)', 'chart-bar chart-line chart-pie chart-donut presentation-chart trend-up trend-down gauge database calculator function graph kanban list-checks clipboard-text table spreadsheet percent invoice receipt chart-scatter chart-polar chart-bar-horizontal chart-line-up chart-line-down'.split()),
    'Estratégia': (r'strategy|target|compass|flag|binoculars|rocket|trophy|medal|lightbulb|sparkle|mountains|map-trifold|road|chess|hourglass|fireworks', 'target strategy compass compass-rose map-trifold flag flag-banner rocket rocket-launch lightbulb lightbulb-filament trophy medal binoculars mountains flag-pennant chess-knight chess-rook chess-queen chess-bishop hourglass-simple'.split()),
    'Equipe': (r'handshake|users(-four|-three)?|user-(check|circle|list|plus|minus|gear|focus|switch|sound)|identification|address-book|head-circuit|person-(simple|arms-spread)|student|crowd|community', 'users users-three users-four handshake identification-card identification-badge address-book address-book-tabs user-check user-list user-circle user-circle-check user-circle-plus user-plus person-simple person-arms-spread student head-circuit user-group user-gear'.split()),
    'Processos': (r'flow|arrows-(merge|split|clockwise|left-right)|list-(bullets|checks|numbers|dashes|plus)|clipboard|check-(circle|square|fat)|gear|kanban|path|queue|funnel|tree-structure|circles-four|sort-|stack|pipeline|hierarchy', 'flow-arrow arrows-merge arrows-split arrows-left-right arrows-clockwise list-checks list-bullets list-numbers clipboard clipboard-text check-circle check-square check-fat gear gear-six kanban path queue funnel funnel-simple tree-structure circles-four stack-plus sort-ascending arrows-counter-clockwise'.split()),
    'Finanças': (r'bank|briefcase|calculator|cash-register|coin|coins|currency-(circle-dollar|dollar|eur|gbp)|credit-card|hand-coins|invoice|money|percent|piggy-bank|receipt|wallet|seal-percent', 'bank briefcase calculator cash-register coin coins currency-circle-dollar currency-dollar credit-card hand-coins invoice money percent piggy-bank receipt wallet seal-percent currency-eur currency-gbp money-wavy coin-vertical'.split()),
    'Educação': (r'graduation-cap|books|book-open(-text)?|chalkboard|student|exam|certificate|brain|atom|flask|microscope|test-tube|notebook|pencil|presentation|article|backpack|ruler|pen', 'graduation-cap books book-open book-open-text chalkboard chalkboard-teacher student exam certificate brain atom flask microscope test-tube notebook pencil pencil-line presentation article backpack ruler pen-nib chalkboard-simple book-bookmark'.split()),
    'Tecnologia': (r'code|database|cloud|cpu|desktop|laptop|device|network|wifi|shield|lock|browser|server|terminal|robot|circuit|qr-code|hard-drive|keyboard|mouse|gear|monitor|printer|plug|head-circuit', 'code code-block cpu database desktop desktop-tower devices device-tablet browser browsers network wifi-high shield-check lock server terminal robot circuitry qr-code hard-drive keyboard mouse gear-fine printer plug laptop cloud-check monitor-square head-circuit'.split()),
    'Comunicação': (r'megaphone|broadcast|chat(-centered|-circle|-teardrop|-dots)?|chats|envelope|phone|microphone|video-camera|speaker|at-sign|paper-plane|bell|share-(network|fat)|newspaper|rss|globe-simple', 'megaphone megaphone-simple broadcast chat chat-centered chat-centered-text chat-circle chat-circle-text chat-dots chats envelope envelope-simple phone microphone video-camera speaker at share-network paper-plane bell newspaper rss globe-simple'.split()),
    'Criatividade': (r'palette|paint-brush|paint-bucket|image|camera|video|pen-nib|pencil|magic-wand|sparkle|shapes|scribble|crop|vector|selection|swatches|frame|text|type', 'palette paint-brush paint-bucket image images image-square camera crop frame-corners magic-wand pen-nib pencil-simple scribble shapes selection selection-all swatches text-t paint-brush-broad paint-roller images-square'.split()),
    'Sustentabilidade': (r'leaf|plant|tree|globe|recycle|solar|wind|water|drop|sun|flower|mountain|cloud|earth|fire|lightning|fish|bird|bicycle|charging', 'leaf plant potted-plant tree globe globe-hemisphere-west globe-hemisphere-east recycle solar-panel wind water drop sun flower flower-lotus mountains bird battery-charging-vertical bicycle charging-station drop-simple globe-simple'.split()),
}
def make_iimage_icon(archive, file, group=None):
    slug=file.split('/')[-1].replace('-fill.svg','')
    words=slug.split('-')
    translated=[translations[w] for w in words if w in translations]
    title=' '.join(translated) if len(translated)==len(words) else slug.replace('-',' ').capitalize()
    category=group or 'Ícones'
    tags=['ícone','simbolo','phosphor',slug,*words,*translated]
    if group:
        tags += ['apresentação','apresentacao','slides','slide',group.lower()]
    return dict(id='iimage-icon-'+slug,name=title,category=category,tags=list(dict.fromkeys(tags)),paths=paths(archive.extractfile(file).read()),viewBox=[256,256],style='solid',source='icon',defaultColor='#2767d8',credit='Phosphor Icons · MIT',sourceUrl='https://github.com/phosphor-icons/core')
with tarfile.open(ROOT/packages['simple-icons']['file']) as archive:
    data=json.load(archive.extractfile('package/data/simple-icons.json'))
    available={x['slug']:x for x in data}
    selected=[available[x] for x in popular if x in available]
    for icon in selected:
        slug=icon['slug']
        svg=archive.extractfile(f'package/icons/{slug}.svg').read()
        out.append(dict(id='iimage-logo-'+slug,name=icon['title'],category='Logos',tags=['logo','marca','logotipo',slug,icon['title'],*icon.get('aliases',{}).get('aka',[])],paths=paths(svg),viewBox=[24,24],style='solid',defaultColor='#'+icon['hex'],source='icon',credit='Simple Icons · CC0-1.0 · '+icon['title'],license=icon.get('license'),sourceUrl=icon['source'],guidelines=icon.get('guidelines')))
    (ROOT/'public/licenses/simple-icons-LICENSE.txt').write_bytes(archive.extractfile('package/LICENSE.md').read())
with tarfile.open(ROOT/packages['@phosphor-icons/core']['file']) as archive:
    files={x.name.split('/')[-1].replace('-fill.svg',''):x.name for x in archive if '/fill/' in x.name and x.name.endswith('.svg')}
    names=sorted(slug for slug in files if not slug.endswith('-logo'))
    base_slugs=sample(names,700)
    icon_by_slug={}
    for slug in base_slugs:
        asset=make_iimage_icon(archive,files[slug])
        out.append(asset)
        icon_by_slug[slug]=asset
    categorized=set()
    for group,(pattern,preferred) in presentation_groups.items():
        candidates=list(dict.fromkeys([slug for slug in preferred if slug in files] + [slug for slug in names if re.search(pattern,slug)]))
        added=0
        for slug in candidates:
            if slug in categorized:
                continue
            asset=icon_by_slug.get(slug)
            if asset is None:
                asset=make_iimage_icon(archive,files[slug],group)
                out.append(asset)
                icon_by_slug[slug]=asset
            else:
                asset['category']=group
                asset['tags']=list(dict.fromkeys([*asset['tags'],'apresentação','apresentacao','slides','slide',group.lower()]))
            categorized.add(slug)
            added+=1
            if added==18:
                break
        if added<18:
            raise ValueError(f'Grupo de apresentação incompleto: {group} ({added}/18)')
    (ROOT/'public/licenses/phosphor-LICENSE.txt').write_bytes(archive.extractfile('package/LICENSE').read())
icon_count=sum(x['category']!='Logos' for x in out)
logo_count=sum(x['category']=='Logos' for x in out)
presentation_count=sum('apresentacao' in x['tags'] for x in out)
assert len({x['id'] for x in out})==len(out) and 25<=logo_count<=40 and presentation_count==180, f'{len(out)=} unique={len({x["id"] for x in out})} {logo_count=} {presentation_count=}'
target=ROOT/'public/elements/axis-iimage.json'
target.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
(ROOT/'public/elements/axis-iimage-provenance.json').write_text(json.dumps({'name':'Axis Iimage','packages':packages,'counts':{'logos':logo_count,'icons':icon_count,'presentation':presentation_count},'transparent':True},ensure_ascii=False,indent=2),encoding='utf-8')
print(f'Axis Iimage: {len(out):,} vetores sem fundo — {logo_count} logos e {icon_count} ícones, com {presentation_count} recursos para apresentações.')
