import { element, uid } from './model';
import type { DesignElement, DesignPage, Template } from './model';

const text = (value: string, x: number, y: number, width: number, size: number, ink: string,
  extra: Partial<DesignElement> = {}) => element('text', {
  name: value.split('\n')[0], text: value, x, y, width,
  height: size * 1.4 * value.split('\n').reduce((count, line) => count + Math.max(1, Math.ceil(line.length * size * 0.58 / width)), 0),
  fontSize: size, fontFamily: 'Manrope', fontWeight: 400, lineHeight: 1.12, fill: ink, ...extra,
});
const rect = (x: number, y: number, width: number, height: number, fill: string, extra: Partial<DesignElement> = {}) =>
  element('rect', { x, y, width, height, fill, ...extra });
const photo = (id: string, x: number, y: number, width: number, height: number) =>
  element('image', { name: 'Fotografia da coleção', src: `/photos/${id}.jpg`, x, y, width, height, imageFit: 'cover' });

interface Collection {
  id: string; name: string; brand: string; heading: string; detail: string;
  image: string; paper: string; ink: string; accent: string; font: string;
}

const collections: Collection[] = [
  { id: 'architecture', name: 'Arquitetura essencial', brand: 'Forma arquitetura', heading: 'Espaços para\nviver melhor.', detail: 'Arquitetura que traduz o seu jeito de viver.\nConheça nossos projetos.', image: 'editorial-architecture', paper: '#eeeae0', ink: '#303e31', accent: '#56613f', font: 'DM Sans' },
  { id: 'skincare', name: 'Beleza natural', brand: 'essenza · cuidado natural', heading: 'O essencial\npara sua pele.', detail: 'Rituais simples. Ingredientes essenciais.\nConheça a nova coleção.', image: 'editorial-skincare', paper: '#f3ede3', ink: '#584636', accent: '#786044', font: 'Playfair Display' },
  { id: 'coffee', name: 'Café de origem', brand: 'Origem café', heading: 'Bom café.\nBoas histórias.', detail: 'Café de origem e tempo para aproveitar.\nEsperamos por você.', image: 'editorial-cafe', paper: '#f4dfbe', ink: '#4b281c', accent: '#75432a', font: 'Bitter' },
  { id: 'wellness', name: 'Retiro & bem-estar', brand: 'Sereno retiros', heading: 'Desacelere.\nReconecte.', detail: 'Um encontro com a natureza e com você.\nDescubra sua próxima pausa.', image: 'editorial-wellness', paper: '#e8eddf', ink: '#344b3f', accent: '#506747', font: 'Lora' },
  { id: 'gastronomy', name: 'Gastronomia de estação', brand: 'Mesa cozinha de estação', heading: 'À mesa,\ncom tempo.', detail: 'Sabores frescos e encontros especiais.\nExperimente nosso novo menu.', image: 'cuisine', paper: '#f1ecd9', ink: '#41452d', accent: '#62672f', font: 'Playfair Display' },
  { id: 'travel', name: 'Destinos & descobertas', brand: 'Horizonte viagens', heading: 'O mundo\nchama.', detail: 'Lugares para sentir e histórias para levar.\nEncontre o seu próximo destino.', image: 'coast', paper: '#e2f0f3', ink: '#154c64', accent: '#28677e', font: 'DM Sans' },
  { id: 'floral', name: 'Flores & celebrações', brand: 'Flora composições', heading: 'Celebre os\nbons encontros.', detail: 'Flores, afeto e momentos inesquecíveis.\nUma composição para o seu dia.', image: 'flowers', paper: '#f1e5ed', ink: '#603b51', accent: '#784b63', font: 'Cormorant Garamond' },
  { id: 'atelier', name: 'Ateliê autoral', brand: 'Ateliê de objetos', heading: 'Objetos com\nsignificado.', detail: 'Peças autorais e materiais que contam histórias.\nDescubra nossa edição limitada.', image: 'deck-craft', paper: '#eee3d7', ink: '#5d4032', accent: '#865437', font: 'Lora' },
  { id: 'business', name: 'Estratégia de marca', brand: 'Norte estratégia', heading: 'Clareza para\nir além.', detail: 'Estratégia, design e decisões com propósito.\nVamos construir o próximo capítulo.', image: 'deck-workspace', paper: '#edf1f6', ink: '#223c56', accent: '#3f6589', font: 'Manrope' },
  { id: 'interior', name: 'Interiores contemporâneos', brand: 'Casa interiores', heading: 'Seu espaço.\nSua essência.', detail: 'Luz natural, texturas e novas possibilidades.\nInspire-se para transformar.', image: 'interior', paper: '#eeeae1', ink: '#3e4035', accent: '#66644d', font: 'Playfair Display' },
  { id: 'creative', name: 'Estúdio em movimento', brand: 'Estúdio em movimento', heading: 'Ideias que\nganham forma.', detail: 'Explore possibilidades e encontre sua linguagem.\nCrie algo que faça sentido.', image: 'art-studio', paper: '#eee7fa', ink: '#493268', accent: '#665084', font: 'Space Grotesk' },
  { id: 'fresh', name: 'Coleção solar', brand: 'Solar mercado natural', heading: 'Dias leves.\nNovas cores.', detail: 'Uma seleção para acompanhar seus melhores dias.\nConheça os novos favoritos.', image: 'orange', paper: '#f7eddb', ink: '#813f28', accent: '#96551f', font: 'Georgia' },
];

function makeTemplate(c: Collection, index: number, format: 'post' | 'story' | 'poster' | 'cover'): Template {
  let width = 1080, height = 1080;
  let elements: DesignElement[];
  const variant = index % 4;
  const header = (ink = c.ink, x = 64, y = 64, w = 952) =>
    text(w < 600 ? c.brand.split(' / ')[0] : c.brand, x, y, w, 18, ink,
      { fontWeight: 600, letterSpacing: 0 });
  const heading = (x: number, y: number, w: number, size: number, ink = c.ink,
    align: 'left' | 'center' = 'left') =>
    text(c.heading, x, y, w, size, ink, { fontFamily: c.font,
      fontWeight: c.font === 'Manrope' || c.font === 'Space Grotesk' ? 700 : 400,
      letterSpacing: -1.5, lineHeight: 1.08, textAlign: align });
  const signature = (x: number, y: number, w: number, color = c.accent) =>
    text(({ architecture: 'Explore os projetos', skincare: 'Conheça os ingredientes', coffee: 'Passe para um café', wellness: 'Consulte as próximas datas', gastronomy: 'Reserve sua mesa', travel: 'Veja os roteiros', floral: 'Encomende sua composição', atelier: 'Veja as peças disponíveis', business: 'Agende uma conversa', interior: 'Conheça os ambientes', creative: 'Veja os trabalhos', fresh: 'Descubra os sabores' } as Record<string, string>)[c.id], x, y, w, 18, color, { letterSpacing: 0, fontWeight: 600 });
  if (format === 'post') {
    if (variant === 0) elements = [
      header(), rect(64, 122, 952, 2, c.accent, { opacity: 0.5 }),
      heading(58, 182, 964, 84), photo(c.image, 64, 440, 952, 440),
      text(c.detail, 64, 930, 952, 24, c.ink),
      signature(64, 1030, 952),
    ];
    else if (variant === 1) elements = [
      photo(c.image, 0, 0, 1080, 1080), rect(48, 48, 540, 984, c.paper),
      header(c.ink, 88, 92, 460),
      text(c.name, 88, 192, 460, 15, c.accent, { letterSpacing: 2 }),
      heading(80, 284, 476, 66), rect(88, 596, 64, 2, c.accent),
      text(c.detail, 88, 654, 454, 24, c.ink, { lineHeight: 1.4 }),
      signature(88, 960, 454),
    ];
    else if (variant === 2) elements = [
      photo(c.image, 0, 0, 1080, 1080), rect(0, 0, 1080, 1080, '#10251f', { opacity: 0.42 }),
      rect(48, 48, 984, 72, c.ink), header('#ffffff', 64, 64, 952),
      rect(48, 530, 984, 502, c.paper), heading(82, 594, 916, 80),
      rect(88, 824, 68, 2, c.accent), text(c.detail, 88, 880, 904, 25, c.ink),
      signature(88, 986, 904),
    ];
    else elements = [
      rect(0, 0, 1080, 1080, c.ink), header('#ffffff', 64, 64, 952),
      heading(58, 176, 964, 88, '#ffffff'),
      photo(c.image, 64, 454, 952, 430),
      text(c.detail, 64, 934, 952, 24, '#ffffff'), signature(64, 1030, 952, '#ffffff'),
    ];
  } else if (format === 'story') {
    height = 1920;
    if (index % 3 === 0) elements = [
      photo(c.image, 0, 0, 1080, 1920), rect(0, 0, 1080, 1920, '#10251f', { opacity: 0.15 }),
      rect(48, 86, 984, 76, c.ink), header('#ffffff', 72, 106, 936),
      rect(48, 1060, 984, 812, c.paper),
      text(c.name, 96, 1130, 888, 18, c.accent, { letterSpacing: 2 }),
      heading(88, 1250, 904, 104), rect(96, 1536, 80, 2, c.accent),
      text(c.detail, 96, 1600, 888, 28, c.ink, { lineHeight: 1.4 }),
      signature(96, 1814, 888),
    ];
    else if (index % 3 === 1) elements = [
      header(c.ink, 72, 106, 936), rect(72, 182, 936, 2, c.accent, { opacity: 0.45 }),
      heading(64, 292, 952, 104), photo(c.image, 72, 630, 936, 826),
      text(c.detail, 72, 1530, 936, 32, c.ink, { lineHeight: 1.4 }),
      rect(72, 1744, 936, 2, c.accent, { opacity: 0.45 }), signature(72, 1812, 936),
    ];
    else elements = [
      rect(0, 0, 1080, 1920, c.ink), photo(c.image, 0, 0, 1080, 1020),
      rect(0, 0, 1080, 1020, '#10251f', { opacity: 0.24 }), rect(48, 86, 984, 76, c.ink), header('#ffffff', 72, 106, 936),
      heading(64, 1120, 952, 108, '#ffffff'), rect(72, 1436, 80, 2, '#ffffff'),
      text(c.detail, 72, 1510, 936, 32, '#ffffff', { lineHeight: 1.4 }),
      rect(72, 1752, 936, 2, '#ffffff', { opacity: 0.3 }), signature(72, 1820, 936, '#ffffff'),
    ];
  } else if (format === 'poster') {
    width = 1240; height = 1754;
    if (index % 3 === 0) elements = [
      header(c.ink, 80, 72, 1080), rect(80, 142, 1080, 2, c.accent, { opacity: 0.45 }),
      heading(72, 238, 1096, 114), photo(c.image, 80, 586, 1080, 700),
      text(c.detail, 80, 1380, 1080, 31, c.ink, { lineHeight: 1.4 }),
      rect(80, 1594, 1080, 2, c.accent, { opacity: 0.45 }), signature(80, 1666, 1080),
    ];
    else if (index % 3 === 1) elements = [
      photo(c.image, 0, 0, 1240, 1754), rect(0, 0, 1240, 1754, '#10251f', { opacity: 0.17 }),
      rect(64, 52, 1112, 76, c.ink), header('#ffffff', 80, 72, 1080), rect(64, 946, 1112, 744, c.paper),
      heading(104, 1020, 1032, 106), rect(112, 1322, 80, 2, c.accent),
      text(c.detail, 112, 1394, 1016, 30, c.ink, { lineHeight: 1.4 }), signature(112, 1620, 1016),
    ];
    else elements = [
      rect(0, 0, 1240, 1754, c.ink), header('#ffffff', 80, 72, 1080),
      photo(c.image, 80, 190, 1080, 790), heading(72, 1064, 1096, 108, '#ffffff'),
      rect(80, 1378, 80, 2, '#ffffff'),
      text(c.detail, 80, 1444, 1080, 30, '#ffffff', { lineHeight: 1.4 }), signature(80, 1666, 1080, '#ffffff'),
    ];
  } else {
    width = 1920; height = 1080;
    if (index % 3 === 0) elements = [
      photo(c.image, 1080, 0, 840, 1080), header(c.ink, 96, 80, 888),
      rect(96, 154, 888, 2, c.accent, { opacity: 0.4 }),
      heading(88, 312, 904, 108), rect(96, 636, 80, 2, c.accent),
      text(c.detail, 96, 710, 888, 30, c.ink, { lineHeight: 1.4 }), signature(96, 970, 888),
    ];
    else if (index % 3 === 1) elements = [
      photo(c.image, 0, 0, 1920, 1080), rect(0, 0, 1920, 1080, '#10251f', { opacity: 0.2 }),
      rect(64, 64, 1040, 952, c.paper), header(c.ink, 112, 112, 944),
      heading(104, 316, 960, 110), rect(112, 644, 80, 2, c.accent),
      text(c.detail, 112, 716, 944, 30, c.ink, { lineHeight: 1.4 }), signature(112, 948, 944),
    ];
    else elements = [
      rect(0, 0, 1920, 1080, c.ink), photo(c.image, 64, 64, 724, 952),
      header('#ffffff', 884, 96, 940), heading(876, 316, 956, 112, '#ffffff'),
      rect(884, 644, 80, 2, '#ffffff'),
      text(c.detail, 884, 716, 940, 31, '#ffffff', { lineHeight: 1.4 }), signature(884, 970, 940, '#ffffff'),
    ];
  }
  // Hero compositions belong to the subject; a coffee counter and a portfolio
  // do not share the same grid merely because their export size matches.
  if (format === 'post' && c.id === 'architecture') elements = [
    photo(c.image, 468, 0, 612, 1080), header(c.ink, 56, 58, 356),
    text('Residência Pátio', 56, 214, 356, 20, c.accent), heading(48, 290, 414, 68),
    text('Luz natural, jardim\ne espaços de convívio.', 56, 632, 352, 25, c.ink, { lineHeight: 1.4 }),
    rect(56, 888, 352, 1, c.accent, { opacity: 0.35 }), signature(56, 954, 352),
  ];
  if (format === 'post' && c.id === 'coffee') elements = [
    photo(c.image, 0, 0, 1080, 700), rect(0, 700, 1080, 380, c.paper),
    rect(48, 48, 390, 72, c.paper), header(c.ink, 72, 70, 342),
    heading(56, 758, 652, 68), text('Filtrados e espresso.\nTorra em pequenos lotes.', 744, 774, 274, 22, c.ink, { lineHeight: 1.5 }),
    signature(64, 1002, 952),
  ];
  if (format === 'post' && c.id === 'floral') elements = [
    header(c.ink, 64, 58, 952), photo(c.image, 432, 154, 584, 862), rect(48, 320, 470, 514, c.paper),
    heading(56, 366, 450, 76), text('Composições da estação.\nFeitas para o seu encontro.', 64, 874, 328, 22, c.ink, { lineHeight: 1.4 }), signature(64, 994, 344),
  ];
  if (format === 'post' && c.id === 'creative') elements = [
    header(c.ink, 64, 58, 952), heading(56, 200, 620, 84), photo(c.image, 720, 180, 296, 520),
    photo(c.image, 64, 540, 568, 476), text('Identidade visual,\neditorial e experimentação.', 704, 770, 312, 23, c.ink, { lineHeight: 1.4 }), signature(704, 978, 312),
  ];
  const category = { post: 'Redes sociais', story: 'Stories', poster: 'Cartazes', cover: 'Apresentações' }[format];
  const label = { post: 'Post editorial', story: 'Story', poster: 'Cartaz', cover: 'Capa de apresentação' }[format];
  const title = `${c.name} · ${label}`;
  return { id: `collection-${c.id}-${format}`, title, category, width, height, color: c.paper,
    page: { id: uid(), name: title, background: c.paper, elements } };
}

export const premiumTemplates: Template[] = (['post', 'story', 'poster', 'cover'] as const)
  .flatMap((format) => collections.map((collection, index) => makeTemplate(collection, index, format)));

const deckStories: Record<string, { title: string; note: string; topics: string[]; process: string; steps: string[][]; close: string; invitation: string; image: string }> = {
  architecture: { title: 'A casa começa\npor quem vive nela.', note: 'Residência pátio · estudo preliminar', topics: ['Luz natural ao longo do dia', 'Integração entre jardim e interiores', 'Materiais que envelhecem bem'], process: 'Do terreno ao habitar.', steps: [['Escuta', 'Rotina, desejos e relações\ncom o lugar.'], ['Estudo', 'Planta, orientação solar\ne escolhas de materiais.'], ['Obra', 'Detalhamento e acompanhamento\nde cada decisão.']], close: 'Vamos desenhar\nseu lugar.', invitation: 'Conte como você quer viver.', image: 'interior' },
  coffee: { title: 'Da origem\npara a sua xícara.', note: 'Nosso café · seleção da casa', topics: ['Grãos selecionados na origem', 'Torra em pequenos lotes', 'Preparo com atenção a cada receita'], process: 'Um café. Muitos cuidados.', steps: [['Origem', 'Conhecemos o produtor\ne a história do lote.'], ['Torra', 'Tempo e temperatura para\nrevelar cada perfil.'], ['Preparo', 'Moagem na hora e água\nna medida certa.']], close: 'Puxe uma cadeira.\nO café está pronto.', invitation: 'Filtrados, espresso e uma boa conversa.', image: 'editorial-cafe' },
  gastronomy: { title: 'O ingrediente\nescolhe o menu.', note: 'Cozinha de estação · nossa proposta', topics: ['Produtos frescos e fornecedores locais', 'Receitas que acompanham a colheita', 'Uma mesa feita para compartilhar'], process: 'Da feira para a mesa.', steps: [['Escolher', 'O que está fresco e no\nmelhor momento.'], ['Preparar', 'Técnica e cuidado para\npreservar o sabor.'], ['Servir', 'Pratos no centro da mesa.\nTempo para estar junto.']], close: 'Sua mesa\nestá esperando.', invitation: 'Consulte o menu da semana e reserve.', image: 'cuisine' },
  floral: { title: 'Flores para\nmarcar encontros.', note: 'Composições florais · catálogo de possibilidades', topics: ['Espécies escolhidas pela estação', 'Paletas criadas para cada ocasião', 'Arranjos do pequeno gesto à celebração'], process: 'Um arranjo feito para o dia.', steps: [['Conversar', 'O momento, o espaço\ne as suas referências.'], ['Compor', 'Flores, folhagens e volumes\nem equilíbrio.'], ['Entregar', 'Montagem cuidadosa\ne orientações de conservação.']], close: 'Qual encontro\nvamos florir?', invitation: 'Conte a data, o local e o que você imaginou.', image: 'flowers' },
  business: { title: 'Uma marca precisa\nsaber aonde vai.', note: 'Estratégia de marca · proposta de trabalho', topics: ['Público, contexto e posicionamento', 'Uma proposta de valor compreensível', 'Critérios para decisões consistentes'], process: 'Decisões antes das entregas.', steps: [['Diagnóstico', 'Entrevistas, evidências\ne perguntas essenciais.'], ['Direção', 'Posicionamento, narrativa\ne prioridades da marca.'], ['Aplicação', 'Um plano de ação com\nresponsáveis e critérios.']], close: 'Qual decisão\nsua marca precisa tomar?', invitation: 'Vamos começar pela pergunta certa.', image: 'deck-meeting' },
  creative: { title: 'A linguagem nasce\nda experimentação.', note: 'Estúdio em movimento · processo criativo', topics: ['Referências que ampliam o repertório', 'Estudos de forma, cor e composição', 'Uma linguagem que pertence ao projeto'], process: 'Testar. Editar. Dar forma.', steps: [['Investigar', 'Olhar para o contexto\ne reunir referências.'], ['Experimentar', 'Combinar materiais, esboços\ne possibilidades visuais.'], ['Refinar', 'Escolher o que faz sentido\ne resolver cada detalhe.']], close: 'Traga a ideia.\nVamos dar forma.', invitation: 'Identidade visual, editorial e projetos especiais.', image: 'art-studio' },
};

export const premiumPresentationTemplates: Template[] = collections.filter((_, index) => index % 2 === 0)
  .map((c, index) => {
    const cover = makeTemplate(c, collections.indexOf(c), 'cover');
    const story = deckStories[c.id];
    const page = (name: string, elements: DesignElement[], background = c.paper): DesignPage => ({ id: uid(), name, background, elements });
    const brand = (color = c.accent) => text(c.brand, 96, 70, 1728, 24, color, { fontWeight: 600 });
    const display = (value: string, x: number, y: number, w: number, size: number, color = c.ink) => text(value, x, y, w, size, color, { fontFamily: c.font, letterSpacing: -2, lineHeight: 1.08, fontWeight: c.font === 'DM Sans' || c.font === 'Manrope' || c.font === 'Space Grotesk' ? 600 : 400 });
    const overview = index % 2 === 0 ? [
      photo(story.image, 1120, 170, 704, 770), brand(),
      text(story.note, 96, 185, 960, 22, c.accent), display(story.title, 88, 275, 960, 86),
      ...story.topics.flatMap((value, i) => [rect(96, 600 + i * 108, 928, 1, c.accent, { opacity: 0.3 }), text(value, 96, 625 + i * 108, 928, 27, c.ink)]),
      text(c.name, 1120, 974, 704, 19, c.accent),
    ] : [
      photo(story.image, 96, 170, 650, 814), brand(),
      text(story.note, 830, 185, 990, 22, c.accent), display(story.title, 822, 280, 1002, 84),
      ...story.topics.flatMap((value, i) => [rect(830, 600 + i * 108, 994, 1, c.accent, { opacity: 0.3 }), text(value, 830, 625 + i * 108, 994, 27, c.ink)]),
    ];
    const process = index % 2 === 0 ? [
      brand('#ffffff'), display(story.process, 88, 194, 1736, 86, '#ffffff'),
      ...story.steps.flatMap(([name, detail], i) => [
        text(`0${i + 1}`, 96 + i * 584, 432, 480, 24, '#ffffff'),
        rect(96 + i * 584, 493, 480, 2, '#ffffff', { opacity: 0.35 }),
        display(name, 96 + i * 584, 550, 480, 48, '#ffffff'), text(detail, 96 + i * 584, 668, 480, 28, '#ffffff', { lineHeight: 1.4 }),
      ]), text(story.note, 96, 974, 1728, 20, '#ffffff'),
    ] : [
      brand('#ffffff'), display(story.process, 88, 210, 780, 82, '#ffffff'),
      photo(story.image, 96, 540, 650, 444),
      ...story.steps.flatMap(([name, detail], i) => [
        text(`0${i + 1}`, 850, 228 + i * 254, 80, 24, '#ffffff'),
        display(name, 954, 220 + i * 254, 830, 46, '#ffffff'),
        text(detail, 954, 298 + i * 254, 830, 29, '#ffffff', { lineHeight: 1.4 }),
        rect(954, 446 + i * 254, 870, 1, '#ffffff', { opacity: 0.35 }),
      ]),
    ];
    const closing = index % 3 === 0 ? [
      photo(story.image, 0, 0, 760, 1080), text(c.brand, 856, 80, 968, 24, c.accent, { fontWeight: 600 }),
      display(story.close, 848, 288, 980, 84), text(story.invitation, 856, 708, 968, 30, c.ink),
      rect(856, 902, 968, 1, c.accent, { opacity: 0.35 }), text('contato@suaempresa.com', 856, 954, 968, 24, c.accent),
    ] : [
      brand(), display(story.close, 88, 265, 1220, 92),
      photo(story.image, 1370, 200, 454, 690), text(story.invitation, 96, 708, 1190, 30, c.ink),
      rect(96, 904, 1728, 1, c.accent, { opacity: 0.35 }), text('contato@suaempresa.com', 96, 956, 1190, 24, c.accent), text(c.name, 1370, 956, 454, 21, c.accent),
    ];
    const pages = [cover.page, page(story.note, overview), page(story.process, process, c.ink), page('Contato', closing)];
    return { ...cover, id: `collection-${c.id}-deck`, title: `${c.name} · Apresentação completa`, pages };
  });

export const editorialPhotos = [
  { id: 'editorial-skincare', title: 'Cosméticos naturais em pedra e linho', author: 'Axis Design · Imagem gerada', source: 'Imagem criada para a biblioteca Axis Design' },
  { id: 'editorial-cafe', title: 'Café, croissant e luz da manhã', author: 'Axis Design · Imagem gerada', source: 'Imagem criada para a biblioteca Axis Design' },
  { id: 'editorial-architecture', title: 'Arquitetura mediterrânea e luz natural', author: 'Axis Design · Imagem gerada', source: 'Imagem criada para a biblioteca Axis Design' },
  { id: 'editorial-wellness', title: 'Refúgio nas montanhas ao amanhecer', author: 'Axis Design · Imagem gerada', source: 'Imagem criada para a biblioteca Axis Design' },
  ...['workspace', 'workshop', 'project', 'planning', 'partnership', 'office', 'meeting', 'desk', 'data', 'craft', 'city', 'boardroom', 'architecture']
    .map((id) => ({ id: `deck-${id}`, title: ({ workspace: 'Mesa de trabalho criativa', workshop: 'Workshop e colaboração', project: 'Projeto em desenvolvimento', planning: 'Planejamento de ideias', partnership: 'Parceria e conexão', office: 'Escritório contemporâneo', meeting: 'Reunião de equipe', desk: 'Detalhes da mesa de trabalho', data: 'Dados e resultados', craft: 'Artesanato e matéria', city: 'Cidade e arquitetura', boardroom: 'Ambiente de negócios', architecture: 'Arquitetura urbana' } as Record<string, string>)[id], author: 'Unsplash', source: 'Biblioteca de fotografias local' })),
];
