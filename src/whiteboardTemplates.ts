import { element, uid } from './model';
import type { DesignElement, Template } from './model';

const ink = '#192b43', muted = '#69788d';
const colors = ['#eaf1fa', '#f6efdf', '#e9f1eb', '#f5e9eb', '#efedf7', '#e7f0f0'];
const accents = ['#315d91', '#9a702b', '#47745d', '#a35d68', '#726397', '#41777b'];
const text = (value: string, x: number, y: number, width: number, size = 26, fill = ink, weight = 400, extra: Partial<DesignElement> = {}) => element('text', {
  name: value.split('\n')[0], text: value, x, y, width, height: value.split('\n').length * size * 1.35,
  fontSize: size, fontFamily: 'DM Sans', fontWeight: weight, fill, lineHeight: 1.3, ...extra,
});
const rect = (x: number, y: number, width: number, height: number, fill = '#ffffff', radius = 20, extra: Partial<DesignElement> = {}) => element('rect', { x, y, width, height, fill, radius, stroke: '#dbe3ed', strokeWidth: 1.5, ...extra });
const note = (value: string, x: number, y: number, color: string, width = 310) => element('text', {
  name: 'Nota · ' + value.split('\n')[0], text: value, x, y, width, height: 220, fill: ink, fontSize: 24,
  fontFamily: 'DM Sans', lineHeight: 1.35, note: { color, author: '', minHeight: 220 },
});
const compactNote = (value: string, x: number, y: number, color: string, width: number) => element('text', {
  name: 'Nota · ' + value.split('\n')[0], text: value, x, y, width, height: 100, fill: ink, fontSize: 17,
  fontFamily: 'DM Sans', lineHeight: 1.3, note: { color, author: '', minHeight: 100 },
});
function header(title: string, subtitle: string, category = 'IDEIAS EM MOVIMENTO'): DesignElement[] {
  return [rect(90, 73, 48, 5, '#3268c5', 2, { stroke: 'none' }), text(category.toUpperCase(), 160, 64, 1520, 19, '#3268c5', 600, { letterSpacing: 2 }),
    text(title, 90, 126, 1750, 68, ink, 700, { fontFamily: 'Manrope', letterSpacing: -1.5 }), text(subtitle, 94, 229, 1790, 26, muted),
    text('QUADRO DE TRABALHO', 1930, 75, 380, 17, muted, 600, { letterSpacing: 1.5 }), text('Crie. Conecte.\nFaça acontecer.', 1930, 112, 380, 26, ink, 500),
    rect(90, 292, 2220, 1, '#dbe3ed', 0, { stroke: 'none' })];
}
function board(id: string, title: string, category: string, elements: DesignElement[], height = 1500): Template {
  return { id: `board-${id}`, mode: 'whiteboard', title, category, width: 2400, height, color: '#ffffff',
    page: { id: uid(), name: title, background: '#ffffff', elements } };
}
function columns(id: string, title: string, subtitle: string, labels: string[], prompts: string[][], category: string): Template {
  const gap = 28, width = (2220 - (labels.length - 1) * gap) / labels.length;
  const laneHeight = 250 + Math.max(2, ...prompts.map(column => column.length)) * 244;
  const items = header(title, subtitle, category);
  labels.forEach((label, i) => {
    const x = 90 + i * (width + gap), color = colors[i % colors.length];
    items.push(rect(x, 340, width, laneHeight, '#f7f9fc', 20), rect(x + 16, 356, width - 32, 90, '#ffffff', 12),
      rect(x + 30, 379, 5, 42, accents[i], 2, { stroke: 'none' }), text(label, x + 50, 382, width - 150, 30, ink, 700),
      rect(x + width - 80, 378, 48, 44, color, 10, { stroke: 'none' }), text(String(prompts[i].length).padStart(2, '0'), x + width - 80, 387, 48, 22, accents[i], 600, { textAlign: 'center' }));
    prompts[i].forEach((prompt, j) => items.push(note(prompt, x + 26, 484 + j * 244, color, width - 52)));
    items.push(text('Uma ideia por nota.', x + 28, 340 + laneHeight - 48, width - 56, 18, muted));
  });
  items.push(text('Converse sobre as prioridades. Defina responsáveis. Torne o próximo passo visível.', 94, 340 + laneHeight + 62, 2200, 24, muted));
  return board(id, title, category, items, 340 + laneHeight + 160);
}
function matrix(id: string, title: string, subtitle: string, labels: string[], prompts: string[], category: string): Template {
  const items = header(title, subtitle, category);
  const examples = id === 'swot' ? [
    ['Conhecimento do público\nSabemos quais necessidades atender.', 'Equipe engajada\nTemos competências que se complementam.'],
    ['Novos canais\nPodemos chegar a outras comunidades.', 'Parcerias\nQuem pode somar ao nosso trabalho?'],
    ['Processos mais claros\nReduzir retrabalho e alinhar expectativas.', 'Tempo para aprender\nQue habilidade precisamos desenvolver?'],
    ['Mudanças de cenário\nO que merece acompanhamento?', 'Dependências\nComo reduzir riscos externos?'],
  ] : [
    ['Melhorar uma entrega existente\nUm ajuste simples com resultado visível.', 'Resolver uma dúvida frequente\nFacilitar a experiência de quem usa.'],
    ['Construir uma nova solução\nDividir a iniciativa em etapas.', 'Ampliar um canal\nDefinir recursos e responsáveis.'],
    ['Organizar referências\nAproveitar um intervalo da agenda.', 'Atualizar um material de apoio\nManter o essencial em dia.'],
    ['Rever a necessidade\nVale investir energia agora?', 'Buscar uma alternativa\nComo simplificar esse trabalho?'],
  ];
  labels.forEach((label, i) => {
    const x = 90 + i % 2 * 1130, y = 340 + Math.floor(i / 2) * 510;
    items.push(rect(x, y, 1090, 470, '#f8fafc'), rect(x + 30, y + 30, 52, 48, colors[i], 12, { stroke: 'none' }),
      text(`0${i + 1}`, x + 30, y + 40, 52, 21, accents[i], 600, { textAlign: 'center' }), text(label, x + 100, y + 35, 950, 34, ink, 700), text(prompts[i], x + 38, y + 104, 1000, 24, muted),
      note(examples[i][0], x + 38, y + 174, colors[i], 470), note(examples[i][1], x + 544, y + 174, colors[i], 505));
  });
  return board(id, title, category, items);
}
function opportunityTree(): Template {
  const items = header('Árvore de oportunidades', 'Conecte um resultado desejado às necessidades das pessoas e às soluções que a equipe pode testar.', 'Produto / descoberta');
  const root = { x: 750, y: 342, width: 900, height: 160 };
  items.push(rect(root.x, root.y, root.width, root.height, ink, 18, { stroke: 'none' }),
    text('RESULTADO DESEJADO', root.x + 34, root.y + 24, root.width - 68, 18, '#b9c9dc', 600, { letterSpacing: 2 }),
    text('Ajudar novos clientes a encontrar valor mais rápido', root.x + 34, root.y + 62, root.width - 68, 32, '#ffffff', 600));
  const branches = [
    { title: 'Descobrir o caminho certo', color: colors[0], accent: accents[0], opportunity: 'Pessoas não sabem por onde começar.', ideas: ['Recomendações por objetivo', 'Um primeiro passo guiado'] },
    { title: 'Ganhar confiança', color: colors[2], accent: accents[2], opportunity: 'Pessoas querem entender o resultado antes de decidir.', ideas: ['Demonstração com dados reais', 'Histórias de clientes semelhantes'] },
    { title: 'Reduzir o esforço', color: colors[4], accent: accents[4], opportunity: 'Configurar tudo exige tempo e conhecimento.', ideas: ['Configuração inicial assistida', 'Modelos prontos para começar'] },
  ];
  const colWidth = 700, gap = 60, startX = 90;
  const centers = branches.map((_, index) => startX + index * (colWidth + gap) + colWidth / 2);
  items.push(rect(root.x + root.width / 2 - 2, root.y + root.height, 4, 80, '#b9c5d3', 2, { stroke: 'none' }),
    rect(centers[0], root.y + root.height + 78, centers[2] - centers[0], 4, '#b9c5d3', 2, { stroke: 'none' }));
  branches.forEach((branch, index) => {
    const x = startX + index * (colWidth + gap), cx = centers[index];
    items.push(rect(cx - 2, root.y + root.height + 78, 4, 40, '#b9c5d3', 2, { stroke: 'none' }));
    items.push(rect(x, 620, colWidth, 230, '#f8fafc', 18), rect(x, 620, 7, 230, branch.accent, 3, { stroke: 'none' }),
      text(`OPORTUNIDADE 0${index + 1}`, x + 30, 648, colWidth - 60, 17, branch.accent, 600, { letterSpacing: 1.5 }),
      text(branch.title, x + 30, 686, colWidth - 60, 27, ink, 700), text(branch.opportunity, x + 30, 740, colWidth - 60, 21, muted));
    branch.ideas.forEach((idea, ideaIndex) => {
      const y = 910 + ideaIndex * 238;
      items.push(rect(cx - 1, ideaIndex === 0 ? 850 : 1130, 2, ideaIndex === 0 ? 60 : 18, '#c5cfdb', 1, { stroke: 'none' }));
      items.push(note(`${idea}\nHipótese: que mudança esperamos observar?`, x + 22, y, branch.color, colWidth - 44));
    });
  });
  items.push(text('Escolha uma hipótese por vez. Defina um experimento pequeno e uma medida de sucesso.', 94, 1415, 2200, 22, muted));
  return board('mind-map', 'Árvore de oportunidades', 'Produto', items, 1500);
}
function weekly(): Template {
  const items = header('Uma semana com intenção', 'Organize as prioridades, reserve espaço para criar e acompanhe o que importa.', 'Planejamento / semana');
  ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'].forEach((label, i) => {
    const x = 90 + i * 450;
    items.push(rect(x, 340, 420, 810, '#f7f9fc'), rect(x + 14, 354, 392, 112, '#ffffff', 12),
      text(label, x + 34, 379, 350, 32, ink, 700), text('FOCO DO DIA', x + 34, 430, 350, 16, accents[i], 600, { letterSpacing: 1.5 }),
      note('Prioridade do dia\nEscreva o resultado que deseja alcançar.', x + 25, 500, colors[i], 370), note('Compromissos\nReserve um horário para cada atividade.', x + 25, 768, '#ffffff', 370),
      text('Espaço para o que importa.', x + 28, 1093, 360, 18, muted));
  });
  items.push(rect(90, 1190, 2220, 150, '#e8f4f4'), text('Para lembrar', 125, 1224, 390, 31, ink, 700), text('Pequenos avanços, feitos com consistência, também são progresso.', 530, 1231, 1700, 27));
  return board('weekly', 'Planejamento semanal', 'Planejamento', items);
}
function roadmap(): Template {
  const items = header('Do plano à próxima conquista', 'Uma visão compartilhada de entregas, responsáveis e decisões.', 'Planejamento / roadmap');
  items.push(rect(135, 738, 2090, 5, '#bdcbdc', 0));
  ['Descobrir', 'Construir', 'Validar', 'Lançar'].forEach((label, i) => {
    const x = 110 + i * 560;
    items.push(rect(x, 380, 510, 270, '#f8fafc'), rect(x, 380, 510, 6, accents[i], 0, { stroke: 'none' }),
      text(`ETAPA 0${i + 1}`, x + 30, 415, 450, 19, accents[i], 600, { letterSpacing: 2 }), text(label, x + 30, 474, 450, 44, ink, 700), text('Objetivo · responsável · prazo', x + 30, 554, 450, 23, muted),
      element('ellipse', { x: x + 230, y: 720, width: 40, height: 40, fill: accents[i] }),
      element('ellipse', { x: x + 242, y: 732, width: 16, height: 16, fill: '#ffffff' }), note('Entrega principal\nO que precisa estar pronto nesta etapa?', x + 24, 850, colors[i], 460));
  });
  items.push(text('Uma entrega clara, uma pessoa responsável e um prazo compartilhado para cada etapa.', 115, 1190, 2180, 25, muted));
  return board('roadmap', 'Roadmap do projeto', 'Planejamento', items);
}

function leanCanvas(): Template {
  const items = header('Lean Canvas · modelo de negócio', 'Organize as principais hipóteses antes de investir em uma solução.', 'Estratégia / modelo de negócio');
  const blocks = [
    { x: 90, y: 340, w: 430, h: 410, number: '01', title: 'Problema', body: 'Quais são as três dores mais importantes?', samples: ['Dor principal', 'Alternativas atuais'] },
    { x: 535, y: 340, w: 430, h: 410, number: '02', title: 'Solução', body: 'Que resposta simples atende cada dor?', samples: ['Experiência inicial', 'Funcionalidade-chave'] },
    { x: 980, y: 340, w: 430, h: 410, number: '03', title: 'Proposta de valor', body: 'Por que alguém escolheria esta solução?', samples: ['Benefício central', 'Diferencial percebido'] },
    { x: 1425, y: 340, w: 430, h: 410, number: '04', title: 'Vantagem especial', body: 'O que é difícil de copiar ou substituir?', samples: ['Conhecimento', 'Acesso ou comunidade'] },
    { x: 1870, y: 340, w: 440, h: 410, number: '05', title: 'Público', body: 'Quem sente essa necessidade primeiro?', samples: ['Perfil inicial', 'Primeiros usuários'] },
    { x: 90, y: 780, w: 700, h: 270, number: '06', title: 'Métricas-chave', body: 'Que sinais mostram que estamos avançando?', samples: ['Ativação', 'Retenção'] },
    { x: 810, y: 780, w: 700, h: 270, number: '07', title: 'Canais', body: 'Onde esse público pode nos encontrar?', samples: ['Canal prioritário', 'Indicação'] },
    { x: 90, y: 1080, w: 1095, h: 250, number: '08', title: 'Estrutura de custos', body: 'Quais recursos e atividades têm maior custo?', samples: ['Custos fixos', 'Principal investimento'] },
    { x: 1215, y: 1080, w: 1095, h: 250, number: '09', title: 'Fontes de receita', body: 'Como a solução pode gerar receita sustentável?', samples: ['Modelo de cobrança', 'Valor médio esperado'] },
  ];
  blocks.forEach((block, index) => {
    const color = colors[index % colors.length], accent = accents[index % accents.length];
    items.push(rect(block.x, block.y, block.w, block.h, '#f8fafc', 16), rect(block.x, block.y, block.w, 6, accent, 2, { stroke: 'none' }),
      text(block.number, block.x + 24, block.y + 24, 52, 17, accent, 600, { letterSpacing: 1 }),
      text(block.title, block.x + 24, block.y + 55, block.w - 48, 27, ink, 700),
      text(block.body, block.x + 24, block.y + 99, block.w - 48, 19, muted));
    const noteWidth = Math.min(330, Math.floor((block.w - 64) / block.samples.length));
    block.samples.forEach((sample, sampleIndex) => items.push(block.h <= 300
      ? compactNote(sample, block.x + 24 + sampleIndex * (noteWidth + 12), block.y + 142, color, noteWidth)
      : note(sample, block.x + 24 + sampleIndex * (noteWidth + 12), block.y + 150, color, noteWidth)));
  });
  return board('priorities', 'Lean Canvas · modelo de negócio', 'Estratégia', items);
}

function projectKickoff(): Template {
  const items = header('Kickoff · alinhamento do projeto', 'Uma página de decisão para começar com objetivo, escopo, responsáveis e próximos passos claros.', 'Gestão de projetos / início');
  const blocks = [
    ['01', 'Contexto e oportunidade', 'Por que este projeto é importante agora?', 'Mudança necessária\nO que motivou a iniciativa?', colors[0], accents[0]],
    ['02', 'Resultado esperado', 'Como vamos reconhecer que deu certo?', 'Indicador principal\nMeta e prazo de referência', colors[2], accents[2]],
    ['03', 'Público e necessidades', 'Quem será impactado pela entrega?', 'Pessoas envolvidas\nNecessidade prioritária', colors[4], accents[4]],
    ['04', 'Escopo e entregáveis', 'O que está incluído nesta etapa?', 'Entrega principal\nO que fica para depois?', colors[1], accents[1]],
    ['05', 'Papéis e decisões', 'Quem lidera, contribui e aprova?', 'Responsável\nParceiros e aprovadores', colors[3], accents[3]],
    ['06', 'Riscos e próximos passos', 'O que pode impedir o avanço?', 'Risco prioritário\nAção · responsável · data', colors[5], accents[5]],
  ] as const;
  const w = 710, h = 430, gapX = 45, gapY = 36, left = 90, top = 350;
  blocks.forEach(([number, title, question, sample, color, accent], index) => {
    const col = index % 3, row = Math.floor(index / 3), x = left + col * (w + gapX), y = top + row * (h + gapY);
    items.push(rect(x, y, w, h, '#f8fafc', 18), rect(x + 22, y + 23, 52, 42, color, 10, { stroke: 'none' }),
      text(number, x + 22, y + 32, 52, 18, accent, 600, { textAlign: 'center' }), text(title, x + 94, y + 28, w - 120, 26, ink, 700),
      text(question, x + 28, y + 90, w - 56, 20, muted), note(sample, x + 28, y + 142, color, w - 56),
      text('RESPONSÁVEL __________________', x + 30, y + 390, 320, 15, accent, 600, { letterSpacing: 0.8 }),
      text('PRAZO ______________', x + 390, y + 390, 285, 15, muted, 500, { letterSpacing: 0.8 }));
  });
  return board('brief', 'Kickoff · alinhamento do projeto', 'Briefing', items, 1310);
}

export const whiteboardTemplates: Template[] = [
  columns('kanban', 'Do primeiro passo à entrega', 'Um quadro claro para visualizar o trabalho e dar espaço às boas ideias.', ['A fazer', 'Em andamento', 'Em revisão', 'Concluído'], [['Definir o objetivo\nO que queremos entregar?', 'Organizar referências\nJunte os materiais de apoio.'], ['Desenvolver a proposta\nResponsável: equipe'], ['Compartilhar para revisão\nQue feedback precisamos?'], ['Celebrar os avanços\nRegistre o que funcionou.']], 'Kanban'),
  weekly(), opportunityTree(),
  columns('brainstorm', 'Ideias que merecem espaço', 'Primeiro explore. Depois conecte, escolha e experimente.', ['Perguntas', 'Ideias', 'Experimentos'], [['Qual é o desafio?', 'O que ainda não sabemos?'], ['E se tentássemos outro caminho?', 'Uma ideia por nota.'], ['Como testar em pequena escala?', 'O que indica que deu certo?']], 'Brainstorm'),
  matrix('swot', 'Uma visão completa do cenário', 'Olhe para dentro e para fora antes de definir a estratégia.', ['Forças', 'Oportunidades', 'Pontos de atenção', 'Ameaças'], ['O que já fazemos bem?', 'Onde podemos crescer?', 'O que precisamos desenvolver?', 'Que riscos merecem atenção?'], 'Estratégia'),
  columns('retro', 'Aprender para seguir melhor', 'Uma retrospectiva para ouvir a equipe e transformar aprendizados em ações.', ['Funcionou bem', 'Podemos melhorar', 'Vamos experimentar'], [['Uma conquista da equipe', 'Algo que queremos manter'], ['Um obstáculo que encontramos', 'Uma conversa necessária'], ['Uma mudança para o próximo ciclo', 'Quem acompanha essa ação?']], 'Retrospectiva'),
  roadmap(),
  columns('journey', 'Cada etapa conta uma história', 'Mapeie a experiência e encontre oportunidades de melhorar.', ['Descoberta', 'Consideração', 'Decisão', 'Experiência'], [['Como a pessoa nos encontra?', 'O que ela precisa saber?'], ['Que dúvidas aparecem?', 'Que alternativas ela compara?'], ['O que dá confiança?', 'O que pode impedir a escolha?'], ['Como surpreender positivamente?', 'Como manter a conversa?']], 'Jornada'),
  leanCanvas(),
  columns('sprint', 'Um ciclo, um objetivo', 'Defina o resultado e acompanhe a evolução com a equipe.', ['Objetivo', 'Esta semana', 'Impedimentos', 'Resultados'], [['Qual resultado queremos alcançar?'], ['Entrega prioritária', 'Responsável e prazo'], ['O que precisa ser resolvido?', 'De quem precisamos de apoio?'], ['O que aprendemos?', 'Como medir o avanço?']], 'Planejamento'),
  projectKickoff(),
  columns('content', 'Conteúdo com propósito', 'Conecte temas, formatos e canais a uma intenção clara.', ['Temas', 'Produção', 'Publicação', 'Aprendizados'], [['O que queremos compartilhar?', 'Que pergunta vamos responder?'], ['Formato e referências', 'Responsável pela criação'], ['Canal e data', 'Chamada para a conversa'], ['O que gerou interesse?', 'O que testar no próximo conteúdo?']], 'Conteúdo'),
];
