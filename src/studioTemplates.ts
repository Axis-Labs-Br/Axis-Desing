import { element, uid } from './model';
import type { DesignElement, DesignPage, Template } from './model';

interface Collection {
  id: string; name: string; label: string; headline: string; body: string; action: string;
  photo: string; ink: string; paper: string; accent: string; light: string; points: string[];
}
const collections: Collection[] = [
  { id: 'pulse', name: 'Pulse · Marketing digital', label: 'PULSE / ESTRATÉGIA DIGITAL', headline: 'Sua próxima\ngrande ideia.', body: 'Uma estratégia criativa para marcas que querem crescer.', action: 'CONHEÇA A ESTRATÉGIA', photo: 'deck-workspace', ink: '#092b65', paper: '#eef5ff', accent: '#1265fa', light: '#a3e9ff', points: ['Encontre sua voz', 'Crie com consistência', 'Conecte pessoas', 'Meça o que importa'] },
  { id: 'flux', name: 'Flux · Tecnologia', label: 'FLUX / PRODUTO & TECNOLOGIA', headline: 'O futuro\né conectado.', body: 'Experiências simples. Possibilidades extraordinárias.', action: 'DESCUBRA O PRODUTO', photo: 'deck-data', ink: '#071f47', paper: '#eff8ff', accent: '#006aff', light: '#63e4e0', points: ['Entenda o problema', 'Desenhe a experiência', 'Construa a solução', 'Evolua com dados'] },
  { id: 'muse', name: 'Muse · Moda editorial', label: 'MUSE / NOVA COLEÇÃO', headline: 'Vista sua\nmelhor versão.', body: 'Texturas, formas e peças que acompanham seu movimento.', action: 'EXPLORE A COLEÇÃO', photo: 'portrait', ink: '#491531', paper: '#fff2f7', accent: '#db246f', light: '#ffb8cf', points: ['Escolhas com intenção', 'Texturas que acolhem', 'Detalhes autorais', 'Seu estilo, sua história'] },
  { id: 'citrus', name: 'Citrus · Gastronomia', label: 'CITRUS / SABOR DE VERDADE', headline: 'Fresco por\nnatureza.', body: 'Ingredientes da estação e boas ideias à mesa.', action: 'CONHEÇA O MENU', photo: 'cuisine', ink: '#263923', paper: '#fff8dd', accent: '#f15a24', light: '#fddd63', points: ['Escolha ingredientes frescos', 'Descubra novos sabores', 'Compartilhe a mesa', 'Aproveite o momento'] },
  { id: 'bloom', name: 'Bloom · Beleza e cuidado', label: 'BLOOM / CUIDADO ESSENCIAL', headline: 'Um ritual\nsó seu.', body: 'Um momento de cuidado para renovar todos os dias.', action: 'DESCUBRA SEU RITUAL', photo: 'editorial-skincare', ink: '#4a233d', paper: '#fff1ee', accent: '#b4497b', light: '#ffd1b5', points: ['Comece com calma', 'Conheça sua rotina', 'Cuide dos detalhes', 'Reserve tempo para você'] },
  { id: 'atlas', name: 'Atlas · Viagens', label: 'ATLAS / VIVA NOVAS HISTÓRIAS', headline: 'Seu próximo\ndestino chama.', body: 'Lugares que inspiram. Histórias que ficam.', action: 'EXPLORE OS DESTINOS', photo: 'coast', ink: '#083a60', paper: '#effaff', accent: '#007bbc', light: '#9debe2', points: ['Escolha o destino', 'Planeje sua experiência', 'Viva o caminho', 'Colecione histórias'] },
  { id: 'form', name: 'Forma · Arquitetura', label: 'FORMA / ESPAÇOS COM IDENTIDADE', headline: 'Mais espaço\npara viver.', body: 'Arquitetura que conecta luz, matéria e pessoas.', action: 'VEJA OS PROJETOS', photo: 'editorial-architecture', ink: '#323727', paper: '#f8f4e9', accent: '#756744', light: '#ddd6a6', points: ['Observe a luz', 'Escolha os materiais', 'Valorize os encontros', 'Habite com intenção'] },
  { id: 'learn', name: 'Aprenda · Educação', label: 'APRENDA / CONHECIMENTO EM AÇÃO', headline: 'Aprender abre\nnovos caminhos.', body: 'Uma nova habilidade começa com o primeiro passo.', action: 'CONHEÇA A FORMAÇÃO', photo: 'deck-workshop', ink: '#25285d', paper: '#f3f1ff', accent: '#6653df', light: '#c8c0ff', points: ['Faça boas perguntas', 'Explore novas ideias', 'Pratique todos os dias', 'Compartilhe descobertas'] },
  { id: 'move', name: 'Move · Esporte', label: 'MOVE / ENERGIA EM MOVIMENTO', headline: 'Seu ritmo.\nSua evolução.', body: 'O próximo passo é o que coloca você em movimento.', action: 'COMECE SUA JORNADA', photo: 'mountain', ink: '#142c2c', paper: '#f1ffed', accent: '#2d7150', light: '#c4ff45', points: ['Defina um objetivo', 'Encontre seu ritmo', 'Celebre cada avanço', 'Continue em movimento'] },
  { id: 'craft', name: 'Craft · Estúdio criativo', label: 'CRAFT / DESIGN & EXPRESSÃO', headline: 'Ideias feitas\npara marcar.', body: 'Estratégia e expressão visual para projetos com personalidade.', action: 'VEJA NOSSO PORTFÓLIO', photo: 'art-studio', ink: '#322258', paper: '#f8f2ff', accent: '#8a43e8', light: '#f9ba6d', points: ['Investigue o contexto', 'Explore possibilidades', 'Refine a linguagem', 'Crie com personalidade'] },
  { id: 'cafe', name: 'Grão · Cafeteria', label: 'GRÃO / TEMPO BEM PASSADO', headline: 'Uma pausa.\nUm bom café.', body: 'Café de origem, encontros e um lugar para ficar.', action: 'VISITE NOSSA CASA', photo: 'editorial-cafe', ink: '#40261c', paper: '#fff3e1', accent: '#a14a25', light: '#eccd83', points: ['Conheça a origem', 'Sinta os aromas', 'Encontre seu favorito', 'Aproveite sem pressa'] },
  { id: 'impact', name: 'Impacto · Negócios', label: 'IMPACTO / VISÃO E RESULTADO', headline: 'Clareza para\nchegar mais longe.', body: 'Transforme prioridades em um plano de ação consistente.', action: 'CONSTRUA O PRÓXIMO PASSO', photo: 'deck-city', ink: '#10294d', paper: '#eef4fc', accent: '#235edc', light: '#8bd5ff', points: ['Entenda o cenário', 'Escolha suas prioridades', 'Execute com foco', 'Acompanhe os resultados'] },
];
const box = (x: number, y: number, width: number, height: number, fill: string, radius = 0, opacity = 1) =>
  element('rect', { x, y, width, height, fill, radius, opacity });
const text = (value: string, x: number, y: number, width: number, size: number, fill: string,
  extra: Partial<DesignElement> = {}) => element('text', {
    name: value.split('\n')[0], text: value, x, y, width,
    height: size * 1.36 * value.split('\n').length, fontSize: size, fontFamily: 'Manrope',
    fontWeight: 500, lineHeight: 1.12, fill, ...extra,
  });
const image = (c: Collection, x: number, y: number, width: number, height: number) =>
  element('image', { name: 'Fotografia · substitua pela sua', src: `/photos/${c.id === 'learn' ? 'deck-desk' : c.photo}.jpg`, x, y, width, height });
const page = (name: string, background: string, elements: DesignElement[]): DesignPage => ({ id: uid(), name, background, elements });

function cover(c: Collection, variant: number): DesignPage {
  const label = text(c.label, 64, 60, 950, 17, c.ink, { letterSpacing: 2.5, fontWeight: 750 });
  const title = (x: number, y: number, width = 950, size = 96, fill = c.ink) => text(c.headline, x, y, width, size, fill, { fontWeight: 800, letterSpacing: -4, lineHeight: 1.04 });
  const cta = (y: number, fill = c.ink) => text(`${c.action}  ↗`, 64, y, 950, 17, fill, { letterSpacing: 1, fontWeight: 800 });
  const variants: DesignElement[][] = [
    [box(0, 0, 1080, 1080, c.accent), image(c, 370, 0, 710, 1080), box(0, 0, 1080, 1080, c.ink, 0, .32), box(48, 48, 700, 984, c.paper), text(c.label, 84, 88, 615, 15, c.accent, { letterSpacing: 2, fontWeight: 750 }), title(80, 218, 625, 82), box(84, 478, 100, 5, c.accent), text(c.body, 84, 548, 570, 26, c.ink), text('01 / NOVAS PERSPECTIVAS', 84, 890, 570, 16, c.accent, { letterSpacing: 2 }), text(`${c.action}  ↗`, 84, 964, 590, 16, c.ink, { fontWeight: 800 })],
    [label, box(64, 112, 952, 2, c.accent), title(58, 162), image(c, 64, 432, 952, 442), box(760, 798, 256, 114, c.light), text('NOVO\nCAPÍTULO', 790, 827, 205, 22, c.ink, { fontWeight: 800 }), text(c.body, 64, 918, 635, 24, c.ink), cta(1020)],
    [box(0, 0, 1080, 1080, c.ink), image(c, 0, 0, 1080, 1080), box(0, 0, 1080, 1080, c.ink, 0, .55), text(c.label, 64, 64, 950, 17, '#ffffff', { letterSpacing: 2 }), box(64, 159, 114, 5, c.light), title(58, 280, 960, 109, '#ffffff'), text(c.body, 64, 590, 860, 29, '#ffffff'), box(64, 904, 952, 112, c.paper, 18), text(`${c.action}  ↗`, 94, 950, 890, 20, c.ink, { fontWeight: 800 })],
    [box(740, 0, 340, 1080, c.light), label, title(58, 180, 920, 100), image(c, 64, 470, 590, 470), image(c, 684, 574, 332, 366), box(684, 470, 332, 78, c.accent, 38), text('CRIADO PARA VOCÊ', 710, 499, 280, 15, '#ffffff', { fontWeight: 800, textAlign: 'center' }), cta(1018)],
    [box(0, 0, 1080, 1080, c.accent), element('ellipse', { x: 570, y: 190, width: 700, height: 700, fill: c.light }), text(c.label, 64, 64, 940, 17, '#ffffff', { letterSpacing: 2 }), text('Faça\nacontecer.', 56, 197, 970, 145, '#ffffff', { fontWeight: 800, letterSpacing: -7, lineHeight: 1.0 }), box(64, 570, 952, 344, c.paper, 24), text(c.headline.replace('\n', ' '), 100, 617, 870, 42, c.ink, { fontWeight: 800 }), text(c.body, 100, 711, 850, 27, c.ink), text('Uma nova possibilidade começa aqui.', 100, 835, 850, 20, c.accent), cta(1004, '#ffffff')],
    [image(c, 0, 0, 1080, 590), box(0, 590, 1080, 490, c.paper), box(64, 60, 530, 54, c.paper, 27), text(c.label, 88, 80, 485, 13, c.ink, { letterSpacing: 1.5, fontWeight: 750 }), box(64, 510, 156, 156, c.accent, 78), text('↗', 107, 542, 92, 66, '#ffffff'), title(58, 704, 960, 83), cta(1014)],
  ];
  return page('Capa', c.paper, variants[variant % variants.length]);
}
function carousel(c: Collection, variant: number): DesignPage[] {
  return [cover(c, variant), ...c.points.map((point, index) => page(`0${index + 2} · ${point}`, c.paper, [
    box(0, 0, 14, 1080, c.accent),
    text(c.label, 64, 64, 950, 16, c.accent, { letterSpacing: 2, fontWeight: 750 }),
    text(`0${index + 1}`, 54, 180, 440, 170, c.accent, { fontWeight: 800, letterSpacing: -8 }),
    text(point, 64, 411, 950, 68, c.ink, { fontWeight: 800, letterSpacing: -2 }),
    box(64, 615, 952, 2, c.accent, 0, .3),
    text(['Comece pelo que faz sentido para você. Adapte esta ideia à sua realidade.', 'Explore possibilidades e escolha o que ajuda a alcançar seu objetivo.', 'Dê espaço para experimentar. Os pequenos passos também criam mudanças.', 'Agora é sua vez. Transforme esta inspiração em um próximo passo concreto.'][index], 64, 682, 875, 29, c.ink, { lineHeight: 1.45, height: 170 }),
    text(index === 3 ? `${c.action}  ↗` : 'CONTINUE PARA DESCOBRIR  →', 64, 986, 830, 17, c.accent, { fontWeight: 800 }),
    text(`${index + 2} / 5`, 912, 986, 104, 17, c.ink, { textAlign: 'right' }),
  ]))];
}
const scalePage = (p: DesignPage, width: number, height: number): DesignPage => ({ ...p, id: uid(), elements: p.elements.map(e => ({
  ...e, id: uid(), x: e.x * width / 1080, y: e.y * height / 1080,
  width: e.width * width / 1080, height: e.height * height / 1080,
  fontSize: e.fontSize === undefined ? undefined : e.fontSize * width / 1080,
  letterSpacing: e.letterSpacing === undefined ? undefined : e.letterSpacing * width / 1080,
})) });

export const studioTemplates: Template[] = collections.flatMap((c, index) => {
  const make = (suffix: string, title: string, category: string, width: number, height: number, p: DesignPage, pages?: DesignPage[]): Template => ({
    id: `studio-${c.id}-${suffix}`, title: `${c.name} · ${title}`, category, width, height, color: c.paper, page: p, ...(pages ? { pages } : {}),
  });
  const square = cover(c, index);
  const story = page('Story', c.ink, [
    image(c, 0, 0, 1080, 1920), box(0, 0, 1080, 1920, c.ink, 0, .38),
    text(c.label, 72, 126, 936, 20, '#ffffff', { fontWeight: 750, letterSpacing: 2 }),
    box(48, 1010, 984, 736, c.paper, 28),
    text(c.headline, 88, 1080, 904, 100, c.ink, { fontWeight: 800, lineHeight: 1.04, letterSpacing: -4 }),
    text(c.body, 88, 1370, 880, 30, c.ink, { height: 150, lineHeight: 1.4 }),
    box(88, 1580, 904, 94, c.accent, 47),
    text(`${c.action}  ↗`, 112, 1615, 856, 20, '#ffffff', { textAlign: 'center', fontWeight: 800 }),
    text('SUA MARCA / SEU PRÓXIMO CAPÍTULO', 72, 1812, 936, 18, '#ffffff', { letterSpacing: 2, textAlign: 'center' }),
  ]);
  const video = page('Capa de vídeo', c.ink, [image(c, 738, 0, 542, 720), box(0, 0, 746, 720, c.ink), box(738, 0, 8, 720, c.accent),
    text(c.label, 52, 52, 638, 16, c.light, { letterSpacing: 2 }), text(c.headline, 48, 191, 646, c.id === 'atlas' ? 62 : 68, '#ffffff', { height: 250, fontWeight: 800, letterSpacing: -2, lineHeight: 1.1 }),
    box(52, 480, 90, 5, c.light), text(c.body, 52, 526, 620, 23, '#ffffff', { height: 104, lineHeight: 1.35 }), text('ASSISTA AGORA  ↗', 52, 654, 630, 17, c.light, { fontWeight: 800 })]);
  const pages = carousel(c, index);
  return [make('post', 'Post de campanha', 'Redes sociais', 1080, 1080, square),
    make('story', 'Story de lançamento', 'Stories', 1080, 1920, story),
    make('poster', 'Cartaz editorial', 'Cartazes', 1080, 1440, scalePage(cover(c, index + 2), 1080, 1440)),
    make('video', 'Capa para vídeo', 'YouTube', 1280, 720, video),
    make('carousel', 'Carrossel de conteúdo · 5 páginas', 'Carrosséis', 1080, 1080, pages[0], pages)];
});
