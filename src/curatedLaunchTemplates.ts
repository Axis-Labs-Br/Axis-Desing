import { element, uid } from './model';
import type { DesignElement, DesignPage, Template } from './model';

const W = 1920;
const H = 1080;
const ink = '#212a31';
const muted = '#52616a';
const paper = '#f7f6f1';
const blue = '#285675';
const orange = '#a14e26';

function text(value: string, x: number, y: number, width: number, fontSize: number, style: Partial<DesignElement> = {}) {
  return element('text', {
    name: value.split('\n')[0], text: value, x, y, width, fontSize,
    height: fontSize * (1.36 * value.split('\n').length),
    fontFamily: 'DM Sans', fill: ink, lineHeight: 1.13, ...style,
  });
}
const rect = (x: number, y: number, width: number, height: number, fill: string) =>
  element('rect', { x, y, width, height, fill });
const photo = (file: string, name: string, x: number, y: number, width: number, height: number) =>
  element('image', { name, src: `/photos/${file}.jpg`, imageFit: 'cover', x, y, width, height });
const label = (value: string, x: number, y: number, width: number, fill = muted) =>
  text(value, x, y, width, 23, { fill, fontWeight: 700, letterSpacing: 2 });
const page = (name: string, background: string, elements: DesignElement[]): DesignPage =>
  ({ id: uid(), name, background, elements });

const reviewPages = [
  page('Capa', ink, [
    label('OPERAÇÕES / ABRIL A JUNHO', 112, 121, 1000, '#b9ccd8'),
    text('Balanço\ntrimestral', 106, 280, 1090, 130, { height: 365, fill: '#ffffff', fontFamily: 'Manrope', fontWeight: 700, letterSpacing: -4, lineHeight: 1.12 }),
    rect(114, 738, 934, 2, '#7c939f'),
    text('Resultados do atendimento e\nprioridades para o próximo ciclo', 114, 787, 1000, 36, { height: 150, fill: '#dee7ec', lineHeight: 1.35 }),
    rect(1320, 0, 600, H, '#dce7ec'),
    label('TEMPO DE RESPOSTA', 1388, 293, 470, blue),
    text('−18%', 1381, 371, 485, 134, { fill: blue, fontWeight: 700, letterSpacing: -5 }),
    text('frente ao trimestre\nanterior', 1388, 543, 440, 29, { fill: '#384b59' }),
    label('DADOS ILUSTRATIVOS', 1388, 937, 462, blue),
  ]),
  page('Indicadores', paper, [
    label('DESEMPENHO DO ATENDIMENTO', 112, 108, 1600, blue),
    text('A equipe respondeu mais rápido', 105, 183, 1710, 91, { fontWeight: 700, letterSpacing: -3 }),
    ...[
      ['4,1 h', 'Tempo médio de resposta', 'De 5,0 h no trimestre anterior'],
      ['92%', 'Solicitações no prazo', 'Meta trimestral de 90%'],
      ['1.280', 'Solicitações resolvidas', '208 a mais que no último ciclo'],
    ].flatMap(([metric, title, detail], index) => {
      const x = 112 + 583 * index;
      return [
        rect(x, 432, 520, 2, '#b7c1c6'),
        text(metric, x, 476, 530, 105, { fill: blue, fontWeight: 700 }),
        text(title, x, 650, 526, 39, { fontWeight: 700 }),
        text(detail, x, 732, 525, 28, { fill: muted }),
      ];
    }),
    label('EXEMPLO · SUBSTITUA PELOS DADOS DA EQUIPE', 112, 970, 1600),
  ]),
  page('Comparação mensal', paper, [
    label('SOLICITAÇÕES RESOLVIDAS', 112, 102, 1700, blue),
    text('Junho foi o mês mais forte', 105, 174, 1710, 93, { fontWeight: 700, letterSpacing: -3 }),
    ...[0, 200, 400, 600].flatMap(value => {
      const y = 846 - value * .69;
      return [rect(214, y, 955, 1, '#bec8cc'),
        text(String(value), 112, y - 16, 80, 24, { fill: muted, textAlign: 'right' })];
    }),
    ...[['Abril', 360], ['Maio', 410], ['Junho', 510]].flatMap(([month, value], index) => {
      const x = 294 + index * 284;
      const count = Number(value);
      return [
        rect(x, 846 - count * .69, 166, count * .69, index === 2 ? blue : '#8daab8'),
        text(String(count), x, 790 - count * .69, 166, 32, { textAlign: 'center', fontWeight: 700 }),
        text(String(month), x, 879, 166, 29, { textAlign: 'center', fill: muted }),
      ];
    }),
    rect(1262, 424, 3, 444, '#b7c1c6'),
    label('O QUE MUDOU', 1330, 442, 476, blue),
    text('Uma triagem diária ajudou a equipe a priorizar os pedidos antes do horário de pico.', 1330, 527, 453, 41, { height: 286, lineHeight: 1.28 }),
  ]),
  page('Plano de ação', '#dce7ec', [
    label('PRÓXIMO TRIMESTRE', 112, 102, 1700, blue),
    text('O que fazer agora', 105, 183, 1700, 100, { fontWeight: 700, letterSpacing: -3 }),
    ...[
      ['Julho', 'Mapear os pedidos recorrentes', 'Equipe de atendimento'],
      ['Agosto', 'Publicar respostas para as dúvidas mais comuns', 'Equipe de conteúdo'],
      ['Setembro', 'Revisar a meta de tempo de resposta', 'Coordenação de operações'],
    ].flatMap(([date, task, owner], index) => {
      const y = 423 + index * 154;
      return [
        rect(112, y, 1690, 2, '#9babba'),
        label(date.toUpperCase(), 112, y + 42, 310, blue),
        text(task, 365, y + 40, 1050, 36, { fontWeight: 700 }),
        text(owner, 1380, y + 44, 422, 27, { fill: muted, textAlign: 'right' }),
      ];
    }),
  ]),
];

const portfolioPages = [
  page('Capa', '#ede4d6', [
    photo('deck-craft', 'Fotografia do projeto', 842, 0, 1078, H),
    label('PORTFÓLIO / ESTÚDIO DE DESIGN', 104, 114, 722, '#6d452e'),
    text('Matéria\ne forma', 96, 301, 715, 133, { fontFamily: 'Georgia', letterSpacing: -5, fill: '#392b24' }),
    rect(104, 730, 632, 2, '#a5876a'),
    text('Identidade visual para uma coleção de papelaria artesanal', 104, 785, 624, 35, { height: 139, fill: '#5f493b' }),
  ]),
  page('Briefing', '#f7f3ea', [
    label('O PEDIDO', 112, 114, 1700, orange),
    text('Uma marca que pareça\nfeita à mão', 107, 249, 1040, 108, { fontFamily: 'Georgia', letterSpacing: -3 }),
    text('Criar a identidade de uma pequena coleção de papelaria. O mesmo sistema precisa funcionar na etiqueta, no catálogo e na loja.', 112, 653, 950, 40, { height: 196, lineHeight: 1.32, fill: '#594c40' }),
    photo('deck-project', 'Imagem de referência do projeto', 1220, 114, 580, 850),
  ]),
  page('Paleta e aplicação', '#f7f3ea', [
    label('SISTEMA VISUAL', 110, 105, 1700, orange),
    text('Da paleta à embalagem', 104, 173, 1700, 95, { fontFamily: 'Georgia', letterSpacing: -3 }),
    ...[
      ['Argila', '#a14e26', '#fff'],
      ['Areia', '#dfc7ad', '#342c23'],
      ['Carvão', '#2b2d2b', '#fff'],
    ].flatMap(([name, color, foreground], index) => {
      const x = 112 + index * 564;
      return [
        rect(x, 385, 564, 373, color),
        text(name, x + 39, 579, 480, 49, { fill: foreground, fontFamily: 'Georgia' }),
        label(color.toUpperCase(), x + 42, 664, 475, foreground),
      ];
    }),
    text('Argila marca os detalhes. Areia domina as superfícies. Carvão dá contraste ao texto.', 112, 823, 1700, 37, { fill: '#594c40' }),
  ]),
  page('Projeto entregue', '#292b29', [
    photo('deck-craft', 'Detalhe do projeto', 0, 0, 910, H),
    label('O QUE FOI ENTREGUE', 1040, 121, 760, '#dcc4a8'),
    text('Da etiqueta\nà vitrine', 1035, 282, 760, 110, { fontFamily: 'Georgia', fill: '#fff9ef' }),
    rect(1040, 640, 720, 2, '#867868'),
    text('Identidade visual, embalagem, catálogo de produtos e peças para divulgação da coleção.', 1040, 703, 720, 38, { height: 176, lineHeight: 1.3, fill: '#eee0ce' }),
  ]),
];

function deck(id: string, title: string, pages: DesignPage[]): Template {
  return { id, title, category: 'Apresentações', featured: true, width: W, height: H, color: pages[0].background, page: pages[0], pages };
}

export const curatedLaunchTemplates = [
  deck('curated-quarterly-review', 'Balanço trimestral · Relatório de desempenho', reviewPages),
  deck('curated-matter-portfolio', 'Matéria e forma · Portfólio de projeto', portfolioPages),
];
