import museumPhotos from './data/met-open-access.json';
import { element as el, uid } from './model';
import type { DesignElement, Template } from './model';
import { premiumTemplates, editorialPhotos } from './premiumTemplates';
import { curatedTemplates } from './curatedTemplates';
import { whiteboardTemplates } from './whiteboardTemplates';
import { studioTemplates } from './studioTemplates';

const text = (
  value: string,
  x: number,
  y: number,
  w: number,
  size: number,
  fill: string,
  extra: Partial<DesignElement> = {},
) =>
  el('text', {
    text: value,
    name: value.split('\n')[0].slice(0, 30),
    x,
    y,
    width: w,
    height: size * 1.3 * value.split('\n').length,
    fontSize: size,
    fontFamily: 'DM Sans',
    fontWeight: 400,
    lineHeight: 1.1,
    fill,
    ...extra,
  });
const rect = (
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  radius = 0,
  extra: Partial<DesignElement> = {},
) => el('rect', { x, y, width, height, fill, radius, ...extra });
const circle = (
  x: number,
  y: number,
  size: number,
  fill: string,
  extra: Partial<DesignElement> = {},
) => el('ellipse', { x, y, width: size, height: size, fill, ...extra });
function template(
  id: string,
  title: string,
  category: string,
  width: number,
  height: number,
  background: string,
  elements: DesignElement[],
): Template {
  return {
    id,
    title,
    category,
    width,
    height,
    color: background,
    page: { id: uid(), name: title, background, elements },
  };
}
export const templates: Template[] = [...studioTemplates, ...premiumTemplates, ...curatedTemplates, ...whiteboardTemplates];

export const formTemplates: Template[] = [
  template('form-newsletter', 'Newsletter da marca', 'Empresa', 1080, 1080, '#0f172a', [
    circle(830, -90, 320, '#1d4ed8'),
    circle(-110, 760, 290, '#1e3a8a'),
    rect(72, 72, 936, 936, '#ffffff', 36),
    rect(128, 126, 224, 44, '#eff6ff', 22),
    text('NEWSLETTER', 128, 138, 224, 17, '#1d4ed8', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 700, letterSpacing: 2.5 }),
    text('Ideias boas,\ndireto no seu e-mail.', 128, 206, 824, 72, '#0f172a', { fontFamily: 'Manrope', fontWeight: 800, lineHeight: 1.06, letterSpacing: -1.5 }),
    text('Uma curadoria mensal de novidades, referências visuais e dicas práticas — sem ruído.', 128, 386, 760, 26, '#475569', { fontFamily: 'DM Sans', lineHeight: 1.4 }),
    rect(128, 492, 824, 1, '#e2e8f0', 0),
    text('Nome completo', 128, 530, 824, 18, '#334155', { fontFamily: 'DM Sans', fontWeight: 700 }),
    rect(128, 566, 824, 78, '#f8fafc', 18, { stroke: '#cbd5e1', strokeWidth: 2 }),
    text('Como podemos te chamar?', 160, 593, 760, 21, '#94a3b8', { fontFamily: 'DM Sans' }),
    text('Seu melhor e-mail', 128, 678, 824, 18, '#334155', { fontFamily: 'DM Sans', fontWeight: 700 }),
    rect(128, 714, 824, 78, '#f8fafc', 18, { stroke: '#cbd5e1', strokeWidth: 2 }),
    text('voce@exemplo.com', 160, 741, 760, 21, '#94a3b8', { fontFamily: 'DM Sans' }),
    rect(128, 836, 824, 84, '#175cd3', 42),
    text('Assinar gratuitamente  →', 128, 864, 824, 24, '#ffffff', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 700 }),
    text('Cancele quando quiser · Privacidade garantida', 128, 944, 824, 16, '#94a3b8', { fontFamily: 'DM Sans', textAlign: 'center' }),
  ]),
  template('form-contact', 'Contato profissional', 'Empresa', 1080, 1080, '#f4efe9', [
    rect(72, 72, 936, 936, '#ffffff', 36, { stroke: '#e8dfd4', strokeWidth: 2 }),
    rect(418, 118, 244, 42, '#f5ebe1', 21),
    text('VAMOS CONVERSAR', 418, 130, 244, 15, '#9a4a2e', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 700, letterSpacing: 2.2 }),
    text('Conte o que você\nprecisa criar.', 128, 192, 824, 68, '#1f1a17', { fontFamily: 'Playfair Display', textAlign: 'center', fontWeight: 700, lineHeight: 1.06 }),
    text('Respondemos normalmente em até 1 dia útil.', 128, 358, 824, 22, '#6b5e55', { fontFamily: 'DM Sans', textAlign: 'center' }),
    text('Nome', 128, 426, 396, 17, '#443a34', { fontFamily: 'DM Sans', fontWeight: 700 }),
    rect(128, 458, 396, 74, '#fbf9f6', 16, { stroke: '#dfd4c7', strokeWidth: 2 }),
    text('Seu nome', 156, 483, 340, 20, '#9c8d82', { fontFamily: 'DM Sans' }),
    text('E-mail', 556, 426, 396, 17, '#443a34', { fontFamily: 'DM Sans', fontWeight: 700 }),
    rect(556, 458, 396, 74, '#fbf9f6', 16, { stroke: '#dfd4c7', strokeWidth: 2 }),
    text('seu@email.com', 584, 483, 340, 20, '#9c8d82', { fontFamily: 'DM Sans' }),
    text('Sobre o projeto', 128, 566, 824, 17, '#443a34', { fontFamily: 'DM Sans', fontWeight: 700 }),
    rect(128, 598, 824, 196, '#fbf9f6', 18, { stroke: '#dfd4c7', strokeWidth: 2 }),
    text('Descreva objetivos, prazo e referências…', 156, 626, 768, 20, '#9c8d82', { fontFamily: 'DM Sans' }),
    rect(128, 836, 824, 84, '#1f1a17', 42),
    text('Enviar mensagem', 128, 864, 824, 24, '#ffffff', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 700 }),
    text('Ou escreva para contato@suamarca.com', 128, 944, 824, 16, '#8d7d72', { fontFamily: 'DM Sans', textAlign: 'center' }),
  ]),
  template('form-quiz', 'Quiz de conhecimentos', 'Ensino', 1080, 1080, '#ecfdf5', [
    rect(68, 68, 944, 944, '#ffffff', 36, { stroke: '#d1fae5', strokeWidth: 2 }),
    rect(92, 92, 896, 188, '#065f46', 28),
    circle(885, 118, 90, '#047857'),
    rect(418, 124, 244, 34, '#047857', 17),
    text('DESAFIO RÁPIDO', 418, 133, 244, 14, '#d1fae5', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 700, letterSpacing: 2.5 }),
    text('Você sabe a resposta?', 120, 174, 840, 50, '#ffffff', { textAlign: 'center', fontFamily: 'Manrope', fontWeight: 800 }),
    text('01  ·  QUAL É A ALTERNATIVA CORRETA?', 120, 320, 840, 18, '#065f46', { fontFamily: 'DM Sans', fontWeight: 700, letterSpacing: 1.4 }),
    ...['Primeira alternativa', 'Segunda alternativa', 'Terceira alternativa'].flatMap((label, index) => {
      const active = index === 1;
      const y = 362 + index * 86;
      return [
        rect(120, y, 840, 70, active ? '#ecfdf5' : '#f8fafc', 18, { stroke: active ? '#10b981' : '#e2e8f0', strokeWidth: active ? 2.5 : 1.5 }),
        circle(144, y + 15, 40, active ? '#059669' : '#e2e8f0'),
        text(['A', 'B', 'C'][index], 144, y + 25, 40, 18, active ? '#ffffff' : '#475569', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 700 }),
        text(label, 204, y + 24, 720, 21, active ? '#064e3b' : '#334155', { fontFamily: 'DM Sans', fontWeight: active ? 700 : 500 }),
      ];
    }),
    text('02  ·  JUSTIFIQUE SUA RESPOSTA', 120, 646, 840, 18, '#065f46', { fontFamily: 'DM Sans', fontWeight: 700, letterSpacing: 1.4 }),
    rect(120, 686, 840, 134, '#f8fafc', 18, { stroke: '#cbd5e1', strokeWidth: 2 }),
    text('Escreva uma breve explicação…', 150, 712, 780, 20, '#94a3b8', { fontFamily: 'DM Sans' }),
    rect(120, 862, 840, 84, '#059669', 42),
    text('Conferir respostas', 120, 890, 840, 24, '#ffffff', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 700 }),
  ]),
  template('form-true-false', 'Verdadeiro ou falso', 'Ensino', 1080, 1080, '#f1f5f9', [
    rect(72, 72, 936, 936, '#ffffff', 36, { stroke: '#e2e8f0', strokeWidth: 2 }),
    rect(128, 126, 232, 40, '#e0f2fe', 20),
    text('PERGUNTA 1 DE 5', 128, 138, 232, 15, '#0369a1', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 700, letterSpacing: 2 }),
    rect(752, 140, 200, 10, '#e2e8f0', 5),
    rect(752, 140, 72, 10, '#0284c7', 5),
    text('Verdadeiro ou falso?', 128, 208, 824, 58, '#0f172a', { fontFamily: 'Manrope', fontWeight: 800, letterSpacing: -1 }),
    rect(128, 304, 824, 132, '#f8fafc', 22, { stroke: '#e2e8f0', strokeWidth: 1.5 }),
    text('“A água ferve a 100 °C ao nível do mar.”', 162, 352, 756, 30, '#1e293b', { textAlign: 'center', fontFamily: 'DM Sans', fontWeight: 600 }),
    rect(128, 474, 396, 114, '#ecfdf5', 22, { stroke: '#10b981', strokeWidth: 2.5 }),
    text('✓  Verdadeiro', 128, 517, 396, 26, '#047857', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 700 }),
    rect(556, 474, 396, 114, '#fff1f2', 22, { stroke: '#fecdd3', strokeWidth: 2 }),
    text('✕  Falso', 556, 517, 396, 26, '#be123c', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 700 }),
    text('Explique sua escolha', 128, 632, 824, 18, '#334155', { fontFamily: 'DM Sans', fontWeight: 700 }),
    rect(128, 668, 824, 160, '#f8fafc', 18, { stroke: '#cbd5e1', strokeWidth: 2 }),
    text('Justifique em poucas palavras…', 156, 694, 768, 20, '#94a3b8', { fontFamily: 'DM Sans' }),
    rect(128, 868, 824, 80, '#0f172a', 40),
    text('Próxima pergunta  →', 128, 895, 824, 23, '#ffffff', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 700 }),
  ]),
  template('form-rsvp', 'Confirmação de presença', 'Eventos', 1080, 1080, '#fdf2ec', [
    circle(820, -40, 260, '#fad4c0'),
    circle(-80, 820, 220, '#fce5d8'),
    rect(76, 76, 928, 928, '#ffffff', 36, { stroke: '#f3d9ca', strokeWidth: 2 }),
    rect(390, 128, 300, 40, '#fff1ea', 20),
    text('VOCÊ ESTÁ CONVIDADO', 390, 140, 300, 14, '#c2410c', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 700, letterSpacing: 2.2 }),
    text('Vamos celebrar\njuntos!', 128, 198, 824, 72, '#3b1f18', { fontFamily: 'Playfair Display', textAlign: 'center', fontWeight: 700, lineHeight: 1.05 }),
    text('Sábado, 18 de outubro · 19h · Casa Jardim', 128, 372, 824, 22, '#9a3412', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 600 }),
    text('Rua das Flores, 120 — Jardim América', 128, 408, 824, 18, '#7c6258', { fontFamily: 'DM Sans', textAlign: 'center' }),
    rect(136, 468, 808, 1, '#f1dfd4', 0),
    text('Seu nome', 136, 502, 808, 18, '#5a392e', { fontFamily: 'DM Sans', fontWeight: 700 }),
    rect(136, 536, 808, 76, '#fffaf7', 18, { stroke: '#e8cfc0', strokeWidth: 2 }),
    text('Digite seu nome completo', 164, 562, 752, 21, '#a08478', { fontFamily: 'DM Sans' }),
    text('Você poderá comparecer?', 136, 648, 808, 18, '#5a392e', { fontFamily: 'DM Sans', fontWeight: 700 }),
    rect(136, 684, 392, 88, '#fff1ea', 20, { stroke: '#c2410c', strokeWidth: 2.5 }),
    text('✓  Sim, estarei lá', 136, 715, 392, 22, '#9a3412', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 700 }),
    rect(552, 684, 392, 88, '#fafaf9', 20, { stroke: '#e7e5e4', strokeWidth: 2 }),
    text('Não poderei ir', 552, 715, 392, 22, '#57534e', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 600 }),
    rect(136, 836, 808, 84, '#9a3412', 42),
    text('Confirmar presença', 136, 864, 808, 24, '#ffffff', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 700 }),
  ]),
  template('form-feedback', 'Pesquisa de satisfação', 'Eventos', 1080, 1080, '#eef2ff', [
    rect(72, 72, 936, 936, '#ffffff', 36, { stroke: '#e0e7ff', strokeWidth: 2 }),
    rect(400, 124, 280, 40, '#eef2ff', 20),
    text('SUA OPINIÃO IMPORTA', 400, 136, 280, 14, '#4338ca', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 700, letterSpacing: 2.2 }),
    text('Como foi sua\nexperiência?', 128, 196, 824, 66, '#1e1b4b', { textAlign: 'center', fontFamily: 'Manrope', fontWeight: 800, lineHeight: 1.06, letterSpacing: -1 }),
    text('Avalie de 1 (muito ruim) a 5 (excelente)', 128, 360, 824, 21, '#64748b', { fontFamily: 'DM Sans', textAlign: 'center' }),
    ...[1, 2, 3, 4, 5].map((n) => {
      const selected = n === 5;
      const x = 128 + (n - 1) * 168;
      return [
        rect(x, 418, 148, 104, selected ? '#4f46e5' : '#f5f7ff', 22, { stroke: selected ? '#4338ca' : '#dbe3ff', strokeWidth: selected ? 0 : 2 }),
        text(String(n), x, 450, 148, 34, selected ? '#ffffff' : '#4338ca', { fontFamily: 'Manrope', textAlign: 'center', fontWeight: 800 }),
      ];
    }).flat(),
    text('Muito ruim', 128, 536, 148, 14, '#94a3b8', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 600 }),
    text('Excelente', 800, 536, 148, 14, '#4f46e5', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 600 }),
    text('O que podemos melhorar?', 128, 602, 824, 18, '#312e81', { fontFamily: 'DM Sans', fontWeight: 700 }),
    rect(128, 638, 824, 168, '#f8fafc', 18, { stroke: '#cbd5e1', strokeWidth: 2 }),
    text('Compartilhe sua sugestão ou elogio…', 156, 666, 768, 20, '#94a3b8', { fontFamily: 'DM Sans' }),
    rect(128, 848, 824, 84, '#4f46e5', 42),
    text('Enviar avaliação', 128, 876, 824, 24, '#ffffff', { fontFamily: 'DM Sans', textAlign: 'center', fontWeight: 700 }),
  ]),
];

export const photos = [
  ...museumPhotos,
  ...editorialPhotos,
  {
    id: 'interior',
    title: 'Casa com luz natural',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0',
  },
  {
    id: 'coast',
    title: 'O azul do oceano',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1518837695005-2083093ee35b',
  },
  {
    id: 'flowers',
    title: 'Flores delicadas',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946',
  },
  {
    id: 'mountain',
    title: 'Entre montanhas',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b',
  },
  {
    id: 'portrait',
    title: 'Retrato criativo',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb',
  },
  {
    id: 'orange',
    title: 'Laranjas frescas',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1611080626919-7cf5a9dbab5b',
  },
  {
    id: 'leaves',
    title: 'Verde que inspira',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1501004318641-b39e6451bec6',
  },
  {
    id: 'building',
    title: 'Linhas e arquitetura',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1487958449943-2429e8be8625',
  },
  {
    id: 'coffee',
    title: 'Café artesanal',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1442512595331-e89e73853f31',
  },
  {
    id: 'art-studio',
    title: 'Ateliê em criação',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f',
  },
  {
    id: 'cuisine',
    title: 'Mesa fresca',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1547592180-85f173990554',
  },
  {
    id: 'skincare',
    title: 'Cuidado essencial',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1601049541289-9b1b7bbbfe19',
  },
  {
    id: 'salon',
    title: 'Estúdio de beleza',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1560066984-138dadb4c035',
  },
  {
    id: 'audio-studio',
    title: 'Estúdio de podcast',
    author: 'Unsplash',
    source: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04',
  },
];
