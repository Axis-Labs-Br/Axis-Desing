import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
export const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
const normalize = (value) =>
  String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const tokens = (value) =>
  normalize(value)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
const stop = new Set([
  'uma',
  'para',
  'com',
  'sem',
  'post',
  'crie',
  'tons',
  'paleta',
  'icone',
  'icones',
  'cor',
  'texto',
  'design',
  'marca',
  'desconto',
  'data',
  'nao',
  'endereco',
  'artesanal',
  'estilo',
  'editorial',
  'profissional',
  'usar',
  'use',
  'faca',
  'fonte',
  'cores',
  'titulo',
  'pagina',
  'paginas',
  'proposta',
  'propostas',
  'sobre',
  'tipo',
  'quero',
  'mais',
  'bem',
  'feita',
  'feito',
  'ate',
  'deixe',
  'tres',
  'residencial',
]);
const related = {
  cafe: ['coffee', 'cup', 'cafe', 'cafeteria'],
  cafeteria: ['coffee', 'cup', 'cafe'],
  arquitetura: ['architecture', 'building', 'interior', 'house', 'arquiteto'],
  residencial: ['house', 'interior', 'architecture'],
  arquiteturaresidencial: ['architecture', 'interior'],
  padaria: ['bread', 'croissant'],
  flores: ['flower', 'flowers', 'rose'],
  natureza: ['plant', 'tree', 'leaf', 'leaves', 'nature'],
  viagem: ['travel', 'plane', 'globe', 'coast'],
  musica: ['music', 'audio', 'studio'],
  comida: ['food', 'cuisine', 'restaurant'],
  restaurante: ['cuisine', 'restaurant', 'utensils'],
  aniversario: ['cake', 'party'],
  tecnologia: ['computer', 'laptop', 'data'],
  saude: ['heart', 'wellness'],
  bemestar: ['wellness'],
  animais: ['cat', 'dog'],
  praia: ['beach', 'palm', 'coast'],
  educacao: ['book', 'school'],
  escritorio: ['office', 'desk', 'workspace'],
  reuniao: ['meeting', 'boardroom'],
  beleza: ['skincare', 'salon'],
  sustentabilidade: ['leaf', 'leaves', 'tree'],
  pele: ['skincare'],
  negocio: ['office', 'meeting'],
  negocios: ['office', 'meeting'],
  fotografia: ['photo', 'camera'],
  planejando: ['planning'],
  planejamento: ['planning', 'project'],
  arte: ['art', 'studio'],
  laranja: ['orange'],
  pessoa: ['portrait'],
  montanha: ['mountain'],
  folhas: ['leaves', 'leaf'],
  casa: ['house', 'interior'],
};
// Mirror the editor's SVG allowlist so an icon can never inject active markup.
export function safeVectorPaths(paths) {
  if (!Array.isArray(paths) || !paths.length || paths.length > 1000) return false;
  const numeric = new Set([
    'x',
    'y',
    'width',
    'height',
    'rx',
    'ry',
    'cx',
    'cy',
    'r',
    'x1',
    'y1',
    'x2',
    'y2',
    'strokeWidth',
    'opacity',
  ]);
  return paths.every(
    (p) =>
      p &&
      ['path', 'circle', 'rect', 'ellipse', 'line', 'polyline', 'polygon'].includes(p.tag) &&
      p.attrs &&
      typeof p.attrs === 'object' &&
      !Array.isArray(p.attrs) &&
      Object.entries(p.attrs).every(([key, value]) => {
        if (numeric.has(key))
          return (
            value !== '' &&
            (typeof value === 'number' || typeof value === 'string') &&
            Number.isFinite(Number(value)) &&
            Math.abs(Number(value)) <= 1000000
          );
        if (key === 'd')
          return (
            typeof value === 'string' &&
            value.length <= 250000 &&
            /^[MmZzLlHhVvCcSsQqTtAaEe\d.,+\-\s]+$/.test(value)
          );
        if (key === 'points')
          return (
            typeof value === 'string' && value.length <= 250000 && /^[Ee\d.,+\-\s]+$/.test(value)
          );
        if (['fillRule', 'clipRule'].includes(key)) return ['evenodd', 'nonzero'].includes(value);
        if (['fill', 'stroke'].includes(key))
          return (
            typeof value === 'string' &&
            /^(none|currentColor|transparent|#[0-9a-f]{3,8})$/i.test(value)
          );
        return false;
      }),
  );
}
let cached;
export async function getCatalog() {
  if (!cached)
    cached = (async () => {
      const load = async (file) =>
        JSON.parse(await readFile(path.join(projectRoot, 'public', file), 'utf8'));
      const collections = ['creative', 'illustrations', 'lucide', 'graphics', 'axis-iimage', 'paper'];
      const [fonts, ...loaded] = await Promise.all([
        load('fonts/manifest.json'),
        ...collections.map((name) => load(`elements/${name}.json`)),
      ]);
      const unique = new Map();
      for (let c = 0; c < loaded.length; c++)
        for (const item of loaded[c]) {
          const src =
            typeof item.src === 'string' && /^\/elements\/[a-zA-Z0-9/_-]+\.svg$/.test(item.src)
              ? item.src
              : undefined;
          const paths = safeVectorPaths(item.paths) ? item.paths : undefined;
          if (!src && !paths) continue;
          const viewBox =
            Array.isArray(item.viewBox) &&
            item.viewBox.length === 2 &&
            item.viewBox.every((n) => Number.isFinite(n) && n > 0)
              ? item.viewBox
              : [24, 24];
          if (!unique.has(item.id))
            unique.set(item.id, {
              id: item.id,
              name: item.name,
              category: item.category,
              tags: Array.isArray(item.tags) ? item.tags : [],
              kind:
                collections[c] === 'creative'
                  ? 'emoji'
                  : ['illustrations','objects'].includes(collections[c])
                    ? 'illustration'
                    : collections[c] === 'graphics'
                      ? 'shape'
                      : item.category === 'Logos'
                        ? 'brand'
                        : 'icon',
              collection: collections[c],
              ...(src
                ? { src }
                : { paths, viewBox, style: item.style === 'solid' ? 'solid' : 'outline' }),
            });
        }
      const credits = await load('photos/stock-catalog.json').catch(error => { if (error.code === 'ENOENT') return []; throw error; });
      const photoCredits = new Map(credits.map(photo => [photo.id,photo]));
      for (const file of (await readdir(path.join(projectRoot, 'public/photos'))).filter((name) =>
        /^[a-z0-9-]+\.jpg$/.test(name),
      )) {
        const info = photoCredits.get(file.replace('.jpg',''));
        const name = info ? `${info.category} ${info.title} ${info.keywords}` : file.replace(/\.jpg$/, '').replaceAll('-', ' ');
        unique.set('photo-' + file.replace('.jpg', ''), {
          id: 'photo-' + file.replace('.jpg', ''),
          name,
          category: 'Fotografias',
          tags: tokens(name),
          kind: 'photo',
          collection: 'photos',
          src: '/photos/' + file,
        });
      }
      const elements = [...unique.values()];
      const categories = {};
      for (const e of elements) categories[e.kind] = (categories[e.kind] || 0) + 1;
      return {
        fonts: [...new Set(fonts.map((f) => f.family))],
        elements,
        summary: { total: elements.length, categories, collections },
      };
    })().catch((error) => {
      cached = undefined;
      throw error;
    });
  return cached;
}
export async function searchElements(query = '', limit = 12) {
  const terms = tokens(query).filter((w) => w.length > 2 && !stop.has(w));
  const words = [...new Set(terms.flatMap((w) => [w, ...(related[w] || [])]))];
  const { elements } = await getCatalog();
  const wantsEmoji =
    /emoji|adesivo|infantil|cartoon/.test(normalize(query)) &&
    !/sem (?:emojis?|adesivos?)|nao.*(?:emojis?|adesivos?)/.test(normalize(query));
  const withoutPhotos = /sem (?:fotos?|fotografias?)|nao (?:use|usar) (?:fotos?|fotografias?)/.test(
    normalize(query),
  );
  const withoutIllustration = /sem ilustrac|nao.*ilustrac/.test(normalize(query));
  const candidates = elements
    .map((item) => {
      const names = new Set(tokens(item.name));
      const tags = new Set(tokens([item.name, item.category, ...item.tags].join(' ')));
      const score = words.reduce((n, w) => n + (names.has(w) ? 4 : tags.has(w) ? 2 : 0), 0);
      const emojiAllowed =
        (wantsEmoji || item.kind !== 'emoji') &&
        (!withoutPhotos || item.kind !== 'photo') &&
        (!withoutIllustration || !['illustration', 'emoji'].includes(item.kind)) &&
        (item.kind !== 'brand' ||
          terms.some((term) => !['logo', 'marca', 'logotipo'].includes(term) && names.has(term)));
      return { item, score: emojiAllowed ? score : 0 };
    })
    .filter((hit) => (words.length ? hit.score > 0 : hit.item.kind === 'shape'))
    .sort(
      (a, b) =>
        b.score - a.score ||
        { photo: 0, icon: 1, illustration: 2, shape: 3, brand: 4, emoji: 5 }[a.item.kind] -
          { photo: 0, icon: 1, illustration: 2, shape: 3, brand: 4, emoji: 5 }[b.item.kind],
    );
  // Diversify retrieval so a large icon collection cannot crowd out photographs.
  const selected = [];
  const perKind = {};
  const maximum = Math.min(24, Math.max(1, limit));
  for (const hit of candidates) {
    if ((perKind[hit.item.kind] || 0) >= Math.max(3, Math.ceil(maximum / 2))) continue;
    selected.push({ ...hit.item, relevance: hit.score });
    perKind[hit.item.kind] = (perKind[hit.item.kind] || 0) + 1;
    if (selected.length === maximum) break;
  }
  return selected;
}
