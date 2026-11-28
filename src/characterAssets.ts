import type { VectorPath } from './vectorTypes';

const path = (d: string, fill = 'currentColor', stroke?: string): VectorPath => ({
  tag: 'path', attrs: { d, fill, ...(stroke ? { stroke, strokeWidth: 3 } : {}) },
});
const circle = (cx: number, cy: number, r: number, fill: string): VectorPath => ({
  tag: 'circle', attrs: { cx, cy, r, fill },
});
const bodyShapes = [
  ['blob', 'Geleia', 'M24 73 C7 58 17 22 38 22 C45 5 74 14 78 34 C99 46 87 82 68 84 C53 99 30 91 24 73 Z'],
  ['ghost', 'Fantasminha', 'M20 87 V43 A30 30 0 0 1 80 43 V87 L68 79 L56 88 L44 79 L32 88 Z'],
  ['cat', 'Gatinho', 'M20 66 V18 L39 31 Q50 25 61 31 L80 18 V66 C80 98 20 98 20 66 Z'],
  ['bear', 'Ursinho', 'M23 39 C1 22 32 5 39 29 Q50 25 61 29 C68 5 99 22 77 39 C97 96 3 96 23 39 Z'],
  ['robot', 'Robozinho', 'M47 15 H53 V28 H78 Q85 28 85 35 V78 Q85 86 77 86 H23 Q15 86 15 78 V35 Q15 28 23 28 H47 Z'],
  ['star', 'Estrelinha', 'M50 9 L63 35 L92 39 L71 60 L76 89 L50 75 L24 89 L29 60 L8 39 L37 35 Z'],
  ['cloud', 'Nuvem', 'M24 79 C0 79 0 43 24 43 C24 13 65 7 73 37 C100 32 105 79 79 79 Z'],
  ['sprout', 'Brotinho', 'M48 40 C15 42 17 13 17 13 C43 10 51 23 51 32 C55 12 76 9 86 14 C86 36 67 44 54 40 V49 C83 49 84 88 50 91 C16 88 17 49 48 49 Z'],
  ['bunny', 'Coelhinho', 'M27 39 C9 1 34 -4 40 31 Q50 26 60 31 C66 -4 91 1 73 39 C95 99 5 99 27 39 Z'],
  ['fox', 'Raposinha', 'M13 18 L40 31 Q50 27 60 31 L87 18 L79 67 L50 92 L21 67 Z'],
  ['owl', 'Corujinha', 'M18 20 L39 30 Q50 25 61 30 L82 20 V65 C82 100 18 100 18 65 Z'],
  ['frog', 'Sapinho', 'M20 42 C0 12 40 9 43 34 Q50 32 57 34 C60 9 100 12 80 42 C103 98 -3 98 20 42 Z'],
  ['penguin', 'Pinguim', 'M22 79 V47 C22 0 78 0 78 47 V79 L88 91 H12 Z'],
  ['chick', 'Pintinho', 'M44 23 L39 11 L50 18 L60 8 L59 25 C94 33 92 88 50 90 C8 88 6 33 44 23 Z'],
  ['monster', 'Monstrinho', 'M20 35 L15 9 L38 25 Q50 20 62 25 L85 9 L80 35 V73 Q80 91 50 91 Q20 91 20 73 Z'],
  ['dino', 'Dinossaurinho', 'M25 77 C12 48 24 15 54 20 C77 16 87 38 81 50 L70 57 V78 L86 91 H27 L19 83 L6 74 L19 68 Z'],
  ['fish', 'Peixinho', 'M23 43 C46 7 78 27 89 56 C77 87 47 99 23 69 L7 85 V29 Z'],
  ['whale', 'Baleinha', 'M21 56 C18 17 77 16 82 54 L97 42 C98 76 75 91 44 87 C17 85 8 75 10 60 Z'],
  ['jellyfish', 'Água-viva', 'M18 61 C10 -3 90 -3 82 61 L73 66 V86 Q68 96 63 86 V68 H55 V89 Q50 99 45 89 V68 H37 V86 Q32 96 27 86 V66 Z'],
  ['octopus', 'Polvinho', 'M22 57 C13 1 87 1 78 57 L92 76 Q98 92 83 90 L68 76 L72 92 H58 L50 78 L42 92 H28 L32 76 L17 90 Q2 92 8 76 Z'],
  ['pear', 'Perinha', 'M44 24 V12 H56 V24 C71 29 63 38 79 57 C100 93 0 93 21 57 C37 38 29 29 44 24 Z'],
  ['toast', 'Torradinha', 'M23 43 C-5 9 105 9 77 43 V88 H23 Z'],
  ['icecream', 'Sorvetinho', 'M22 60 C6 46 13 32 29 31 C32 8 68 8 71 31 C87 32 94 46 78 60 L58 92 H42 Z'],
  ['planet', 'Planetinha', 'M20 58 A32 32 0 1 1 80 58 C108 48 103 80 66 83 A32 32 0 0 1 20 58 Z'],
] as const;
const expressions = ['Feliz', 'Animado', 'Piscando', 'Apaixonado', 'Dormindo', 'Surpreso'] as const;

export const characterAssets = bodyShapes.flatMap(([id, name, body]) => expressions.map((expression, index) => ({
  id: `mascot-${id}-${index}`,
  name: `${name} ${expression.toLowerCase()}`,
  category: 'Mascotes',
  tags: ['mascote', 'personagem', 'fofo', 'adesivo', 'ilustração', name, expression],
  viewBox: [100, 100] as [number, number],
  style: 'solid' as const,
  defaultColor: ['#6fa9ff', '#b69aff', '#ffb468', '#7bd9ba', '#ff96bc', '#ffd45f'][bodyShapes.findIndex(shape => shape[0] === id) % 6],
  paths: [
    { tag: 'ellipse' as const, attrs: { cx: 50, cy: 94, rx: 28, ry: 3, fill: '#28344a', opacity: .12 } },
    // Arms are separate paths so the outline remains readable at small sizes.
    index === 1
      ? path('M22 59 Q9 58 8 39 M78 59 Q91 58 92 39', 'none', '#28344a')
      : path('M22 61 Q8 60 8 72 M78 61 Q92 60 92 72', 'none', '#28344a'),
    path(body, 'currentColor', '#28344a'),
    ...(id === 'robot' ? [circle(50, 12, 5, '#ffce73'), path('M6 46 H15 V66 H6 Z M85 46 H94 V66 H85 Z', '#ffce73')] : []),
    ...(index === 3 ? [path('M29 49 C29 42 38 42 38 47 C38 42 47 42 47 49 L38 58 Z M54 49 C54 42 63 42 63 47 C63 42 72 42 72 49 L63 58 Z', '#ed4c80')]
      : index === 4 ? [path('M31 51 Q38 57 45 51 M56 51 Q63 57 70 51', 'none', '#28344a')]
      : [circle(38, 52, index === 5 ? 4.5 : 3.2, '#28344a'), index === 2 ? path('M57 52 Q63 46 68 52', 'none', '#28344a') : circle(63, 52, index === 5 ? 4.5 : 3.2, '#28344a')]),
    circle(30, 62, 5, '#ffacae'), circle(71, 62, 5, '#ffacae'),
    index === 5 ? circle(50, 67, 5, '#28344a') : index === 1
      ? path('M41 63 Q50 81 60 63 Z', '#28344a')
      : path('M42 63 Q50 72 59 63', 'none', '#28344a'),
    circle(32, 38, 4, '#ffffff'),
  ],
})));

export const illustrationAssets = [
  { id: 'creative-window', name: 'Janela criativa', paths: [path('M8 16 H92 V84 H8 Z', '#f4efff', '#28344a'), path('M8 31 H92', 'none', '#28344a'), circle(17, 24, 2, '#ffacae'), circle(25, 24, 2, '#ffce73'), circle(33, 24, 2, '#8cdbb3'), path('M20 69 L39 45 L55 62 L68 48 L82 69 Z'), circle(70, 41, 6, '#ffce73')] },
  { id: 'coffee-cup', name: 'Café com carinho', paths: [path('M22 38 H70 V65 Q70 83 46 83 Q22 83 22 65 Z', 'currentColor', '#28344a'), path('M70 44 C96 39 96 72 70 67 M34 27 Q24 18 34 9 M49 27 Q39 18 49 9', 'none', '#28344a'), path('M15 89 H79', 'none', '#28344a'), circle(37, 56, 2.5, '#28344a'), circle(55, 56, 2.5, '#28344a'), path('M40 64 Q46 70 52 64', 'none', '#28344a')] },
  { id: 'potted-plant', name: 'Planta de mesa', paths: [path('M49 64 V25 M49 43 C18 47 15 24 20 18 C46 18 49 33 49 43 M50 54 C78 57 86 33 80 27 C56 27 50 42 50 54', 'currentColor', '#28344a'), path('M29 62 H72 L65 91 H36 Z', '#efb88e', '#28344a')] },
  { id: 'rocket', name: 'Foguete de ideias', paths: [path('M37 72 L29 91 L49 80 L65 91 L61 70', '#ffce73', '#28344a'), path('M32 59 L18 75 V48 L34 37 M66 59 L81 75 V48 L65 37', 'currentColor', '#28344a'), path('M49 8 C24 27 28 57 37 74 H61 C72 55 75 28 49 8 Z', '#f4efff', '#28344a'), circle(49, 38, 10, 'currentColor'), circle(46, 35, 3, '#ffffff')] },
  { id: 'chat-friends', name: 'Conversa e conexão', paths: [path('M7 17 H69 V56 H32 L18 69 V56 H7 Z', 'currentColor', '#28344a'), path('M42 43 H93 V81 H82 V93 L68 81 H42 Z', '#ffce73', '#28344a'), circle(22, 36, 3, '#ffffff'), circle(37, 36, 3, '#ffffff'), circle(52, 36, 3, '#ffffff'), path('M53 58 H82 M53 69 H74', 'none', '#28344a')] },
  { id: 'open-book', name: 'Livro aberto', paths: [path('M50 28 Q27 13 7 25 V79 Q29 69 50 84 Q71 69 93 79 V25 Q73 13 50 28 Z', '#fff6df', '#28344a'), path('M50 28 V84 M18 38 Q31 32 41 40 M18 51 Q31 45 41 53 M18 64 Q31 58 41 66 M60 40 Q73 32 83 38 M60 53 Q73 45 83 51 M60 66 Q73 58 83 64', 'none', '#28344a')] },
  { id: 'gift-box', name: 'Presente especial', paths: [path('M16 43 H84 V90 H16 Z', 'currentColor', '#28344a'), path('M10 32 H90 V49 H10 Z', '#ffce73', '#28344a'), path('M45 32 C8 35 22 0 43 17 L50 32 C91 34 77 0 57 17 L50 32 M50 49 V90', 'none', '#28344a')] },
  { id: 'idea-bulb', name: 'Lâmpada de ideias', paths: [path('M36 67 C7 41 32 14 50 18 C77 14 92 43 64 67 V78 H36 Z', '#ffce73', '#28344a'), path('M38 85 H62 M43 92 H57 M50 4 V10 M12 18 L20 24 M80 24 L88 18 M4 43 H13 M87 43 H96 M44 76 V51 L36 43 M56 76 V51 L64 43', 'none', '#28344a')] },
].map(asset => ({ ...asset, category: 'Ilustrações', tags: ['ilustração', 'desenho', 'criativo', 'adesivo', asset.name], viewBox: [100, 100] as [number, number], style: 'solid' as const }));
