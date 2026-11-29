import { element, uid } from './model';
import type { DesignElement, DesignPage, Template } from './model';

interface Theme {
  id: string; name: string; cover: string; eyebrow: string; subtitle: string; sector: string;
  paper: string; ink: string; accent: string; soft: string; muted: string; font: string;
  photo: string; photoSecondary: string; style: 'executive' | 'editorial' | 'digital' | 'consulting' | 'education' | 'nature' | 'proposal' | 'portfolio';
  chapters: [string, string, string]; principles: [string, string, string];
}
const themes: Theme[] = [
  { id: 'business', name: 'Visão executiva · Apresentação corporativa', cover: 'Estratégia que\nmove negócios.', eyebrow: 'BUSINESS / PLANEJAMENTO ESTRATÉGICO', subtitle: 'Da visão ao resultado. Uma direção clara para o próximo ciclo.', sector: 'Negócios', paper: '#f7f8fa', ink: '#1f3044', accent: '#48617e', soft: '#e9edf2', muted: '#667487', font: 'Manrope', photo: 'deck-office', photoSecondary: 'deck-boardroom', style: 'executive', chapters: ['O cenário', 'Nossa estratégia', 'O plano de execução'], principles: ['Foco no cliente', 'Decisões com dados', 'Execução consistente'] },
  { id: 'editorial', name: 'Perspectiva · Editorial minimalista', cover: 'Novas ideias.\nOutras perspectivas.', eyebrow: 'PERSPECTIVA / APRESENTAÇÃO EDITORIAL', subtitle: 'Um olhar atento para o que importa. Clareza, contexto e intenção.', sector: 'Criatividade', paper: '#f8f6f1', ink: '#292d2b', accent: '#8f7059', soft: '#eee9e0', muted: '#74766f', font: 'Georgia', photo: 'deck-architecture', photoSecondary: 'editorial-architecture', style: 'editorial', chapters: ['Um novo olhar', 'A ideia central', 'Os próximos movimentos'], principles: ['Observar com atenção', 'Encontrar o essencial', 'Criar com intenção'] },
  { id: 'technology', name: 'Nexus · Tecnologia e inovação', cover: 'O próximo\nmovimento é digital.', eyebrow: 'NEXUS / TECNOLOGIA & INOVAÇÃO', subtitle: 'Conectando pessoas, processos e possibilidades. Uma visão prática para transformar.', sector: 'Tecnologia', paper: '#17232f', ink: '#f3f5f7', accent: '#87b4c2', soft: '#243644', muted: '#b5c1cc', font: 'Manrope', photo: 'deck-data', photoSecondary: 'deck-workspace', style: 'digital', chapters: ['O desafio atual', 'A solução conectada', 'A jornada de adoção'], principles: ['Experiência simples', 'Integração inteligente', 'Evolução contínua'] },
  { id: 'consulting', name: 'Método · Consultoria e planejamento', cover: 'Clareza para\nresolver. Método\npara transformar.', eyebrow: 'MÉTODO / CONSULTORIA ESTRATÉGICA', subtitle: 'Diagnóstico, escolhas e ação. Um plano que cabe na realidade.', sector: 'Consultoria', paper: '#f8f9f7', ink: '#293b37', accent: '#557368', soft: '#e9efeb', muted: '#697973', font: 'Manrope', photo: 'deck-planning', photoSecondary: 'deck-meeting', style: 'consulting', chapters: ['Entender o contexto', 'Definir prioridades', 'Colocar em prática'], principles: ['Escuta ativa', 'Análise estruturada', 'Ação mensurável'] },
  { id: 'education', name: 'Horizonte · Educação e pesquisa', cover: 'Conhecimento\nque abre caminhos.', eyebrow: 'HORIZONTE / EDUCAÇÃO & PESQUISA', subtitle: 'Compartilhar descobertas, conectar ideias e estimular a reflexão.', sector: 'Educação', paper: '#f8f7f3', ink: '#303c48', accent: '#607b91', soft: '#e9eef1', muted: '#747f87', font: 'Georgia', photo: 'deck-workshop', photoSecondary: 'deck-desk', style: 'education', chapters: ['A pergunta de partida', 'O que descobrimos', 'Como avançar'], principles: ['Curiosidade', 'Pensamento crítico', 'Aprendizagem prática'] },
  { id: 'sustainability', name: 'Origem · Sustentabilidade e impacto', cover: 'Crescer com\nresponsabilidade.', eyebrow: 'ORIGEM / SUSTENTABILIDADE & IMPACTO', subtitle: 'Criar valor hoje e preservar possibilidades para amanhã.', sector: 'Sustentabilidade', paper: '#f7f8f5', ink: '#303f36', accent: '#5b7564', soft: '#e8ede8', muted: '#717d74', font: 'Manrope', photo: 'editorial-wellness', photoSecondary: 'deck-project', style: 'nature', chapters: ['Nosso contexto', 'Compromissos', 'Impacto em movimento'], principles: ['Uso consciente', 'Valor compartilhado', 'Visão de longo prazo'] },
  { id: 'commercial', name: 'Parceria · Proposta comercial', cover: 'Uma proposta.\nNovas possibilidades.', eyebrow: 'PARCERIA / PROPOSTA COMERCIAL', subtitle: 'Um caminho claro para construir resultados, entregas e próximos passos.', sector: 'Propostas', paper: '#f7f6f2', ink: '#273642', accent: '#9b8054', soft: '#ece9e1', muted: '#6f777b', font: 'Manrope', photo: 'deck-boardroom', photoSecondary: 'deck-partnership', style: 'proposal', chapters: ['O que entendemos', 'O que propomos', 'Como vamos entregar'], principles: ['Escopo bem definido', 'Entregas com propósito', 'Parceria transparente'] },
  { id: 'creative', name: 'Forma · Portfólio de projetos', cover: 'Ideias em forma.\nProjetos em movimento.', eyebrow: 'FORMA / ESTÚDIO CRIATIVO', subtitle: 'Estratégia, identidade e experiência. Uma seleção de projetos e possibilidades.', sector: 'Portfólio', paper: '#f7f7f2', ink: '#292f2d', accent: '#a88642', soft: '#efeee5', muted: '#777d76', font: 'Manrope', photo: 'deck-craft', photoSecondary: 'deck-project', style: 'portfolio', chapters: ['Nosso ponto de vista', 'Projetos selecionados', 'O que vem a seguir'], principles: ['Conceito forte', 'Design consistente', 'Detalhes que importam'] },
];

const rect = (x: number, y: number, width: number, height: number, fill: string, extra: Partial<DesignElement> = {}) => element('rect', { x, y, width, height, fill, ...extra });
const photo = (id: string, x: number, y: number, width: number, height: number, extra: Partial<DesignElement> = {}) => element('image', { name: 'Fotografia — substitua pela sua', src: `/photos/${id}.jpg`, x, y, width, height, imageFit: 'cover', ...extra });
function text(theme: Theme, value: string, x: number, y: number, width: number, size = 28, extra: Partial<DesignElement> = {}) {
  const lineHeight = extra.lineHeight ?? 1.22;
  const count = value.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length * size * .58 / width)), 0);
  return element('text', { text: value, name: value.split('\n')[0].slice(0, 48), x, y, width, height: size * (1.3 + (count - 1) * lineHeight), fontSize: size, fontFamily: 'Manrope', fontWeight: 400, fill: theme.ink, lineHeight, ...extra });
}
const heading = (theme: Theme, value: string, x: number, y: number, width: number, size = 76, extra: Partial<DesignElement> = {}) => text(theme, value, x, y, width, size, { fontFamily: theme.font, fontWeight: theme.font === 'Georgia' ? 400 : 700, lineHeight: 1.08, letterSpacing: -1.5, ...extra });
const label = (theme: Theme, value: string, x: number, y: number, width: number, extra: Partial<DesignElement> = {}) => text(theme, value, x, y, width, 18, { fontWeight: 700, letterSpacing: 2.4, fill: theme.accent, ...extra });
const page = (name: string, theme: Theme, elements: DesignElement[], background = theme.paper): DesignPage => ({ id: uid(), name, background, elements });
function footer(theme: Theme, index: number): DesignElement[] {
  return [rect(96, 986, 1728, 1, theme.muted, { opacity: .25 }), label(theme, theme.eyebrow, 96, 1010, 1280, { fontSize: 14, fill: theme.muted }), text(theme, `${String(index).padStart(2, '0')} / 08`, 1654, 1007, 170, 17, { textAlign: 'right', fill: theme.muted })];
}
function title(theme: Theme, eyebrow: string, value: string): DesignElement[] {
  return [label(theme, eyebrow, 96, 78, 1640), heading(theme, value, 92, 154, 1728, 74)];
}
function cover(theme: Theme): DesignPage {
  let art: DesignElement[] = [];
  let background = theme.paper;
  let x = 96, y = 292, width = 1040, size = 108, subtitleY = 654;
  let ink = theme.ink;
  if (theme.style === 'executive') {
    art = [photo(theme.photo, 1230, 0, 690, 1080), rect(1230, 850, 690, 230, theme.ink, { opacity: .78 }), label(theme, 'ESTRATÉGIA  /  2026', 1290, 900, 560, { fill: '#ffffff' })];
    width = 1000; y = 300; subtitleY = 640;
  } else if (theme.style === 'editorial') {
    art = [photo(theme.photo, 96, 128, 670, 824), rect(96, 128, 670, 4, theme.accent), label(theme, 'ENSAIO  /  01', 800, 157, 900, { fill: theme.muted })];
    x = 800; width = 1000; y = 300; size = 83; subtitleY = 620;
  } else if (theme.style === 'digital') {
    background = theme.paper;
    art = [photo(theme.photo, 1070, 0, 850, 1080), rect(1070, 0, 850, 1080, '#101923', { opacity: .22 }), rect(96, 844, 850, 2, theme.accent, { opacity: .65 })];
    ink = '#f3f5f7'; width = 900; y = 306; size = 76; subtitleY = 628;
  } else if (theme.style === 'consulting') {
    art = [photo(theme.photo, 1280, 0, 640, 1080), rect(96, 168, 92, 5, theme.accent), label(theme, 'MÉTODO  /  PRÁTICA', 96, 120, 1000, { fill: theme.muted })];
    width = 1020; y = 310; size = 93; subtitleY = 692;
  } else if (theme.style === 'education') {
    art = [photo('deck-desk', 1160, 88, 664, 566), photo(theme.photoSecondary, 1450, 686, 374, 264), rect(1160, 88, 664, 5, theme.accent)];
    width = 990; y = 310; size = 84; subtitleY = 638;
  } else if (theme.style === 'nature') {
    art = [photo(theme.photo, 0, 0, 900, 1080), rect(900, 0, 1020, 1080, theme.paper), label(theme, 'ORIGEM  /  IMPACTO', 1010, 150, 790, { fill: theme.muted })];
    x = 1010; width = 790; y = 305; size = 86; subtitleY = 620;
  } else if (theme.style === 'proposal') {
    art = [photo(theme.photo, 1170, 0, 750, 1080), rect(1170, 836, 750, 244, theme.ink, { opacity: .76 }), label(theme, 'UMA PARCERIA PARA AVANÇAR', 1230, 900, 610, { fill: '#ffffff' })];
    width = 970; y = 320; size = 86; subtitleY = 642;
  } else {
    art = [photo(theme.photo, 1050, 0, 435, 1080), photo(theme.photoSecondary, 1485, 0, 435, 600), photo('deck-project', 1485, 600, 435, 480), rect(96, 168, 92, 5, theme.accent)];
    width = 900; y = 300; size = 82; subtitleY = 622;
  }
  const dark = theme.style === 'digital';
  return page('Capa', theme, [
    ...art,
    label(theme, theme.eyebrow, x, theme.style === 'editorial' || theme.style === 'consulting' || theme.style === 'portfolio' ? 120 : 154, width, { fill: dark ? theme.accent : theme.accent }),
    heading(theme, theme.cover, x - 6, y, width, size, { fill: ink }),
    text(theme, theme.subtitle, x, subtitleY, width - 20, 27, { fill: dark ? '#c6d0d9' : theme.muted, lineHeight: 1.55 }),
    label(theme, 'SUA ORGANIZAÇÃO  /  2026', x, 974, Math.min(width, 1070), { fontSize: 15, fill: dark ? '#c6d0d9' : theme.muted }),
  ], background);
}
function buildDeck(theme: Theme): Template {
  const pages: DesignPage[] = [cover(theme)];
  pages.push(page('Roteiro', theme, [
    ...title(theme, '01 / ROTEIRO', 'Uma conversa com direção.'),
    ...theme.chapters.flatMap((chapter, index) => [
      text(theme, `0${index + 1}`, 104, 377 + index * 165, 100, 44, { fill: theme.accent, fontWeight: 700 }),
      heading(theme, chapter, 270, 374 + index * 165, 965, 46), rect(270, 475 + index * 165, 965, 1, theme.muted, { opacity: .25 }),
    ]),
    photo(theme.photoSecondary, 1360, 330, 464, 550), ...footer(theme, 2),
  ]));
  pages.push(page('Contexto e oportunidade', theme, [
    ...title(theme, '02 / CONTEXTO', theme.chapters[0]),
    photo(theme.photoSecondary, 96, 334, 780, 548),
    label(theme, 'O PONTO DE PARTIDA', 1004, 362, 800),
    heading(theme, 'Entender antes\nde decidir.', 1000, 424, 804, 62),
    text(theme, 'Apresente aqui o contexto do seu projeto,\nas necessidades identificadas e a oportunidade\nque merece atenção.', 1004, 622, 800, 28, { fill: theme.muted, lineHeight: 1.6 }),
    rect(1004, 820, 800, 2, theme.accent), ...footer(theme, 3),
  ]));
  pages.push(page('Pilares da proposta', theme, [
    ...title(theme, '03 / DIREÇÃO', 'Três pilares. Um caminho claro.'),
    ...theme.principles.flatMap((principle, index) => {
      const x = 96 + index * 584;
      return [
        ...(index ? [rect(x - 28, 370, 1, 480, theme.muted, { opacity: .3 })] : []),
        text(theme, `0${index + 1}`, x, 385, 500, 54, { fontSize: 44, fill: theme.accent, fontWeight: 500 }),
        rect(x, 462, 495, 2, theme.accent, { opacity: .65 }),
        heading(theme, principle, x, 510, 492, 39),
        text(theme, ['Defina o que deve orientar as escolhas e mantenha o objetivo em evidência.', 'Conecte informações, pessoas e recursos para construir uma resposta consistente.', 'Traduza a estratégia em entregas claras e acompanhe o que faz diferença.'][index], x, 650, 492, 24, { fill: theme.muted, lineHeight: 1.55 }),
      ];
    }), ...footer(theme, 4),
  ]));
  pages.push(page('Dados e indicadores', theme, [
    ...title(theme, '04 / DADOS ILUSTRATIVOS', 'Resultados que contam uma história.'),
    ...[['32%', 'crescimento'], ['84%', 'satisfação'], ['12', 'entregas']].flatMap(([number, name], index) => [
      heading(theme, number, 96 + index * 350, 346, 300, 84, { fill: theme.accent }), label(theme, name.toUpperCase(), 100 + index * 350, 459, 300, { fontSize: 16, fill: theme.muted }),
    ]),
    ...[0, 1, 2, 3].map((index) => rect(112, 600 + index * 66, 1010, 1, theme.muted, { opacity: .16 })),
    ...[.42, .58, .51, .73, .81, .95].flatMap((value, index) => [
      rect(170 + index * 155, 810 - value * 198, 68, value * 198, index === 5 ? theme.accent : theme.muted, { opacity: index === 5 ? .9 : .38 }),
      text(theme, ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN'][index], 145 + index * 165, 841, 110, 15, { textAlign: 'center', fill: theme.muted }),
    ]),
    label(theme, 'O QUE OS DADOS INDICAM', 1280, 368, 540),
    heading(theme, 'Evolução\ncom consistência.', 1276, 432, 548, 50),
    text(theme, 'Substitua os números de exemplo\npelos indicadores do seu projeto.\nCada barra é um elemento editável.', 1280, 640, 540, 26, { fill: theme.muted, lineHeight: 1.6 }), ...footer(theme, 5),
  ]));
  pages.push(page('Plano de execução', theme, [
    ...title(theme, '05 / PLANO DE AÇÃO', theme.chapters[2]),
    ...['Descobrir', 'Construir', 'Validar', 'Evoluir'].flatMap((step, index) => {
      const x = 96 + index * 440;
      return [label(theme, `0${index + 1}  /  ETAPA`, x, 390, 408), rect(x, 441, 380, 2, theme.accent, { opacity: .65 }), heading(theme, step, x, 485, 408, 39),
        text(theme, ['Alinhar expectativas e mapear o que precisa ser resolvido.', 'Transformar as prioridades em entregas concretas.', 'Testar, ouvir e ajustar com base no aprendizado.', 'Consolidar os resultados e definir o próximo ciclo.'][index], x, 580, 380, 24, { fill: theme.muted, lineHeight: 1.55 }),
        label(theme, ['SEMANA 01', 'SEMANAS 02–03', 'SEMANA 04', 'PRÓXIMO CICLO'][index], x, 800, 380, { fontSize: 14 })];
    }), ...footer(theme, 6),
  ]));
  pages.push(page('Projeto em destaque', theme, [
    ...title(theme, '06 / PROJETO EM DESTAQUE', 'Da intenção à experiência.'),
    photo(theme.photoSecondary, 96, 340, 1020, 550),
    label(theme, 'DESAFIO', 1220, 372, 600), text(theme, 'Descreva o ponto de partida\ne a necessidade do projeto.', 1220, 426, 600, 27, { fill: theme.muted, lineHeight: 1.5 }),
    label(theme, 'ABORDAGEM', 1220, 570, 600), text(theme, 'Mostre as principais escolhas\ne o que orientou a solução.', 1220, 624, 600, 27, { fill: theme.muted, lineHeight: 1.5 }),
    rect(1220, 782, 604, 2, theme.accent), text(theme, 'SEU PRINCIPAL RESULTADO AQUI', 1220, 818, 600, 19, { fontWeight: 700, fill: theme.accent }), ...footer(theme, 7),
  ]));
  pages.push(page('Encerramento', theme, [
    rect(0, 0, 1920, 1080, theme.ink), photo(theme.photoSecondary, 1240, 0, 680, 1080),
    rect(1240, 0, 680, 1080, theme.ink, { opacity: .22 }),
    label(theme, 'VAMOS CONSTRUIR O PRÓXIMO PASSO', 96, 100, 1100, { fill: theme.style === 'digital' ? theme.paper : '#d9e1e5' }),
    heading(theme, 'Boas ideias\nmerecem seguir\nem frente.', 90, 282, 1080, 96, { fill: theme.style === 'digital' ? theme.paper : '#ffffff' }),
    rect(96, 746, 120, 4, theme.accent),
    text(theme, 'Seu nome · Sua organização\ncontato@suaempresa.com · seusite.com', 96, 814, 1050, 28, { fill: theme.style === 'digital' ? theme.paper : '#d9e1e5', lineHeight: 1.6 }),
    label(theme, '08 / 08', 96, 994, 1050, { fill: theme.accent, fontSize: 16 }),
  ], theme.ink));
  return { id: `professional-deck-${theme.id}`, title: theme.name, category: 'Apresentações', width: 1920, height: 1080, color: theme.paper, page: pages[0], pages, featured: true };
}

export const professionalPresentationTemplates: Template[] = themes.map(buildDeck);

// Six-page additions use the established editorial system and keep existing decks intact.
const focusedThemes: Theme[] = [
  { ...themes[1], id: 'architecture', name: 'Estrutura · Proposta de arquitetura', cover: 'Luz, matéria\ne permanência.', eyebrow: 'ESTRUTURA / ARQUITETURA & ESPAÇOS', subtitle: 'Uma proposta para espaços que acolhem a vida e resistem ao tempo.', sector: 'Arquitetura', photo: 'editorial-architecture', photoSecondary: 'deck-architecture', accent: '#75563d', paper: '#f5f1e8', soft: '#e9dfd0', ink: '#302d28', muted: '#696257', chapters: ['O lugar e suas possibilidades', 'Uma linguagem para habitar', 'Do conceito à construção'], principles: ['Luz natural', 'Materiais duráveis', 'Escala humana'] },
  { ...themes[0], id: 'research', name: 'Prisma · Pesquisa e insights', cover: 'Evidências para\nmelhores escolhas.', eyebrow: 'PRISMA / PESQUISA & ESTRATÉGIA', subtitle: 'Das perguntas certas a decisões que fazem sentido. Um estudo para orientar o próximo passo.', sector: 'Pesquisa', photo: 'deck-desk', photoSecondary: 'deck-workspace', accent: '#386c78', paper: '#f2f7f6', soft: '#e2eeeb', ink: '#18343c', muted: '#526c72', chapters: ['A pergunta que orienta', 'O que os sinais revelam', 'Da descoberta à decisão'], principles: ['Escuta e observação', 'Síntese com contexto', 'Recomendações claras'] },
];
for (const theme of focusedThemes) {
  const deck = buildDeck(theme);
  deck.pages = [0, 1, 2, 3, 5, 7].map((source, index) => {
    const selected = deck.pages![source];
    return { ...selected, elements: selected.elements.map((item) => item.kind === 'text' && item.text?.match(/^\d{2} \/ 08$/)
      ? { ...item, text: `${String(index + 1).padStart(2, '0')} / 06` } : item) };
  });
  deck.page = deck.pages[0];
  professionalPresentationTemplates.push(deck);
}
