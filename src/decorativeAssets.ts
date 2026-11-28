import type { VectorPath } from './vectorTypes';
const p = (d: string, attrs: VectorPath['attrs'] = {}): VectorPath => ({ tag: 'path', attrs: { d, ...attrs } });
const asset = (id: string, name: string, paths: VectorPath[], tags: string[], style: 'solid' | 'outline' = 'solid') => ({
  id: `decoration-${id}`, name, category: 'Gráficos', paths, tags: [...tags, 'gráfico', 'decorativo', 'composição'],
  viewBox: [120, 120] as [number, number], style, defaultColor: '#4385ec',
});
const brush = Array.from({ length: 8 }, (_, i) => asset(`brush-${i}`, ['Pincelada larga', 'Marca de pincel', 'Pincel seco', 'Faixa pintada', 'Mancha de tinta', 'Pincelada ondulada', 'Tinta em camadas', 'Grifo orgânico'][i], [
  p(`M8 ${40+i} Q29 ${25+i*2} 58 ${34+i} T111 ${32+i*2} L106 ${40+i*2} L115 ${46+i} L108 ${52+i} L113 ${60+i} L104 ${64+i} L109 ${76+i} Q77 ${83-i} 55 ${76-i} T8 ${82-i} L13 74 L5 66 L12 59 L6 53 Z`),
  ...(i % 2 ? [p('M14 91 Q56 84 102 88', { fill: 'none', stroke: 'currentColor', strokeWidth: 2 })] : []),
], ['pincel', 'pincelada', 'tinta', 'grifo', 'brush']));
const leaves = Array.from({ length: 6 }, (_, i) => asset(`botanical-${i}`, ['Ramo de folhas', 'Folhagem delicada', 'Ramo tropical', 'Folhas em movimento', 'Ramo de eucalipto', 'Folhagem orgânica'][i], [
  p('M53 111 Q63 61 60 13', { fill: 'none', stroke: '#235c50', strokeWidth: 2 }),
  ...Array.from({ length: 4 }, (_, j) => {
    const y = 26 + j * 20, reach = 24 + (i % 3) * 5;
    return p(j % 2 ? `M61 ${y+13} Q${65+reach} ${y-16} ${66+reach} ${y-6} Q${66+reach} ${y+13} 61 ${y+13} Z`
      : `M60 ${y+15} Q${48-reach} ${y+15} ${52-reach} ${y-9} Q49 ${y-13} 60 ${y+15} Z`, { fill: j % 2 ? '#75bbae' : 'currentColor' });
  }),
], ['folha', 'folhagem', 'ramo', 'botânico', 'natureza', 'planta']));
const scribbles = [
  ['circle', 'Círculo desenhado', 'M98 31 C54 2 8 28 13 66 C18 109 108 106 109 60 C111 13 52 9 26 27'],
  ['underline', 'Sublinhado à mão', 'M8 65 Q45 44 110 56 M13 76 Q52 62 102 70'],
  ['arrow', 'Seta rabiscada', 'M10 93 Q15 26 98 32 M78 15 L104 32 L82 51'],
  ['loop', 'Seta com volta', 'M9 84 C17 39 84 30 80 60 C74 99 35 70 49 43 C60 23 89 18 111 21 M98 9 L112 21 L101 36'],
  ['spark', 'Brilhos desenhados', 'M59 13 L63 45 L94 32 L72 58 L107 70 L73 74 L82 104 L59 83 L39 108 L43 77 L10 83 L35 61 L14 41 L44 45 Z'],
  ['wave', 'Ondas rabiscadas', 'M8 39 Q22 19 36 39 T64 39 T92 39 T116 39 M8 65 Q22 45 36 65 T64 65 T92 65 T116 65 M8 91 Q22 71 36 91 T64 91 T92 91 T116 91'],
  ['heart', 'Coração desenhado', 'M59 101 C-21 53 13 5 59 39 C99 -4 145 50 59 101 Z'],
  ['star', 'Estrela desenhada', 'M60 10 L72 44 L110 46 L81 68 L91 108 L60 85 L26 107 L39 68 L10 43 L48 44 Z'],
] as const;
const paper = Array.from({ length: 6 }, (_, i) => asset(`paper-${i}`, ['Papel rasgado', 'Recorte irregular', 'Papel de colagem', 'Etiqueta rasgada', 'Papel com fita', 'Recorte de caderno'][i], [
  p(`M9 ${22+i} L21 19 L31 24 L43 18 L56 23 L70 18 L82 23 L99 19 L110 24 L107 95 L95 100 L84 95 L73 101 L59 96 L45 100 L32 95 L18 101 L10 96 Z`, { fill: i % 2 ? '#ffe1b0' : 'currentColor' }),
  ...(i >= 3 ? [p('M32 12 L87 15 L85 32 L30 28 Z', { fill: '#a7d9ef', opacity: .8 })] : []),
  ...(i === 5 ? Array.from({ length: 4 }, (_, j) => p(`M21 ${43+j*12} H97`, { fill: 'none', stroke: '#567cba', strokeWidth: 1, opacity: .5 })) : []),
], ['papel', 'rasgado', 'colagem', 'scrapbook', 'recorte']));
const windows = Array.from({ length: 4 }, (_, i) => asset(`window-${i}`, ['Janela de navegador', 'Janela de mensagem', 'Cartão de interface', 'Moldura de computador'][i], [
  { tag: 'rect', attrs: { x: 8, y: 20, width: 104, height: 83, rx: i * 3 + 2, fill: '#edf5ff', stroke: 'currentColor', strokeWidth: 3 } },
  p('M8 39 H112', { fill: 'none', stroke: 'currentColor', strokeWidth: 2 }),
  ...[18, 27, 36].map(cx => ({ tag: 'circle' as const, attrs: { cx, cy: 30, r: 2.5, fill: ['#ff8c9a','#ffd475','#78c9b2'][Math.round((cx-18)/9)] } })),
  ...(i % 2 ? [p('M23 58 H93 M23 72 H80 M23 86 H65', { fill: 'none', stroke: 'currentColor', strokeWidth: 3 })] : []),
], ['janela', 'interface', 'computador', 'moldura', 'navegador']));
const blobs = Array.from({ length: 8 }, (_, i) => {
  const points = Array.from({ length: 8 }, (_, j) => {
    const angle = j * Math.PI / 4, radius = 30 + ((i * 7 + j * 11) % 23);
    return [60 + Math.cos(angle) * radius, 60 + Math.sin(angle) * radius];
  });
  const mid = (j: number) => [(points[j][0]+points[(j+1)%8][0])/2, (points[j][1]+points[(j+1)%8][1])/2];
  const d = `M${mid(7).join(' ')} ` + points.map(([x,y],j) => `Q${x} ${y} ${mid(j).join(' ')}`).join(' ') + ' Z';
  return asset(`organic-${i}`, `Forma orgânica ${i+1}`, [p(d)], ['orgânico', 'blob', 'abstrato', 'mancha']);
});
export const decorativeAssets = [...brush, ...leaves, ...scribbles.map(([id,name,d]) => asset(id,name,[p(d)],['rabisco','desenhado','doodle',name], 'outline')), ...paper, ...windows, ...blobs];
