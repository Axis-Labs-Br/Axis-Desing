import { useEffect, useMemo, useState, useRef, useId } from 'react';
import { createPortal } from 'react-dom';
import { Search, Star, ChevronDown, LoaderCircle, Shapes, Palette } from 'lucide-react';
import { element, palettes } from './model';
import type { DesignElement, ElementKind } from './model';
import type { VectorPath } from './vectorTypes';
import { Shape } from './Scene';
import './library.css';
import { FrameLibrary } from './FrameLibrary';
import { decorativeAssets } from './decorativeAssets';
import { editorialElements } from './editorialElements';

interface CatalogElement {
  id: string;
  name: string;
  category: string;
  tags: string[];
  paths: VectorPath[];
  src?: string;
  credit?: string;
  defaultColor?: string;
  viewBox?: [number, number];
  style?: 'outline' | 'solid';
  source?: 'icon' | 'graphic';
}
let catalogPromise: Promise<CatalogElement[]> | null = null;
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
type ShapePreset = {
  id: string;
  name: string;
  kind?: ElementKind;
  paths?: VectorPath[];
  viewBox: [number, number];
  style?: 'outline' | 'solid';
};
const polygonPath = (points: Array<[number, number]>): VectorPath => ({
  tag: 'polygon',
  attrs: { points: points.map(([x, y]) => `${x},${y}`).join(' ') },
});
const regularPolygon = (sides: number, start = -90, inner?: number): VectorPath => {
  const count = inner ? sides * 2 : sides;
  return polygonPath(Array.from({ length: count }, (_, index) => {
    const angle = (start + index * 360 / count) * Math.PI / 180;
    const radius = inner && index % 2 ? inner : 47;
    return [50 + Math.cos(angle) * radius, 50 + Math.sin(angle) * radius];
  }));
};
const essentialShapes: ShapePreset[] = [
  { id: 'rect', name: 'Retângulo', kind: 'rect', viewBox: [80, 64] },
  { id: 'ellipse', name: 'Círculo', kind: 'ellipse', viewBox: [64, 64] },
  { id: 'triangle', name: 'Triângulo', kind: 'triangle', viewBox: [64, 64] },
  { id: 'star', name: 'Estrela', kind: 'star', viewBox: [64, 64] },
  { id: 'line', name: 'Linha', kind: 'line', viewBox: [80, 6] },
];
const compositionShapes: ShapePreset[] = [
  { id: 'pentagon', name: 'Pentágono', paths: [regularPolygon(5)], viewBox: [100, 100], style: 'solid' },
  { id: 'hexagon', name: 'Hexágono', paths: [regularPolygon(6)], viewBox: [100, 100], style: 'solid' },
  { id: 'octagon', name: 'Octógono', paths: [regularPolygon(8, -67.5)], viewBox: [100, 100], style: 'solid' },
  { id: 'diamond', name: 'Losango', paths: [polygonPath([[50, 3], [96, 50], [50, 97], [4, 50]])], viewBox: [100, 100], style: 'solid' },
  { id: 'arrow', name: 'Seta', paths: [polygonPath([[4, 35], [62, 35], [62, 15], [97, 50], [62, 85], [62, 65], [4, 65]])], viewBox: [100, 100], style: 'solid' },
  { id: 'double-arrow', name: 'Seta dupla', paths: [polygonPath([[3, 50], [31, 21], [31, 39], [69, 39], [69, 21], [97, 50], [69, 79], [69, 61], [31, 61], [31, 79]])], viewBox: [100, 100], style: 'solid' },
  { id: 'chevron', name: 'Chevron', paths: [polygonPath([[12, 6], [42, 6], [88, 50], [42, 94], [12, 94], [58, 50]])], viewBox: [100, 100], style: 'solid' },
  { id: 'speech-bubble', name: 'Balão de fala', paths: [{ tag: 'path', attrs: { d: 'M9 12 H91 V68 H57 L37 91 V68 H9 Z' } }], viewBox: [100, 100], style: 'solid' },
  { id: 'heart', name: 'Coração', paths: [{ tag: 'path', attrs: { d: 'M50 89 C42 81 9 57 9 34 C9 11 39 5 50 27 C61 5 91 11 91 34 C91 57 58 81 50 89 Z' } }], viewBox: [100, 100], style: 'solid' },
  { id: 'cloud', name: 'Nuvem', paths: [{ tag: 'path', attrs: { d: 'M24 75 C10 75 7 63 10 53 C13 43 22 39 32 40 C33 23 48 15 62 22 C70 26 74 33 74 41 C91 39 96 52 92 64 C89 73 82 75 74 75 Z' } }], viewBox: [100, 100], style: 'solid' },
  { id: 'burst', name: 'Explosão', paths: [regularPolygon(12, -90, 31)], viewBox: [100, 100], style: 'solid' },
  { id: 'gear', name: 'Engrenagem', paths: [regularPolygon(16, -90, 40)], viewBox: [100, 100], style: 'solid' },
  { id: 'teardrop', name: 'Gota', paths: [{ tag: 'path', attrs: { d: 'M50 5 C39 24 17 44 17 64 C17 84 31 96 50 96 C69 96 83 84 83 64 C83 44 61 24 50 5 Z' } }], viewBox: [100, 100], style: 'solid' },
  { id: 'ribbon', name: 'Faixa', paths: [polygonPath([[8, 17], [92, 17], [82, 35], [92, 50], [82, 65], [92, 83], [8, 83], [18, 65], [8, 50], [18, 35]])], viewBox: [100, 100], style: 'solid' },
  { id: 'pill', name: 'Cápsula', paths: [{ tag: 'path', attrs: { d: 'M50 8 H63 A42 42 0 0 1 63 92 H37 A42 42 0 0 1 37 8 Z' } }], viewBox: [100, 100], style: 'solid' },
  { id: 'flower', name: 'Flor', paths: [
    { tag: 'ellipse', attrs: { cx: 50, cy: 22, rx: 12, ry: 23 } },
    { tag: 'ellipse', attrs: { cx: 50, cy: 78, rx: 12, ry: 23 } },
    { tag: 'ellipse', attrs: { cx: 22, cy: 50, rx: 23, ry: 12 } },
    { tag: 'ellipse', attrs: { cx: 78, cy: 50, rx: 23, ry: 12 } },
    { tag: 'ellipse', attrs: { cx: 30, cy: 30, rx: 12, ry: 12 } },
    { tag: 'ellipse', attrs: { cx: 70, cy: 70, rx: 12, ry: 12 } },
    { tag: 'ellipse', attrs: { cx: 70, cy: 30, rx: 12, ry: 12 } },
    { tag: 'ellipse', attrs: { cx: 30, cy: 70, rx: 12, ry: 12 } },
    { tag: 'circle', attrs: { cx: 50, cy: 50, r: 13 } },
  ], viewBox: [100, 100], style: 'solid' },
];
const symbolShapes: ShapePreset[] = [
  { id: 'plus', name: 'Adicionar', paths: [polygonPath([[41, 8], [59, 8], [59, 41], [92, 41], [92, 59], [59, 59], [59, 92], [41, 92], [41, 59], [8, 59], [8, 41], [41, 41]])], viewBox: [100, 100], style: 'solid' },
  { id: 'check', name: 'Confirmação', paths: [polygonPath([[8, 52], [21, 39], [40, 58], [78, 18], [93, 32], [40, 87]])], viewBox: [100, 100], style: 'solid' },
  { id: 'cross', name: 'Fechar', paths: [polygonPath([[21, 8], [50, 37], [79, 8], [92, 21], [63, 50], [92, 79], [79, 92], [50, 63], [21, 92], [8, 79], [37, 50], [8, 21]])], viewBox: [100, 100], style: 'solid' },
  { id: 'lightning', name: 'Raio', paths: [polygonPath([[57, 4], [18, 56], [43, 56], [34, 96], [82, 39], [55, 39]])], viewBox: [100, 100], style: 'solid' },
  { id: 'target', name: 'Alvo', paths: [
    { tag: 'circle', attrs: { cx: 50, cy: 50, r: 42 } },
    { tag: 'circle', attrs: { cx: 50, cy: 50, r: 25 } },
    { tag: 'circle', attrs: { cx: 50, cy: 50, r: 8 } },
  ], viewBox: [100, 100], style: 'outline' },
  { id: 'location-pin', name: 'Localização', paths: [{ tag: 'path', attrs: { d: 'M50 95 C39 78 16 58 16 38 A34 34 0 1 1 84 38 C84 58 61 78 50 95 Z' } }, { tag: 'circle', attrs: { cx: 50, cy: 38, r: 11 } }], viewBox: [100, 100], style: 'solid' },
  { id: 'shield', name: 'Escudo', paths: [{ tag: 'path', attrs: { d: 'M50 5 L90 20 V47 C90 69 75 86 50 96 C25 86 10 69 10 47 V20 Z' } }], viewBox: [100, 100], style: 'solid' },
  { id: 'bookmark', name: 'Marcador', paths: [{ tag: 'path', attrs: { d: 'M19 7 H81 V94 L50 73 L19 94 Z' } }], viewBox: [100, 100], style: 'solid' },
  { id: 'crown', name: 'Coroa', paths: [polygonPath([[7, 25], [30, 43], [49, 12], [70, 43], [93, 25], [84, 83], [16, 83]])], viewBox: [100, 100], style: 'solid' },
  { id: 'medal', name: 'Medalha', paths: [
    { tag: 'path', attrs: { d: 'M24 7 H46 L52 47 L34 61 L16 45 Z' } },
    { tag: 'path', attrs: { d: 'M54 7 H76 L84 45 L66 61 L48 47 Z' } },
    { tag: 'circle', attrs: { cx: 50, cy: 65, r: 27 } },
  ], viewBox: [100, 100], style: 'solid' },
  { id: 'ticket', name: 'Ingresso', paths: [{ tag: 'path', attrs: { d: 'M8 19 H92 V38 A12 12 0 0 0 92 62 V81 H8 V62 A12 12 0 0 0 8 38 Z' } }], viewBox: [100, 100], style: 'solid' },
  { id: 'tag', name: 'Etiqueta', paths: [{ tag: 'path', attrs: { d: 'M8 18 V48 L51 91 L92 50 L51 9 Z' } }, { tag: 'circle', attrs: { cx: 34, cy: 34, r: 6 } }], viewBox: [100, 100], style: 'solid' },
  { id: 'folder', name: 'Pasta', paths: [{ tag: 'path', attrs: { d: 'M7 24 H40 L49 34 H93 V82 H7 Z' } }], viewBox: [100, 100], style: 'solid' },
  { id: 'document', name: 'Documento', paths: [{ tag: 'path', attrs: { d: 'M21 6 H60 L81 27 V94 H21 Z M60 6 V28 H81' } },
    { tag: 'path', attrs: { d: 'M33 47 H68 M33 59 H68 M33 71 H62' } }], viewBox: [100, 100], style: 'outline' },
  { id: 'sun', name: 'Sol', paths: [
    { tag: 'circle', attrs: { cx: 50, cy: 50, r: 20 } },
    ...Array.from({ length: 8 }, (_, index) => {
      const angle = index * Math.PI / 4;
      const x1 = 50 + Math.cos(angle) * 31, y1 = 50 + Math.sin(angle) * 31;
      const x2 = 50 + Math.cos(angle) * 43, y2 = 50 + Math.sin(angle) * 43;
      return { tag: 'line' as const, attrs: { x1, y1, x2, y2 } };
    }),
  ], viewBox: [100, 100], style: 'outline' },
  { id: 'sparkle', name: 'Brilho', paths: [
    { tag: 'path', attrs: { d: 'M50 5 C55 34 66 45 95 50 C66 55 55 66 50 95 C45 66 34 55 5 50 C34 45 45 34 50 5 Z' } },
    { tag: 'path', attrs: { d: 'M81 5 C83 16 87 20 98 22 C87 24 83 28 81 39 C79 28 75 24 64 22 C75 20 79 16 81 5 Z' } },
  ], viewBox: [100, 100], style: 'solid' },
  { id: 'moon', name: 'Lua', paths: [{ tag: 'path', attrs: { d: 'M77 74 A40 40 0 0 1 26 23 A43 43 0 1 0 77 74 Z' } }], viewBox: [100, 100], style: 'solid' },
  { id: 'wave', name: 'Onda', paths: [{ tag: 'path', attrs: { d: 'M5 36 C19 18 32 18 46 36 C60 54 73 54 95 31 M5 65 C19 47 32 47 46 65 C60 83 73 83 95 60' } }], viewBox: [100, 100], style: 'outline' },
  { id: 'brackets', name: 'Colchetes', paths: [{ tag: 'path', attrs: { d: 'M39 12 H17 V88 H39 M61 12 H83 V88 H61' } }], viewBox: [100, 100], style: 'outline' },
  { id: 'ring', name: 'Anel', paths: [{ tag: 'path', attrs: { d: 'M50 4 A46 46 0 1 1 49.99 4 Z M50 27 A23 23 0 1 0 50.01 27 Z', fillRule: 'evenodd' } }], viewBox: [100, 100], style: 'solid' },
  { id: 'infinity', name: 'Infinito', paths: [{ tag: 'path', attrs: { d: 'M50 50 C30 18 7 30 7 50 C7 70 30 82 50 50 C70 18 93 30 93 50 C93 70 70 82 50 50 Z' } }], viewBox: [100, 100], style: 'outline' },
];
function readFavorites(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem('axis-favorite-elements') ?? '[]');
    return Array.isArray(list) ? list.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}
function loadCatalog() {
  return (catalogPromise ??= Promise.all(
    ['/elements/lucide.json', '/elements/graphics.json', '/elements/creative.json', '/elements/illustrations.json', '/elements/axis-iimage.json', '/elements/objects.json'].map((url) =>
      fetch(url).then((r) => {
        if (!r.ok) throw new Error('Catálogo indisponível.');
        return r.json() as Promise<CatalogElement[]>;
      }),
    ),
  )
    .then(([icons, graphics, creative, illustrations, bank, objects]) => [
      ...illustrations.slice(0, 12).map((e) => ({ ...e, source: 'graphic' as const })),
      ...objects,
      ...bank,
      ...editorialElements,
      ...decorativeAssets.map(e => ({ ...e, source: 'graphic' as const })),
      ...illustrations.slice(12).map((e) => ({ ...e, source: 'graphic' as const })),
      ...creative.map((e) => ({ ...e, category: 'Emojis', tags: [...e.tags, e.category], source: 'graphic' as const })),
      ...graphics.map((e) => ({ ...e, id: `graphic:${e.id}`, source: 'graphic' as const })),
      ...icons.map((e) => ({ ...e, id: `icon:${e.id}`, source: 'icon' as const })),
    ])
    .catch((error) => {
      catalogPromise = null;
      throw error;
    }));
}
function ElementCategoryPicker({value, options, onChange}: {value:string; options:string[]; onChange:(value:string)=>void}) {
  const id=useId(), trigger=useRef<HTMLButtonElement>(null), list=useRef<HTMLDivElement>(null);
  const [position,setPosition]=useState<{top:number;left:number;width:number;height:number}|null>(null);
  const [active,setActive]=useState(0);
  const close=(restore=false)=>{setPosition(null);if(restore)trigger.current?.focus();};
  const open=()=>{
    const rect=trigger.current?.getBoundingClientRect();if(!rect)return;
    const edge=12,gap=6,below=window.innerHeight-rect.bottom-edge-gap,above=rect.top-edge-gap;
    const height=Math.min(280,Math.max(80,below>=160?below:above));
    setActive(Math.max(0,options.indexOf(value)));
    setPosition({top:below>=160?rect.bottom+gap:Math.max(edge,rect.top-gap-height),left:Math.max(edge,Math.min(rect.left,window.innerWidth-rect.width-edge)),width:Math.min(rect.width,window.innerWidth-2*edge),height});
  };
  useEffect(()=>{
    if(!position)return;
    const outside=(e:PointerEvent)=>{if(!trigger.current?.contains(e.target as Node)&&!list.current?.contains(e.target as Node))setPosition(null);};
    const resize=()=>setPosition(null);
    const scroll=(e:Event)=>{if(!list.current?.contains(e.target as Node))setPosition(null);};
    document.addEventListener('pointerdown',outside);window.addEventListener('resize',resize);window.addEventListener('scroll',scroll,true);
    return()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('resize',resize);window.removeEventListener('scroll',scroll,true);};
  },[position]);
  useEffect(()=>{if(position)list.current?.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({block:'nearest'});},[position,active]);
  return <div className="element-category-select"><button ref={trigger} type="button" className="element-category-trigger" role="combobox" aria-label="Categoria de elementos" aria-expanded={!!position} aria-controls={id} aria-haspopup="listbox" aria-activedescendant={position?`${id}-${active}`:undefined} onClick={()=>position?close():open()} onKeyDown={e=>{
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!position)open();else setActive(i=>(i+(e.key==='ArrowDown'?1:-1)+options.length)%options.length);}
    else if(e.key==='Home'&&position){e.preventDefault();setActive(0);}
    else if(e.key==='End'&&position){e.preventDefault();setActive(options.length-1);}
    else if(e.key==='Escape'&&position){e.preventDefault();e.stopPropagation();close(true);}
    else if((e.key==='Enter'||e.key===' ')&&position){e.preventDefault();onChange(options[active]);close(true);}
    else if(e.key==='Tab')close();
  }}><span>{value}</span><ChevronDown size={16}/></button>{position&&createPortal(<div ref={list} id={id} role="listbox" aria-label="Categorias de elementos" className="element-category-options" style={{position:'fixed',top:position.top,left:position.left,width:position.width,maxHeight:position.height}}>{options.map((item,i)=><div key={item} id={`${id}-${i}`} role="option" aria-selected={item===value} data-active={i===active} onMouseEnter={()=>setActive(i)} onPointerDown={e=>{if(e.pointerType==='mouse')e.preventDefault();}} onClick={()=>{onChange(item);close(true);}}>{item}<span aria-hidden="true">{item===value?'✓':''}</span></div>)}</div>,document.body)}</div>;
}
export function ElementsLibrary({
  width,
  height,
  onAdd,
  onBackground,
  background,
  toast,
}: {
  width: number;
  height: number;
  onAdd: (e: DesignElement) => void;
  onBackground: (color: string) => void;
  background: string;
  toast: (s: string) => void;
}) {
  const [catalog, setCatalog] = useState<CatalogElement[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  const [query, setQuery] = useState(''),
    [tab, setTab] = useState('Todos'),
    [category, setCategory] = useState('Todas as categorias'),
    [limit, setLimit] = useState(48),
    [favorites, setFavorites] = useState(readFavorites);
  useEffect(() => {
    let active = true;
    loadCatalog()
      .then((list) => {
        if (active) setCatalog(list);
      })
      .catch(() => {
        if (active)
          setError(
            'Não foi possível carregar os elementos. Reabra o painel para tentar novamente.',
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => setLimit(48), [tab, category, query]);
  const items = useMemo(
    () =>
      catalog.filter(
        (e) =>
          (tab === 'Emojis' || tab === 'Favoritos' || !e.id.startsWith('fluent-')) &&
          (tab === 'Todos' ||
            (tab === 'Apresentação' && (e.category === 'Composição' || (e.source === 'icon' && e.tags.includes('apresentacao')))) ||
            (tab === 'Ícones' && e.source === 'icon' && e.category !== 'Logos') ||
            (tab === 'Imagens' && Boolean(e.src) && e.category !== 'Emojis') ||
            (tab === 'Favoritos' && favorites.includes(e.id)) ||
            e.category === tab) &&
          (category === 'Todas as categorias' || e.category === category) &&
          normalize(`${e.name} ${e.id} ${e.tags.join(' ')} ${e.category}`).includes(
            normalize(query),
          ),
      ),
    [catalog, tab, category, query, favorites],
  );
  const scopedCategories = catalog.filter((e) =>
    tab === 'Apresentação'
      ? e.category === 'Composição' || (e.source === 'icon' && e.tags.includes('apresentacao'))
      : tab === 'Ícones'
        ? e.source === 'icon' && e.category !== 'Logos'
        : true,
  );
  const categories = [
    ...new Set(
      scopedCategories.map((e) => e.category),
    ),
  ].sort();
  const elementCount = catalog.length + essentialShapes.length + compositionShapes.length + symbolShapes.length;
  const addShape = (shape: ShapePreset) => {
    const [viewWidth, viewHeight] = shape.viewBox;
    const maxWidth = shape.kind === 'line' ? width * 0.45 : width * 0.28;
    const maxHeight = height * 0.28;
    const scale = Math.min(maxWidth / viewWidth, maxHeight / viewHeight);
    const w = viewWidth * scale, h = viewHeight * scale;
    const position = { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h, fill: '#5965df' };
    if (shape.kind) {
      onAdd(element(shape.kind, {
        name: shape.name,
        ...position,
        ...(shape.kind === 'line' ? { strokeWidth: 6 } : {}),
      }));
      return;
    }
    onAdd(element('vector', {
      name: shape.name,
      ...position,
      vectorPaths: structuredClone(shape.paths ?? []),
      vectorViewBox: shape.viewBox,
      vectorStyle: shape.style ?? 'solid',
      strokeWidth: w / 12,
    }));
  };
  const addVector = (asset: CatalogElement) => {
    const size = Math.min(width, height) * 0.22,
      [vw, vh] = asset.viewBox ?? [24, 24],
      w = size,
      h = (size * vh) / vw;
    if (asset.src) {
      onAdd(element('image', { name: asset.name, src: asset.src, x: (width - w) / 2,
        y: (height - h) / 2, width: w, height: h, imageFit: 'stretch' }));
      return;
    }
    onAdd(
      element('vector', {
        name: asset.name,
        x: (width - w) / 2,
        y: (height - h) / 2,
        width: w,
        height: h,
        fill: asset.defaultColor ?? (asset.source === 'icon' ? '#1265fa' : '#6b9ff5'),
        vectorPaths: structuredClone(asset.paths),
        vectorViewBox: [vw, vh],
        vectorStyle: asset.style ?? 'outline',
        strokeWidth: w / 12,
      }),
    );
  };
  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem('axis-favorite-elements', JSON.stringify(next));
      } catch {
        toast('Favorito guardado nesta sessão.');
      }
      return next;
    });
  };
  return (
    <div className="elements-library">
      <label className="panel-search">
        <Search size={17} />
        <input
          aria-label="Buscar na biblioteca"
          placeholder="Buscar ícones, fotos e formas..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button aria-label="Limpar busca de elementos" onClick={() => setQuery('')}>
            ×
          </button>
        )}
      </label>
      <div className="element-catalog-intro">
        <span>
          <Shapes size={15} />
          {elementCount.toLocaleString('pt-BR')} elementos
        </span>
        <small>Fotos, ilustrações e vetores.</small>
      </div>
      <div className="library-chips element-tabs" aria-label="Tipos de elementos">
        {['Todos', 'Composição', 'Apresentação', 'Ícones', 'Imagens', 'Gráficos', 'Ilustrações', 'Personagens', 'Formas', 'Adesivos', 'Abstratos', 'Molduras', 'Logos', 'Emojis', 'Favoritos'].map(
          (t) => (
            <button
              key={t}
              className={tab === t ? 'active' : ''}
              aria-pressed={tab === t}
              onClick={() => {
                setTab(t);
                setCategory('Todas as categorias');
              }}
            >
              {t === 'Favoritos' && <Star size={11} />} {t}
            </button>
          ),
        )}
      </div>
      {(tab === 'Todos' || tab === 'Ícones' || tab === 'Apresentação') && (
        <ElementCategoryPicker value={category} options={['Todas as categorias', ...categories]} onChange={setCategory} />
      )}
      {tab === 'Molduras' && <FrameLibrary width={width} height={height} query={query}
        compact={false} onAdd={onAdd} onBrowse={() => { setTab('Molduras'); setCategory('Todas as categorias'); }} />}
      {(tab === 'Todos' || tab === 'Formas') && category === 'Todas as categorias' && (
        <>
          <h3 className="panel-section-label">Formas essenciais</h3>
          <div className="panel-shape-grid">
            {essentialShapes
              .filter((s) => normalize(s.name).includes(normalize(query)))
              .map((s) => {
                const [viewWidth, viewHeight] = s.viewBox;
                const preview = s.kind
                  ? element(s.kind, { width: viewWidth, height: viewHeight, fill: '#5965df', strokeWidth: 4 })
                  : element('vector', { width: viewWidth, height: viewHeight, fill: '#5965df',
                    vectorPaths: s.paths ?? [], vectorViewBox: s.viewBox, vectorStyle: s.style ?? 'solid' });
                return <button
                  key={s.id}
                  title={`Adicionar ${s.name.toLowerCase()}`}
                  onClick={() => addShape(s)}
                >
                  <svg viewBox={`0 0 ${viewWidth} ${viewHeight}`} aria-hidden="true">
                    <Shape e={preview} />
                  </svg>
                  <span>{s.name}</span>
                </button>;
              })}
          </div>
          {tab === 'Formas' && <><h3 className="panel-section-label">Formas para composições</h3>
          <div className="panel-shape-grid">
            {compositionShapes
              .filter((s) => normalize(s.name).includes(normalize(query)))
              .map((s) => {
                const [viewWidth, viewHeight] = s.viewBox;
                const preview = element('vector', {
                  width: viewWidth,
                  height: viewHeight,
                  fill: '#5965df',
                  vectorPaths: s.paths ?? [],
                  vectorViewBox: s.viewBox,
                  vectorStyle: s.style ?? 'solid',
                });
                return <button
                  key={s.id}
                  title={`Adicionar ${s.name.toLowerCase()}`}
                  onClick={() => addShape(s)}
                >
                  <svg viewBox={`0 0 ${viewWidth} ${viewHeight}`} aria-hidden="true">
                    <Shape e={preview} />
                  </svg>
                  <span>{s.name}</span>
                </button>;
              })}
          </div>
          <h3 className="panel-section-label">Símbolos e recursos visuais</h3>
          <div className="panel-shape-grid">
            {symbolShapes
              .filter((s) => normalize(s.name).includes(normalize(query)))
              .map((s) => {
                const [viewWidth, viewHeight] = s.viewBox;
                const preview = element('vector', {
                  width: viewWidth,
                  height: viewHeight,
                  fill: '#5965df',
                  strokeWidth: 5,
                  vectorPaths: s.paths ?? [],
                  vectorViewBox: s.viewBox,
                  vectorStyle: s.style ?? 'solid',
                });
                return <button
                  key={s.id}
                  title={`Adicionar ${s.name.toLowerCase()}`}
                  onClick={() => addShape(s)}
                >
                  <svg viewBox={`0 0 ${viewWidth} ${viewHeight}`} aria-hidden="true">
                    <Shape e={preview} />
                  </svg>
                  <span>{s.name}</span>
                </button>;
              })}
          </div>
          </>}
        </>
      )}
      {tab !== 'Molduras' && <><div className="element-results-heading">
        <h3>
          {tab === 'Favoritos'
            ? 'Seus favoritos'
            : tab === 'Ícones'
              ? 'Um ícone para cada ideia'
              : tab === 'Apresentação'
                ? 'Elementos prontos para slides'
              : tab === 'Personagens' ? 'Personagens e poses'
              : tab === 'Logos' ? 'Logos e marcas'
              : tab === 'Imagens' ? 'Imagens para suas criações'
              : tab === 'Ilustrações' ? 'Cenas e imagens ilustradas'
              : 'Explore a biblioteca'}
        </h3>
        <span>{items.length.toLocaleString('pt-BR')}</span>
      </div>
      {loading ? (
        <div className="library-loading">
          <LoaderCircle className="spin" size={20} />
          Abrindo sua biblioteca...
        </div>
      ) : (
        <div className="element-catalog-grid">
          {items.slice(0, limit).map((asset) => (
            <div key={asset.id} className={`element-asset${asset.src && !asset.id.startsWith('fluent-') ? ' element-asset-illustration' : ''}`}>
              <button
                className="element-asset-add"
                data-testid={`asset-${asset.id}`}
                aria-label={`Adicionar elemento ${asset.name}`}
                title={asset.credit ? `${asset.name} · ${asset.credit}` : asset.name}
                onClick={() => addVector(asset)}
              >
                {asset.src ? <img src={asset.src} alt="" loading="lazy" decoding="async" /> : <svg viewBox={`0 0 ${(asset.viewBox ?? [24, 24]).join(' ')}`} aria-hidden="true">
                  <Shape
                    e={element('vector', {
                      width: (asset.viewBox ?? [24, 24])[0],
                      height: (asset.viewBox ?? [24, 24])[1],
                      vectorViewBox: asset.viewBox ?? [24, 24],
                      vectorPaths: asset.paths,
                      vectorStyle: asset.style ?? 'outline',
                      fill: asset.defaultColor ?? (asset.source === 'icon' ? '#4764ac' : '#6b9ff5'),
                      strokeWidth: 2,
                    })}
                  />
                </svg>}
                <span>{asset.name}</span>
              </button>
              <button
                className={`element-favorite ${favorites.includes(asset.id) ? 'active' : ''}`}
                aria-label={`${favorites.includes(asset.id) ? 'Desfavoritar' : 'Favoritar'} elemento ${asset.name}`}
                onClick={() => toggleFavorite(asset.id)}
              >
                <Star size={12} fill={favorites.includes(asset.id) ? 'currentColor' : 'none'} />
              </button>
            </div>
          ))}
        </div>
      )}
      {!loading && !items.length && (
        <div className="library-empty">
          <Search size={24} />
          <strong>
            {tab === 'Favoritos' ? 'Guarde suas próximas ideias' : 'Nenhum elemento encontrado'}
          </strong>
          <p>
            {tab === 'Favoritos'
              ? 'Toque na estrela de um elemento para guardá-lo aqui.'
              : 'Busque em português ou inglês e experimente outra categoria.'}
          </p>
        </div>
      )}
      {items.length > limit && (
        <button className="library-load-more" onClick={() => setLimit((n) => n + 48)}>
          Mostrar mais elementos <ChevronDown size={16} />
        </button>
      )}
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      </>}
      <section className="element-background">
        <h3>
          <Palette size={14} />
          Cor da página
        </h3>
        <div className="panel-swatches">
          {palettes.map((c) => (
            <button
              key={c}
              className={`panel-swatch ${background === c ? 'active' : ''}`}
              style={{ background: c }}
              aria-label={`Usar cor ${c}`}
              onClick={() => onBackground(c)}
            />
          ))}
          <label className="panel-custom-color" title="Outra cor">
            +
            <input
              type="color"
              aria-label="Cor personalizada de fundo"
              value={background}
              onChange={(e) => onBackground(e.target.value)}
            />
          </label>
        </div>
      </section>
      <p className="panel-footnote">
        Ilustrações, personagens, ícones e formas. Passe o mouse sobre uma imagem para ver o autor.
      </p>
    </div>
  );
}
