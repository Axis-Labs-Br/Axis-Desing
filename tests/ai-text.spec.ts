import { expect, test } from '@playwright/test';
import { composeDesign } from '../server/ai/composer.mjs';
const plan = {
  title: 'Texto com IA',
  eyebrow: 'Casa do Grão',
  headline: 'Uma pausa bem feita',
  body: 'Texto original para revisar.',
  cta: 'Conheça',
  footer: '',
  palette: 'coffee',
  fontPair: 'editorial',
  layout: 'editorial',
  assetId: '',
};
test('canvas AI previews text, applies only to original object and supports undo', async ({
  page,
}) => {
  const doc = composeDesign(plan, 'post');
  const target = doc.pages[0].elements.find((e) => e.kind === 'text' && e.text.includes('pausa'))!;
  const original = target.text;
  const unchanged = doc.pages[0].elements.find((e) => e.text === 'Texto original para revisar.')!;
  const response = await page.request.put(`/api/designs/${doc.id}`, { data: { document: doc } });
  expect(response.ok()).toBe(true);
  await page.route('**/api/ai/text', (route) => {
    expect(route.request().postDataJSON().text).toBe(original);
    return route.fulfill({ json: { model: 'gemma3:1b', text: 'Uma pausa com mais sabor' } });
  });
  await page.goto('/?open=' + doc.id);
  const canvas = page.getByTestId('design-canvas');
  await canvas.locator(`[data-element-id="${target.id}"]`).click();
  await page.getByRole('button', { name: 'IA para o texto selecionado', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'IA para este texto' });
  await dialog
    .getByLabel('O que a IA deve fazer com o texto?')
    .fill('Melhore o texto para uma campanha.');
  await dialog.getByRole('button', { name: 'Enviar pedido de texto à IA' }).click();
  await expect(dialog.getByLabel('Sugestão da IA')).toHaveValue('Uma pausa com mais sabor');
  await expect(canvas.locator(`[data-element-id="${target.id}"]`)).toContainText(
    original.split('\n')[0],
  );
  await page.screenshot({ animations: 'disabled', path: '.tools/ai-text-review.png' });
  await dialog.getByRole('button', { name: 'Aplicar ao texto selecionado' }).click();
  await expect(dialog).toBeHidden();
  await expect
    .poll(async () =>
      (await canvas.locator(`[data-element-id="${target.id}"] tspan`).allTextContents()).join(' '),
    )
    .toBe('Uma pausa com mais sabor');
  await expect
    .poll(async () =>
      (await canvas.locator(`[data-element-id="${unchanged.id}"] tspan`).allTextContents()).join(
        ' ',
      ),
    )
    .toBe('Texto original para revisar.');
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(canvas.locator(`[data-element-id="${target.id}"]`)).toContainText(
    original.split('\n')[0],
  );
});
test('document AI replaces only the selected word and preserves surrounding content', async ({
  page,
}) => {
  await page.route('**/api/ai/text', (route) => {
    expect(route.request().postDataJSON().text).toBe('Texto');
    return route.fulfill({ json: { model: 'gemma3:1b', text: 'Conteúdo' } });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar um design', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Criar documento', exact: true })
    .click();
  const content = page.getByLabel('Conteúdo da página 1');
  await content.fill('Texto original. Outra frase.');
  await content.evaluate((element) => {
    element.focus();
    const node = element.querySelector('p')?.firstChild;
    if (!node) throw Error('Missing text node');
    const range = document.createRange();
    range.setStart(node, 0);
    range.setEnd(node, 5);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new Event('selectionchange'));
  });
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe('Texto');
  await page.getByRole('button', { name: 'IA para o texto selecionado', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'IA para este texto' });
  await dialog.getByLabel('O que a IA deve fazer com o texto?').fill('Troque por um sinônimo.');
  await dialog.getByRole('button', { name: 'Enviar pedido de texto à IA' }).click();
  await expect(dialog.getByLabel('Sugestão da IA')).toHaveValue('Conteúdo');
  await dialog.getByRole('button', { name: 'Aplicar ao texto selecionado' }).click();
  await expect(content).toHaveText('Conteúdo original. Outra frase.');
});
test('text AI endpoint requires authentication', async ({ playwright }) => {
  const api = await playwright.request.newContext({
    baseURL: String(test.info().project.use.baseURL),
    storageState: { cookies: [], origins: [] },
  });
  const response = await api.post('/api/ai/text', {
    data: { text: 'Texto de teste', instruction: 'Melhore o texto' },
  });
  expect(response.status()).toBe(401);
  await api.dispose();
});

