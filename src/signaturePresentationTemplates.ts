import { element, uid } from './model';
import type { DesignElement, DesignPage, Template } from './model';

const navy = '#172f44', stone = '#f1eee7', silver = '#b8c7cf', blue = '#244fc4';
const text = (value: string, x: number, y: number, width: number, size: number, options: Partial<DesignElement> = {}) =>
  element('text', { name: value.split('\n')[0], text: value, x, y, width, height: size * 1.3 * value.split('\n').length,
    fontFamily: 'DM Sans', fontSize: size, fill: navy, lineHeight: 1.16, ...options });
const serif = (value: string, x: number, y: number, width: number, size: number, options: Partial<DesignElement> = {}) =>
  text(value, x, y, width, size, { fontFamily: 'Georgia', ...options });
const rect = (x: number, y: number, width: number, height: number, fill: string, options: Partial<DesignElement> = {}) =>
  element('rect', { x, y, width, height, fill, ...options });
const photo = (file: string, x: number, y: number, width: number, height: number) =>
  element('image', { name: 'Fotografia do projeto', src: `/photos/${file}.jpg`, x, y, width, height, imageFit: 'cover' });
const page = (name: string, background: string, elements: DesignElement[]): DesignPage => ({ id: uid(), name, background, elements });
const caption = (value: string, x: number, y: number, width: number, fill = navy) => text(value, x, y, width, 23, { fill });
const footer = (name: string, number: number, fill = navy) => [
  caption(name, 88, 1007, 1400, fill), caption(String(number).padStart(2, '0'), 1740, 1007, 92, fill),
];

const spaces = [
  page('Capa', stone, [
    photo('editorial-architecture', 740, 0, 1180, 1080),
    rect(0, 0, 770, 1080, navy),
    caption('Vértice / Arquitetura e interiores', 88, 83, 620, '#e8edf0'),
    serif('Entre\nespaços.', 80, 315, 760, 152, { fill: '#ffffff', letterSpacing: -5, lineHeight: .98 }),
    rect(88, 760, 90, 3, silver),
    text('Luz, matéria e tempo.\nUm olhar sobre o habitar.', 88, 804, 610, 32, { fill: '#e8edf0', lineHeight: 1.4 }),
    caption('Seleção de projetos / 2026', 88, 1007, 620, '#e8edf0'),
  ]),
  page('Ponto de vista', stone, [
    caption('Nosso ponto de vista', 88, 84, 1100),
    serif('Um espaço muda\nquando a vida\nacontece nele.', 80, 222, 1100, 113, { letterSpacing: -2, lineHeight: 1.04 }),
    photo('interior', 1230, 182, 602, 680),
    text('Projetamos a partir dos gestos de quem vai morar. Da primeira conversa à escolha dos materiais, cada decisão deve tornar o cotidiano mais simples.', 96, 716, 930, 32, { lineHeight: 1.45 }),
    ...footer('Vértice / O que orienta nosso trabalho', 2),
  ]),
  page('Casa Jardim', '#ffffff', [
    photo('interior', 0, 0, 1160, 1080),
    caption('Residencial / Projeto em destaque', 1240, 100, 590),
    serif('Casa\nJardim', 1230, 256, 600, 119, { lineHeight: 1.02 }),
    rect(1240, 590, 590, 1, '#b6c0c8'),
    caption('O pedido', 1240, 636, 590),
    text('Criar ambientes integrados,\nsem abrir mão de privacidade.', 1240, 691, 590, 31, { lineHeight: 1.4 }),
    text('A resposta', 1240, 823, 590, 23),
    text('Luz natural, materiais duráveis\ne espaços que se adaptam.', 1240, 874, 590, 31, { lineHeight: 1.4 }),
  ]),
  page('Materialidade', stone, [
    caption('Uma paleta que atravessa o tempo', 88, 83, 1600),
    serif('Matéria em equilíbrio.', 80, 175, 1740, 108, { letterSpacing: -3 }),
    photo('deck-craft', 88, 384, 850, 542),
    ...[['Pedra', '#cec9bb', navy], ['Madeira', '#805c40', '#ffffff'], ['Metal', navy, '#ffffff']].flatMap(([name, fill, ink], i) => [
      rect(1000 + i * 284, 384, 264, 400, fill),
      serif(name, 1024 + i * 284, 654, 224, 39, { fill: ink }),
    ]),
    text('Texturas naturais, poucos acabamentos e uma relação cuidadosa entre o que absorve e o que reflete a luz.', 1000, 835, 820, 31, { lineHeight: 1.4 }),
    ...footer('Vértice / Materialidade', 4),
  ]),
  page('Como projetamos', navy, [
    caption('Da conversa ao espaço construído', 88, 84, 1740, '#dce6ec'),
    serif('Escutar. Desenhar. Habitar.', 80, 221, 1760, 99, { fill: '#ffffff', letterSpacing: -2 }),
    ...[
      ['Escuta', 'Entender as rotinas, os desejos e os limites de cada projeto.'],
      ['Projeto', 'Testar plantas, luz e materiais antes de definir a solução.'],
      ['Entrega', 'Acompanhar os detalhes que fazem a ideia chegar à obra.'],
    ].flatMap(([heading, body], i) => [
      rect(88 + i * 592, 476, 548, 1, '#8fa9ba'),
      serif(heading, 88 + i * 592, 531, 548, 59, { fill: '#ffffff' }),
      text(body, 88 + i * 592, 655, 510, 31, { fill: '#dce6ec', lineHeight: 1.5 }),
    ]),
    ...footer('Vértice / Nosso processo', 5, '#dce6ec'),
  ]),
  page('Contato', stone, [
    photo('deck-architecture', 1050, 0, 870, 1080),
    caption('Vértice / Arquitetura e interiores', 88, 84, 880),
    serif('Vamos pensar\no seu espaço?', 80, 291, 940, 109, { letterSpacing: -3 }),
    text('Seu projeto começa com uma conversa.', 88, 647, 840, 33),
    rect(88, 795, 848, 1, '#9caeb9'),
    text('contato@seuestudio.com\n(00) 00000-0000', 88, 841, 840, 31, { lineHeight: 1.5 }),
  ]),
];

const launch = [
  page('Capa', '#ffffff', [
    photo('deck-project', 1110, 0, 810, 1080),
    rect(0, 0, 1110, 1080, blue),
    caption('Plano de campanha / Apresentação criativa', 88, 84, 940, '#ffffff'),
    text('É hora de\nser visto.', 76, 307, 1020, 151, { fill: '#ffffff', fontWeight: 800, letterSpacing: -7, lineHeight: 1.01 }),
    text('Uma ideia central.\nUma campanha que se reconhece.', 88, 784, 920, 34, { fill: '#ffffff', lineHeight: 1.4 }),
    caption('Seu estúdio / Nome do cliente', 88, 1007, 940, '#ffffff'),
  ]),
  page('Objetivo', '#ffffff', [
    caption('O desafio da campanha', 88, 84, 1740, blue),
    text('Não precisamos\nfalar mais alto.\nPrecisamos dizer\nalgo que importe.', 80, 229, 1120, 103, { fontWeight: 700, letterSpacing: -4, lineHeight: 1.06 }),
    rect(1260, 224, 572, 640, '#edf2ff'),
    text('O que queremos\nmudar?', 1308, 282, 480, 50, { fontWeight: 700, fill: blue }),
    text('Sair do reconhecimento superficial e mostrar, com clareza, por que essa marca faz parte da vida de quem a escolhe.', 1308, 473, 464, 34, { lineHeight: 1.45 }),
    ...footer('Plano de campanha / Objetivo', 2),
  ]),
  page('Ideia central', blue, [
    caption('O conceito criativo', 88, 84, 1740, '#ffffff'),
    text('Perto do\nque importa.', 76, 250, 1730, 162, { fill: '#ffffff', fontWeight: 800, letterSpacing: -7, lineHeight: 1.01 }),
    rect(88, 737, 1744, 2, '#b7caff'),
    text('Uma campanha sobre pequenos momentos reais. O produto aparece no contexto de uso, com uma linguagem direta e reconhecível.', 88, 808, 1300, 39, { fill: '#ffffff', lineHeight: 1.35 }),
    ...footer('Plano de campanha / Conceito', 3, '#ffffff'),
  ]),
  page('Sistema de peças', '#f3f5fa', [
    caption('Uma campanha, vários pontos de contato', 88, 84, 1740, blue),
    text('A mesma ideia.\nNo formato certo.', 80, 166, 1750, 98, { fontWeight: 750, letterSpacing: -4 }),
    rect(88, 450, 754, 440, blue),
    text('Perto do\nque importa.', 132, 521, 660, 78, { fontWeight: 750, fill: '#ffffff', letterSpacing: -3 }),
    caption('Post / Mensagem principal', 132, 830, 650, '#ffffff'),
    photo('deck-project', 896, 450, 410, 440),
    rect(1360, 450, 472, 440, '#ffffff'),
    text('Feito para\nfazer parte.', 1392, 512, 400, 49, { fontWeight: 750, fill: blue, letterSpacing: -1 }),
    text('Um detalhe do produto,\num uso real, uma razão\npara lembrar da marca.', 1392, 707, 400, 27, { lineHeight: 1.4 }),
    ...footer('Plano de campanha / Aplicações ilustrativas', 4),
  ]),
  page('Plano de produção', '#ffffff', [
    caption('Da aprovação à publicação', 88, 84, 1740, blue),
    text('Tudo pronto\npara entrar no ar.', 80, 185, 1700, 107, { fontWeight: 750, letterSpacing: -4 }),
    ...[['Pré-produção', 'Roteiro, referências e lista de cenas.'], ['Produção', 'Fotos e vídeos com a mesma direção visual.'], ['Desdobramentos', 'Formatos, revisão e calendário de publicação.']].flatMap(([heading, body], i) => [
      rect(88, 514 + i * 141, 1744, 1, '#c3cee2'),
      text(heading, 88, 545 + i * 141, 620, 40, { fontWeight: 700, fill: blue }),
      text(body, 785, 551 + i * 141, 1030, 31),
    ]),
    ...footer('Plano de campanha / Produção', 5),
  ]),
];

const deck = (id: string, title: string, pages: DesignPage[]): Template => ({ id, title, category: 'Apresentações', featured: true,
  width: 1920, height: 1080, color: pages[0].background, page: pages[0], pages });
export const signaturePresentationTemplates = [
  deck('signature-vertice-spaces', 'Vértice · Portfólio de arquitetura', spaces),
  deck('signature-launch-campaign', 'É hora de ser visto · Campanha criativa', launch),
];
