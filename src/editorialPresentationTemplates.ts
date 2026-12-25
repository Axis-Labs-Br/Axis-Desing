import { element, uid } from './model';
import type { DesignElement, DesignPage, Template } from './model';

const width = 1920;
const height = 1080;
const ink = '#231f1d';
const rust = '#79382d';
const sand = '#f6f0e6';
const dark = '#332326';

function text(value: string, x: number, y: number, w: number, size: number, options: Partial<DesignElement> = {}) {
  return element('text', {
    name: value.split('\n')[0], text: value, x, y, width: w, height: size * 1.35 * value.split('\n').length,
    fontFamily: 'Georgia', fontSize: size, fill: ink, lineHeight: 1.11, ...options,
  });
}

function rule(x: number, y: number, width: number, fill = rust, height = 2) {
  return element('rect', { x, y, width, height, fill });
}

function label(value: string, x: number, y: number, width: number, options: Partial<DesignElement> = {}) {
  return text(value, x, y, width, 22, { fontFamily: 'DM Sans', fontWeight: 700, letterSpacing: 2.2, fill: rust, ...options });
}

function archivePhoto(file: string, name: string, x: number, y: number, width: number, height: number) {
  return element('image', { name, src: `/photos/${file}.jpg`, imageFit: 'cover', x, y, width, height });
}

const page = (name: string, background: string, elements: DesignElement[]): DesignPage => ({
  id: uid(), name, background, elements,
});

function header(section: string, title: string) {
  return [label(section, 120, 92, 1680), text(title, 116, 166, 1680, 86, { fontWeight: 700 }), rule(120, 318, 1680)];
}

const historyPages = [
  page('Capa', dark, [
    archivePhoto('archive-book-of-hours', 'Livro de Horas · The Met', 1228, 101, 498, 790),
    rule(1107, 101, 1, '#896e68', 834),
    label('HISTÓRIA DA ESCRITA', 115, 135, 890, { fill: '#dbc09d' }),
    text('Da argila\nao livro', 105, 292, 960, 159, { fill: sand, lineHeight: 0.99, letterSpacing: -5 }),
    rule(115, 694, 830, '#896e68'),
    text('Como diferentes sociedades registraram\ne fizeram circular suas ideias.', 115, 736, 870, 37, { fill: '#efe1d2', lineHeight: 1.3 }),
    text('Seu nome · Turma', 115, 928, 830, 26, { fill: '#dbc09d', fontFamily: 'DM Sans' }),
    text('Gilles Hardouyn, Livro de Horas, 1518–21 · The Met', 1228, 912, 590, 19, { fill: '#dbc09d', fontFamily: 'DM Sans' }),
  ]),
  page('Leitura de um objeto', sand, [
    archivePhoto('archive-cuneiform', 'Tabuleta cuneiforme · The Met', 118, 116, 760, 734),
    text('Tabuleta cuneiforme de exercício escolar · The Met', 118, 875, 820, 21, { fontFamily: 'DM Sans' }),
    label('LEITURA DE UM OBJETO', 1020, 155, 750),
    text('Aprender a escrever\nna argila', 1016, 266, 815, 77, { fontWeight: 700 }),
    rule(1020, 519, 660),
    text('Esta tabuleta preserva marcas de um exercício escolar. Além das palavras, o próprio objeto ajuda a entender como a escrita era ensinada.', 1020, 583, 742, 39, { height: 260, lineHeight: 1.36 }),
  ]),
  page('Linha do tempo', sand, [
    ...header('LINHA DO TEMPO', 'Da escrita à impressão'),
    rule(182, 590, 1552, '#9f6a4b', 4),
    ...[
      ['c. 3200 a.C.', 'Primeiros registros', 'A escrita cuneiforme registra\ntransações na Mesopotâmia.'],
      ['século XI', 'Tipos móveis', 'Bi Sheng experimenta tipos\nmóveis de cerâmica na China.'],
      ['c. 1450', 'Imprensa europeia', 'Gutenberg combina tipos\nmóveis de metal e prensa.'],
    ].flatMap(([date, title, description], index) => {
      const x = 170 + index * 550;
      return [
        label(date, x, 480, 490),
        element('ellipse', { x, y: 579, width: 26, height: 26, fill: rust }),
        text(title, x, 651, 505, 47, { fontWeight: 700 }),
        text(description, x, 748, 510, 32),
      ];
    }),
  ]),
  page('Leitura de fontes', sand, [
    ...header('LEITURA DE FONTES', 'O que perguntar a um documento'),
    ...[
      ['Autoria', 'Quem produziu a fonte?\nPara quem ela foi escrita?'],
      ['Contexto', 'Em que momento surgiu?\nO que acontecia ao redor?'],
      ['Lacunas', 'Quais vozes aparecem?\nQuais ficaram de fora?'],
    ].flatMap(([title, body], index) => {
      const x = 120 + index * 575;
      return [rule(x, 472, 480, rust, 4), text(title, x, 510, 510, 62, { fontWeight: 700 }), text(body, x, 641, 510, 36)];
    }),
  ]),
  page('Discussão', dark, [
    rule(123, 150, 1670, '#896e68'),
    label('PARA DISCUTIR', 125, 192, 1660, { fill: '#dbc09d' }),
    text('O que fica de fora\nquando só olhamos\npara o que foi escrito?', 115, 326, 1670, 112, { fill: sand, lineHeight: 1.07 }),
    rule(123, 844, 1670, '#896e68'),
    text('Compare a tabuleta e o livro. Quem podia escrever, ler e guardar cada um?', 125, 896, 1660, 32, { fill: '#efe1d2' }),
  ]),
];

const olive = '#29382f';
const documentaryPages = [
  page('Capa', olive, [
    element('image', { name: 'Fotografia de abertura', src: '/photos/editorial-architecture.jpg', imageFit: 'cover', x: 970, y: 0, width: 950, height }),
    label('PESQUISA DE CAMPO', 110, 120, 800, { fill: '#e7cc9b' }),
    text('A cidade\nem camadas', 105, 320, 835, 120, { fill: '#f5eddb' }),
    rule(110, 750, 748, '#d1b58b'),
    text('Memória e arquitetura no espaço público', 110, 798, 758, 32, { fill: '#f5eddb' }),
  ]),
  page('Método', '#f6f2e8', [
    ...header('PESQUISA DE CAMPO', 'Como observar uma rua'),
    ...[
      ['Percurso', 'Escolha um trecho que possa\nser visitado a pé.'],
      ['Registro', 'Anote os materiais, usos e\nsinais de transformação.'],
      ['Comparação', 'Confronte suas observações\ncom fotografias anteriores.'],
    ].flatMap(([title, description], index) => {
      const x = 120 + index * 570;
      return [
        label(String(index + 1).padStart(2, '0'), x, 455, 430),
        text(title, x, 535, 485, 56, { fill: olive, fontWeight: 700 }),
        text(description, x, 663, 505, 36),
      ];
    }),
  ]),
  page('Registro fotográfico', '#f6f2e8', [
    element('image', { name: 'Fotografia de campo', src: '/photos/deck-architecture.jpg', imageFit: 'cover', x: 105, y: 96, width: 1030, height: 888 }),
    label('REGISTRO FOTOGRÁFICO', 1230, 160, 600),
    text('O que muda\ne o que fica', 1230, 301, 610, 76, { fill: olive }),
    rule(1230, 581, 540, olive),
    text('Descreva o detalhe que chamou sua atenção. Compare materiais, marcas de uso e alterações na fachada.', 1230, 640, 545, 35, { height: 250, lineHeight: 1.35 }),
  ]),
  page('Encerramento', olive, [
    label('PARA DISCUTIR', 125, 125, 1650, { fill: '#e7cc9b' }),
    text('Que parte da história\ndesta rua vale preservar?', 119, 334, 1682, 107, { fill: '#f5eddb' }),
    rule(125, 796, 1670, '#d1b58b'),
    text('Seu nome · Pesquisa de campo', 125, 850, 1550, 33, { fill: '#f5eddb' }),
  ]),
];

function deck(id: string, title: string, pages: DesignPage[]): Template {
  return {
    id, title, category: 'Apresentações', color: pages[0].background,
    featured: true, width, height, page: pages[0], pages,
  };
}

export const editorialPresentationTemplates = [
  deck('editorial-history-archive', 'Da argila ao livro · História', historyPages),
  deck('editorial-city-layers', 'A cidade em camadas · Ensaio documental', documentaryPages),
];
