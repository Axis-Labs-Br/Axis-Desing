import { element, uid } from './model';
import type { DesignElement, DesignPage, Template } from './model';

interface Collection {
  id: string; name: string; label: string; headline: string; body: string; action: string;
  photo: string; ink: string; paper: string; accent: string; light: string; points: string[];
}
const collections: Collection[] = [
  { id: 'pulse', name: 'Pulse · Marketing digital', label: 'PULSE / ESTRATÉGIA DIGITAL', headline: 'Sua próxima\ngrande ideia.', body: 'Uma estratégia criativa para marcas que querem crescer.', action: 'CONHEÇA A ESTRATÉGIA', photo: 'deck-workspace', ink: '#092b65', paper: '#eef5ff', accent: '#1265fa', light: '#a3e9ff', points: ['Encontre sua voz', 'Crie com consistência', 'Conecte pessoas', 'Meça o que importa'] },
  { id: 'flux', name: 'Flux · Tecnologia', label: 'FLUX / PRODUTO & TECNOLOGIA', headline: 'O futuro\né conectado.', body: 'Experiências simples. Possibilidades extraordinárias.', action: 'DESCUBRA O PRODUTO', photo: 'deck-data', ink: '#071f47', paper: '#eff8ff', accent: '#0759d4', light: '#63e4e0', points: ['Entenda o problema', 'Desenhe a experiência', 'Construa a solução', 'Evolua com dados'] },
  { id: 'muse', name: 'Muse · Moda editorial', label: 'MUSE / NOVA COLEÇÃO', headline: 'Vista sua\nmelhor versão.', body: 'Texturas, formas e peças que acompanham seu movimento.', action: 'EXPLORE A COLEÇÃO', photo: 'portrait', ink: '#491531', paper: '#fff2f7', accent: '#bd1c5c', light: '#ffb8cf', points: ['Escolhas com intenção', 'Texturas que acolhem', 'Detalhes autorais', 'Seu estilo, sua história'] },
  { id: 'citrus', name: 'Citrus · Gastronomia', label: 'CITRUS / SABOR DE VERDADE', headline: 'Fresco por\nnatureza.', body: 'Ingredientes da estação e boas ideias à mesa.', action: 'CONHEÇA O MENU', photo: 'cuisine', ink: '#263923', paper: '#fff8dd', accent: '#b83b14', light: '#fddd63', points: ['Escolha ingredientes frescos', 'Descubra novos sabores', 'Compartilhe a mesa', 'Aproveite o momento'] },
  { id: 'bloom', name: 'Bloom · Beleza e cuidado', label: 'BLOOM / CUIDADO ESSENCIAL', headline: 'Um ritual\nsó seu.', body: 'Um momento de cuidado para renovar todos os dias.', action: 'DESCUBRA SEU RITUAL', photo: 'editorial-skincare', ink: '#4a233d', paper: '#fff1ee', accent: '#b4497b', light: '#ffd1b5', points: ['Comece com calma', 'Conheça sua rotina', 'Cuide dos detalhes', 'Reserve tempo para você'] },
  { id: 'atlas', name: 'Atlas · Viagens', label: 'ATLAS / VIVA NOVAS HISTÓRIAS', headline: 'Seu próximo\ndestino chama.', body: 'Lugares que inspiram. Histórias que ficam.', action: 'EXPLORE OS DESTINOS', photo: 'coast', ink: '#083a60', paper: '#effaff', accent: '#006ca5', light: '#9debe2', points: ['Escolha o destino', 'Planeje sua experiência', 'Viva o caminho', 'Colecione histórias'] },
  { id: 'form', name: 'Forma · Arquitetura', label: 'FORMA / ESPAÇOS COM IDENTIDADE', headline: 'Mais espaço\npara viver.', body: 'Arquitetura que conecta luz, matéria e pessoas.', action: 'VEJA OS PROJETOS', photo: 'editorial-architecture', ink: '#323727', paper: '#f8f4e9', accent: '#756744', light: '#ddd6a6', points: ['Observe a luz', 'Escolha os materiais', 'Valorize os encontros', 'Habite com intenção'] },
  { id: 'learn', name: 'Aprenda · Educação', label: 'APRENDA / CONHECIMENTO EM AÇÃO', headline: 'Aprender abre\nnovos caminhos.', body: 'Uma nova habilidade começa com o primeiro passo.', action: 'CONHEÇA A FORMAÇÃO', photo: 'deck-workshop', ink: '#25285d', paper: '#f3f1ff', accent: '#6653df', light: '#c8c0ff', points: ['Faça boas perguntas', 'Explore novas ideias', 'Pratique todos os dias', 'Compartilhe descobertas'] },
  { id: 'move', name: 'Move · Esporte', label: 'MOVE / ENERGIA EM MOVIMENTO', headline: 'Seu ritmo.\nSua evolução.', body: 'O próximo passo é o que coloca você em movimento.', action: 'COMECE SUA JORNADA', photo: 'mountain', ink: '#142c2c', paper: '#f1ffed', accent: '#2d7150', light: '#c4ff45', points: ['Defina um objetivo', 'Encontre seu ritmo', 'Celebre cada avanço', 'Continue em movimento'] },
  { id: 'craft', name: 'Craft · Estúdio criativo', label: 'CRAFT / DESIGN & EXPRESSÃO', headline: 'Ideias feitas\npara marcar.', body: 'Estratégia e expressão visual para projetos com personalidade.', action: 'VEJA NOSSO PORTFÓLIO', photo: 'art-studio', ink: '#322258', paper: '#f8f2ff', accent: '#7835cf', light: '#f9ba6d', points: ['Investigue o contexto', 'Explore possibilidades', 'Refine a linguagem', 'Crie com personalidade'] },
  { id: 'cafe', name: 'Grão · Cafeteria', label: 'GRÃO / TEMPO BEM PASSADO', headline: 'Uma pausa.\nUm bom café.', body: 'Café de origem, encontros e um lugar para ficar.', action: 'VISITE NOSSA CASA', photo: 'editorial-cafe', ink: '#40261c', paper: '#fff3e1', accent: '#a14a25', light: '#eccd83', points: ['Conheça a origem', 'Sinta os aromas', 'Encontre seu favorito', 'Aproveite sem pressa'] },
  { id: 'impact', name: 'Impacto · Negócios', label: 'IMPACTO / VISÃO E RESULTADO', headline: 'Clareza para\nchegar mais longe.', body: 'Transforme prioridades em um plano de ação consistente.', action: 'CONSTRUA O PRÓXIMO PASSO', photo: 'deck-city', ink: '#10294d', paper: '#eef4fc', accent: '#235edc', light: '#8bd5ff', points: ['Entenda o cenário', 'Escolha suas prioridades', 'Execute com foco', 'Acompanhe os resultados'] },
];
// Each series keeps its own subject, including the supporting carousel pages.
const guidance: Record<string, string[]> = {
  pulse: ['Defina o que sua marca quer dizer e para quem. Uma mensagem clara dá direção à criação.', 'Organize temas e formatos em um calendário que sua equipe consiga manter.', 'Abra espaço para conversas. Ouça dúvidas e transforme respostas em conteúdo útil.', 'Compare alcance, conversas e conversões com seu objetivo. Use os aprendizados na próxima campanha.'],
  flux: ['Converse com quem usa o produto e observe onde a experiência perde clareza.', 'Mapeie o caminho principal. Cada tela deve ajudar a concluir uma tarefa.', 'Teste uma versão simples com pessoas reais antes de ampliar a solução.', 'Acompanhe o uso, recolha feedback e priorize o que melhora a experiência.'],
  muse: ['Monte combinações que expressem seu estilo e façam sentido na sua rotina.', 'Explore o encontro entre tecidos, volumes e movimento.', 'Observe acabamentos, cortes e os pequenos gestos que tornam cada peça especial.', 'Reinterprete as peças à sua maneira. O melhor look também conta algo sobre você.'],
  citrus: ['Produtos da estação trazem variedade e sabor para o preparo.', 'Combine aromas, cores e texturas. Deixe cada ingrediente aparecer.', 'Prepare um lugar à mesa e convide alguém para dividir a experiência.', 'Saboreie com calma. Uma boa refeição também é feita de presença.'],
  bloom: ['Separe um momento tranquilo e deixe os produtos da sua rotina à mão.', 'Observe como sua pele responde e escolha cuidados adequados ao seu dia.', 'Aplique cada produto com atenção às orientações de uso.', 'Faça do cuidado uma pausa possível, respeitando seu tempo e suas necessidades.'],
  atlas: ['Pense no que deseja viver: natureza, cultura, descanso ou uma mistura de tudo.', 'Pesquise os trajetos e reserve tempo para aproveitar cada parada.', 'Explore o entorno, experimente a culinária local e converse com quem vive ali.', 'Registre o que marcou a viagem e guarde espaço para voltar.'],
  form: ['Acompanhe a luz ao longo do dia. Ela orienta aberturas e formas de ocupar o espaço.', 'Considere textura, durabilidade e o contato dos materiais com a vida cotidiana.', 'Desenhe espaços para os encontros, sem esquecer os momentos de privacidade.', 'Escolha soluções que acolham sua rotina e permitam que a casa evolua com você.'],
  learn: ['Anote suas dúvidas e escolha uma questão para investigar com atenção.', 'Busque exemplos e conecte o conteúdo a situações que você já conhece.', 'Reserve um tempo para aplicar o que aprendeu. A prática ajuda a reconhecer dúvidas.', 'Explique uma ideia com suas palavras e troque experiências com outras pessoas.'],
  move: ['Escolha uma meta possível e uma atividade que combine com sua rotina.', 'Respeite seu ponto de partida e organize momentos de movimento e descanso.', 'Perceba os avanços na disposição, na técnica e na regularidade.', 'Ajuste o percurso quando precisar. Construir uma rotina também exige flexibilidade.'],
  craft: ['Conheça as pessoas, o contexto e a intenção por trás do projeto.', 'Experimente referências, formas e composições antes de escolher uma direção.', 'Revise proporções, tipografia e cor para dar clareza à ideia.', 'Construa uma linguagem visual que faça sentido para a marca em cada aplicação.'],
  cafe: ['Descubra de onde vêm os grãos e o cuidado envolvido em cada etapa.', 'Observe os aromas e como eles mudam entre um preparo e outro.', 'Experimente métodos e intensidades até encontrar a xícara que combina com você.', 'Escolha seu lugar, convide alguém e deixe a conversa acompanhar o café.'],
  impact: ['Reúna informações sobre o negócio, os clientes e os desafios do momento.', 'Decida o que merece atenção agora e defina o resultado esperado.', 'Distribua responsabilidades e transforme a prioridade em ações com prazo.', 'Revise os indicadores com a equipe e ajuste o plano a partir do que aprendeu.'],
};
const box = (x: number, y: number, width: number, height: number, fill: string, radius = 0, opacity = 1) =>
  element('rect', { x, y, width, height, fill, radius, opacity });
const text = (value: string, x: number, y: number, width: number, size: number, fill: string,
  extra: Partial<DesignElement> = {}) => element('text', {
    name: value.split('\n')[0], text: value, x, y, width,
    height: size * 1.4 * value.split('\n').reduce((lines, line) => lines + Math.max(1, Math.ceil(line.length * size * .56 / width)), 0), fontSize: size, fontFamily: 'Manrope',
    fontWeight: 500, lineHeight: 1.12, fill, ...extra,
  });
const image = (c: Collection, x: number, y: number, width: number, height: number) =>
  element('image', { name: 'Fotografia · substitua pela sua', src: `/photos/${c.photo}.jpg`, x, y, width, height });
const page = (name: string, background: string, elements: DesignElement[]): DesignPage => ({ id: uid(), name, background, elements });

// Typography and composition follow the subject, rather than a universal card system.
const editorial = new Set(['muse', 'citrus', 'bloom', 'form', 'cafe']);
const face = (c: Collection) => editorial.has(c.id) ? 'Playfair Display' : 'Manrope';
const heading = (c: Collection, value: string, x: number, y: number, width: number, size: number, fill = c.ink) =>
  text(value, x, y, width, size, fill, { fontFamily: face(c), fontWeight: editorial.has(c.id) ? 500 : 800, letterSpacing: editorial.has(c.id) ? -1.5 : -2.5, lineHeight: 1.08 });
const brand = (c: Collection, x: number, y: number, fill = c.ink, width = 920) =>
  text(c.label.split(' / ')[0], x, y, width, 24, fill, { fontWeight: 800, letterSpacing: 2 });
const footer = (c: Collection, y = 1000, fill = c.ink) => text(c.action.toLocaleLowerCase('pt-BR'), 64, y, 900, 18, fill, { fontWeight: 700 });
function cover(c: Collection, variant: number): DesignPage {
  const layouts: DesignElement[][] = [
    // Campaign: an oversized editorial headline above a cropped landscape.
    [box(0,0,1080,1080,c.accent), brand(c,64,54,'#ffffff'), heading(c,c.headline,58,154,970,94,'#ffffff'), image(c,64,470,952,426), box(64,916,76,6,c.light), text(c.body,172,922,790,25,'#ffffff')],
    // Technology: a disciplined dark grid, with a narrow image and product thesis.
    [box(0,0,1080,1080,c.ink),image(c,678,0,402,1080),box(0,0,678,1080,c.ink),brand(c,60,60,c.light,570),heading(c,c.headline,60,220,570,76,'#ffffff'),box(60,572,540,3,c.light),text(c.body,60,626,540,28,'#ffffff'),text(c.action,60,960,550,18,c.light,{fontWeight:800})],
    // Fashion: magazine masthead and image paired with a quiet lower caption.
    [image(c,0,0,1080,790),box(0,0,1080,160,c.paper),text('MUSE',52,25,976,104,c.ink,{fontFamily:'Playfair Display',fontWeight:500,letterSpacing:12,textAlign:'center'}),box(0,790,1080,290,c.paper),heading(c,c.headline.replace('\n',' '),54,834,970,58),text(c.body,58,940,960,24,c.ink),footer(c,1022)],
    // Food: generous photographic circle, seasonal menu typography.
    [box(0,0,1080,1080,c.paper),brand(c,64,54),image(c,424,172,656,760),box(0,168,476,760,c.paper),heading(c,c.headline,64,238,480,78),text(c.body,64,548,352,28,c.ink),box(64,740,282,2,c.ink),text(c.points[0],64,780,330,23,c.ink),footer(c)],
    // Beauty: soft split, a large product photograph and airy type.
    [box(0,0,1080,1080,c.paper),image(c,0,0,594,1080),box(594,0,486,1080,c.paper),brand(c,640,64,c.ink,390),heading(c,c.headline,640,302,390,66),text(c.body,640,558,370,26,c.ink),box(640,816,80,3,c.accent),text(c.action,640,868,370,17,c.ink,{fontWeight:700})],
    // Travel: photograph as the destination; a restrained dark caption strip.
    [image(c,0,0,1080,1080),box(0,0,1080,118,c.ink),brand(c,64,42,'#ffffff'),box(0,700,1080,380,c.ink),heading(c,c.headline,64,748,940,72,'#ffffff'),text(c.body,64,947,920,25,'#ffffff')],
    // Architecture: asymmetrical gallery composition and vertical material strip.
    [box(0,0,1080,1080,c.paper),brand(c,60,48),image(c,60,130,700,600),box(800,130,220,600,c.light),text('Luz\nMatéria\nVida',830,476,170,29,c.ink,{fontFamily:'Playfair Display',lineHeight:1.5}),heading(c,c.headline,60,786,940,70),footer(c,1016)],
    // Learning: energetic circular motif with an open notebook rhythm.
    [box(0,0,1080,1080,c.paper),box(750,0,330,1080,c.light),brand(c,64,54),heading(c,c.headline,64,174,950,86),image(c,64,470,650,440),element('ellipse',{x:770,y:524,width:240,height:240,fill:c.accent}),text('Aprenda.\nPratique.\nCompartilhe.',776,808,250,25,c.ink,{fontWeight:800}),footer(c)],
    // Sport: strong stacked type and a hard cropped image, never UI chrome.
    [box(0,0,1080,1080,c.ink),image(c,400,0,680,1080),box(0,0,444,1080,c.ink),brand(c,54,54,c.light,360),heading(c,c.headline,54,274,800,110,c.light),box(54,694,340,8,c.light),text(c.body,54,752,340,27,'#ffffff'),text(c.action,54,990,900,18,c.light,{fontWeight:800})],
    // Design studio: offset blocks function as an editable composition study.
    [box(0,0,1080,1080,c.paper),box(730,0,350,1080,c.accent),brand(c,64,54),heading(c,c.headline,64,170,930,88),image(c,64,452,690,472),box(800,530,220,220,c.light),element('ellipse',{x:800,y:800,width:150,height:150,fill:c.ink}),footer(c)],
    // Coffee: a cafe window above a substantial, centered typographic menu.
    [image(c,0,0,1080,508),box(0,508,1080,572,c.paper),brand(c,64,552,c.ink),heading(c,c.headline,64,642,952,84),text(c.body,64,868,952,27,c.ink),box(64,970,952,2,c.ink),footer(c,1010)],
    // Business: sober typography and architectural photography in equal measure.
    [box(0,0,1080,1080,c.paper),brand(c,64,54),box(64,112,952,3,c.ink),heading(c,c.headline,64,174,952,78),image(c,64,442,952,408),text(c.body,64,906,880,28,c.ink),footer(c,1010)],
  ];
  return page('Capa',c.paper,layouts[variant % layouts.length]);
}
function carousel(c: Collection, variant: number): DesignPage[] {
  const support = guidance[c.id];
  const meta = (n: number, fill = c.ink) => [brand(c,64,54,fill),text(`${n} / 5`,904,60,112,18,fill,{textAlign:'right'})];
  return [cover(c,variant),
    page(`02 · ${c.points[0]}`,c.paper,[...meta(2),image(c,560,150,520,780),heading(c,c.points[0],64,214,450,66),box(64,524,96,5,c.accent),text(support[0],64,578,420,30,c.ink,{lineHeight:1.4}),text('Comece por aqui',64,1002,800,18,c.ink)]),
    page(`03 · ${c.points[1]}`,c.ink,[...meta(3,'#ffffff'),text('“',58,166,200,180,c.light,{fontFamily:'Playfair Display'}),heading(c,c.points[1],64,376,930,92,'#ffffff'),box(64,680,128,5,c.light),text(support[1],64,750,900,32,'#ffffff',{lineHeight:1.4}),text('Uma ideia para levar com você',64,1002,900,18,c.light)]),
    page(`04 · ${c.points[2]}`,c.paper,[...meta(4),heading(c,c.points[2],64,176,940,70),text(support[2],64,398,910,30,c.ink,{lineHeight:1.4}),...c.points.slice(0,3).flatMap((point,i)=>[box(64+i*324,646,300,270,i===1?c.ink:c.light),text(`0${i+1}`,86+i*324,672,250,28,i===1?'#ffffff':c.ink,{fontWeight:800}),text(point,86+i*324,740,250,27,i===1?'#ffffff':c.ink,{fontWeight:650,lineHeight:1.25})]),text('Observe. Experimente. Faça do seu jeito.',64,1002,920,18,c.ink)]),
    page(`05 · ${c.points[3]}`,c.paper,[...meta(5),image(c,0,140,1080,370),box(64,466,952,62,c.accent),text('Seu próximo passo',88,482,900,22,'#ffffff',{fontWeight:750}),heading(c,c.points[3],64,592,952,70),text(support[3],64,804,930,28,c.ink,{lineHeight:1.35}),footer(c,1008)]),
  ];
}
const scalePage = (p: DesignPage, width: number, height: number): DesignPage => ({ ...p, id: uid(), elements: p.elements.map(e => ({
  ...e, id: uid(), x: e.x * width / 1080, y: e.y * height / 1080,
  width: e.width * width / 1080, height: e.height * height / 1080,
  fontSize: e.fontSize === undefined ? undefined : e.fontSize * width / 1080,
  letterSpacing: e.letterSpacing === undefined ? undefined : e.letterSpacing * width / 1080,
})) });
function story(c: Collection, index: number): DesignPage {
  const layouts: DesignElement[][] = [
    [image(c,0,0,1080,1920),box(0,0,1080,190,c.ink),brand(c,72,96,'#ffffff'),box(0,1160,1080,760,c.ink),heading(c,c.headline,72,1238,936,94,'#ffffff'),text(c.body,72,1518,920,33,'#ffffff'),box(72,1722,120,5,c.light),text(c.action,72,1780,920,24,c.light,{fontWeight:800})],
    [box(0,0,1080,1920,c.paper),brand(c,72,98),heading(c,c.headline,72,254,936,104),image(c,0,670,1080,860),text(c.body,72,1602,936,34,c.ink),text(c.action,72,1802,936,23,c.ink,{fontWeight:800})],
    [box(0,0,1080,1920,c.ink),brand(c,72,98,c.light),heading(c,c.headline,72,322,936,112,'#ffffff'),image(c,72,824,936,620),box(72,1504,110,6,c.light),text(c.body,72,1570,920,34,'#ffffff'),text(c.action,72,1812,936,23,c.light,{fontWeight:800})],
  ];
  return page('Story',c.paper,layouts[index%3]);
}
function video(c: Collection,index: number): DesignPage {
  const layouts: DesignElement[][] = [
    [box(0,0,1280,720,c.ink),image(c,760,0,520,720),brand(c,52,48,c.light,650),heading(c,c.headline,52,190,662,74,'#ffffff'),text(c.body,52,462,620,26,'#ffffff'),text('Assista e descubra',52,640,650,20,c.light,{fontWeight:800})],
    [box(0,0,1280,720,c.paper),image(c,0,0,600,720),brand(c,650,48,c.ink,570),heading(c,c.headline,650,198,570,64),box(650,440,90,4,c.accent),text(c.body,650,488,560,25,c.ink),text('Uma nova perspectiva',650,646,560,18,c.ink)],
    [image(c,0,0,1280,720),box(0,0,1280,116,c.ink),brand(c,52,40,'#ffffff'),box(0,398,1280,322,c.ink),heading(c,c.headline.replace('\n',' '),52,434,1176,66,'#ffffff'),text(c.body,52,618,1140,25,'#ffffff')],
  ];
  return page('Capa de vídeo',c.paper,layouts[index%3]);
}
export const studioTemplates: Template[] = collections.flatMap((c,index) => {
  const make = (suffix: string,title: string,category: string,width: number,height: number,p: DesignPage,pages?: DesignPage[]): Template => ({
    id:`studio-${c.id}-${suffix}`,title:`${c.name} · ${title}`,category,width,height,color:c.paper,page:p,...(pages?{pages}:{}),
  });
  const pages=carousel(c,index);
  return [make('post','Post de campanha','Redes sociais',1080,1080,cover(c,index)),
    make('story','Story de lançamento','Stories',1080,1920,story(c,index)),
    make('poster','Cartaz editorial','Cartazes',1080,1440,scalePage(cover(c,index),1080,1440)),
    make('video','Capa para vídeo','YouTube',1280,720,video(c,index)),
    make('carousel','Carrossel de conteúdo · 5 páginas','Carrosséis',1080,1080,pages[0],pages)];
});
