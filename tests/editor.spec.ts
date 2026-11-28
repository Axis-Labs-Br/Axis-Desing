import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Download, Page } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import type { DesignDocument } from '../src/model';

test('arraste de gráficos e imagens respeita zoom, redimensionamento e desfazer', async ({ page }) => {
  const id = crypto.randomUUID(), sheetId = crypto.randomUUID(), now = Date.now();
  const document: DesignDocument = {
    id, version: 1, title: 'Teste de arraste de objetos', width: 1920, height: 1080, createdAt: now, updatedAt: now, favorite: false,
    pages: [{ id: crypto.randomUUID(), name: 'Página 1', background: '#fff', elements: [] }],
    spreadsheet: { version: 1, activeSheetId: sheetId, sheets: [{ id: sheetId, name: 'Dados', cells: {
      A1: { value: 'Mês' }, B1: { value: 'Total' }, A2: { value: 'Janeiro' }, B2: { value: '25' },
    }, charts: [{ id: 'chart-drag', title: 'Vendas', range: 'A1:B2', type: 'bar', x: 160, y: 100, width: 400, height: 280 }],
    images: [{ id: 'image-drag', name: 'teste.png', src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a4n0AAAAASUVORK5CYII=', x: 650, y: 100, width: 160, height: 100 }],
    }] },
  };
  expect((await page.request.put(`/api/designs/${id}`, { data: { document } })).ok()).toBe(true);
  await page.goto(`/?open=${id}`);
  const chart = page.getByRole('article', { name: 'Gráfico Vendas', exact: true });
  const image = page.getByRole('group', { name: 'Imagem teste.png', exact: true });
  const drag = async (locator: ReturnType<typeof page.locator>, dx: number, dy: number) => {
    const box = (await locator.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy, { steps: 10 });
    await page.mouse.up();
  };
  await expect(chart).toBeVisible();
  await drag(chart.locator('.sheet-chart-content'), 60, 40);
  await expect(chart).toHaveCSS('left', '220px');
  await expect(chart).toHaveCSS('top', '140px');
  await drag(chart.getByRole('button', { name: 'Redimensionar gráfico Vendas' }), 50, 30);
  await expect(chart).toHaveCSS('width', '450px');
  await expect(chart).toHaveCSS('height', '310px');
  await drag(image, 30, 20);
  await expect(image).toHaveCSS('left', '680px');
  const handle = image.getByRole('button', { name: 'Redimensionar imagem teste.png' });
  await drag(handle, 0, 50);
  const size = await image.boundingBox();
  expect(size!.width).toBeGreaterThan(160);
  expect(size!.width / size!.height).toBeCloseTo(1.6, 1);
  await page.getByRole('button', { name: 'Diminuir zoom da planilha' }).click();
  // 90% zoom: 45 screen pixels correspond to 50 sheet pixels.
  await drag(chart.locator('.sheet-chart-content'), 45, 0);
  await expect(chart).toHaveCSS('left', '243px');
  await chart.focus();
  await chart.press('Escape');
  await page.keyboard.press('Control+z');
  await expect(chart).toHaveCSS('left', '198px');
  await Promise.all([
    page.waitForResponse(response => response.url().endsWith(`/api/designs/${id}`) && response.request().method() === 'PUT' && response.ok()),
    page.keyboard.press('Control+s'),
  ]);
  await page.reload();
  await expect(page.getByRole('article', { name: 'Gráfico Vendas', exact: true })).toHaveCSS('left', '220px');
});

test('workspace is usable while project history is still loading', async ({ page }) => {
  let releaseHistory!: () => void;
  const history = new Promise<void>((resolve) => { releaseHistory = resolve; });
  await page.route('**/api/projects', async (route) => {
    await history;
    await route.continue();
  });
  try {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Criar um design', exact: true })).toBeVisible({ timeout: 3000 });
    await expect(page.getByRole('status', { name: 'Carregando projetos', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Criar um design', exact: true }).click();
    await expect(page.getByRole('dialog')).toContainText('Vamos dar forma à sua ideia?');
  } finally { releaseHistory(); }
});

test('restores the last design directly without downloading all project history', async ({ page }) => {
  const response = await page.request.get('/api/designs');
  const { designs } = await response.json() as { designs: DesignDocument[] };
  const target = designs.find((design) => !design.documentContent && !design.spreadsheet)!;
  expect(target).toBeTruthy();
  await page.addInitScript((id) => sessionStorage.setItem('axis-active-design', id), target.id);
  let historyRequests = 0;
  await page.route('**/api/projects', async (route) => {
    historyRequests++;
    await route.fulfill({ status: 503, json: { error: 'History should not block the editor' } });
  });
  await page.goto('/');
  await expect(page.getByTestId('design-canvas')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Nome do design' })).toHaveValue(target.title);
  expect(historyRequests).toBe(0);
});

test('project history failure keeps the workspace usable and can be retried in place', async ({ page }) => {
  let failed = false;
  await page.route('**/api/projects', async (route) => {
    if (failed) return route.continue();
    failed = true;
    await route.fulfill({ status: 500, json: { error: 'Temporarily unavailable' } });
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Criar um design', exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Não foi possível carregar seus projetos');
  await page.getByRole('button', { name: 'Tentar carregar projetos novamente' }).click();
  await expect(page.getByRole('button', { name: 'Abrir Menos ruído. Mais essência.', exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('a private design can only be fetched directly by its owner', async ({ page, browser }) => {
  const { designs } = await (await page.request.get('/api/designs')).json() as { designs: DesignDocument[] };
  const target = designs[0];
  expect((await page.request.get(`/api/designs/${target.id}`)).status()).toBe(200);
  const guest = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  try {
    expect((await guest.request.get(`http://127.0.0.1:4173/api/designs/${target.id}`)).status()).toBe(401);
    const suffix = crypto.randomUUID();
    const registration = await guest.request.post('http://127.0.0.1:4173/api/auth/register', {
      data: { username: `privacy_${suffix.slice(0, 8)}`, email: `privacy-${suffix}@example.test`, password: 'AxisDesign-Test-Password-2026' },
    });
    expect(registration.ok()).toBe(true);
    expect((await guest.request.get(`http://127.0.0.1:4173/api/designs/${target.id}`)).status()).toBe(404);
  } finally { await guest.close(); }
});

async function createDesign(page: Page, title: string, width = 640, height = 480) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar um design', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: /Usar tamanho personalizado/ }).click();
  await dialog.getByRole('textbox', { name: 'Nome do design' }).fill(title);
  await dialog.getByRole('spinbutton', { name: 'Largura do design' }).fill(String(width));
  await dialog.getByRole('spinbutton', { name: 'Altura do design' }).fill(String(height));
  await dialog.getByRole('button', { name: 'Criar design', exact: true }).click();
  await expect(page.getByTestId('design-canvas')).toHaveAttribute(
    'viewBox',
    `0 0 ${width} ${height}`,
  );
}

async function addRectangle(page: Page) {
  await page.getByRole('button', { name: 'Elementos', exact: true }).click();
  await page
    .getByRole('complementary', { name: 'Elementos', exact: true })
    .getByRole('button', { name: 'Retângulo', exact: true })
    .click();
  await expect(page.getByTestId('design-canvas').locator('[data-kind="rect"]')).toHaveCount(1);
}

async function addAndEditTitle(page: Page, text: string) {
  await page.getByRole('button', { name: 'Texto', exact: true }).click();
  await page.getByRole('button', { name: 'Adicione um título', exact: true }).click();
  const element = page.getByTestId('design-canvas').locator('[data-kind="text"]');
  await element.dblclick();
  const editor = page.getByRole('textbox', { name: 'Editar texto no design' });
  await editor.fill(text);
  await editor.press('Control+Enter');
  await expectRenderedText(page, text);
}

test('reconnects an unsaved design in place when the browser comes back online', async ({ page, context }) => {
  await createDesign(page, 'Rascunho reconectado');
  let mainFrameNavigations = 0;
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) mainFrameNavigations++;
  });
  const navigationCountBeforeDisconnect = mainFrameNavigations;

  await context.setOffline(true);
  await addAndEditTitle(page, 'Texto preservado após reconexão');
  await expect(page.locator('.save-status.error')).toBeVisible({ timeout: 15_000 });

  await context.setOffline(false);
  await expect(page.locator('.save-status.saved')).toBeVisible({ timeout: 15_000 });
  await expectRenderedText(page, 'Texto preservado após reconexão');
  expect(mainFrameNavigations).toBe(navigationCountBeforeDisconnect);

  await page.getByRole('button', { name: 'Voltar ao início', exact: true }).click();
  await page.getByRole('button', { name: 'Abrir Rascunho reconectado', exact: true }).click();
  await expectRenderedText(page, 'Texto preservado após reconexão');
});

test('retries the workspace connection in place instead of reloading the page', async ({ page }) => {
  let failedRequests = 3;
  await page.route('**/api/auth/session', async (route) => {
    if (failedRequests > 0) {
      failedRequests--;
      await route.abort('failed');
      return;
    }
    await route.continue();
  });
  let mainFrameNavigations = 0;
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) mainFrameNavigations++;
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Não foi possível abrir seu espaço' })).toBeVisible();
  const navigationCountBeforeRetry = mainFrameNavigations;
  await page.getByRole('button', { name: 'Tentar novamente' }).click();

  await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible();
  expect(mainFrameNavigations).toBe(navigationCountBeforeRetry);
});

async function expectRenderedText(page: Page, text: string) {
  // SVG line wrapping creates adjacent tspans, which do not insert textContent whitespace.
  await expect
    .poll(async () =>
      (
        await page
          .getByTestId('design-canvas')
          .locator('[data-kind="text"] tspan')
          .allTextContents()
      )
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .toBe(text.replace(/\s+/g, ' ').trim());
}

async function uploadRaster(page: Page) {
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 48;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#e64462';
    context.fillRect(0, 0, 64, 48);
    context.fillStyle = '#20a78d';
    context.fillRect(0, 0, 32, 24);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.getByRole('button', { name: 'Uploads', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Uploads', exact: true });
  await panel.locator('input[type="file"]').setInputFiles({
    name: 'cores.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  });
  await panel.getByTitle('Adicionar cores.png', { exact: true }).click();
  await expect(page.getByTestId('design-canvas').locator('[data-kind="image"]')).toHaveCount(1);
}

async function exportDownload(
  page: Page,
  format: 'png' | 'jpg' | 'svg' | 'pdf' | 'axis',
  allPages = false,
  transparent = false,
): Promise<Download> {
  await page.getByRole('button', { name: 'Exportar', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Formato do arquivo').selectOption(format);
  if (allPages && format !== 'axis')
    await dialog.getByRole('radio', { name: /^Todas as páginas/ }).check();
  if (transparent) await dialog.getByLabel('Fundo transparente', { exact: true }).check();
  const download = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Baixar arquivo', exact: true }).click();
  const result = await download;
  expect(await result.failure()).toBeNull();
  return result;
}

async function bytes(download: Download) {
  const path = await download.path();
  expect(path).not.toBeNull();
  return readFile(path!);
}

async function exportedProject(page: Page): Promise<DesignDocument> {
  return JSON.parse(
    (await bytes(await exportDownload(page, 'axis'))).toString('utf8'),
  ) as DesignDocument;
}

test('creates a separate smart-resized copy for a social format', async ({ page }) => {
  await createDesign(page, 'Campanha Axis');
  await addRectangle(page);
  await page.getByRole('button', { name: 'Redimensionar', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Redimensionar design' });
  await dialog.getByRole('button', { name: 'Story e Reels' }).click();
  await dialog.getByRole('button', { name: 'Criar cópia adaptada' }).click();
  await expect(page.getByRole('dialog', { name: 'Redimensionar design' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Redimensionar', exact: true })).toBeVisible();

  const original = await exportedProject(page);
  expect([original.width, original.height]).toEqual([640, 480]);
  await page.getByRole('button', { name: 'Voltar ao início', exact: true }).click();
  const copyTitle = 'Campanha Axis — Story e Reels';
  await page.getByRole('button', { name: `Abrir ${copyTitle}`, exact: true }).click();
  const copy = await exportedProject(page);
  expect(copy.title).toBe(copyTitle);
  expect([copy.width, copy.height]).toEqual([1080, 1920]);
  expect(copy.pages[0].elements).toHaveLength(1);
});

test('applies editable image filters in the canvas and preserves them in project exports', async ({ page }) => {
  await createDesign(page, 'Foto ajustada');
  await uploadRaster(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Ajustar imagem', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Ajustar imagem' });
  const dialogBox = await dialog.boundingBox();
  expect(dialogBox).not.toBeNull();
  expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
  expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(390);
  await expect(dialog.getByRole('slider', { name: 'Desfoque' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Vivo' }).click();
  const canvas = page.getByTestId('design-canvas');
  const filter = canvas.locator('filter[id^="image-adjust-"]');
  await expect(filter).toBeAttached();
  await expect(filter.locator('feFuncR')).toHaveAttribute('slope', '1.12');
  await expect(filter.locator('feColorMatrix').first()).toHaveAttribute('values', '1.38');
  await dialog.getByRole('button', { name: 'Concluir' }).click();
  await page.setViewportSize({ width: 1440, height: 1000 });

  const saved = await exportedProject(page);
  expect(saved.pages[0].elements[0].imageAdjustments).toEqual({
    brightness: 100, contrast: 112, saturation: 138, temperature: 0, blur: 0,
  });
});

function contents(doc: DesignDocument) {
  return {
    title: doc.title,
    width: doc.width,
    height: doc.height,
    pages: doc.pages.map(({ id: _id, ...rest }) => ({
      ...rest,
      elements: rest.elements.map(({ id: _elementId, ...item }) => item),
    })),
  };
}

test('creates and edits a design, restores history, manages pages and reopens saved work', async ({
  page,
}) => {
  const title = 'Uma ideia que permanece';
  await createDesign(page, title);
  await addRectangle(page);
  await addAndEditTitle(page, 'Criatividade em movimento');
  const canvas = page.getByTestId('design-canvas');
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expectRenderedText(page, 'Adicione um título');
  await page.getByRole('button', { name: 'Refazer', exact: true }).click();
  await expectRenderedText(page, 'Criatividade em movimento');

  await page.getByRole('button', { name: 'Adicionar página', exact: true }).click();
  await expect(canvas.locator('[data-element-id]')).toHaveCount(0);
  await page
    .getByRole('button', { name: /^Duplicar página/ })
    .last()
    .click();
  await expect(page.getByRole('button', { name: 'Ir para página 3', exact: true })).toBeVisible();
  await page
    .getByRole('button', { name: /^Excluir página/ })
    .last()
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Excluir página', exact: true })
    .click();
  const beforeReload = await exportedProject(page);
  expect(beforeReload.pages).toHaveLength(2);
  expect(beforeReload.pages[0].elements.map((item) => item.kind)).toEqual(['rect', 'text']);

  await page.getByRole('button', { name: 'Voltar ao início', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: `Abrir ${title}`, exact: true }).click();
  const reopened = await exportedProject(page);
  expect(contents(reopened)).toEqual(contents(beforeReload));
});

test('creates a spreadsheet from the main Create menu, zooms the grid and moves charts on the sheet', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar um design', exact: true }).click();
  const createMenu = page.getByRole('dialog', { name: 'Vamos dar forma à sua ideia?' });
  await expect(createMenu.getByRole('button', { name: 'Criar planilha' })).toBeVisible();
  await createMenu.getByRole('button', { name: 'Criar planilha' }).click();
  await expect(page.locator('.spreadsheet-app.embedded')).toBeVisible();

  const viewControls = page.getByRole('group', { name: 'Controles de visualização da planilha' });
  await viewControls.getByRole('button', { name: 'Aumentar zoom da planilha' }).click();
  await expect(viewControls.getByRole('button', { name: 'Restaurar zoom da planilha' })).toHaveText('110%');
  const gridScroller = page.locator('.spreadsheet-app.embedded .sheet-grid-scroller');
  await gridScroller.dispatchEvent('pointerdown', { pointerId: 11, pointerType: 'touch', clientX: 100, clientY: 100, button: 0 });
  await gridScroller.dispatchEvent('pointerdown', { pointerId: 12, pointerType: 'touch', clientX: 200, clientY: 100, button: 0 });
  await gridScroller.dispatchEvent('pointermove', { pointerId: 12, pointerType: 'touch', clientX: 260, clientY: 100, button: 0 });
  await expect(viewControls.getByRole('button', { name: 'Restaurar zoom da planilha' })).toHaveText('176%');
  await gridScroller.dispatchEvent('pointerup', { pointerId: 12, pointerType: 'touch', clientX: 260, clientY: 100, button: 0 });
  await gridScroller.dispatchEvent('pointerup', { pointerId: 11, pointerType: 'touch', clientX: 100, clientY: 100, button: 0 });
  await viewControls.getByRole('button', { name: 'Restaurar zoom da planilha' }).click();
  const preventedBrowserZoom = await gridScroller.evaluate((node) => {
    const bounds = node.getBoundingClientRect();
    const wheel = new WheelEvent('wheel', { deltaY: -100, ctrlKey: true, bubbles: true, cancelable: true, clientX: bounds.x + 100, clientY: bounds.y + 100 });
    node.dispatchEvent(wheel);
    return wheel.defaultPrevented;
  });
  expect(preventedBrowserZoom).toBe(true);
  await expect(viewControls.getByRole('button', { name: 'Restaurar zoom da planilha' })).toHaveText('110%');
  await viewControls.getByRole('button', { name: 'Restaurar zoom da planilha' }).click();
  const addressInput = page.getByRole('textbox', { name: 'Endereço da célula' });
  const cellInput = page.getByRole('textbox', { name: 'Conteúdo ou fórmula da célula' });
  for (const [address, value] of [['A1', 'Mês'], ['B1', 'Vendas'], ['A2', 'Jan'], ['B2', '12'], ['A3', 'Fev'], ['B3', '24']]) {
    await addressInput.fill(address);
    await addressInput.press('Enter');
    await cellInput.fill(value);
    await cellInput.press('Enter');
  }
  await page.locator('.spreadsheet-app.embedded .sheet-tool[title="Criar gráfico"]').click();
  const chartBuilder = page.locator('.spreadsheet-app.embedded .chart-builder');
  await chartBuilder.getByRole('button', { name: 'Criar gráfico', exact: true }).click();
  const chart = page.locator('.spreadsheet-app.embedded .sheet-chart-card');
  await expect(chart).toBeVisible();
  const initialLeft = await chart.evaluate((element) => Number.parseFloat((element as HTMLElement).style.left));
  const handle = chart.locator('header[aria-label="Mover gráfico Resumo dos dados"]');
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 110, box.y + 75, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => chart.evaluate((element) => Number.parseFloat((element as HTMLElement).style.left))).toBeGreaterThan(initialLeft);
  const movedLeft = await chart.evaluate((element) => Number.parseFloat((element as HTMLElement).style.left));

  const excelDownloadWaiter = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar planilha Excel', exact: true }).click();
  const excelDownload = await excelDownloadWaiter;
  const xlsxParts = unzipSync(new Uint8Array(await bytes(excelDownload)));
  expect(xlsxParts['xl/charts/chart1.xml']).toBeDefined();
  expect(xlsxParts['xl/drawings/drawing1.xml']).toBeDefined();
  const chartXml = strFromU8(xlsxParts['xl/charts/chart1.xml']!);
  expect(chartXml).toContain('<c:barChart>');
  expect(chartXml).toContain('<c:numCache>');
  const xmlDocuments = Object.entries(xlsxParts)
    .filter(([path]) => path.endsWith('.xml') || path.endsWith('.rels'))
    .map(([, content]) => strFromU8(content));
  const malformedXmlCount = await page.evaluate((documents) => documents.reduce((count, xml) => {
    const parsed = new DOMParser().parseFromString(xml, 'application/xml');
    return count + parsed.getElementsByTagName('parsererror').length;
  }, 0), xmlDocuments);
  expect(malformedXmlCount).toBe(0);

  await viewControls.getByRole('button', { name: 'Mover planilha' }).click();
  const scrollerBox = (await gridScroller.boundingBox())!;
  const initialScrollTop = await gridScroller.evaluate((element) => element.scrollTop);
  await page.mouse.move(scrollerBox.x + 20, scrollerBox.y + 250);
  await page.mouse.down();
  await page.mouse.move(scrollerBox.x + 20, scrollerBox.y + 150, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => gridScroller.evaluate((element) => element.scrollTop)).toBeGreaterThan(initialScrollTop + 30);

  const formula = page.getByRole('textbox', { name: 'Conteúdo ou fórmula da célula' });
  await formula.fill('=1+2');
  await formula.press('Enter');
  await page.getByRole('button', { name: 'Voltar ao início' }).click();
  await expect(page.getByRole('button', { name: 'Abrir Planilha sem título', exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Abrir Planilha sem título', exact: true }).click();
  const reopenedChart = page.locator('.spreadsheet-app.embedded .sheet-chart-card');
  await expect(reopenedChart).toBeVisible();
  expect(await reopenedChart.evaluate((element) => Number.parseFloat((element as HTMLElement).style.left))).toBeCloseTo(movedLeft, 1);
  await page.getByRole('button', { name: 'Voltar ao início' }).click();
  const preview = page.locator('.dashboard-sheet-preview');
  await expect(preview).toBeVisible();
  await expect(preview.locator('.dashboard-sheet-preview-grid')).toBeVisible();
  await expect(preview).toHaveCSS('overflow', 'hidden');
  await page.setViewportSize({ width: 390, height: 844 });
  await preview.scrollIntoViewIfNeeded();
  expect(await preview.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
});

test('applies complete spreadsheet models and preserves editable titles, indicators and charts in Excel', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar um design', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Criar planilha' }).click();
  await expect(page.getByRole('button', { name: 'Usar modelo Controle de orçamento · Dashboard', exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('complete-model-gallery.png') });
  await page.getByRole('button', { name: 'Usar modelo Controle de orçamento · Dashboard', exact: true }).click();
  const app = page.locator('.spreadsheet-app.embedded');
  await expect(app.locator('[data-address="A1"]')).toHaveText('Controle de orçamento');
  await expect(app.locator('.sheet-chart-card')).toHaveCount(2);
  await expect(app.locator('[data-address="D6"]')).toContainText('16.334,00');
  await app.locator('[data-address="A1"]').click();
  const title = app.getByRole('textbox', { name: 'Editar célula A1', exact: true });
  await title.fill('Orçamento da equipe'); await title.press('Enter');
  const address = app.getByRole('textbox', { name: 'Endereço da célula' });
  await expect(address).toHaveValue('A3');
  await address.fill('B19'); await address.press('Enter');
  await app.locator('[data-address="B19"]').click();
  const amount = app.getByRole('textbox', { name: 'Editar célula B19', exact: true });
  await amount.fill('3000'); await amount.press('Enter');
  await expect(app.locator('[data-address="D6"]')).toContainText('16.534,00');
  const downloadWaiter = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar planilha Excel', exact: true }).click();
  const download = await downloadWaiter;
  const workbookPath = testInfo.outputPath('dashboard-orcamento.xlsx');
  await download.saveAs(workbookPath);
  const parts = unzipSync(new Uint8Array(await bytes(download)));
  expect(strFromU8(parts['xl/worksheets/sheet1.xml'])).toContain('<mergeCell ref="A1:H2"/>');
  expect(strFromU8(parts['xl/styles.xml'])).toContain('<sz val="22.5"/>');
  await app.locator('input[accept^=".xlsx"]').setInputFiles(workbookPath);
  await expect(app.locator('[data-address="A1"]')).toHaveText('Orçamento da equipe');
  await expect(app.locator('.sheet-chart-card')).toHaveCount(2);
  await expect(app.locator('[data-address="A1"]')).toHaveClass(/sheet-merged-cell/);
  await page.screenshot({ path: testInfo.outputPath('dashboard-layout.png') });
  for (const [id, title] of [['studio-pricing', 'Calculadora de preços · Studio'], ['expense-tracker', 'Rastreador de despesas · Executivo'], ['team-checklist', 'Checklist · Equipe'], ['marketing-planner', 'Orçamento de marketing · Planejamento'], ['product-catalog', 'Lista de produtos · Catálogo']]) {
    await page.getByRole('textbox', { name: 'Buscar modelos de planilha' }).fill(title);
    await page.getByRole('button', { name: `Usar modelo ${title}`, exact: true }).click();
    await app.getByRole('dialog', { name: 'Substituir o conteúdo desta planilha?' }).getByRole('button', { name: 'Aplicar modelo' }).click();
    const nextDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Baixar planilha Excel', exact: true }).click();
    const next = await nextDownload;
    const path = testInfo.outputPath(`${id}.xlsx`); await next.saveAs(path);
    await app.locator('input[accept^=".xlsx"]').setInputFiles(path);
    await expect(app.locator('[data-address="A1"]')).toHaveClass(/sheet-merged-cell/);
    await page.screenshot({ path: testInfo.outputPath(`${id}.png`) });
  }
});

test('fits spreadsheet controls beside open panels and scrolls the toolbar on narrower desktops', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1360, height: 633 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar um design', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Criar planilha' }).click();
  const app = page.locator('.spreadsheet-app.embedded');
  const toolbar = app.getByRole('toolbar', { name: 'Ferramentas da planilha', exact: true });
  const zoom = app.getByRole('group', { name: 'Controles de visualização da planilha' });
  for (const width of [1360, 1024, 820, 390]) {
    await page.setViewportSize({ width, height: 633 });
    await page.getByRole('button', { name: 'Gráficos', exact: true }).click();
    if (width <= 760) await page.getByRole('button', { name: 'Fechar painel', exact: true }).click();
    for (const name of ['Diminuir zoom da planilha', 'Aumentar zoom da planilha', 'Mover planilha']) {
      const button = zoom.getByRole('button', { name, exact: true });
      const box = (await button.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
      expect(box.y + box.height).toBeLessThanOrEqual(633);
    }
    const bounds = (await app.boundingBox())!;
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + 1);
    const footer = app.locator('.spreadsheet-bottom-bar');
    expect(await footer.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
    const csv = toolbar.locator('[title="Baixar CSV"]');
    await csv.scrollIntoViewIfNeeded();
    const csvBox = (await csv.boundingBox())!;
    expect(csvBox.x).toBeGreaterThanOrEqual(bounds.x);
    expect(csvBox.x + csvBox.width).toBeLessThanOrEqual(width + 1);
    await toolbar.evaluate((node) => { node.scrollLeft = 0; });
    await page.screenshot({ path: testInfo.outputPath(`spreadsheet-panel-${width}.png`) });
    if (width > 760) await page.getByRole('button', { name: 'Gráficos', exact: true }).click();
  }
});

test('uploads an editable raster and downloads a real PNG at the requested dimensions', async ({
  page,
}) => {
  await createDesign(page, 'Imagem em movimento');
  await uploadRaster(page);
  const canvas = page.getByTestId('design-canvas');
  const image = canvas.locator('[data-kind="image"]');
  const initialTransform = await image.locator('g[transform]').first().getAttribute('transform');
  await image.click();
  await page.keyboard.press('ArrowRight');
  await expect(image.locator('g[transform]').first()).not.toHaveAttribute(
    'transform',
    initialTransform!,
  );

  const download = await exportDownload(page, 'png');
  expect(download.suggestedFilename()).toMatch(/\.png$/);
  const png = await bytes(download);
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([640, 480]);
  const visiblePixels = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const rgba = context.getImageData(0, 0, image.width, image.height).data;
    let colored = 0;
    for (let index = 0; index < rgba.length; index += 4) {
      if (rgba[index + 3] && (rgba[index] < 245 || rgba[index + 1] < 245 || rgba[index + 2] < 245))
        colored++;
    }
    return colored;
  }, png.toString('base64'));
  expect(visiblePixels).toBeGreaterThan(1000);
});

test('flipped images keep their pixels in PNG, SVG and saved projects', async ({ page }) => {
  await createDesign(page, 'Imagem espelhada');
  await uploadRaster(page);
  await page.getByRole('button', { name: 'Virar horizontalmente', exact: true }).click();
  await page.getByRole('button', { name: 'Virar verticalmente', exact: true }).click();
  const project = await exportedProject(page);
  const image = project.pages[0].elements.find(item => item.kind === 'image')!;
  expect(image).toMatchObject({ flipX: true, flipY: true, width: 64, height: 48 });
  const svg = (await bytes(await exportDownload(page, 'svg'))).toString('utf8');
  expect(svg).toContain('translate(64 48) scale(-1 -1)');
  const png = await bytes(await exportDownload(page, 'png'));
  const pixels = await page.evaluate(async ({ base64, x, y }) => {
    const image = new Image(); image.src = `data:image/png;base64,${base64}`; await image.decode();
    const surface = document.createElement('canvas'); surface.width = image.width; surface.height = image.height;
    const context = surface.getContext('2d')!; context.drawImage(image, 0, 0);
    return [context.getImageData(x + 8, y + 8, 1, 1).data, context.getImageData(x + 56, y + 40, 1, 1).data]
      .map(rgba => Array.from(rgba));
  }, { base64: png.toString('base64'), x: image.x, y: image.y });
  expect(pixels).toEqual([[230, 68, 98, 255], [32, 167, 141, 255]]);
  await expect(page.locator('.save-status')).toHaveAttribute('title', 'Salvo na sua conta');
  await page.reload();
  const canvasImage = page.getByTestId('design-canvas').locator('[data-kind="image"]');
  await expect(canvasImage.locator('g[transform="translate(64 48) scale(-1 -1)"]')).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await canvasImage.click();
  await page.getByRole('button', { name: 'Virar verticalmente', exact: true }).click();
  await expect(canvasImage.locator('g[transform="translate(64 0) scale(-1 1)"]')).toHaveCount(1);
});

test('curves editable text in both directions and preserves the arc in exported and saved designs', async ({ page }, testInfo) => {
  await createDesign(page, 'Texto em arco');
  await addAndEditTitle(page, 'AURORA');
  const canvas = page.getByTestId('design-canvas');
  const text = canvas.locator('[data-kind="text"]');
  await text.click();
  await page.getByRole('button', { name: 'Curvar texto', exact: true }).click();
  const controls = page.getByRole('region', { name: 'Curvar texto' });
  const slider = controls.getByRole('slider', { name: 'Curvatura do texto' });
  await expect(text.locator('textPath')).toHaveText('AURORA');
  await expect(slider).toHaveValue('45');
  const up = await text.locator('defs path').getAttribute('d');
  await slider.fill('-60');
  await expect(text.locator('[data-text-curve]')).toHaveAttribute('data-text-curve', '-60');
  await expect(text.locator('defs path')).not.toHaveAttribute('d', up!);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(slider).toHaveValue('45');
  await page.getByRole('button', { name: 'Refazer', exact: true }).click();
  await expect(slider).toHaveValue('-60');
  await controls.getByRole('button', { name: 'Reto', exact: true }).click();
  await expect(text.locator('textPath')).toHaveCount(0);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(text.locator('textPath')).toHaveText('AURORA');
  await controls.getByRole('button', { name: 'Fechar curva do texto' }).click();
  await text.dblclick();
  const editor = page.getByRole('textbox', { name: 'Editar texto no design' });
  await editor.fill('AURORA TAROT');
  await editor.press('Control+Enter');
  await expect(text.locator('textPath')).toHaveText('AURORA TAROT');
  const beforeResize = await text.locator('.stage-hitarea').getAttribute('width');
  const handle = (await page.getByTestId('resize-e').boundingBox())!;
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle.x + handle.width / 2 + 24, handle.y + handle.height / 2, { steps: 6 });
  await page.mouse.up();
  expect(Number(await text.locator('.stage-hitarea').getAttribute('width'))).toBeGreaterThan(Number(beforeResize));
  const doc = await exportedProject(page);
  const curved = doc.pages[0].elements.find(item => item.kind === 'text')!;
  expect(curved).toMatchObject({ text: 'AURORA TAROT', textCurve: -60 });
  const bounds = await text.locator('g[transform]').first().evaluate((node: SVGGElement) => {
    const box = node.getBBox(); return { x: box.x, y: box.y, right: box.x + box.width, bottom: box.y + box.height };
  });
  expect(bounds.x).toBeGreaterThanOrEqual(-1);
  expect(bounds.y).toBeGreaterThanOrEqual(-1);
  expect(bounds.right).toBeLessThanOrEqual(curved.width + 1);
  expect(bounds.bottom).toBeLessThanOrEqual(curved.height + 1);
  const svg = (await bytes(await exportDownload(page, 'svg'))).toString('utf8');
  const pathId = svg.match(/<textPath[^>]+href="#([^"]+)"/)?.[1];
  expect(pathId).toBeTruthy();
  expect(svg).toContain(`id="${pathId}"`);
  expect(svg).toContain('AURORA TAROT');
  const png = await bytes(await exportDownload(page, 'png'));
  const ink = await page.evaluate(async base64 => {
    const image = new Image(); image.src = `data:image/png;base64,${base64}`; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
    const ctx = canvas.getContext('2d')!; ctx.drawImage(image, 0, 0);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let ink = 0; for (let i = 0; i < data.length; i += 4) if (data[i] < 150 && data[i + 3] > 0) ink++;
    return ink;
  }, png.toString('base64'));
  expect(ink).toBeGreaterThan(500);
  expect((await bytes(await exportDownload(page, 'pdf'))).subarray(0, 5).toString()).toBe('%PDF-');
  await expect(page.locator('.save-status')).toHaveAttribute('title', 'Salvo na sua conta');
  await page.reload();
  await expect(text.locator('textPath')).toHaveText('AURORA TAROT');
  await text.click();
  await page.getByRole('button', { name: 'Curvar texto', exact: true }).click();
  await controls.getByRole('button', { name: 'Arco para cima', exact: true }).click();
  await page.screenshot({ path: testInfo.outputPath('curved-text-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(slider).toBeVisible();
  await expect(page.locator('.panel-holder')).toBeHidden();
  await expect.poll(async () => (await canvas.boundingBox())!.width).toBeGreaterThan(150);
  await slider.fill('70');
  await expect(text.locator('[data-text-curve]')).toHaveAttribute('data-text-curve', '70');
  expect(await controls.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('curved-text-mobile.png') });
});

test('keeps the active design open after a delayed image selection and page reload', async ({ page }) => {
  await createDesign(page, 'Imagem após espera');
  await uploadRaster(page);
  await expect(page.locator('.save-status')).toHaveAttribute('title', 'Salvo na sua conta');
  await page.waitForTimeout(1200);

  const canvas = page.getByTestId('design-canvas');
  await canvas.locator('[data-kind="image"]').click();
  await expect(page.getByRole('button', { name: 'Remover fundo', exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByTestId('design-canvas')).toHaveAttribute('viewBox', '0 0 640 480');
  await expect(page.getByTestId('design-canvas').locator('[data-kind="image"]')).toHaveCount(1);

  await page.getByRole('button', { name: 'Voltar ao início', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible();
});

test('edits multi-series charts, resizes them and formats spreadsheet ranges on desktop and mobile', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar um design', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Criar planilha' }).click();
  const app = page.locator('.spreadsheet-app.embedded');
  const grid = app.locator('.sheet-grid-scroller');
  await grid.focus();
  await grid.evaluate((element) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', 'Mês\tPrevisto\tRealizado\nJaneiro\t1200\t980\nFevereiro\t1800\t1540\nMarço\t1400\t-250\nAbril\t2100\t1950\nMaio\t2300\t2200\nJunho\t2600\t2400');
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  });
  const address = app.getByRole('textbox', { name: 'Endereço da célula' });
  await address.fill('B2:C7');
  await address.press('Enter');
  await app.locator('[title="Moeda brasileira"]').click();
  await expect(app.locator('[data-address="B2"]')).toContainText('1.200,00');
  await expect(app.locator('[data-address="C4"]')).toContainText('-R$');
  await app.getByRole('button', { name: 'Desfazer na planilha', exact: true }).click();
  await expect(app.locator('[data-address="B2"]')).toHaveText('1200');
  await app.getByRole('button', { name: 'Refazer na planilha', exact: true }).click();
  await expect(app.locator('[data-address="B2"]')).toContainText('1.200,00');
  await address.fill('A1:C7');
  await address.press('Enter');
  await app.locator('[title="Criar gráfico"]').click();
  const builder = app.getByRole('dialog', { name: 'Criar gráfico', exact: true });
  await expect(builder.getByRole('textbox', { name: 'Intervalo de dados do gráfico' })).toHaveValue('A1:C7');
  await builder.getByRole('textbox', { name: 'Título do gráfico' }).fill('Resultado do semestre');
  await builder.getByRole('button', { name: 'Criar gráfico', exact: true }).click();
  const chart = app.locator('.sheet-chart-card');
  await expect(chart).not.toHaveClass(/is-selected/);
  await expect(chart).toHaveCSS('box-shadow', 'none');
  await expect(chart).toHaveCSS('border-radius', '0px');
  await expect(chart.getByRole('button', { name: 'Redimensionar gráfico Resultado do semestre' })).toBeHidden();
  await chart.locator('h3').click();
  await expect(chart).toHaveClass(/is-selected/);
  await expect(chart.locator('.sheet-chart-legend')).toHaveText('PrevistoRealizado');
  await expect(chart.locator('.sheet-chart-axis').filter({ hasText: '-R$' }).first()).toBeVisible();
  const widthBefore = await chart.evaluate((element) => (element as HTMLElement).style.width);
  const resize = chart.getByRole('button', { name: 'Redimensionar gráfico Resultado do semestre' });
  const resizeBox = (await resize.boundingBox())!;
  await page.mouse.move(resizeBox.x + 10, resizeBox.y + 10);
  await page.mouse.down();
  await page.mouse.move(resizeBox.x + 80, resizeBox.y + 45, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => chart.evaluate((element) => (element as HTMLElement).style.width)).not.toBe(widthBefore);
  await chart.getByRole('button', { name: 'Editar gráfico Resultado do semestre' }).click();
  const editor = app.getByRole('dialog', { name: 'Editar gráfico', exact: true });
  await editor.getByRole('button', { name: 'Linhas', exact: true }).click();
  await editor.getByRole('button', { name: 'Paleta verde', exact: true }).click();
  await editor.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(chart.locator('svg path[stroke="#168a80"]')).toHaveCount(1);
  await expect(chart.locator('svg path[stroke="#57b6a2"]')).toHaveCount(1);
  await chart.focus();
  await chart.press('Escape');
  await expect(chart).not.toHaveClass(/is-selected/);
  await expect(chart.locator('.sheet-chart-actions')).toBeHidden();
  await page.screenshot({ path: testInfo.outputPath('spreadsheet-desktop.png') });

  const downloadWaiter = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar planilha Excel', exact: true }).click();
  const download = await downloadWaiter;
  await download.saveAs(testInfo.outputPath('comparativo.xlsx'));
  const parts = unzipSync(new Uint8Array(await bytes(download)));
  expect(strFromU8(parts['xl/charts/chart1.xml']).match(/<c:ser>/g)).toHaveLength(2);
  expect(strFromU8(parts['xl/charts/chart1.xml'])).toContain('168A80');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Fechar painel', exact: true }).click();
  await chart.locator('h3').click();
  await chart.getByRole('button', { name: 'Editar gráfico Resultado do semestre' }).click();
  await expect(editor).toBeVisible();
  const modalBox = (await editor.boundingBox())!;
  expect(modalBox.x).toBeGreaterThanOrEqual(0);
  expect(modalBox.x + modalBox.width).toBeLessThanOrEqual(390);
  await editor.getByRole('button', { name: 'Rosca', exact: true }).click();
  await expect(editor.locator('.sheet-donut-legend')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('spreadsheet-mobile-builder.png') });
  await editor.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await chart.getByRole('button', { name: 'Enquadrar gráfico Resultado do semestre' }).click();
  const chartBounds = (await chart.boundingBox())!;
  expect(chartBounds.x).toBeGreaterThanOrEqual(0);
  expect(chartBounds.x + chartBounds.width).toBeLessThanOrEqual(390);
  await chart.focus();
  await chart.press('Escape');
  await page.screenshot({ path: testInfo.outputPath('spreadsheet-mobile.png') });
  await chart.locator('h3').click();
  await chart.getByRole('button', { name: 'Excluir gráfico Resultado do semestre', exact: true }).click();
  const confirm = app.getByRole('dialog', { name: 'Excluir este gráfico?', exact: true });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(chart).toBeVisible();
  await address.fill('A6000');
  await address.press('Enter');
  await expect(app.locator('[data-address="A6000"]')).toBeVisible();
  expect(await app.locator('.sheet-grid-row').count()).toBeLessThan(80);
  await page.getByRole('button', { name: 'Gráficos', exact: true }).click();
  await page.getByRole('button', { name: 'Localizar gráfico Resultado do semestre' }).click();
  await expect(chart).toBeVisible();
  const fitBounds = (await chart.boundingBox())!;
  expect(fitBounds.x).toBeGreaterThanOrEqual(0);
  expect(fitBounds.x + fitBounds.width).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'Gráficos', exact: true }).click();
  await page.getByRole('complementary', { name: 'Gráficos', exact: true }).getByRole('button', { name: 'Criar gráfico', exact: true }).click();
  await expect(app.getByRole('dialog', { name: 'Criar gráfico', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fechar painel', exact: true })).toHaveCount(0);
});

test('edits spreadsheet cells with one click and exports templates and pictures to Excel', async ({ page, browser }, testInfo) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar um design', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Criar planilha' }).click();
  const app = page.locator('.spreadsheet-app.embedded');
  await app.locator('[data-address="A1"]').click();
  const a1 = app.getByRole('textbox', { name: 'Editar célula A1', exact: true });
  await expect(a1).toBeFocused();
  await a1.fill('Produto');
  await a1.press('Tab');
  await page.keyboard.type('Preço');
  await expect(app.getByRole('textbox', { name: 'Editar célula B1', exact: true })).toHaveValue('Preço');
  await page.keyboard.press('Enter');
  await app.locator('[data-address="A2"]').click();
  await app.getByRole('textbox', { name: 'Editar célula A2', exact: true }).fill('Caneta');
  await app.locator('[data-address="B2"]').click();
  const b2 = app.getByRole('textbox', { name: 'Editar célula B2', exact: true });
  await expect(b2).toBeFocused();
  await b2.fill('25');
  await b2.press('Shift+Tab');
  await expect(app.getByRole('textbox', { name: 'Endereço da célula' })).toHaveValue('A2');
  await app.locator('[data-address="B2"]').click();
  await b2.fill('=ARRED(12.345;2)');
  await b2.press('Enter');
  await expect(app.locator('[data-address="B2"]')).toHaveText('12,35');
  await app.locator('[title="Abrir modelos de planilha"]').click();
  const search = page.getByRole('textbox', { name: 'Buscar modelos de planilha' });
  await search.fill('preços');
  await expect(page.getByRole('button', { name: 'Usar modelo Calculadora de preços', exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('spreadsheet-templates.png') });
  await page.getByRole('button', { name: 'Usar modelo Calculadora de preços', exact: true }).click();
  const confirm = app.getByRole('dialog', { name: 'Substituir o conteúdo desta planilha?' });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Aplicar modelo' }).click();
  await expect(app.locator('[data-address="A1"]')).toHaveText('Produto');
  await expect(app.locator('[data-address="D2"]')).toContainText('73,85');
  await app.locator('[data-address="E2"]').click();
  const picture = await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 240; canvas.height = 160;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#20375d'; context.fillRect(0, 0, 240, 160);
    context.fillStyle = '#67c6aa'; context.fillRect(40, 35, 160, 90);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await app.locator('input[accept^="image/png"]').setInputFiles({ name: 'produto.png', mimeType: 'image/png', buffer: Buffer.from(picture, 'base64') });
  const image = app.getByRole('group', { name: 'Imagem produto.png', exact: true });
  await expect(image).toBeVisible();
  const left = await image.evaluate((element) => (element as HTMLElement).style.left);
  await image.focus(); await image.press('ArrowRight');
  await expect.poll(() => image.evaluate((element) => (element as HTMLElement).style.left)).not.toBe(left);
  await app.locator('[title="Criar gráfico"]').click();
  const builder = app.getByRole('dialog', { name: 'Criar gráfico', exact: true });
  await builder.getByRole('textbox', { name: 'Título do gráfico' }).fill('Custos por produto');
  await builder.getByRole('textbox', { name: 'Intervalo de dados do gráfico' }).fill('A1:B5');
  await builder.getByRole('textbox', { name: 'Posição do gráfico na planilha' }).fill('H1');
  await builder.getByRole('button', { name: 'Criar gráfico', exact: true }).click();
  const downloadWaiter = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar planilha Excel', exact: true }).click();
  const download = await downloadWaiter;
  const exportPath = testInfo.outputPath('planilha-com-imagem.xlsx');
  await download.saveAs(exportPath);
  const parts = unzipSync(new Uint8Array(await bytes(download)));
  expect(parts['xl/media/image1-1.png']).toBeDefined();
  expect(parts['xl/charts/chart1.xml']).toBeDefined();
  expect(strFromU8(parts['xl/worksheets/sheet1.xml'])).toContain('<f>B2/(1-C2)</f>');
  await app.locator('input[accept^=".xlsx"]').setInputFiles(exportPath);
  await expect(app.getByRole('tab', { name: 'Visão geral', exact: true })).toBeVisible();
  await expect(app.getByRole('group', { name: 'Imagem produto.png', exact: true })).toBeVisible();
  await expect(app.getByRole('article', { name: 'Gráfico Custos por produto', exact: true })).toBeVisible();
  await expect(page.locator('.save-status')).toHaveAttribute('title', 'Salvo na sua conta');
  await page.reload();
  await expect(app.getByRole('group', { name: 'Imagem produto.png', exact: true })).toBeVisible();
  const listing = await (await page.request.get('/api/designs')).json();
  const savedId = listing.designs.find((item: { title: string; id: string }) => item.title === 'Calculadora de preços').id;
  const mobileContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, storageState: await page.context().storageState() });
  try {
    const mobile = await mobileContext.newPage(); await mobile.goto(`/?open=${savedId}`);
    const close = mobile.getByRole('button', { name: 'Fechar painel', exact: true });
    if (await close.isVisible()) await close.click();
    const mobileApp = mobile.locator('.spreadsheet-app.embedded');
    await mobileApp.locator('[data-address="A2"]').tap();
    const input = mobileApp.getByRole('textbox', { name: 'Editar célula A2', exact: true });
    await expect(input).toBeFocused(); await input.fill('Editado no celular'); await input.press('Enter');
    await expect(mobileApp.locator('[data-address="A2"]')).toHaveText('Editado no celular');
    await mobile.screenshot({ path: testInfo.outputPath('spreadsheet-mobile-one-tap.png') });
  } finally { await mobileContext.close(); }
});

test('keeps zoom visible and edits linked chart data on the frozen first row, including touch screens', async ({ page, browser }, testInfo) => {
  const id = crypto.randomUUID();
  const sheetId = crypto.randomUUID();
  const now = Date.now();
  const document: DesignDocument = {
    id, version: 1, title: 'Gráficos e dados vinculados', width: 1920, height: 1080, createdAt: now, updatedAt: now, favorite: false,
    pages: [{ id: crypto.randomUUID(), name: 'Página 1', background: '#ffffff', elements: [] }],
    spreadsheet: { version: 1, activeSheetId: sheetId, sheets: [{ id: sheetId, name: 'Resultados', freezeTopRow: true, cells: {
      A1: { value: 'Mês' }, B1: { value: 'Previsto' }, C1: { value: 'Realizado' },
      A2: { value: 'Janeiro' }, B2: { value: '1200' }, C2: { value: '1000' },
      A3: { value: 'Fevereiro' }, B3: { value: '1400' }, C3: { value: '1300' },
    }, charts: [] }] },
  };
  expect((await page.request.put(`/api/designs/${id}`, { data: { document } })).ok()).toBe(true);
  await page.goto(`/?open=${id}`);
  const app = page.locator('.spreadsheet-app.embedded');
  await app.locator('[title="Criar gráfico"]').click();
  const create = app.getByRole('dialog', { name: 'Criar gráfico', exact: true });
  await create.getByRole('textbox', { name: 'Título do gráfico' }).fill('Comparativo');
  await create.getByRole('textbox', { name: 'Posição do gráfico na planilha' }).fill('E1');
  await create.getByRole('button', { name: 'Criar gráfico', exact: true }).click();
  const chart = app.getByRole('article', { name: 'Gráfico Comparativo', exact: true });
  await expect(chart).toHaveCSS('top', '34px');
  const headerVisible = await chart.locator('h3').evaluate((node) => {
    const box = node.getBoundingClientRect();
    return !!window.document.elementFromPoint(box.x + 10, box.y + box.height / 2)?.closest('.sheet-chart-card');
  });
  expect(headerVisible).toBe(true);
  await chart.locator('h3').click();
  const tools = app.getByRole('toolbar', { name: 'Ferramentas do gráfico selecionado' });
  await tools.getByRole('button', { name: 'Editar dados', exact: true }).click();
  const editor = app.getByRole('dialog', { name: 'Editar gráfico', exact: true });
  await expect(editor.getByRole('tab', { name: 'Editar dados', exact: true })).toHaveAttribute('aria-selected', 'true');
  await editor.getByRole('textbox', { name: 'Dados do gráfico B2', exact: true }).fill('9999');
  await editor.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await tools.getByRole('button', { name: 'Editar dados', exact: true }).click();
  await expect(editor.getByRole('textbox', { name: 'Dados do gráfico B2', exact: true })).toHaveValue('1200');
  await editor.getByRole('textbox', { name: 'Dados do gráfico B1', exact: true }).fill('Meta');
  await editor.getByRole('textbox', { name: 'Dados do gráfico B2', exact: true }).fill('1750,5');
  await editor.getByRole('textbox', { name: 'Dados do gráfico C2', exact: true }).fill('=B2*2');
  await editor.getByRole('button', { name: 'Adicionar linha de dados', exact: true }).click();
  for (const [address, value] of [['A4', 'Março'], ['B4', '900'], ['C4', '1100']]) await editor.getByRole('textbox', { name: `Dados do gráfico ${address}`, exact: true }).fill(value);
  await expect(editor.locator('.sheet-chart-legend')).toHaveText('MetaRealizado');
  await editor.getByRole('tab', { name: 'Personalizar', exact: true }).click();
  await editor.getByRole('textbox', { name: 'Posição do gráfico na planilha' }).fill('E6');
  await editor.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(chart).toHaveCSS('top', '219px');
  await expect(chart.locator('.sheet-chart-legend')).toHaveText('MetaRealizado');
  await tools.getByRole('button', { name: 'Primeira linha', exact: true }).click();
  await expect(chart).toHaveCSS('top', '34px');
  const zoom = app.getByRole('group', { name: 'Controles de visualização da planilha' });
  await expect(zoom).toBeInViewport();
  await expect(zoom.getByRole('slider', { name: 'Ajustar zoom da planilha' })).toBeVisible();
  const downloadWaiter = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar planilha Excel', exact: true }).click();
  const download = await downloadWaiter;
  await download.saveAs(testInfo.outputPath('dados-e-primeira-linha.xlsx'));
  const parts = unzipSync(new Uint8Array(await bytes(download)));
  const worksheet = strFromU8(parts['xl/worksheets/sheet1.xml']);
  expect(worksheet).toContain('<v>1750.5</v>');
  expect(worksheet).toContain('<f>B2*2</f><v>3501</v>');
  expect(strFromU8(parts['xl/charts/chart1.xml'])).toContain('<c:v>Meta</c:v>');
  expect(strFromU8(parts['xl/charts/chart1.xml'])).toContain('$C$2:$C$4');
  expect(strFromU8(parts['xl/drawings/drawing1.xml'])).toContain('<xdr:from><xdr:col>4</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row>');
  await expect(page.locator('.save-status')).toHaveAttribute('title', 'Salvo na sua conta');

  const mobileContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, storageState: await page.context().storageState() });
  const mobile = await mobileContext.newPage();
  try {
    await mobile.goto(`/?open=${id}`);
    await mobile.getByRole('button', { name: 'Gráficos', exact: true }).tap();
    await mobile.getByRole('button', { name: 'Localizar gráfico Comparativo' }).tap();
    const mobileApp = mobile.locator('.spreadsheet-app.embedded');
    const mobileChart = mobileApp.getByRole('article', { name: 'Gráfico Comparativo', exact: true });
    await mobileChart.locator('h3').tap();
    const mobileZoom = mobileApp.getByRole('group', { name: 'Controles de visualização da planilha' });
    await expect(mobileZoom).toBeInViewport();
    const rail = (await mobile.locator('.editor-rail').boundingBox())!;
    const zoomBox = (await mobileZoom.boundingBox())!;
    expect(zoomBox.y + zoomBox.height).toBeLessThanOrEqual(rail.y);
    const beforeZoom = Number.parseInt(await mobileZoom.getByRole('button', { name: 'Restaurar zoom da planilha' }).innerText());
    await mobileZoom.getByRole('button', { name: 'Aumentar zoom da planilha' }).tap();
    await expect(mobileZoom.getByRole('button', { name: 'Restaurar zoom da planilha' })).toHaveText(`${beforeZoom + 10}%`);
    await mobileZoom.getByRole('button', { name: 'Diminuir zoom da planilha' }).tap();
    await mobileApp.getByRole('toolbar', { name: 'Ferramentas do gráfico selecionado' }).getByRole('button', { name: 'Editar dados', exact: true }).tap();
    const mobileEditor = mobileApp.getByRole('dialog', { name: 'Editar gráfico', exact: true });
    await expect(mobileEditor.getByRole('textbox', { name: 'Dados do gráfico B2', exact: true })).toHaveValue('1750,5');
    await mobileEditor.getByRole('textbox', { name: 'Dados do gráfico B2', exact: true }).fill('2000');
    await mobile.screenshot({ path: testInfo.outputPath('editar-dados-mobile.png') });
    await mobileEditor.getByRole('button', { name: 'Salvar alterações', exact: true }).tap();
    await expect.poll(() => mobileChart.evaluate((element) => Number.parseFloat((element as HTMLElement).style.top) / new DOMMatrix(getComputedStyle(element).transform).a)).toBeCloseTo(34, 1);
    await expect(mobile.locator('.save-status')).toHaveAttribute('title', 'Salvo na sua conta');
    await mobile.screenshot({ path: testInfo.outputPath('zoom-e-grafico-mobile.png') });
    await mobile.reload();
    await mobile.getByRole('button', { name: 'Gráficos', exact: true }).tap();
    await mobile.getByRole('button', { name: 'Localizar gráfico Comparativo' }).tap();
    await mobileChart.locator('h3').tap();
    await mobileApp.getByRole('toolbar', { name: 'Ferramentas do gráfico selecionado' }).getByRole('button', { name: 'Editar dados', exact: true }).tap();
    await expect(mobileEditor.getByRole('textbox', { name: 'Dados do gráfico B2', exact: true })).toHaveValue('2000');
    await expect(mobileEditor.getByRole('textbox', { name: 'Dados do gráfico C2', exact: true })).toHaveValue('=B2*2');
  } finally {
    await mobileContext.close();
  }
});

test('uses the server background remover first and can undo the transparent result', async ({ page }) => {
  await createDesign(page, 'Recorte de imagem');
  await uploadRaster(page);
  let receivedServerImage = false;
  await page.route('**/api/background-removal/status', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ phase: 'ready', progress: 100 }),
  }));
  await page.route('**/api/background-removal', async (route) => {
    const request = route.request();
    const body = request.postDataBuffer();
    receivedServerImage = request.headers()['content-type'] === 'application/octet-stream' && body?.byteLength === 1024 * 1024 * 4;
    await route.fulfill({
      status: 200,
      contentType: 'application/octet-stream',
      body: Buffer.alloc(1024 * 1024, 255),
    });
  });
  await page.getByRole('button', { name: 'Remover fundo', exact: true }).click();

  const dialog = page.getByRole('dialog', { name: 'Remover fundo da imagem' });
  await expect(dialog.getByLabel('Prévia do recorte com transparência')).toBeVisible();
  await expect(dialog.getByText('IA processada no servidor')).toBeVisible();
  expect(receivedServerImage).toBe(true);
  await dialog.getByRole('tab', { name: 'Cor uniforme' }).click();
  await dialog.getByRole('button', { name: 'Apagar área' }).click();
  const preview = dialog.getByLabel('Prévia do recorte com transparência');
  const previewBounds = await preview.boundingBox();
  expect(previewBounds).not.toBeNull();
  const previewAlpha = () => preview.evaluate((canvas) => {
    const context = canvas.getContext('2d')!;
    return context.getImageData(8, 8, 1, 1).data[3];
  });
  const paintSample = async (tool: string, expectedAlpha: number) => {
    await dialog.getByRole('button', { name: tool, exact: true }).click();
    await page.mouse.move(previewBounds!.x + previewBounds!.width * 0.125, previewBounds!.y + previewBounds!.height * 0.167);
    await page.mouse.down();
    await expect.poll(previewAlpha).toBe(expectedAlpha);
    await page.mouse.up();
  };
  await paintSample('Apagar área', 0);
  await paintSample('Restaurar área', 255);
  await paintSample('Apagar área', 0);
  await dialog.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect.poll(previewAlpha).toBe(255);
  await dialog.getByRole('button', { name: 'Refazer', exact: true }).click();
  await expect.poll(previewAlpha).toBe(0);
  await dialog.getByRole('button', { name: 'Ver original', exact: true }).click();
  await expect.poll(() => dialog.getByLabel('Imagem original').evaluate((canvas: HTMLCanvasElement) => canvas.getContext('2d')!.getImageData(8, 8, 1, 1).data[3])).toBe(255);
  await dialog.getByRole('button', { name: 'Ver recorte', exact: true }).click();
  await expect.poll(previewAlpha).toBe(0);
  await dialog.getByRole('button', { name: 'Prévia com fundo escuro' }).click();
  await expect.poll(previewAlpha).toBe(0);
  await dialog.getByRole('button', { name: 'Selecionar cor do fundo' }).click();
  await expect(preview).toHaveClass(/picking/);
  await preview.click({ position: { x: previewBounds!.width - 2, y: previewBounds!.height - 2 } });
  await expect.poll(previewAlpha).toBe(0);
  await expect(dialog.getByRole('button', { name: 'Aplicar recorte', exact: true })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Aplicar recorte', exact: true }).click();
  await expect(page.getByText('Fundo removido. Você pode desfazer a alteração.')).toBeVisible();

  const processed = await exportedProject(page);
  const processedSrc = processed.pages[0].elements.find((item) => item.kind === 'image')?.src;
  expect(processedSrc).toMatch(/^data:image\/png;base64,/);
  const alpha = await page.evaluate(async (dataUrl) => {
    const image = new Image();
    image.src = dataUrl!;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    return {
      background: pixels[(47 * image.width + 63) * 4 + 3],
      erasedManually: pixels[(8 * image.width + 8) * 4 + 3],
      keptNearby: pixels[(20 * image.width + 30) * 4 + 3],
    };
  }, processedSrc);
  expect(alpha.background).toBe(0);
  expect(alpha.erasedManually).toBe(0);
  expect(alpha.keptNearby).toBe(255);
  await expect(page.getByTestId('design-canvas').locator('[data-kind="image"] image')).toHaveAttribute('href', processedSrc!);

  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  const restored = await exportedProject(page);
  const restoredSrc = restored.pages[0].elements.find((item) => item.kind === 'image')?.src;
  expect(restoredSrc).not.toBe(processedSrc);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Remover fundo', exact: true }).click();
  const mobileDialog = page.getByRole('dialog', { name: 'Remover fundo da imagem' });
  const mobileBounds = await mobileDialog.boundingBox();
  expect(mobileBounds).not.toBeNull();
  expect(mobileBounds!.x).toBeGreaterThanOrEqual(0);
  expect(mobileBounds!.x + mobileBounds!.width).toBeLessThanOrEqual(390);
  await mobileDialog.getByRole('tab', { name: 'Cor uniforme' }).click();
  await mobileDialog.getByRole('button', { name: 'Apagar área' }).click();
  const mobilePreview = mobileDialog.getByLabel('Prévia do recorte com transparência');
  await mobilePreview.scrollIntoViewIfNeeded();
  const touchBounds = (await mobilePreview.boundingBox())!;
  const touch = await page.context().newCDPSession(page);
  await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: touchBounds.x + touchBounds.width * 0.125, y: touchBounds.y + touchBounds.height * 0.167 }] });
  await expect.poll(() => mobilePreview.evaluate((canvas: HTMLCanvasElement) => canvas.getContext('2d')!.getImageData(8, 8, 1, 1).data[3])).toBe(0);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await mobileDialog.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect.poll(() => mobilePreview.evaluate((canvas: HTMLCanvasElement) => canvas.getContext('2d')!.getImageData(8, 8, 1, 1).data[3])).toBe(255);
  await touch.detach();
  await mobileDialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
});

test('shows the expanded design library and scrolls the desktop tool rail when space is short', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 540 });
  await createDesign(page, 'Biblioteca completa');
  const rail = page.getByRole('navigation', { name: 'Ferramentas do editor' });
  await expect(rail).toBeVisible();
  await expect.poll(() => rail.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  const railBounds = await rail.boundingBox();
  expect(railBounds).not.toBeNull();
  await page.mouse.move(railBounds!.x + railBounds!.width / 2, railBounds!.y + railBounds!.height / 2);
  await page.mouse.wheel(0, 220);
  await expect.poll(() => rail.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  const panel = page.getByRole('complementary', { name: 'Design', exact: true });
  await expect.poll(() => panel.locator('.panel-template').count()).toBeGreaterThan(25);
});

test('adds editable font pairings, form templates and vector drawing strokes', async ({ page }) => {
  await createDesign(page, 'Combinações e formulários');
  await page.getByRole('button', { name: 'Texto', exact: true }).click();
  await page.locator('.font-pair-card').first().click();
  await expect(page.getByTestId('design-canvas').locator('[data-kind="text"]')).toHaveCount(2);
  const paired = await exportedProject(page);
  expect(paired.pages[0].elements.filter((item) => item.kind === 'text').map((item) => item.fontFamily)).toEqual(
    expect.arrayContaining(['Anton', 'Dancing Script']),
  );

  await createDesign(page, 'Formulário editável');
  await page.getByRole('button', { name: 'Formulários', exact: true }).click();
  await page.getByRole('button', { name: /Newsletter da marca/ }).click();
  const form = await exportedProject(page);
  expect(form.pages[0].elements.filter((item) => item.kind === 'text').length).toBeGreaterThan(4);
  expect(form.pages[0].elements.some((item) => item.kind === 'rect')).toBe(true);

  await createDesign(page, 'Desenho vetorial');
  await page.getByRole('button', { name: 'Desenho', exact: true }).click();
  await page.getByRole('button', { name: 'Lápis', exact: true }).click();
  const canvas = page.getByTestId('design-canvas');
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width * 0.3, box!.y + box!.height * 0.4);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width * 0.45, box!.y + box!.height * 0.48, { steps: 8 });
  await page.mouse.move(box!.x + box!.width * 0.6, box!.y + box!.height * 0.42, { steps: 8 });
  await page.mouse.up();
  await expect(canvas.locator('[data-kind="vector"]')).toHaveCount(1);
  const drawing = await exportedProject(page);
  expect(drawing.pages[0].elements.find((item) => item.kind === 'vector')?.vectorPaths?.[0].attrs.d).toMatch(/^M/);
});

test('downloads a multipage PDF with one page for each design page', async ({ page }) => {
  await createDesign(page, 'Duas páginas');
  await addRectangle(page);
  await page.getByRole('button', { name: 'Adicionar página', exact: true }).click();
  await addAndEditTitle(page, 'A segunda ideia');
  const download = await exportDownload(page, 'pdf', true);
  const pdf = await bytes(download);
  expect(download.suggestedFilename()).toMatch(/\.pdf$/);
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  expect([...pdf.toString('latin1').matchAll(/\/Type\s*\/Page\b/g)]).toHaveLength(2);
  expect(pdf.length).toBeGreaterThan(2000);
});

test('signature panel creates text, drawing and upload signatures and saves them for the current account', async ({ page }) => {
  await createDesign(page, 'Assinaturas completas', 800, 600);
  await page.getByRole('button', { name: 'Desenho', exact: true }).click();
  const tools = page.getByRole('toolbar', { name: 'Ferramentas de desenho' });
  const canvas = page.getByTestId('design-canvas');
  const place = async (x: number, y: number) => {
    const box = (await canvas.boundingBox())!;
    await page.mouse.click(box.x + x * box.width / 800, box.y + y * box.height / 600);
  };
  await tools.getByRole('button', { name: 'Criar assinatura' }).click();
  const panel = page.getByRole('complementary', { name: 'Criar assinatura' });
  await panel.getByRole('textbox', { name: 'Nome completo da assinatura' }).fill('Luciano Junior');
  await panel.getByRole('button', { name: 'Fonte da assinatura', exact: true }).click();
  await panel.getByRole('option', { name: 'Pacifico · expressiva', exact: true }).click();
  await panel.getByLabel('Cor personalizada da assinatura').fill('#275cb6');
  await panel.getByRole('button', { name: 'Usar assinatura', exact: true }).click();
  await place(360, 160);
  await expect(canvas.locator('[data-kind="text"]')).toHaveCount(1);
  await expect(canvas.locator('text')).toContainText('Luciano Junior');
  await expect(canvas.locator('text')).toHaveAttribute('font-family', 'Pacifico');
  await expect(canvas.locator('text')).toHaveAttribute('fill', '#275cb6');
  await tools.getByRole('button', { name: 'Criar assinatura' }).click();
  await expect(panel.getByRole('button', { name: 'Usar assinatura salva 1' })).toBeVisible();
  const { user } = await (await page.request.get('/api/auth/session')).json();
  expect(await page.evaluate(username => JSON.parse(localStorage.getItem(`axis-signatures:${username}`) ?? '[]').length, user.username)).toBe(1);
  await panel.getByRole('tab', { name: 'Desenho', exact: true }).click();
  const pad = panel.getByLabel('Área para desenhar assinatura');
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + 32, box.y + 70); await page.mouse.down();
  await page.mouse.move(box.x + 70, box.y + 35, { steps: 5 });
  await page.mouse.move(box.x + 150, box.y + 80, { steps: 6 }); await page.mouse.up();
  await panel.getByRole('button', { name: 'Usar assinatura', exact: true }).click();
  await place(400, 320);
  await expect(canvas.locator('[data-kind="vector"]')).toHaveCount(1);
  await tools.getByRole('button', { name: 'Criar assinatura' }).click();
  await panel.getByRole('tab', { name: 'Fazer upload', exact: true }).click();
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 140; c.height = 40;
    const ctx = c.getContext('2d')!; ctx.strokeStyle = '#151515'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, 30); ctx.lineTo(45, 5); ctx.lineTo(80, 28); ctx.lineTo(132, 12); ctx.stroke();
    return c.toDataURL('image/png').split(',')[1];
  });
  await panel.getByLabel('Enviar imagem da assinatura').setInputFiles({ name: 'assinatura.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await panel.getByRole('button', { name: 'Usar assinatura', exact: true }).click();
  await place(450, 470);
  await expect(canvas.locator('[data-kind="image"]')).toHaveCount(1);
  const doc = await exportedProject(page);
  expect(doc.pages[0].elements.map(e => e.kind)).toEqual(['text', 'vector', 'image']);
  expect(doc.fonts?.some(f => f.family === 'Pacifico')).toBe(true);
  expect(doc.pages[0].elements[2].src).toMatch(/^data:image\/png;base64,/);
  await page.getByRole('button', { name: 'Uploads', exact: true }).click();
  await expect(page.getByTitle('Adicionar assinatura.png', { exact: true })).toBeVisible();
});

test('loads every signature font locally and keeps the chosen style editable', async ({ page }) => {
  test.setTimeout(60000);
  await createDesign(page, 'Fontes de assinatura', 800, 600);
  await page.route('https://api.fontsource.org/**', route => route.abort());
  await page.route('https://cdn.jsdelivr.net/**', route => route.abort());
  await page.getByRole('button', { name: 'Desenho', exact: true }).click();
  await page.getByRole('toolbar', { name: 'Ferramentas de desenho' }).getByRole('button', { name: 'Criar assinatura' }).click();
  const panel = page.getByRole('complementary', { name: 'Criar assinatura' });
  await panel.getByLabel('Nome completo da assinatura').fill('João Júlio');
  const select = panel.getByRole('button', { name: 'Fonte da assinatura', exact: true });
  await select.click();
  const list = panel.getByRole('listbox', { name: 'Fonte', exact: true });
  const labels = await list.getByRole('option').evaluateAll(options => options.map(option => option.getAttribute('aria-label')!));
  expect(labels.length).toBeGreaterThanOrEqual(26);
  const triggerBox = (await select.boundingBox())!;
  const listBox = (await list.boundingBox())!;
  expect(listBox.y).toBeGreaterThan(triggerBox.y + triggerBox.height);
  expect(listBox.height).toBeLessThanOrEqual(220);
  expect(await list.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
  expect(await list.evaluate(el => getComputedStyle(el).scrollbarWidth)).toBe('thin');
  await page.screenshot({ path: 'test-results/signature-font-menu-desktop.png' });
  await select.press('Escape');
  await expect(list).toBeHidden();
  for (let i = 0; i < labels.length; i++) {
    await select.click();
    await list.getByRole('option', { name: labels[i], exact: true }).click();
    await expect(list).toBeHidden();
    await expect(panel.getByLabel('Prévia da assinatura').locator('text')).toHaveAttribute('font-family', labels[i].split(' · ')[0]);
    await expect(panel.getByRole('button', { name: 'Usar assinatura', exact: true })).toBeEnabled();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await select.click();
  await expect(list).toBeVisible();
  const mobileBox = (await list.boundingBox())!;
  expect(mobileBox.height).toBeLessThanOrEqual(190);
  expect(mobileBox.x).toBeGreaterThanOrEqual(0);
  expect(mobileBox.x + mobileBox.width).toBeLessThanOrEqual(390);
  expect(mobileBox.y + mobileBox.height).toBeLessThanOrEqual(844);
  await page.screenshot({ path: 'test-results/signature-font-menu-mobile.png' });
  await list.getByRole('option', { name: labels.at(-1)!, exact: true }).press('Home');
  await expect(list.getByRole('option').first()).toBeFocused();
  await list.getByRole('option').first().press('End');
  await expect(list.getByRole('option').last()).toBeFocused();
  await list.getByRole('option').last().press('Enter');
  await expect(select).toBeFocused();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await panel.getByRole('button', { name: 'Usar assinatura', exact: true }).click();
  const canvas = page.getByTestId('design-canvas');
  await canvas.click({ position: { x: 180, y: 140 } });
  await expect(canvas.locator('text')).toHaveAttribute('font-family', 'Tangerine');
  const doc = await exportedProject(page);
  expect(doc.fonts?.some(face => face.family === 'Tangerine')).toBe(true);
});

test('keeps uploaded and pasted images in a persistent account gallery', async ({ page }) => {
  const title = `Biblioteca de uploads ${Date.now()}`;
  await createDesign(page, title);
  await uploadRaster(page);
  const panel = () => page.getByRole('complementary', { name: 'Uploads', exact: true });
  const tiles = () => panel().locator('.panel-upload-item');
  await expect(tiles()).toHaveCount(1);
  await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 24;
    const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#2869d3'; ctx.fillRect(0, 0, 24, 24);
    const data = Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]), c => c.charCodeAt(0));
    const clipboard = new DataTransfer(); clipboard.items.add(new File([data], 'imagem-colada.png', { type: 'image/png' }));
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: clipboard }));
  });
  await expect(tiles()).toHaveCount(2);
  await page.getByRole('button', { name: 'Desenho', exact: true }).click();
  await page.getByRole('toolbar', { name: 'Ferramentas de desenho' }).getByRole('button', { name: 'Criar assinatura' }).click();
  await expect(page.getByRole('complementary', { name: 'Criar assinatura' })).toBeVisible();
  await page.getByRole('button', { name: 'Uploads', exact: true }).click();
  await expect(tiles()).toHaveCount(2);
  await page.setViewportSize({ width: 390, height: 844 });
  const thumbnail = (await tiles().first().locator('img').boundingBox())!;
  expect(Math.abs(thumbnail.width - thumbnail.height)).toBeLessThan(1);
  expect(thumbnail.y + thumbnail.height).toBeLessThan(844);
  expect(await panel().evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('button', { name: 'Voltar ao início', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: `Abrir ${title}`, exact: true }).click();
  await page.getByRole('button', { name: 'Uploads', exact: true }).click();
  await expect(tiles()).toHaveCount(2);

  const { user: owner } = await (await page.request.get('/api/auth/session')).json();
  const suffix = Date.now().toString(36);
  const other = await page.request.post('/api/auth/register', { data: { username: `uploads_${suffix}`, email: `uploads-${suffix}@example.test`, password: 'AxisDesign-Upload-Test-2026' } });
  expect(other.ok()).toBe(true);
  await createDesign(page, 'Uploads de outra conta');
  await page.getByRole('button', { name: 'Uploads', exact: true }).click();
  await expect(tiles()).toHaveCount(0);

  const login = await page.request.post('/api/auth/login', { data: { email: owner.email, password: 'AxisDesign-Test-Password-2026' } });
  expect(login.ok()).toBe(true);
  await page.goto('/');
  await page.getByRole('button', { name: `Abrir ${title}`, exact: true }).click();
  await page.getByRole('button', { name: 'Uploads', exact: true }).click();
  await expect(tiles()).toHaveCount(2);
  const image = page.getByTestId('design-canvas').locator('[data-kind="image"] image').first();
  const imageSrc = await image.getAttribute('href');
  await panel().getByRole('button', { name: 'Remover imagem-colada.png dos uploads' }).click();
  const confirmation = page.getByRole('dialog', { name: 'Excluir imagem dos uploads?' });
  await expect(confirmation.getByText('imagem-colada.png', { exact: true })).toBeVisible();
  await expect(tiles()).toHaveCount(2);
  await confirmation.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(tiles()).toHaveCount(2);
  await page.setViewportSize({ width: 390, height: 844 });
  await panel().getByRole('button', { name: 'Remover imagem-colada.png dos uploads' }).click();
  const confirmationBounds = (await confirmation.boundingBox())!;
  expect(confirmationBounds.x).toBeGreaterThanOrEqual(0);
  expect(confirmationBounds.x + confirmationBounds.width).toBeLessThanOrEqual(390);
  await confirmation.getByRole('button', { name: 'Excluir imagem', exact: true }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(tiles()).toHaveCount(1);
  await expect(image).toHaveAttribute('href', imageSrc!);
  await page.getByRole('button', { name: 'Voltar ao início', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: `Abrir ${title}`, exact: true }).click();
  await page.getByRole('button', { name: 'Uploads', exact: true }).click();
  await expect(tiles()).toHaveCount(1);
});

test('round-trips a portable .axis project with embedded images and fresh editable identities', async ({
  page,
}) => {
  await createDesign(page, 'Arquivo para levar');
  await addRectangle(page);
  await uploadRaster(page);
  await page.getByRole('button', { name: 'Fotos', exact: true }).click();
  await page
    .getByRole('complementary', { name: 'Fotos', exact: true })
    .locator('.panel-photo-grid button')
    .first()
    .click();
  await expect(page.getByTestId('design-canvas').locator('[data-kind="image"]')).toHaveCount(2);
  await expect(page.getByTestId('design-canvas').locator('image[href^="/photos/"]')).toHaveCount(1);
  await addAndEditTitle(page, 'Tudo vai junto');
  const firstDownload = await exportDownload(page, 'axis');
  expect(firstDownload.suggestedFilename()).toMatch(/\.axis$/);
  const firstBytes = await bytes(firstDownload);
  const original = JSON.parse(firstBytes.toString('utf8')) as DesignDocument;
  const imageSources = original.pages[0].elements
    .filter((item) => item.kind === 'image')
    .map((item) => item.src);
  expect(imageSources).toHaveLength(2);
  expect(imageSources[0]).toMatch(/^data:image\/png;base64,/);
  expect(imageSources[1]).toMatch(/^data:image\/jpeg;base64,/);

  await page.getByRole('button', { name: 'Voltar ao início', exact: true }).click();
  await page.locator('input[type="file"][accept=".axis,.json"]').setInputFiles({
    name: 'transportado.axis',
    mimeType: 'application/json',
    buffer: firstBytes,
  });
  await expect(page.getByTestId('design-canvas').locator('[data-element-id]')).toHaveCount(4);
  await expect(page.getByTestId('design-canvas').locator('image[href^="/photos/"]')).toHaveCount(0);
  const imported = await exportedProject(page);
  expect(contents(imported)).toEqual(contents(original));
  expect(imported.id).not.toBe(original.id);
  const originalIds = original.pages.flatMap((item) => [
    item.id,
    ...item.elements.map((element) => element.id),
  ]);
  expect(
    imported.pages
      .flatMap((item) => [item.id, ...item.elements.map((element) => element.id)])
      .every((id) => !originalIds.includes(id)),
  ).toBe(true);

  await page.getByTestId('design-canvas').locator('[data-kind="text"]').dblclick();
  const editor = page.getByRole('textbox', { name: 'Editar texto no design' });
  await editor.fill('Posso continuar editando');
  await editor.press('Control+Enter');
  await expectRenderedText(page, 'Posso continuar editando');
});

test('uses home templates, keeps typing focus and restores a favorite project from the trash', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Modelos para você' }).click();
  const model = page.locator('.template-card').first();
  await expect(model).toBeVisible();
  await model.click();
  await expect(
    page.getByTestId('design-canvas').locator('[data-element-id]').first(),
  ).toBeVisible();
  const originalTitle = await page.getByRole('textbox', { name: 'Nome do design' }).inputValue();
  await page.getByRole('button', { name: 'Voltar ao início', exact: true }).click();
  await page
    .getByRole('button', { name: `Opções de ${originalTitle}`, exact: true })
    .first()
    .click();
  await page.getByRole('button', { name: 'Renomear', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const name = dialog.getByRole('textbox', { name: 'Nome do design' });
  await name.fill('');
  const newTitle = 'Recomeço criativo com foco';
  await name.pressSequentially(newTitle, { delay: 15 });
  await expect(name).toHaveValue(newTitle);
  await expect(name).toBeFocused();
  await dialog.getByRole('button', { name: 'Salvar nome', exact: true }).click();

  const options = () => page.getByRole('button', { name: `Opções de ${newTitle}`, exact: true });
  await options().click();
  await page.getByRole('button', { name: 'Adicionar aos favoritos', exact: true }).click();
  await page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('button', { name: /^Favoritos/ })
    .click();
  await expect(page.getByRole('button', { name: `Abrir ${newTitle}`, exact: true })).toBeVisible();
  await options().click();
  await page.getByRole('button', { name: 'Mover para a lixeira', exact: true }).click();
  await expect(page.getByRole('button', { name: `Abrir ${newTitle}`, exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Lixeira', exact: true }).click();
  await options().click();
  await page.getByRole('button', { name: 'Restaurar', exact: true }).click();
  await page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('button', { name: /^Favoritos/ })
    .click();
  await page.getByRole('button', { name: `Abrir ${newTitle}`, exact: true }).click();
  await expect(
    page.getByTestId('design-canvas').locator('[data-element-id]').first(),
  ).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Nome do design' })).toHaveValue(newTitle);
});

test('refined existing templates preview their real font and keep text and photos editable', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Modelos', exact: true }).click();
  await expect.poll(() => page.evaluate(() => [...document.fonts].some(face =>
    face.family.replaceAll('"', '') === 'Playfair Display' && face.status === 'loaded'))).toBe(true);
  await page.locator('.template-card').filter({ hasText: 'Café passado com calma' }).click();
  const canvas = page.getByTestId('design-canvas');
  const heading = canvas.locator('[data-kind="text"]').filter({ hasText: 'Café passado' });
  await heading.dblclick();
  const editor = page.getByRole('textbox', { name: 'Editar texto no design' });
  await editor.fill('Sua marca\nSeu novo momento.');
  await editor.press('Control+Enter');
  await expect(canvas).toContainText('Sua marca');
  const project = await exportedProject(page);
  expect(project.pages[0].elements.some(e => e.text === 'Sua marca\nSeu novo momento.')).toBe(true);
  expect(project.pages[0].elements.filter(e => e.kind === 'image')).toHaveLength(1);
  expect(project.fonts?.some(face => face.family === 'Playfair Display')).toBe(true);
});

test('opens eight professional presentation themes with editable slides and unclipped typography', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await page.goto('/');
  const names = ['Visão executiva · Apresentação corporativa', 'Perspectiva · Editorial minimalista', 'Nexus · Tecnologia e inovação', 'Método · Consultoria e planejamento', 'Horizonte · Educação e pesquisa', 'Origem · Sustentabilidade e impacto', 'Parceria · Proposta comercial', 'Forma · Portfólio de projetos'];
  for (const [deckIndex, name] of names.entries()) {
    await page.getByRole('button', { name: 'Modelos', exact: true }).click();
    await page.getByRole('textbox', { name: 'Buscar designs', exact: true }).fill(name);
    await page.locator('.template-card').filter({ hasText: name }).click();
    const canvas = page.getByTestId('design-canvas');
    await expect(canvas).toHaveAttribute('viewBox', '0 0 1920 1080');
    const document = await exportedProject(page);
    expect(document.pages).toHaveLength(8);
    await page.evaluate(() => window.document.fonts.ready);
    for (let index = 0; index < 8; index++) {
      if (index) await page.getByRole('button', { name: `Ir para página ${index + 1}`, exact: true }).click();
      await expect(page.getByText(`Página ${index + 1} de 8`, { exact: false })).toBeVisible();
      const errors = await canvas.evaluate((svg, elements) => {
        const textBoxes = elements.filter((item) => item.kind === 'text').map((item) => {
          const node = svg.querySelector(`[data-element-id="${CSS.escape(item.id)}"] text`) as SVGGraphicsElement | null;
          if (!node) return { name: item.text, missing: true, x: 0, y: 0, width: 0, height: 0, clipped: false };
          const box = node.getBBox();
          return { name: item.text, missing: false, x: item.x + box.x, y: item.y + box.y, width: box.width, height: box.height, clipped: box.x < -4 || box.x + box.width > item.width + 4 || box.y + box.height > item.height + 5 };
        });
        const errors = textBoxes.filter((box) => box.missing || box.clipped || box.x < -4 || box.y < -4 || box.x + box.width > 1924 || box.y + box.height > 1084).map((box) => `Bounds: ${box.name}`);
        for (let a = 0; a < textBoxes.length; a++) for (let b = a + 1; b < textBoxes.length; b++) {
          const left = textBoxes[a], right = textBoxes[b];
          if (Math.min(left.x + left.width, right.x + right.width) - Math.max(left.x, right.x) > 3 && Math.min(left.y + left.height, right.y + right.height) - Math.max(left.y, right.y) > 3) errors.push(`Overlap: ${left.name} / ${right.name}`);
        }
        return errors;
      }, document.pages[index].elements);
      expect(errors, `${name}, slide ${index + 1}`).toEqual([]);
      if (index === 0 || index === 4) await page.screenshot({ path: testInfo.outputPath(`theme-${deckIndex + 1}-slide-${index + 1}.png`) });
    }
    await page.getByRole('button', { name: 'Voltar ao início', exact: true }).click();
  }
});

test('inserts professional slide models from the editor without losing existing pages', async ({ page }) => {
  await createDesign(page, 'Apresentação com conteúdo', 1920, 1080);
  await addRectangle(page);
  const original = await exportedProject(page);
  await page.getByRole('button', { name: 'Design', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Design', exact: true });
  await panel.getByRole('textbox', { name: 'Buscar modelos', exact: true }).fill('Visão executiva');
  await panel.locator('.panel-template').click();
  await expect(page.getByText('Página 2 de 9', { exact: false })).toBeVisible();
  const updated = await exportedProject(page);
  expect(updated.pages).toHaveLength(9);
  expect(updated.pages[0]).toEqual(original.pages[0]);
  expect(updated.pages[1].elements.some((item) => item.text === 'Estratégia que\nmove negócios.')).toBe(true);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(page.getByText('Página 1 de 1', { exact: false })).toBeVisible();
});

test('opens complete presentation decks with a photographic background on every slide', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Modelos', exact: true }).click();

  const decks = [
    { title: 'Estratégia 2026 · Deck executivo', total: 8 },
    { title: 'Proposta comercial · Deck premium', total: 6 },
  ];
  for (const deck of decks) {
    await page.getByRole('button', { name: 'Modelos', exact: true }).click();
    await page.locator('.template-card').filter({ hasText: deck.title }).click();
    const canvas = page.getByTestId('design-canvas');
    await expect(canvas).toHaveAttribute('viewBox', '0 0 1920 1080');
    for (let current = 1; current <= deck.total; current += 1) {
      await expect(page.getByText(`Página ${current} de ${deck.total}`, { exact: false })).toBeVisible();
      const photos = canvas.locator('image[href^="/photos/"]');
      await expect.poll(() => photos.count()).toBeGreaterThan(0);
      await expect(photos.first()).toHaveAttribute('width', '1920');
      await expect(photos.first()).toHaveAttribute('height', '1080');
      if (current < deck.total)
        await page.getByRole('button', { name: `Ir para página ${current + 1}` }).click();
    }
    await page.getByRole('button', { name: 'Voltar ao início', exact: true }).click();
  }
});

test('creates, edits and exports on a narrow mobile viewport without document overflow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Criar um design', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await createDesign(page, 'Ideia no celular', 600, 600);
  await page.getByRole('button', { name: 'Design', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Design', exact: true })).toHaveCount(0);
  await page.getByTestId('design-canvas').click({ position: { x: 10, y: 10 } });
  await page.keyboard.press('t');
  await expect(page.getByTestId('design-canvas').locator('[data-kind="text"]')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: 'docs/screenshots/mobile-editor.png', animations: 'disabled' });
  const png = await bytes(await exportDownload(page, 'png'));
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([600, 600]);
});

test('downloads a JPEG with rendered text and a transparent SVG with embedded images and fonts', async ({
  page,
}) => {
  await createDesign(page, 'Forma e cor');
  await addRectangle(page);
  await uploadRaster(page);
  await addAndEditTitle(page, 'Forma e cor');

  const jpegDownload = await exportDownload(page, 'jpg');
  expect(jpegDownload.suggestedFilename()).toMatch(/\.jpg$/);
  const jpeg = await bytes(jpegDownload);
  expect(jpeg.subarray(0, 2).toString('hex')).toBe('ffd8');
  expect(jpeg.subarray(-2).toString('hex')).toBe('ffd9');
  const raster = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/jpeg;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const rgba = context.getImageData(0, 0, image.width, image.height).data;
    let darkPixels = 0;
    for (let index = 0; index < rgba.length; index += 4) {
      if (rgba[index] < 90 && rgba[index + 1] < 90 && rgba[index + 2] < 90) darkPixels++;
    }
    return { width: image.width, height: image.height, darkPixels };
  }, jpeg.toString('base64'));
  expect([raster.width, raster.height]).toEqual([640, 480]);
  // The other fixtures are pale or saturated colors; dark pixels demonstrate rasterized text.
  expect(raster.darkPixels).toBeGreaterThan(50);

  const svgDownload = await exportDownload(page, 'svg', false, true);
  expect(svgDownload.suggestedFilename()).toMatch(/\.svg$/);
  const svg = (await bytes(svgDownload)).toString('utf8');
  const vector = await page.evaluate((source) => {
    const xml = new DOMParser().parseFromString(source, 'image/svg+xml');
    const root = xml.documentElement;
    return {
      valid: !xml.querySelector('parsererror') && root.localName === 'svg',
      viewBox: root.getAttribute('viewBox'),
      hasPageBackground: Array.from(root.children).some((node) => node.localName === 'rect'),
      shapeCount: xml.querySelectorAll('g rect').length,
      images: Array.from(xml.querySelectorAll('image')).map((image) => image.getAttribute('href')),
      fonts: Array.from(xml.querySelectorAll('style'))
        .map((style) => style.textContent)
        .join(''),
      text: Array.from(xml.querySelectorAll('text tspan'))
        .map((span) => span.textContent)
        .join(' '),
    };
  }, svg);
  expect(vector.valid).toBe(true);
  expect(vector.viewBox).toBe('0 0 640 480');
  expect(vector.hasPageBackground).toBe(false);
  expect(vector.shapeCount).toBeGreaterThan(0);
  expect(vector.images).toHaveLength(1);
  expect(vector.images[0]).toMatch(/^data:image\/png;base64,/);
  expect(vector.fonts).toContain('@font-face');
  expect(vector.fonts).toContain('data:');
  expect(vector.text).toBe('Forma e cor');
});
