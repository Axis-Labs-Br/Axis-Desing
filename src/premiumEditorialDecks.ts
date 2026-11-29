import { element, uid } from './model';
import type { DesignElement, DesignPage, Template } from './model';
const paper = '#F4F0E8',
  ink = '#292724',
  accent = '#8B4D36',
  muted = '#6E6962',
  soft = '#E5DFD5';
const rect = (x: number, y: number, width: number, height: number, fill: string) =>
  element('rect', { x, y, width, height, fill });
const text = (
  value: string,
  x: number,
  y: number,
  width: number,
  size: number,
  extra: Partial<DesignElement> = {},
) =>
  element('text', {
    name: value.split('\n')[0],
    text: value,
    x,
    y,
    width,
    height: size * 1.18 * value.split('\n').length,
    fontSize: size,
    fontFamily: 'Lora',
    fontWeight: 400,
    lineHeight: 1.15,
    fill: ink,
    ...extra,
  });
const label = (value: string, x: number, y: number, width = 1200) =>
  text(value, x, y, width, 21, {
    fontFamily: 'Inter',
    fontWeight: 500,
    letterSpacing: 2,
    fill: accent,
  });
const body = (value: string, x: number, y: number, width: number, size = 29) =>
  text(value, x, y, width, size, {
    fontFamily: 'Inter',
    fill: muted,
    lineHeight: 1.4,
    height: size * 1.5 * value.split('\n').length,
  });
const photo = (name: string, x: number, y: number, width: number, height: number) =>
  element('image', {
    name: 'Fotografia de arquitetura',
    src: `/photos/${name}.jpg`,
    x,
    y,
    width,
    height,
    imageFit: 'cover',
  });

function page(
  name: string,
  number: number,
  elements: DesignElement[],
  background = paper,
): DesignPage {
  return {
    id: uid(),
    name,
    background,
    elements: [
      ...elements,
      rect(112, 1002, 1696, 1, background === ink ? '#5B544C' : soft),
      text('FORMA / PORTFÓLIO EDITORIAL', 112, 1025, 1100, 16, {
        fontFamily: 'Inter',
        fill: background === ink ? paper : muted,
        letterSpacing: 1.5,
      }),
      text(String(number).padStart(2, '0'), 1738, 1020, 70, 20, {
        fontFamily: 'Inter',
        fill: background === ink ? paper : muted,
        textAlign: 'right',
      }),
    ],
  };
}
const pages = [
  page('Capa · Arquitetura para viver', 1, [
    photo('deck-architecture', 1030, 0, 890, 1080),
    rect(0, 0, 1030, 1080, paper),
    label('FORMA / ESTÚDIO DE ARQUITETURA', 112, 104, 850),
    rect(112, 204, 78, 3, accent),
    text('Arquitetura\npara viver.', 104, 304, 910, 145, { letterSpacing: -4 }),
    body(
      'Um portfólio sobre espaço, matéria\ne a vida que acontece entre eles.',
      114,
      714,
      810,
      30,
    ),
  ]),
  page('Índice · Um olhar sobre o projeto', 2, [
    label('CONTEÚDO', 112, 102),
    text('Um olhar sobre\no projeto.', 107, 202, 850, 100, { letterSpacing: -2 }),
    body('Da intenção ao detalhe: acompanhe\no percurso de uma ideia.', 112, 498, 780),
    ...[
      'Nossa perspectiva',
      'O espaço e suas relações',
      'Matéria e luz',
      'Como trabalhamos',
    ].flatMap((title, i) => [
      label(`0${i + 1}`, 1090, 230 + i * 150, 100),
      text(title, 1198, 219 + i * 150, 600, 40),
      rect(1090, 301 + i * 150, 718, 1, soft),
    ]),
  ]),
  page('Manifesto · A vida vem primeiro', 3, [
    photo('editorial-architecture', 112, 115, 670, 780),
    label('NOSSA PERSPECTIVA', 908, 140, 850),
    text('A vida vem\nprimeiro.', 900, 258, 880, 105, { letterSpacing: -2 }),
    body(
      'Projetar é observar a rotina,\ncompreender desejos e encontrar\nespaço para o que importa.',
      908,
      572,
      800,
      31,
    ),
    body('Substitua este texto pela visão do seu estúdio.', 908, 840, 800, 22),
  ]),
  page('Projeto · Contexto e intenção', 4, [
    label('PROJETO EM DESTAQUE', 112, 100),
    text('Contexto e intenção.', 107, 181, 1680, 96, { letterSpacing: -2 }),
    photo('deck-project', 112, 349, 1024, 570),
    label('O PONTO DE PARTIDA', 1244, 366, 550),
    body('Nome do projeto\nLocal / Ano\nTipo de intervenção', 1244, 426, 530, 28),
    rect(1244, 628, 560, 1, soft),
    body(
      'Apresente o contexto e os objetivos\nreais deste projeto. Destaque uma\nescolha que organize a experiência.',
      1244,
      688,
      560,
      27,
    ),
  ]),
  page(
    'Seção · Matéria e luz',
    5,
    [
      label('02 / DETALHES QUE CONSTROEM O TODO', 112, 108),
      text('Matéria\ne luz.', 102, 270, 1030, 170, {
        fill: paper,
        letterSpacing: -4,
        lineHeight: 1.02,
      }),
      photo('deck-architecture', 1218, 206, 590, 650),
      body(
        'Texturas, proporções e o tempo\ntransformando a experiência do lugar.',
        112,
        792,
        1000,
        30,
      ),
    ].map((e) => (e.kind === 'text' && e.fontFamily === 'Inter' ? { ...e, fill: '#C8BBAA' } : e)),
    ink,
  ),
  page('Princípios · Três escolhas essenciais', 6, [
    label('DO CONCEITO À EXPERIÊNCIA', 112, 100),
    text('Três escolhas essenciais.', 107, 194, 1696, 92, { letterSpacing: -2 }),
    ...[
      ['01', 'Proporção', 'Uma relação cuidadosa entre\ncorpo, escala e movimento.'],
      ['02', 'Materialidade', 'Texturas que respondem ao uso\ne ganham caráter com o tempo.'],
      ['03', 'Luz natural', 'A luz como parte do projeto,\ntransformando a leitura do espaço.'],
    ].flatMap(([n, title, description], i) => {
      const x = 112 + i * 580;
      return [
        rect(x, 417, 536, 1, accent),
        text(n, x, 459, 500, 93, { fill: accent }),
        text(title, x, 610, 536, 48),
        body(description, x, 714, 536, 26),
      ];
    }),
  ]),
  page('Processo · Da escuta ao detalhe', 7, [
    label('COMO TRABALHAMOS', 112, 100),
    text('Da escuta\nao detalhe.', 107, 213, 810, 110, { letterSpacing: -2 }),
    body('Um processo claro para conectar\nintenção, decisões e execução.', 112, 556, 800, 30),
    ...[
      ['Escutar', 'Entender o contexto, as pessoas\ne as necessidades do projeto.'],
      ['Desenvolver', 'Explorar alternativas e definir\nas escolhas com clareza.'],
      ['Detalhar', 'Traduzir a direção aprovada\nem soluções para a execução.'],
    ].flatMap(([title, description], i) => [
      label(`0${i + 1}`, 1060, 205 + i * 228, 100),
      text(title, 1180, 195 + i * 228, 620, 45),
      body(description, 1180, 264 + i * 228, 620, 25),
      rect(1060, 371 + i * 228, 748, 1, soft),
    ]),
  ]),
  page('Encerramento · Vamos conversar', 8, [
    photo('deck-architecture', 1136, 0, 784, 1080),
    rect(0, 0, 1136, 1080, paper),
    label('PRÓXIMO CAPÍTULO', 112, 110),
    text('Vamos pensar\no seu espaço?', 104, 302, 980, 118, { letterSpacing: -3 }),
    body('Uma boa conversa é o começo\nde um projeto com sentido.', 112, 651, 940, 31),
    rect(112, 807, 912, 1, soft),
    body('Seu nome / Estúdio\nseuemail@exemplo.com · seusite.com.br', 112, 850, 940, 23),
  ]),
];
export const premiumEditorialDecks: Template[] = [
  {
    id: 'premium-forma-editorial',
    title: 'Forma · Portfólio de arquitetura',
    category: 'Apresentações',
    width: 1920,
    height: 1080,
    color: paper,
    page: pages[0],
    pages,
    featured: true,
  },
];
