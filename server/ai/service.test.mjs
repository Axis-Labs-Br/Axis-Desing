import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateDesigns, getAiStatus, model } from './service.mjs';
const plan = {
  title: 'Teste',
  eyebrow: 'Coleção',
  headline: 'Uma pausa bem feita',
  body: 'Detalhes que fazem a diferença.',
  cta: 'Conheça',
  footer: '',
  palette: 'coffee',
  fontPair: 'editorial',
  layout: 'poster',
  assetId: '',
};
test('invalid model output retries once, then generates three validated private documents', async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (_url, options) => {
    calls++;
    const input = JSON.parse(options.body);
    assert.equal(input.model, model);
    assert.equal(input.stream, false);
    assert(input.format.properties.designs);
    return Response.json({
      message: {
        content: calls === 1 ? 'not json' : JSON.stringify({ designs: [plan, plan, plan] }),
      },
    });
  };
  try {
    const result = await generateDesigns({ prompt: 'Post para uma cafeteria' });
    assert.equal(calls, 2);
    assert.equal(result.designs.length, 3);
    assert.equal(new Set(result.designs.map((d) => d.id)).size, 3);
    assert(result.designs.every((d) => d.visibility === 'private'));
  } finally {
    globalThis.fetch = original;
  }
});
test('busy owner is rejected and aborted request releases its slot', async () => {
  const original = globalThis.fetch;
  let resolve;
  globalThis.fetch = () => new Promise((r) => (resolve = r));
  try {
    const controller = new AbortController();
    const pending = generateDesigns(
      { prompt: 'Cartaz com tipografia' },
      { owner: 'one', signal: controller.signal },
    );
    await new Promise((r) => setTimeout(r, 30));
    await assert.rejects(
      generateDesigns({ prompt: 'Outra composição' }, { owner: 'one' }),
      (e) => e.status === 429,
    );
    controller.abort();
    resolve(
      Response.json({ message: { content: JSON.stringify({ designs: [plan, plan, plan] }) } }),
    );
    await assert.rejects(pending, (e) => e.status === 499);
    globalThis.fetch = async () =>
      Response.json({ message: { content: JSON.stringify({ designs: [plan, plan, plan] }) } });
    assert.equal(
      (await generateDesigns({ prompt: 'Cartaz com tipografia' }, { owner: 'one' })).designs.length,
      3,
    );
  } finally {
    globalThis.fetch = original;
  }
});
test('status reports missing model, and upstream errors do not expose server internals', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json({ models: [] });
    assert.equal((await getAiStatus()).available, false);
    globalThis.fetch = async () => new Response('sensitive upstream text', { status: 500 });
    await assert.rejects(
      generateDesigns({ prompt: 'Uma ideia para testar' }),
      (e) => e.status === 503 && !e.message.includes('sensitive'),
    );
  } finally {
    globalThis.fetch = original;
  }
});

test('multi-page generation preserves requested length, typography, palette and unique identities', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    const request = JSON.parse(options.body);
    assert.equal(request.format.properties.pages.minItems, 3);
    return Response.json({
      message: {
        content: JSON.stringify({
          pages: [
            plan,
            { ...plan, title: 'História', headline: 'Feito com tempo', palette: 'violet' },
            { ...plan, title: 'Visita', headline: 'Seu próximo encontro' },
          ],
        }),
      },
    });
  };
  try {
    const result = await generateDesigns({
      prompt: 'Apresentação para cafeteria com três páginas',
      pages: 3,
      format: 'landscape',
      style: 'modern',
    });
    const ids = [];
    for (const doc of result.designs) {
      assert.equal(doc.pages.length, 3);
      assert.equal(doc.width, 1920);
      ids.push(doc.id, ...doc.pages.map((p) => p.id));
      for (const p of doc.pages) {
        for (const e of p.elements.filter((e) => e.kind === 'text'))
          assert(['Space Grotesk', 'Inter'].includes(e.fontFamily));
      }
    }
    assert.equal(new Set(ids).size, ids.length);
    await assert.rejects(
      generateDesigns({ prompt: 'Mais páginas inválidas', pages: 9 }),
      (e) => e.status === 400,
    );
  } finally {
    globalThis.fetch = original;
  }
});

test('explicit headline is preserved and unrelated stock images are excluded from premium prompts', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    assert(body.messages[0].content.includes('Contexto recuperado'));
    const context = body.messages[0].content.split('## Contexto recuperado')[1].split('\n\n')[1];
    assert(JSON.parse(context).assets.some(asset => asset.kind === 'photo' && /arquitet|architecture/i.test(asset.name)));
    assert(!body.messages[0].content.includes('fluent-mouse'));
    return Response.json({ message: { content: JSON.stringify({ designs: [plan, plan, plan] }) } });
  };
  try {
    const result = await generateDesigns({
      prompt: 'Arquitetura premium. Título: Espaço para viver. Paleta neutra.',
    });
    for (const doc of result.designs) {
      assert(
        doc.pages[0].elements.some((e) => e.text?.replaceAll('\n', ' ') === 'Espaço para viver'),
      );
      assert(!doc.pages[0].elements.some((e) => e.kind === 'image'));
    }
  } finally {
    globalThis.fetch = original;
  }
});
