import { test } from 'node:test';
import assert from 'node:assert/strict';
import { composeDesign, composeCollection, fontPairs, palettes } from './composer.mjs';
import { presentationRoles } from './presentationLayouts.mjs';
import { getCatalog } from './catalog.mjs';
const base = {
  title: 'Forma — arquitetura residencial',
  eyebrow: 'Forma Arquitetura',
  headline: 'Espaço para viver',
  body: 'Arquitetura residencial que aproxima luz natural, matéria e vida cotidiana.',
  cta: 'Converse sobre seu projeto',
  footer: 'Forma Arquitetura',
  palette: 'coffee',
  fontPair: 'editorial',
  layout: 'editorial',
  assetId: 'photo-editorial-architecture',
};
const overlap = (a, b) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 0.1 &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 0.1;
test('every presentation role has bounded editable text, readable grids and no intersecting text boxes', async () => {
  const c = await getCatalog();
  for (const pageRole of presentationRoles)
    for (const layout of ['editorial', 'poster', 'split'])
      for (const artSide of ['left', 'right']) {
        const d = composeDesign(
          {
            ...base,
            pageRole,
            layout,
            artSide,
            bullets: [
              'A luz organiza o espaço e acompanha os usos.',
              'Materiais escolhidos para o cotidiano.',
              'Circulação clara entre os ambientes.',
            ],
          },
          'landscape',
          c.elements,
          c.fonts,
        );
        const text = d.pages[0].elements.filter((e) => e.kind === 'text');
        for (let i = 0; i < text.length; i++) {
          const a = text[i];
          assert(
            a.x >= 0 && a.y >= 0 && a.x + a.width <= 1920 + 0.1 && a.y + a.height <= 1080 + 0.1,
          );
          assert(a.fontSize >= 20);
          for (let j = i + 1; j < text.length; j++)
            assert(!overlap(a, text[j]), `${pageRole}/${layout}: ${a.name} / ${text[j].name}`);
        }
      }
});
test('multi-page presentation gets a narrative, differentiated interior grids and stable visual identity', async () => {
  const c = await getCatalog();
  const plans = Array.from({ length: 8 }, (_, i) => ({
    ...base,
    title: `Página ${i + 1}`,
    headline: [
      'Espaço para viver',
      'O percurso',
      'Luz e proporção',
      'Uma nova perspectiva',
      'Matéria e tempo',
      'O essencial permanece',
      'Do estudo à experiência',
      'Vamos conversar',
    ][i],
    body: `Conteúdo específico da etapa ${i + 1}, a partir do briefing.`,
    bullets: [
      'Luz natural na organização dos ambientes.',
      'Materialidade pensada para o dia a dia.',
      'Percursos que conectam os espaços.',
    ],
  }));
  const variants = composeCollection(plans, 'landscape', c.elements, c.fonts, 'editorial');
  for (const d of variants) {
    assert.equal(d.pages.length, 8);
    assert.equal(d.width, 1920);
    assert.equal(d.height, 1080);
    assert.equal(new Set(d.pages.map((p) => p.id)).size, 8);
    assert(d.pages[1].elements.some((e) => e.text === '01'));
    assert(
      d.pages[4].elements.some((e) => e.fontSize >= 200) ||
        d.pages[4].background !== d.pages[0].background ||
        d.pages[4].elements.some((e) => e.kind === 'rect'),
    );
    for (const p of d.pages)
      for (const e of p.elements.filter((e) => e.kind === 'text'))
        assert(fontPairs.editorial.includes(e.fontFamily));
  }
  const signature = (d) =>
    d.pages[2].elements.map(({ kind, x, y, width, height }) => ({ kind, x, y, width, height }));
  assert.notDeepEqual(signature(variants[0]), signature(variants[1]));
  assert.notDeepEqual(signature(variants[1]), signature(variants[2]));
  assert.equal(
    new Set(
      variants.flatMap((d) => [
        d.id,
        ...d.pages.flatMap((p) => [p.id, ...p.elements.map((e) => e.id)]),
      ]),
    ).size,
    variants.reduce((n, d) => n + 1 + d.pages.reduce((m, p) => m + 1 + p.elements.length, 0), 0),
  );
});
