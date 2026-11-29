import stockPhotos from './data/stock-photos.json';
import { element as el, uid } from './model';
import type { DesignElement, Template } from './model';
import { premiumTemplates, editorialPhotos } from './premiumTemplates';
import { curatedTemplates } from './curatedTemplates';
import { whiteboardTemplates } from './whiteboardTemplates';
import { studioTemplates } from './studioTemplates';

const text = (
  value: string,
  x: number,
  y: number,
  w: number,
  size: number,
  fill: string,
  extra: Partial<DesignElement> = {},
) =>
  el('text', {
    text: value,
    name: value.split('\n')[0].slice(0, 30),
    x,
    y,
    width: w,
    height: size * 1.3 * value.split('\n').length,
    fontSize: size,
    fontFamily: 'DM Sans',
    fontWeight: 400,
    lineHeight: 1.1,
    fill,
    ...extra,
  });
const rect = (
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  radius = 0,
  extra: Partial<DesignElement> = {},
) => el('rect', { x, y, width, height, fill, radius, ...extra });
const circle = (
  x: number,
  y: number,
  size: number,
  fill: string,
  extra: Partial<DesignElement> = {},
) => el('ellipse', { x, y, width: size, height: size, fill, ...extra });
function template(
  id: string,
  title: string,
  category: string,
  width: number,
  height: number,
  background: string,
  elements: DesignElement[],
): Template {
  return {
    id,
    title,
    category,
    width,
    height,
    color: background,
    page: { id: uid(), name: title, background, elements },
  };
}
export const templates: Template[] = [...studioTemplates, ...premiumTemplates, ...curatedTemplates, ...whiteboardTemplates];

export const formTemplates: Template[] = [
  template('form-newsletter', 'Newsletter da marca', 'Empresa', 1080, 1080, '#eef2ff', [
    rect(76, 86, 928, 908, '#ffffff', 26),
    circle(814, 117, 120, '#dce7ff'),
    text('SUA MARCA', 130, 142, 520, 25, '#5262d9', { fontFamily: 'Montserrat', fontWeight: 700, letterSpacing: 3 }),
    text('Ideias boas,\ndireto na sua caixa.', 130, 256, 800, 76, '#1d2548', { fontFamily: 'Playfair Display', fontWeight: 700, lineHeight: 1.08 }),
    text('Uma seleção mensal de novidades, dicas e inspiração.', 132, 463, 790, 28, '#666d85', { fontFamily: 'Inter' }),
    text('SEU NOME', 132, 568, 816, 18, '#404762', { fontWeight: 700, letterSpacing: 1 }),
    rect(132, 601, 816, 70, '#fbfcff', 12, { stroke: '#d9deed', strokeWidth: 2 }),
    text('Digite seu nome', 158, 627, 760, 20, '#9298aa'),
    text('SEU E-MAIL', 132, 710, 816, 18, '#404762', { fontWeight: 700, letterSpacing: 1 }),
    rect(132, 744, 816, 70, '#fbfcff', 12, { stroke: '#d9deed', strokeWidth: 2 }),
    text('voce@exemplo.com', 158, 770, 760, 20, '#9298aa'),
    rect(132, 858, 816, 76, '#5262d9', 13),
    text('QUERO RECEBER', 154, 884, 770, 23, '#ffffff', { textAlign: 'center', fontWeight: 700, letterSpacing: 2 }),
  ]),
  template('form-contact', 'Contato profissional', 'Empresa', 1080, 1080, '#f5eee6', [
    text('VAMOS CONVERSAR?', 90, 90, 900, 22, '#8b4d36', { textAlign: 'center', fontWeight: 700, letterSpacing: 4 }),
    text('Conte o que você\nprecisa criar.', 90, 184, 900, 68, '#372c29', { fontFamily: 'Playfair Display', textAlign: 'center', lineHeight: 1.08 }),
    text('NOME', 120, 408, 840, 18, '#625751', { fontWeight: 700, letterSpacing: 2 }),
    rect(120, 441, 840, 72, '#fffdfa', 10, { stroke: '#dfd1c3', strokeWidth: 2 }),
    text('Seu nome', 146, 467, 785, 20, '#a79a8e'),
    text('E-MAIL', 120, 550, 840, 18, '#625751', { fontWeight: 700, letterSpacing: 2 }),
    rect(120, 583, 840, 72, '#fffdfa', 10, { stroke: '#dfd1c3', strokeWidth: 2 }),
    text('seu@email.com', 146, 609, 785, 20, '#a79a8e'),
    text('SUA MENSAGEM', 120, 693, 840, 18, '#625751', { fontWeight: 700, letterSpacing: 2 }),
    rect(120, 726, 840, 170, '#fffdfa', 10, { stroke: '#dfd1c3', strokeWidth: 2 }),
    text('Escreva sua ideia aqui…', 146, 752, 785, 20, '#a79a8e'),
    rect(338, 932, 404, 68, '#8b4d36', 34),
    text('ENVIAR MENSAGEM', 358, 955, 364, 20, '#ffffff', { textAlign: 'center', fontWeight: 700, letterSpacing: 2 }),
  ]),
  template('form-quiz', 'Quiz de conhecimentos', 'Ensino', 1080, 1080, '#f4faef', [
    rect(72, 70, 936, 940, '#ffffff', 24),
    rect(72, 70, 936, 180, '#08a65a', 24),
    text('DESAFIO RÁPIDO', 120, 112, 840, 20, '#d7ffe7', { textAlign: 'center', fontWeight: 700, letterSpacing: 4 }),
    text('Você sabe a resposta?', 110, 158, 860, 46, '#ffffff', { textAlign: 'center', fontFamily: 'Poppins', fontWeight: 700 }),
    text('1  •  QUAL É A RESPOSTA CORRETA?', 120, 302, 840, 21, '#293d32', { fontWeight: 700 }),
    ...['A.  Primeira alternativa', 'B.  Segunda alternativa', 'C.  Terceira alternativa'].flatMap((label, index) => [
      rect(120, 350 + index * 83, 840, 62, index === 1 ? '#def6df' : '#f2f7f0', 12, { stroke: '#d8e9d7', strokeWidth: 1 }),
      text(label, 146, 372 + index * 83, 790, 20, '#43564a', { fontFamily: 'Nunito', fontWeight: 700 }),
    ]),
    text('2  •  ESCREVA UMA FRASE PARA EXPLICAR', 120, 632, 840, 21, '#293d32', { fontWeight: 700 }),
    rect(120, 676, 840, 126, '#fbfdf9', 12, { stroke: '#cbdcca', strokeWidth: 2 }),
    text('Sua resposta…', 146, 701, 790, 20, '#9aa69b'),
    rect(300, 866, 480, 76, '#c5ef81', 38),
    text('CONFERIR RESPOSTAS', 330, 892, 420, 22, '#24422f', { textAlign: 'center', fontWeight: 700, letterSpacing: 1 }),
  ]),
  template('form-true-false', 'Verdadeiro ou falso', 'Ensino', 1080, 1080, '#e9f4eb', [
    rect(84, 74, 912, 932, '#ffffff', 26),
    text('APRENDA BRINCANDO', 126, 122, 828, 20, '#13854b', { textAlign: 'center', fontWeight: 700, letterSpacing: 4 }),
    text('Verdadeiro ou\nfalso?', 126, 194, 828, 62, '#163728', { textAlign: 'center', fontFamily: 'Poppins', fontWeight: 700, lineHeight: 1.05 }),
    text('A água ferve a 100 °C ao nível do mar.', 146, 390, 788, 31, '#34483d', { textAlign: 'center', fontFamily: 'Nunito' }),
    rect(146, 480, 370, 105, '#e6f6e6', 16),
    text('VERDADEIRO', 164, 517, 334, 23, '#087a42', { textAlign: 'center', fontWeight: 700 }),
    rect(564, 480, 370, 105, '#f2eafa', 16),
    text('FALSO', 582, 517, 334, 23, '#69449b', { textAlign: 'center', fontWeight: 700 }),
    text('Explique sua escolha:', 146, 670, 788, 22, '#415548', { fontWeight: 700 }),
    rect(146, 714, 788, 154, '#fbfdfb', 12, { stroke: '#d7e6d9', strokeWidth: 2 }),
    text('Escreva aqui…', 170, 739, 738, 20, '#9ba99d'),
    text('PRÓXIMA PERGUNTA  →', 146, 917, 788, 19, '#13854b', { textAlign: 'center', fontWeight: 700, letterSpacing: 2 }),
  ]),
  template('form-rsvp', 'Confirmação de presença', 'Eventos', 1080, 1080, '#fff2ea', [
    circle(795, 82, 190, '#fbd0bb'),
    text('VOCÊ ESTÁ CONVIDADO', 90, 100, 900, 20, '#a14a31', { textAlign: 'center', fontWeight: 700, letterSpacing: 4 }),
    text('Vamos celebrar\njuntos!', 90, 178, 900, 74, '#472b29', { fontFamily: 'Playfair Display', textAlign: 'center', lineHeight: 1.05 }),
    text('SÁBADO, 18 DE OUTUBRO  •  19H', 120, 378, 840, 20, '#a14a31', { textAlign: 'center', fontWeight: 700, letterSpacing: 2 }),
    text('Casa Jardim · Rua das Flores, 120', 120, 424, 840, 21, '#74605b', { textAlign: 'center' }),
    text('SEU NOME', 140, 538, 800, 17, '#664943', { fontWeight: 700, letterSpacing: 2 }),
    rect(140, 568, 800, 68, '#fffaf7', 12, { stroke: '#ead7cc', strokeWidth: 2 }),
    text('Digite seu nome', 164, 591, 752, 19, '#a9948b'),
    text('VOCÊ VAI?', 140, 677, 800, 17, '#664943', { fontWeight: 700, letterSpacing: 2 }),
    rect(140, 710, 388, 76, '#f8e5dc', 14),
    text('SIM, ESTAREI LÁ', 160, 737, 348, 20, '#8b4030', { textAlign: 'center', fontWeight: 700 }),
    rect(552, 710, 388, 76, '#f8e5dc', 14),
    text('NÃO PODEREI IR', 572, 737, 348, 20, '#8b4030', { textAlign: 'center', fontWeight: 700 }),
    rect(310, 852, 460, 72, '#a14a31', 36),
    text('CONFIRMAR PRESENÇA', 332, 877, 416, 20, '#ffffff', { textAlign: 'center', fontWeight: 700, letterSpacing: 1 }),
  ]),
  template('form-feedback', 'Pesquisa de satisfação', 'Eventos', 1080, 1080, '#f0efff', [
    rect(70, 70, 940, 940, '#ffffff', 22),
    text('SUA OPINIÃO IMPORTA', 120, 124, 840, 20, '#554ad0', { textAlign: 'center', fontWeight: 700, letterSpacing: 4 }),
    text('Como foi sua\nexperiência?', 120, 196, 840, 65, '#282547', { textAlign: 'center', fontFamily: 'Poppins', fontWeight: 700, lineHeight: 1.05 }),
    text('Escolha uma nota de 1 a 5', 120, 390, 840, 22, '#77748d', { textAlign: 'center' }),
    ...[1, 2, 3, 4, 5].map((n) => [
      rect(110 + (n - 1) * 172, 442, 144, 94, n === 5 ? '#554ad0' : '#f1f0ff', 16),
      text(String(n), 126 + (n - 1) * 172, 470, 112, 27, n === 5 ? '#ffffff' : '#554ad0', { textAlign: 'center', fontSize: 30, fontWeight: 700 }),
    ]).flat(),
    text('O QUE PODEMOS MELHORAR?', 140, 624, 800, 18, '#413d68', { fontWeight: 700, letterSpacing: 2 }),
    rect(140, 660, 800, 170, '#fbfaff', 12, { stroke: '#dfddf4', strokeWidth: 2 }),
    text('Conte para nós…', 164, 685, 752, 20, '#9692aa'),
    rect(320, 870, 440, 72, '#554ad0', 36),
    text('ENVIAR AVALIAÇÃO', 342, 895, 396, 20, '#ffffff', { textAlign: 'center', fontWeight: 700, letterSpacing: 2 }),
  ]),
];

export const photos = [
  ...stockPhotos.filter(photo => !new Set(['stock-ddhgglfmoaepkhkmoe','stock-hglpjeknbcbgnjeofc','stock-jglmghnjmemomakkko','stock-aeedhjmidmgmbejhdi','stock-kfkigmdcdaagbijlie','stock-phcfldpfhdcijfgoij','stock-himljlcicgbkckeifc','stock-oohljjmendihjfpoaf']).has(photo.id)).map(photo => ({...photo, title: `${photo.category} · ${photo.title}`})),
  ...editorialPhotos,
  {
    id: 'interior',
    title: 'Casa com luz natural',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0',
  },
  {
    id: 'coast',
    title: 'O azul do oceano',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1518837695005-2083093ee35b',
  },
  {
    id: 'flowers',
    title: 'Flores delicadas',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946',
  },
  {
    id: 'mountain',
    title: 'Entre montanhas',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b',
  },
  {
    id: 'portrait',
    title: 'Retrato criativo',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb',
  },
  {
    id: 'orange',
    title: 'Laranjas frescas',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1611080626919-7cf5a9dbab5b',
  },
  {
    id: 'leaves',
    title: 'Verde que inspira',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1501004318641-b39e6451bec6',
  },
  {
    id: 'building',
    title: 'Linhas e arquitetura',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1487958449943-2429e8be8625',
  },
  {
    id: 'coffee',
    title: 'Café artesanal',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1442512595331-e89e73853f31',
  },
  {
    id: 'art-studio',
    title: 'Ateliê em criação',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f',
  },
  {
    id: 'cuisine',
    title: 'Mesa fresca',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1547592180-85f173990554',
  },
  {
    id: 'skincare',
    title: 'Cuidado essencial',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1601049541289-9b1b7bbbfe19',
  },
  {
    id: 'salon',
    title: 'Estúdio de beleza',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1560066984-138dadb4c035',
  },
  {
    id: 'audio-studio',
    title: 'Estúdio de podcast',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04',
  },
];
