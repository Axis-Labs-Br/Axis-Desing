import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDesignSystemPrompt, designContextSize } from './designPrompt.mjs';
import { getCatalog, searchElements } from './catalog.mjs';
import { fontPairs, palettes, planJsonSchema, multiPageResponseSchema } from './composer.mjs';
import { z } from 'zod';
async function promptFor(pages, format = 'landscape') {
  const catalog = await getCatalog();
  const assets = await searchElements('arquitetura residencial', 24);
  const input = {
    prompt: 'Apresentação editorial de arquitetura residencial',
    pages,
    format,
    style: 'editorial',
  };
  const retrieved = {
    summary: catalog.summary,
    fonts: catalog.fonts,
    assets: assets.map(({ id, name, kind, relevance }) => ({ id, name, kind, relevance })),
  };
  const system = buildDesignSystemPrompt({
    input,
    retrieved,
    outputSchema: pages > 1 ? z.toJSONSchema(multiPageResponseSchema(pages)) : planJsonSchema,
    fontPairs,
    palettes,
    requiredHeadline: 'Espaço para viver',
  });
  return { input, system };
}
test('art direction has actionable aesthetic criteria and distinguishes copy from art instructions', async () => {
  const { system } = await promptFor(1, 'post');
  for (const section of ['Hierarquia', 'Tipografia', 'Cor', 'Imagens', 'composição', 'Checklist'])
    assert(system.toLowerCase().includes(section.toLowerCase()), section);
  assert(system.includes('Casa do Grão'));
  assert(system.includes('assetId vazio'));
  assert(system.includes('não uma análise visual'));
  assert(system.includes('EXATAMENTE três planos'));
  assert(system.includes('Espaço para viver'));
  assert.equal((system.match(/Contexto recuperado/g) || []).length, 1);
});
test('multi-page prompt gives a single narrative and reserves model context for the answer', async () => {
  for (const pages of [1, 3, 8]) {
    const { input, system } = await promptFor(pages);
    const output = Math.max(2800, pages * 900);
    const context = designContextSize(system, input.prompt, output);
    assert(context >= Math.ceil((system.length + input.prompt.length) / 2.5) + output + 1536);
    assert(context <= 24576);
    assert.equal(context % 4096, 0);
    if (pages > 1) {
      assert(system.includes(`EXATAMENTE ${pages} planos no array pages`));
      assert(!system.includes('EXATAMENTE três planos distintos no array designs'));
    }
  }
});

test('local model instructions remain compact and include short content examples', async () => {
  const { system } = await promptFor(1, 'post');
  const direction = system.split('## Especificação desta solicitação')[0];
  assert(direction.length < 4000, `Direction unexpectedly expanded to ${direction.length} characters`);
  assert(direction.includes('Exemplos de conteúdo'));
  assert(direction.includes('Tempo para se concentrar'));
});
