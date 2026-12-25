import { element, uid } from './model';
import type { DesignElement, DesignPage, Template } from './model';

interface Theme {
  id: string; name: string; cover: string; eyebrow: string; subtitle: string; sector: string;
  paper: string; ink: string; accent: string; soft: string; muted: string; font: string;
  photo: string; photoSecondary: string; style: 'executive' | 'editorial' | 'digital' | 'consulting' | 'education' | 'nature' | 'proposal' | 'portfolio';
  chapters: [string, string, string]; principles: [string, string, string];
}
const themes: Theme[] = [
  { id: 'business', name: 'Visão executiva · Apresentação corporativa', cover: 'Estratégia que\nmove negócios.', eyebrow: 'BUSINESS / PLANEJAMENTO ESTRATÉGICO', subtitle: 'Da visão ao resultado. Uma direção clara para o próximo ciclo.', sector: 'Negócios', paper: '#f7f8fa', ink: '#1f3044', accent: '#1647a8', soft: '#e9edf2', muted: '#566477', font: 'DM Sans', photo: 'deck-office', photoSecondary: 'deck-boardroom', style: 'executive', chapters: ['O cenário', 'Nossa estratégia', 'O plano de execução'], principles: ['Foco no cliente', 'Decisões com dados', 'Execução consistente'] },
  { id: 'editorial', name: 'Perspectiva · Editorial minimalista', cover: 'Novas ideias.\nOutras perspectivas.', eyebrow: 'PERSPECTIVA / APRESENTAÇÃO EDITORIAL', subtitle: 'Um olhar atento para o que importa. Clareza, contexto e intenção.', sector: 'Criatividade', paper: '#efeee9', ink: '#292d2b', accent: '#605344', soft: '#eee9e0', muted: '#62645d', font: 'Georgia', photo: 'deck-architecture', photoSecondary: 'editorial-architecture', style: 'editorial', chapters: ['Um novo olhar', 'A ideia central', 'Os próximos movimentos'], principles: ['Observar com atenção', 'Encontrar o essencial', 'Criar com intenção'] },
  { id: 'technology', name: 'Nexus · Tecnologia e inovação', cover: 'O próximo\nmovimento é digital.', eyebrow: 'NEXUS / TECNOLOGIA & INOVAÇÃO', subtitle: 'Conectando pessoas, processos e possibilidades. Uma visão prática para transformar.', sector: 'Tecnologia', paper: '#17232f', ink: '#f3f5f7', accent: '#a8d4ff', soft: '#243644', muted: '#b5c1cc', font: 'Manrope', photo: 'deck-data', photoSecondary: 'deck-workspace', style: 'digital', chapters: ['O desafio atual', 'A solução conectada', 'A jornada de adoção'], principles: ['Experiência simples', 'Integração inteligente', 'Evolução contínua'] },
  { id: 'consulting', name: 'Método · Consultoria e planejamento', cover: 'Clareza para\nresolver. Método\npara transformar.', eyebrow: 'MÉTODO / CONSULTORIA ESTRATÉGICA', subtitle: 'Diagnóstico, escolhas e ação. Um plano que cabe na realidade.', sector: 'Consultoria', paper: '#f8f9f7', ink: '#293b37', accent: '#17624d', soft: '#e9efeb', muted: '#596a63', font: 'DM Sans', photo: 'deck-planning', photoSecondary: 'deck-meeting', style: 'consulting', chapters: ['Entender o contexto', 'Definir prioridades', 'Colocar em prática'], principles: ['Escuta ativa', 'Análise estruturada', 'Ação mensurável'] },
  { id: 'education', name: 'Horizonte · Educação e pesquisa', cover: 'Conhecimento\nque abre caminhos.', eyebrow: 'HORIZONTE / EDUCAÇÃO & PESQUISA', subtitle: 'Compartilhar descobertas, conectar ideias e estimular a reflexão.', sector: 'Educação', paper: '#f8f7f3', ink: '#303c48', accent: '#3a4e9b', soft: '#e9eef1', muted: '#5e6972', font: 'Georgia', photo: 'deck-workshop', photoSecondary: 'deck-desk', style: 'education', chapters: ['A pergunta de partida', 'O que descobrimos', 'Como avançar'], principles: ['Curiosidade', 'Pensamento crítico', 'Aprendizagem prática'] },
  { id: 'sustainability', name: 'Origem · Sustentabilidade e impacto', cover: 'Crescer com\nresponsabilidade.', eyebrow: 'ORIGEM / SUSTENTABILIDADE & IMPACTO', subtitle: 'Criar valor hoje e preservar possibilidades para amanhã.', sector: 'Sustentabilidade', paper: '#f7f8f5', ink: '#303f36', accent: '#325d40', soft: '#e8ede8', muted: '#5d6b60', font: 'Georgia', photo: 'editorial-wellness', photoSecondary: 'deck-project', style: 'nature', chapters: ['Nosso contexto', 'Compromissos', 'Impacto em movimento'], principles: ['Uso consciente', 'Valor compartilhado', 'Visão de longo prazo'] },
  { id: 'commercial', name: 'Parceria · Proposta comercial', cover: 'Uma proposta.\nNovas possibilidades.', eyebrow: 'PARCERIA / PROPOSTA COMERCIAL', subtitle: 'Um caminho claro para construir resultados, entregas e próximos passos.', sector: 'Propostas', paper: '#f7f6f2', ink: '#273642', accent: '#81532b', soft: '#ece9e1', muted: '#5d676d', font: 'Manrope', photo: 'deck-boardroom', photoSecondary: 'deck-partnership', style: 'proposal', chapters: ['O que entendemos', 'O que propomos', 'Como vamos entregar'], principles: ['Escopo bem definido', 'Entregas com propósito', 'Parceria transparente'] },
  { id: 'creative', name: 'Forma · Portfólio de projetos', cover: 'Ideias em forma.\nProjetos em movimento.', eyebrow: 'FORMA / ESTÚDIO CRIATIVO', subtitle: 'Estratégia, identidade e experiência. Uma seleção de projetos e possibilidades.', sector: 'Portfólio', paper: '#f7f7f2', ink: '#292f2d', accent: '#7c381b', soft: '#efeee5', muted: '#62685f', font: 'Manrope', photo: 'deck-craft', photoSecondary: 'deck-project', style: 'portfolio', chapters: ['Nosso ponto de vista', 'Projetos selecionados', 'O que vem a seguir'], principles: ['Conceito forte', 'Design consistente', 'Detalhes que importam'] },
];

const rect = (x: number, y: number, width: number, height: number, fill: string, extra: Partial<DesignElement> = {}) => element('rect', { x, y, width, height, fill, ...extra });
const photo = (id: string, x: number, y: number, width: number, height: number, extra: Partial<DesignElement> = {}) => element('image', { name: 'Fotografia — substitua pela sua', src: `/photos/${id}.jpg`, x, y, width, height, imageFit: 'cover', ...extra });
function text(theme: Theme, value: string, x: number, y: number, width: number, size = 28, extra: Partial<DesignElement> = {}) {
  const lineHeight = extra.lineHeight ?? 1.22;
  const count = value.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length * size * .58 / width)), 0);
  return element('text', { text: value, name: value.split('\n')[0].slice(0, 48), x, y, width, height: size * (1.3 + (count - 1) * lineHeight), fontSize: size, fontFamily: 'Manrope', fontWeight: 400, fill: theme.ink, lineHeight, ...extra });
}
const heading = (theme: Theme, value: string, x: number, y: number, width: number, size = 76, extra: Partial<DesignElement> = {}) => text(theme, value, x, y, width, size, { fontFamily: theme.font, fontWeight: theme.font === 'Georgia' ? 400 : 700, lineHeight: 1.08, letterSpacing: -1.5, ...extra });
const label = (theme: Theme, value: string, x: number, y: number, width: number, extra: Partial<DesignElement> = {}) => text(theme, value, x, y, width, 18, { fontWeight: 700, letterSpacing: .7, fill: theme.accent, ...extra });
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
    ink = '#f3f5f7'; width = 870; y = 315; size = 80; subtitleY = 635;
  } else if (theme.style === 'consulting') {
    art = [photo(theme.photo, 1280, 0, 640, 1080), rect(96, 168, 92, 5, theme.accent), label(theme, 'MÉTODO  /  PRÁTICA', 96, 216, 1000, { fill: theme.muted })];
    width = 1020; y = 310; size = 93; subtitleY = 692;
  } else if (theme.style === 'education') {
    art = [photo(theme.photo, 1160, 88, 664, 566), photo(theme.photoSecondary, 1450, 686, 374, 264), rect(1160, 88, 664, 5, theme.accent)];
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
interface Story {
  cover: string; intro: string; context: string; observation: string; detail: string;
  direction: string; pillars: [string, string, string]; metric: string; metricLabel: string;
  stats: [string, string]; chart: string; values: number[]; plan: [string, string, string, string];
  project: string; challenge: string; approach: string; result: string; closing: string; next: string;
}
const stories: Record<string, Story> = {
  business: { cover: 'Crescer exige\nescolhas.', intro: 'Plano estratégico / 2026', context: 'O próximo ciclo começa pelo foco.', observation: 'Mais receita.\nMenos dispersão.', detail: 'Concentrar investimento nos clientes de maior valor e remover os atritos que limitam a operação.', direction: 'Onde vamos concentrar energia', pillars: ['Clientes de alto valor', 'Operação eficiente', 'Receita recorrente'], metric: '+32%', metricLabel: 'receita no primeiro semestre', stats: ['84% de retenção', '12 contas estratégicas'], chart: 'Receita por trimestre / índice', values: [42, 55, 69, 88], plan: ['Priorizar contas', 'Revisar operação', 'Ativar canais', 'Medir margem'], project: 'Uma operação mais próxima do cliente.', challenge: 'O crescimento ampliou o tempo entre a proposta e a primeira entrega.', approach: 'Uma célula comercial e operacional passou a acompanhar cada conta.', result: '18 dias a menos no ciclo de ativação', closing: 'O próximo ciclo\ncomeça agora.', next: 'Decisão proposta: aprovar as prioridades e os responsáveis pelo plano.' },
  editorial: { cover: 'Habitar\no essencial.', intro: 'Perspectiva / Arquitetura', context: 'O espaço também organiza a vida.', observation: 'Luz, matéria\ne permanência.', detail: 'Um estudo sobre ambientes que acolhem o cotidiano sem acrescentar ruído à experiência.', direction: 'A linguagem do projeto', pillars: ['Luz natural', 'Matéria honesta', 'Escala humana'], metric: '68%', metricLabel: 'da área com iluminação natural', stats: ['3 materiais principais', '120 m² de convivência'], chart: 'Distribuição dos ambientes / m²', values: [88, 62, 41, 28], plan: ['Ler o lugar', 'Desenhar usos', 'Escolher materiais', 'Detalhar encontros'], project: 'Uma casa em torno do encontro.', challenge: 'Integrar trabalho e convivência preservando momentos de privacidade.', approach: 'Volumes independentes conectados por um pátio central iluminado.', result: 'O pátio como centro da vida cotidiana', closing: 'Projetar espaços.\nAcolher vidas.', next: 'Próxima conversa: programa, implantação e possibilidades do lugar.' },
  technology: { cover: 'Sistemas prontos\npara escalar.', intro: 'Nexus / Plataforma digital', context: 'A complexidade não precisa crescer.', observation: 'Uma plataforma.\nMenos fricção.', detail: 'Conectar dados e processos em uma experiência que acompanha o ritmo das equipes.', direction: 'A arquitetura da próxima versão', pillars: ['Interface direta', 'Dados conectados', 'Entrega contínua'], metric: '99,9%', metricLabel: 'disponibilidade da plataforma', stats: ['−42% no tempo de resposta', '6 integrações nativas'], chart: 'Adoção da plataforma / equipes', values: [22, 48, 72, 96], plan: ['Mapear fluxos', 'Integrar dados', 'Lançar piloto', 'Escalar acesso'], project: 'Do processo manual ao fluxo contínuo.', challenge: 'Informações em ferramentas separadas atrasavam decisões operacionais.', approach: 'Uma camada de integração reúne eventos e apresenta o próximo passo.', result: 'Uma visão operacional em tempo real', closing: 'Da integração\nà próxima versão.', next: 'Próxima entrega: validar o piloto com as primeiras equipes.' },
  consulting: { cover: 'Decisões claras.\nExecução possível.', intro: 'Método / Plano de transformação', context: 'O diagnóstico precisa levar à ação.', observation: 'Resolver a causa.\nOrganizar a mudança.', detail: 'Ouvir a operação, localizar os gargalos e definir um plano com responsáveis e medidas de sucesso.', direction: 'Uma transformação que cabe na operação', pillars: ['Diagnóstico de campo', 'Prioridades objetivas', 'Gestão de resultados'], metric: '−28%', metricLabel: 'no tempo do processo analisado', stats: ['16 entrevistas realizadas', '4 frentes de melhoria'], chart: 'Tempo por etapa / minutos', values: [92, 70, 56, 44], plan: ['Ouvir a equipe', 'Definir alavancas', 'Testar mudanças', 'Acompanhar ganhos'], project: 'Redesenhar o processo sem parar a operação.', challenge: 'A passagem entre áreas acumulava retrabalho e decisões pendentes.', approach: 'Definição de critérios de entrada, acordos de serviço e uma rotina semanal.', result: 'Menos espera entre áreas', closing: 'Do diagnóstico\nà decisão.', next: 'Decisão proposta: selecionar a frente piloto e nomear seu responsável.' },
  education: { cover: 'Aprender fazendo.\nInvestigar juntos.', intro: 'Horizonte / Pesquisa e aprendizagem', context: 'O que muda quando o aluno investiga?', observation: 'Uma pergunta real.\nMuitas descobertas.', detail: 'Uma proposta de aprendizagem por projetos que aproxima pesquisa, colaboração e prática.', direction: 'Como construímos conhecimento', pillars: ['Perguntas relevantes', 'Evidências em campo', 'Reflexão coletiva'], metric: '86%', metricLabel: 'de participação nas atividades', stats: ['120 estudantes envolvidos', '8 projetos de pesquisa'], chart: 'Participação por ciclo / %', values: [51, 68, 79, 86], plan: ['Formular perguntas', 'Investigar fontes', 'Testar hipóteses', 'Compartilhar achados'], project: 'O território como sala de aula.', challenge: 'Conectar os conteúdos à realidade observada pelos estudantes.', approach: 'Equipes investigaram o bairro e apresentaram propostas baseadas em evidências.', result: 'Pesquisa que volta para a comunidade', closing: 'A próxima pergunta\nabre o caminho.', next: 'Próxima atividade: definir a questão de pesquisa com a turma.' },
  sustainability: { cover: 'O futuro começa\nna origem.', intro: 'Origem / Relatório de impacto', context: 'Medir a pegada para mudar a trajetória.', observation: 'Menos recursos.\nMais valor.', detail: 'Um plano de redução de impacto que começa na escolha dos materiais e acompanha toda a cadeia.', direction: 'Compromissos com o próximo ciclo', pillars: ['Circularidade', 'Origem rastreável', 'Eficiência no uso'], metric: '−24%', metricLabel: 'no consumo de água por unidade', stats: ['72% de matéria reciclada', '18 fornecedores locais'], chart: 'Consumo de água / índice', values: [100, 91, 84, 76], plan: ['Medir a origem', 'Rever materiais', 'Reduzir perdas', 'Publicar avanços'], project: 'Um novo ciclo para a matéria.', challenge: 'Resíduos de produção ainda não tinham destino de valor.', approach: 'Triagem na origem e parceria local para reaproveitar as aparas.', result: 'Resíduo transformado em matéria-prima', closing: 'Cada escolha\ndeixa uma marca.', next: 'Próximo compromisso: ampliar a rastreabilidade dos materiais.' },
  commercial: { cover: 'Uma parceria.\nUm plano concreto.', intro: 'Parceria / Proposta de serviços', context: 'Alinhar expectativas antes de começar.', observation: 'Escopo claro.\nValor em cada entrega.', detail: 'Uma proposta para organizar prioridades, executar com transparência e acompanhar os resultados.', direction: 'O que está incluído na proposta', pillars: ['Estratégia e escopo', 'Produção e entrega', 'Acompanhamento'], metric: '8', metricLabel: 'semanas até a primeira entrega', stats: ['3 marcos de aprovação', '1 equipe dedicada'], chart: 'Distribuição de esforço / horas', values: [35, 88, 65, 30], plan: ['Alinhar escopo', 'Desenvolver solução', 'Validar entregas', 'Acompanhar uso'], project: 'Da necessidade à entrega aprovada.', challenge: 'Criar uma solução consistente dentro do prazo e do investimento previstos.', approach: 'Sprints de produção com pontos de aprovação e visibilidade do progresso.', result: 'Entregas acompanhadas de ponta a ponta', closing: 'Vamos definir\no primeiro passo.', next: 'Para começar: aprovar o escopo e agendar a reunião de abertura.' },
  creative: { cover: 'FORMA\nEM AÇÃO.', intro: 'Estúdio Forma / Projetos selecionados', context: 'Uma boa identidade se reconhece no uso.', observation: 'Estratégia visível.\nDesign em movimento.', detail: 'Projetos que traduzem o posicionamento de uma marca em linguagem, imagem e experiência.', direction: 'Do conceito ao mundo real', pillars: ['Ideia central', 'Sistema visual', 'Experiência de marca'], metric: '24', metricLabel: 'pontos de contato redesenhados', stats: ['6 projetos selecionados', '3 disciplinas conectadas'], chart: 'Aplicações por frente / peças', values: [80, 56, 96, 68], plan: ['Investigar a marca', 'Encontrar a ideia', 'Criar o sistema', 'Colocar no mundo'], project: 'Uma marca que ocupa o seu lugar.', challenge: 'Dar unidade a uma marca que cresceu em diferentes canais.', approach: 'Uma linguagem modular conecta identidade, comunicação e presença digital.', result: 'Coerência sem perder expressão', closing: 'Seu próximo\nprojeto toma forma.', next: 'Conte o desafio. Vamos desenhar as possibilidades.' },
};
function buildDeck(original: Theme): Template {
  const story = stories[original.id];
  const theme = { ...original, cover: story.cover, subtitle: story.detail, eyebrow: story.intro };
  const variant = themes.findIndex(t => t.id === theme.id);
  const reverse = variant % 2 === 1;
  const pages: DesignPage[] = [cover(theme)];
  // The section opener uses the photograph as a large visual pause, rather than another content grid.
  pages.push(page('Roteiro', theme, [
    photo(theme.photoSecondary, reverse ? 0 : 1050, 0, 870, 940),
    rect(reverse ? 870 : 0, 0, 1050, 940, theme.soft),
    label(theme, 'Nesta apresentação', reverse ? 990 : 96, 108, 800),
    heading(theme, theme.chapters[1], reverse ? 984 : 90, 208, 830, 74),
    ...theme.chapters.flatMap((chapter, i) => [
      text(theme, `0${i + 1}`, reverse ? 990 : 96, 540 + i * 112, 90, 24, { fill: theme.accent }),
      text(theme, chapter, reverse ? 1090 : 196, 535 + i * 112, 680, 30),
      rect(reverse ? 1090 : 196, 601 + i * 112, 640, 1, theme.muted, { opacity: .3 }),
    ]), ...footer(theme, 2),
  ]));
  pages.push(page('Contexto e oportunidade', theme, [
    ...title(theme, 'Contexto e oportunidade', story.context),
    photo(theme.photoSecondary, reverse ? 1080 : 96, 340, 744, 550),
    heading(theme, story.observation, reverse ? 96 : 960, 387, 850, 61),
    text(theme, story.detail, reverse ? 96 : 960, 612, 760, 29, { fill: theme.muted, lineHeight: 1.45 }),
    rect(reverse ? 96 : 960, 842, 110, 6, theme.accent), ...footer(theme, 3),
  ]));
  pages.push(page('Pilares da proposta', theme, [
    ...title(theme, 'Direção do projeto', story.direction),
    ...(reverse ? [rect(96, 340, 1728, 550, theme.soft)] : []),
    ...story.pillars.flatMap((pillar, i) => {
      const x = reverse ? 156 : 96 + i * 584;
      const y = reverse ? 380 + i * 165 : 390;
      return reverse ? [
        text(theme, `0${i + 1}`, x, y, 100, 30, { fill: theme.accent }),
        heading(theme, pillar, x + 136, y - 5, 680, 45),
        text(theme, theme.principles[i], 1110, y + 6, 580, 27, { fill: theme.muted }),
        ...(i < 2 ? [rect(x + 136, y + 115, 1390, 1, theme.muted, { opacity: .25 })] : []),
      ] : [
        rect(x, y, 500, 8, theme.accent),
        heading(theme, pillar, x, y + 66, 480, 48),
        text(theme, theme.principles[i], x, 693, 470, 29, { fill: theme.muted }),
        text(theme, `0${i + 1}`, x, 834, 100, 23, { fill: theme.accent }),
      ];
    }), ...footer(theme, 4),
  ]));
  pages.push(page('Dados e indicadores', theme, [
    ...title(theme, 'Indicadores / dados ilustrativos', 'O avanço em números.'),
    rect(96, 330, 670, 570, theme.soft),
    heading(theme, story.metric, 128, 370, 590, 148, { fill: theme.accent, letterSpacing: -5 }),
    text(theme, story.metricLabel, 136, 565, 550, 31),
    ...story.stats.map((stat, i) => text(theme, stat, 136, 715 + i * 76, 540, 25, { fill: theme.muted })),
    label(theme, story.chart, 866, 356, 920, { fill: theme.muted, fontSize: 20 }),
    ...[0, 1, 2, 3].map(i => rect(866, 490 + i * 100, 930, 1, theme.muted, { opacity: .2 })),
    ...story.values.flatMap((value, i) => [
      rect(920 + i * 222, 790 - value * 3.4, 118, value * 3.4, i === 3 ? theme.accent : theme.muted),
      text(theme, `${value}`, 914 + i * 222, 739 - value * 3.4, 130, 24, { textAlign: 'center', fill: theme.ink }),
      text(theme, ['Ciclo 1', 'Ciclo 2', 'Ciclo 3', 'Ciclo 4'][i], 898 + i * 222, 826, 162, 21, { textAlign: 'center', fill: theme.muted }),
    ]), ...footer(theme, 5),
  ]));
  pages.push(page('Plano de execução', theme, [
    ...title(theme, 'Plano de execução', theme.chapters[2]),
    rect(118, 462, 1580, 3, theme.accent),
    ...story.plan.flatMap((step, i) => {
      const x = 96 + i * 440;
      const raised = reverse && i % 2 === 1;
      return [
        rect(x, 434, 58, 58, theme.accent),
        text(theme, `${i + 1}`, x, 440, 58, 28, { fill: theme.paper, fontWeight: 700, textAlign: 'center' }),
        label(theme, ['Preparar', 'Desenvolver', 'Validar', 'Consolidar'][i], x, raised ? 355 : 535, 390, { fontSize: 18 }),
        heading(theme, step, x, raised ? 560 : 610, 385, 43),
        text(theme, ['Alinhamento e critérios de sucesso.', 'Responsáveis e entregas definidos.', 'Revisão com as pessoas envolvidas.', 'Indicadores e próximo ciclo.'][i], x, 765, 370, 25, { fill: theme.muted }),
      ];
    }), ...footer(theme, 6),
  ]));
  pages.push(page('Projeto em destaque', theme, [
    photo(theme.photoSecondary, 0, 0, reverse ? 1920 : 1080, reverse ? 505 : 940),
    ...(reverse ? [rect(0, 505, 1920, 435, theme.soft)] : []),
    label(theme, 'Projeto em destaque', reverse ? 96 : 1160, reverse ? 550 : 96, reverse ? 1728 : 660),
    heading(theme, story.project, reverse ? 96 : 1154, reverse ? 615 : 170, reverse ? 890 : 650, reverse ? 58 : 57),
    text(theme, story.challenge, reverse ? 1100 : 1160, reverse ? 565 : 450, reverse ? 700 : 620, 27, { fill: theme.muted, lineHeight: 1.4 }),
    text(theme, story.approach, reverse ? 1100 : 1160, reverse ? 715 : 610, reverse ? 700 : 620, 27, { fill: theme.muted, lineHeight: 1.4 }),
    text(theme, story.result, 96, reverse ? 840 : 960, reverse ? 900 : 980, 23, { fill: theme.accent, fontWeight: 700 }),
    ...(reverse ? footer(theme, 7) : [text(theme, '07 / 08', 1650, 1007, 174, 17, { fill: theme.muted, textAlign: 'right' })]),
  ]));
  pages.push(page('Encerramento', theme, [
    photo(theme.photoSecondary, reverse ? 0 : 1240, 0, reverse ? 780 : 680, 1080),
    rect(reverse ? 780 : 0, 0, reverse ? 1140 : 1240, 1080, theme.ink),
    label(theme, story.intro, reverse ? 890 : 96, 110, 950, { fill: theme.paper }),
    heading(theme, story.closing, reverse ? 884 : 90, 300, reverse ? 940 : 1090, 88, { fill: theme.paper }),
    text(theme, story.next, reverse ? 890 : 96, 660, reverse ? 900 : 1000, 29, { fill: theme.paper, lineHeight: 1.4 }),
    rect(reverse ? 890 : 96, 846, 140, 4, theme.paper),
    text(theme, 'Seu nome / sua organização\ncontato@suaempresa.com', reverse ? 890 : 96, 900, 900, 24, { fill: theme.paper }),
  ], theme.ink));
  return { id: `professional-deck-${theme.id}`, title: theme.name, category: 'Apresentações', width: 1920, height: 1080, color: theme.paper, page: pages[0], pages, featured: true };
}

export const professionalPresentationTemplates: Template[] = themes.map(buildDeck);

