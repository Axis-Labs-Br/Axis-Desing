import { expect, test } from '@playwright/test';
import { composeCollection } from '../server/ai/composer.mjs';
const plan = {
  title: 'Café do bairro',
  eyebrow: 'Feito com cuidado',
  headline: 'Uma pausa bem feita',
  body: 'Seu café de todos os dias, com um novo olhar.',
  cta: 'Conheça a cafeteria',
  footer: '',
  palette: 'coffee',
  fontPair: 'editorial',
  layout: 'editorial',
  assetId: '',
};
test('creates previews, reports malformed output and opens an editable private proposal', async ({
  page,
}) => {
  await page.route('**/api/ai/status', (route) =>
    route.fulfill({
      json: { available: true, model: 'gemma3:1b', message: 'Tudo pronto para criar.' },
    }),
  );
  let requests = 0;
  await page.route('**/api/ai/designs', (route) => {
    requests++;
    return route.fulfill({
      json:
        requests === 1
          ? { designs: [] }
          : {
              designs: composeCollection(
                [
                  plan,
                  { ...plan, title: 'Nossa história', headline: 'Feito com tempo' },
                  { ...plan, title: 'Visite a cafeteria', headline: 'Seu próximo encontro' },
                ],
                'landscape',
                [],
                [],
              ),
            },
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar com IA', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Estúdio de criação com IA' })).toBeVisible();
  await dialog
    .getByLabel('O que vamos criar?')
    .fill('Post para uma cafeteria artesanal com tons de café.');
  const brief = dialog.getByLabel('O que vamos criar?');
  const initialHeight = await brief.evaluate((field) => field.clientHeight);
  await brief.fill(Array.from({ length: 18 }, (_, i) => `Linha ${i + 1}: ideias para a cafeteria.`).join('\n'));
  await expect.poll(() => brief.evaluate((field) => field.clientHeight)).toBeGreaterThan(initialHeight);
  expect(await brief.evaluate((field) => field.clientHeight)).toBeLessThanOrEqual(180);
  expect(await brief.evaluate((field) => getComputedStyle(field).resize)).toBe('none');
  expect(await brief.evaluate((field) => field.scrollHeight > field.clientHeight)).toBe(true);
  await brief.fill('Post para uma cafeteria artesanal com tons de café.');
  await page.screenshot({path:'.tools/ai-creation-compact.png'});
  await dialog.getByRole('button',{name:'Configurar formato, páginas e estilo'}).click();
  await dialog.getByLabel('Quantidade de páginas').selectOption('3');
  await dialog.getByLabel('Formato', { exact: true }).selectOption('landscape');
  await dialog.getByRole('button', { name: 'Gerar três propostas' }).click();
  await expect(dialog.getByRole('alert')).toContainText('três propostas válidas');
  await dialog.getByRole('button', { name: 'Gerar três propostas' }).click();
  await expect(dialog.getByRole('button', { name: 'Editar proposta 1' })).toBeVisible();
  await expect(dialog.locator('.ai-design-results article')).toHaveCount(3);
  await expect(dialog.getByRole('button', { name: 'Página 3', exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Página 2', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Página 2', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await dialog.getByRole('button', { name: 'Ampliar proposta 1', exact: true }).click();
  await expect(dialog.locator('.ai-design-results article')).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Voltar às três propostas', exact: false }).click();
  await expect(dialog.locator('.ai-design-results article')).toHaveCount(3);
  await page.screenshot({ animations: 'disabled', path: '.tools/ai-design-desktop.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(dialog).toBeVisible();
  await page.screenshot({ animations: 'disabled', path: '.tools/ai-design-mobile.png' });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await dialog.getByRole('button', { name: 'Editar proposta 1' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'Exportar', exact: true })).toBeVisible();
});
test('requires authentication before invoking model endpoints', async ({ playwright }) => {
  const request = await playwright.request.newContext({
    baseURL: String(test.info().project.use.baseURL),
    storageState: { cookies: [], origins: [] },
  });
  const response = await request.post('/api/ai/designs', { data: { prompt: 'Um post de teste' } });
  expect(response.status()).toBe(401);
  await request.dispose();
});
