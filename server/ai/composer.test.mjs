import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  composeDesign,
  fitText,
  formats,
  palettes,
  fontPairs,
  requestSchema,
} from './composer.mjs';
import { getCatalog, searchElements } from './catalog.mjs';
const plan = {
  title: 'Café artesanal',
  eyebrow: 'Feito com tempo',
  headline: 'Uma pausa bem feita',
  body: 'Sabor e cuidado em cada detalhe.',
  cta: 'Conheça a cafeteria',
  footer: 'Seu próximo encontro',
  palette: 'coffee',
  fontPair: 'editorial',
  layout: 'editorial',
  assetId: '',
};
test('all layouts, formats and palettes stay within the canvas with unique editable objects', async () => {
  const catalog = await getCatalog();
  for (const format of Object.keys(formats))
    for (const layout of ['editorial', 'poster', 'split'])
      for (const palette of Object.keys(palettes)) {
        const doc = composeDesign(
          { ...plan, layout, palette },
          format,
          catalog.elements,
          catalog.fonts,
        );
        assert.equal(doc.visibility, 'private');
        assert.equal(
          new Set(doc.pages[0].elements.map((e) => e.id)).size,
          doc.pages[0].elements.length,
        );
        for (const e of doc.pages[0].elements) {
          assert(
            e.x >= 0 &&
              e.y >= 0 &&
              e.x + e.width <= doc.width + 0.1 &&
              e.y + e.height <= doc.height + 0.1,
          );
          if (e.kind === 'text')
            assert(e.text.split('\n').length * e.fontSize * e.lineHeight <= e.height + 0.1);
        }
      }
});
test('long copy fits and malicious asset IDs cannot create remote images', () => {
  const doc = composeDesign(
    {
      ...plan,
      headline: 'A'.repeat(56),
      body: 'Palavra '.repeat(17),
      assetId: 'https://attacker.test/x.svg',
    },
    'story',
  );
  assert(!doc.pages[0].elements.some((e) => e.src));
  assert(doc.pages[0].elements.some((e) => e.kind === 'text' && e.text.includes('\n')));
  assert.throws(() => composeDesign({ ...plan, palette: '#ffffff' }));
  assert(
    !requestSchema.safeParse({ prompt: 'teste completo', endpoint: 'http://private' }).success,
  );
  assert(!requestSchema.safeParse({ prompt: 'a'.repeat(2001) }).success);
});
test('catalog exposes real bundled assets and every font pair has a bundled alternative', async () => {
  const catalog = await getCatalog();
  assert(catalog.elements.length > 100);
  assert(catalog.fonts.includes('Inter'));
  for (const pair of Object.values(fontPairs))
    for (const font of pair) assert(catalog.fonts.includes(font), font);
  const hits = await searchElements('café coffee', 5);
  assert(hits.length <= 5);
  for (const e of hits)
    assert(e.src?.startsWith('/elements/') || e.src?.startsWith('/photos/') || e.paths?.length);
});
test('text fitter rejects impossible content rather than clipping silently', () =>
  assert.throws(() => fitText('long text', 1, 1, 20)));

test('retrieval searches broad local catalog without unrelated cafe rodents or generic brand logos', async () => {
  const catalog = await getCatalog();
  assert(catalog.elements.length > 2500);
  assert(catalog.summary.categories.icon > 1000);
  assert(catalog.summary.categories.photo >= 8);
  const hits = await searchElements(
    'Crie um post profissional para uma cafeteria artesanal com tons de café',
    24,
  );
  assert(hits.some((e) => e.kind === 'photo'));
  assert(hits.some((e) => e.kind === 'icon'));
  assert(!hits.some((e) => /mouse|rat|rato|ratazana/i.test(e.name)));
  assert(
    !(await searchElements('cafeteria sem fotos e sem emojis', 24)).some((e) =>
      ['photo', 'emoji'].includes(e.kind),
    ),
  );
  assert(!(await searchElements('Criar logo para uma marca', 24)).some((e) => e.kind === 'brand'));
});
test('retrieved vectors, real photos and layout controls produce bounded editable compositions', async () => {
  const catalog = await getCatalog();
  for (const id of ['lucide-coffee', 'photo-editorial-architecture']) {
    const asset = catalog.elements.find((e) => e.id === id);
    assert(asset, id);
    for (const format of Object.keys(formats))
      for (const layout of ['editorial', 'poster', 'split'])
        for (const artSide of ['left', 'right']) {
          const doc = composeDesign(
            {
              ...plan,
              layout,
              assetId: id,
              artSide,
              alignment: 'right',
              titleScale: 'expressive',
              headingFont: 'Lora',
              bodyFont: 'Montserrat',
            },
            format,
            catalog.elements,
            catalog.fonts,
          );
          assert(
            doc.pages[0].elements.some(
              (e) => e.kind === (asset.kind === 'photo' ? 'image' : 'vector'),
            ) ||
              (layout === 'poster' && asset.kind !== 'photo'),
          );
          assert(
            doc.pages[0].elements.every(
              (e) =>
                e.x >= 0 &&
                e.y >= 0 &&
                e.x + e.width <= doc.width + 0.1 &&
                e.y + e.height <= doc.height + 0.1,
            ),
          );
          if (format !== 'landscape')
            assert(
              doc.pages[0].elements
                .filter((e) => e.kind === 'text')
                .every((e) => e.textAlign === 'right'),
            );
        }
  }
  assert.throws(() =>
    composeDesign({ ...plan, headingFont: 'Missing Font' }, 'post', [], catalog.fonts),
  );
});
