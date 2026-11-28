import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function createBoard(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar um design', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Quadro branco/ }).click();
  await expect(page.locator('.whiteboard-stage')).toBeVisible();
  await expect(page.getByRole('toolbar', { name: 'Ferramentas de desenho' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Desenho', exact: true })).toHaveAttribute('aria-pressed', 'false');
}
async function download(page: Page, format: string) {
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Formato do arquivo').selectOption(format);
  const pending = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Baixar arquivo', exact: true }).click();
  const file = await pending, chunks = [];
  const stream = await file.createReadStream();
  for await (const chunk of stream!) chunks.push(chunk);
  return Buffer.concat(chunks);
}
async function project(page: Page) {
  await page.getByRole('button', { name: 'Exportar', exact: true }).click();
  return JSON.parse((await download(page, 'axis')).toString());
}
async function worldPoint(page: Page, x: number, y: number) {
  return page.getByTestId('design-canvas').evaluate((svg: SVGSVGElement, p) => {
    const point = new DOMPoint(p.x, p.y).matrixTransform(svg.getScreenCTM()!);
    return { x: point.x, y: point.y };
  }, { x, y });
}

test('creates a board, appends editable models and navigates without changing elements', async ({ page }) => {
  await createBoard(page);
  const panel = page.getByRole('complementary', { name: 'Design', exact: true });
  await expect(panel.locator('.panel-template')).toHaveCount(12);
  await panel.getByTitle('Aplicar modelo Do primeiro passo à entrega', { exact: true }).click();
  const canvas = page.getByTestId('design-canvas');
  await expect(canvas.locator('[data-note="true"]')).toHaveCount(5);
  await expect(canvas.locator('text').filter({ hasText: 'Do primeiro passo à entrega' })).toBeVisible();
  const original = await project(page);
  expect(original.mode).toBe('whiteboard');
  const note = original.pages[0].elements.find((item: { note?: unknown }) => item.note);
  const from = await worldPoint(page, note.x + note.width / 2, note.y + 30);
  const before = await worldPoint(page, note.x, note.y);
  await page.locator('.canvas-workspace').focus();
  await page.keyboard.down('Space');
  await page.mouse.move(from.x, from.y); await page.mouse.down();
  await page.mouse.move(from.x + 130, from.y + 70, { steps: 10 }); await page.mouse.up(); await page.keyboard.up('Space');
  const panned = await project(page);
  expect(panned.pages[0].elements).toEqual(original.pages[0].elements);
  await expect(page.locator('.stage-text-editor')).toHaveCount(0);
  const after = await worldPoint(page, note.x, note.y);
  expect(after.x - before.x).toBeCloseTo(130, 0);
  expect(after.y - before.y).toBeCloseTo(70, 0);
  await page.getByRole('button', { name: 'Ajustar à tela', exact: true }).click();
  await expect(canvas.locator('text').filter({ hasText: 'Do primeiro passo à entrega' })).toBeInViewport();
  const workspaceBox = (await page.locator('.canvas-workspace').boundingBox())!;
  await page.mouse.click(workspaceBox.x + workspaceBox.width - 24, workspaceBox.y + workspaceBox.height - 24);
  await page.screenshot({ path: 'test-results/whiteboard-desktop.png' });
  await canvas.locator(`[data-element-id="${note.id}"]`).dblclick();
  const noteEditor = page.getByLabel('Editar nota adesiva');
  await expect(noteEditor).toBeVisible();
  await noteEditor.fill('Uma ideia que cresce\n' + 'Organizar as próximas entregas da equipe com clareza. '.repeat(12));
  await noteEditor.press('Control+Enter');
  const edited = await project(page);
  expect(edited.pages[0].elements.find((item: { id: string }) => item.id === note.id).height).toBeGreaterThan(note.height);
  await panel.getByTitle('Aplicar modelo Planejamento semanal', { exact: true }).click();
  const appended = await project(page);
  expect(appended.pages[0].elements.length).toBeGreaterThan(original.pages[0].elements.length);
  expect(appended.pages[0].elements.slice(0, edited.pages[0].elements.length)).toEqual(edited.pages[0].elements);
  await page.getByRole('button', { name: 'Voltar ao início', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Abrir Quadro branco', exact: true }).first().click();
  await expect(page.locator('.whiteboard-stage')).toBeVisible();
  await expect(canvas.locator('[data-note="true"]')).toHaveCount(15);
});

test('exports negative coordinates and selections and preserves the editable board on import', async ({ page, browser }) => {
  await page.goto('/');
  const doc = {
    version: 1, mode: 'whiteboard', id: crypto.randomUUID(), title: 'Quadro fora da página', width: 1920, height: 1080,
    createdAt: 1, updatedAt: 1, favorite: false, pages: [{ id: 'board-page', name: 'Quadro', background: '#ffffff', elements: [
      { id: 'outside-title', kind: 'text', name: 'Ideia distante', text: 'Ideia distante', x: -4000, y: -3000, width: 500, height: 100, rotation: 0, fill: '#243247', opacity: 1, locked: false, hidden: false, fontSize: 60, fontFamily: 'DM Sans' },
      { id: 'outside-card', kind: 'rect', name: 'Cartão', x: -3300, y: -2800, width: 400, height: 300, rotation: 0, fill: '#e4efff', opacity: 1, locked: false, hidden: false },
    ] }],
  };
  await page.locator('input[type="file"][accept=".axis,.json"]').setInputFiles({ name: 'quadro.axis', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) });
  await expect(page.locator('.whiteboard-stage')).toBeVisible();
  const canvas = page.getByTestId('design-canvas');
  await expect(canvas.locator('text').filter({ hasText: 'Ideia distante' })).toBeVisible();
  await page.getByRole('button', { name: 'Exportar', exact: true }).click();
  const svg = (await download(page, 'svg')).toString();
  expect(svg).toContain('viewBox="0 0 1164 564"');
  expect(svg).toContain('Ideia distante'); expect(svg).not.toContain('<pattern');
  await page.getByRole('button', { name: 'Exportar', exact: true }).click();
  const png = await download(page, 'png');
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1164, 564]);
  const text = canvas.locator('[data-kind="text"]').first();
  await text.click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Exportar seleção', exact: true }).click();
  await expect(page.getByRole('radio', { name: /Somente a seleção/ })).toBeChecked();
  const selected = (await download(page, 'svg')).toString();
  expect(selected).toContain('viewBox="0 0 564 164"');
  expect(selected).not.toContain('#e4efff');
  const portable = await project(page);
  expect(portable.mode).toBe('whiteboard');
  expect(portable.pages[0].elements.map((item: { x: number; y: number }) => [item.x, item.y])).toEqual([[-4000, -3000], [-3300, -2800]]);
  const published = await page.request.put(`/api/designs/${portable.id}/share`, { data: { visibility: 'public' } });
  expect(published.ok()).toBe(true);
  const guest = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const viewer = await guest.newPage();
  await viewer.goto(`http://127.0.0.1:4173/public/${portable.id}`);
  await expect(viewer.locator('.media-scene svg')).toHaveAttribute('viewBox', '0 0 1164 564');
  await expect(viewer.locator('.media-scene text')).toContainText('Ideia distante');
  await guest.close();
  await page.getByRole('button', { name: 'Visualizar', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Visualização do design' }).locator('text')).toContainText('Ideia distante');
  await page.getByRole('button', { name: 'Fechar visualização' }).click();
  await canvas.locator('[data-kind="text"]').first().dblclick();
  const editor = page.getByLabel('Editar texto no design');
  await expect(editor).toBeVisible();
  await editor.fill('Ideia atualizada');
  await editor.press('Control+Enter');
  await expect(canvas.locator('text')).toContainText('Ideia atualizada');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Fechar painel de ferramentas', exact: true }).click();
  const stage = page.locator('.canvas-workspace'), box = (await stage.boundingBox())!;
  const touch = await page.context().newCDPSession(page);
  await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
  const y = box.y + box.height / 2;
  const startingZoom = Number(await page.getByLabel('Zoom', { exact: true }).inputValue());
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 145, y }, { x: 245, y }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 95, y }, { x: 295, y }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => Number(await page.getByLabel('Zoom', { exact: true }).inputValue())).toBeGreaterThan(startingZoom);
  await page.getByRole('button', { name: 'Ajustar à tela', exact: true }).click();
  await expect(canvas.locator('text')).toBeInViewport();
  await expect(canvas.locator('[data-kind="rect"]')).toBeInViewport();
  await page.screenshot({ path: 'test-results/whiteboard-mobile.png' });
  await touch.detach();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('inserts into the panned area and zooms around the pointer without moving the artwork', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Quadro Espaço para explorar/ }).click();
  await expect(page.locator('.whiteboard-stage')).toBeVisible();
  await page.getByRole('button', { name: 'Design', exact: true }).click();
  await page.getByRole('button', { name: 'Mover quadro', exact: true }).click();
  const stage = page.locator('.canvas-workspace'), box = (await stage.boundingBox())!;
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(from.x, from.y); await page.mouse.down();
  await page.mouse.move(from.x + 480, from.y + 120, { steps: 12 }); await page.mouse.up();
  const center = await page.getByTestId('design-canvas').evaluate((svg: SVGSVGElement, point) => {
    const p = new DOMPoint(point.x, point.y).matrixTransform(svg.getScreenCTM()!.inverse()); return { x: p.x, y: p.y };
  }, from);
  await stage.focus(); await page.keyboard.press('t');
  await expect(page.getByTestId('design-canvas').locator('[data-kind="text"]')).toHaveCount(1);
  const doc = await project(page), title = doc.pages[0].elements[0];
  expect(title.x + title.width / 2).toBeCloseTo(center.x, 0);
  expect(title.y + title.height / 2).toBeCloseTo(center.y, 0);
  const anchor = await worldPoint(page, center.x, center.y);
  const initialZoom = Number(await page.getByLabel('Zoom', { exact: true }).inputValue());
  await page.mouse.move(anchor.x, anchor.y); await page.keyboard.down('Control'); await page.mouse.wheel(0, -180); await page.keyboard.up('Control');
  await expect.poll(async () => Number(await page.getByLabel('Zoom', { exact: true }).inputValue())).toBeGreaterThan(initialZoom);
  const zoomed = await worldPoint(page, center.x, center.y);
  expect(Math.abs(zoomed.x - anchor.x)).toBeLessThan(2);
  expect(Math.abs(zoomed.y - anchor.y)).toBeLessThan(2);
  const after = await project(page);
  expect(after.pages[0].elements).toEqual(doc.pages[0].elements);
});
