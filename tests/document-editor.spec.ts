import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { unzipSync } from 'fflate';

test('entrelinhas muda parágrafos selecionados e permanece no Word e após reabrir', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar um design', exact: true }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Criar documento', exact: true }).click();
  const content = page.getByLabel('Conteúdo da página 1');
  await content.fill('Primeiro parágrafo');
  await content.press('End');
  await content.press('Enter');
  await content.pressSequentially('Segundo parágrafo');
  await content.press('Enter');
  await content.pressSequentially('Terceiro parágrafo');
  await expect(content.locator('p')).toHaveCount(3);
  await expect(content.locator('p').last()).toHaveText('Terceiro parágrafo');
  await content.locator('p').first().click();
  const spacing = page.getByLabel('Espaçamento entre linhas', { exact: true });
  await spacing.selectOption('2');
  await expect(content.locator('p').nth(0)).toHaveCSS('line-height', '32px');
  await expect(content.locator('p').nth(1)).not.toHaveAttribute('style', /line-height: 2/);
  await content.press('Control+A');
  await spacing.selectOption('1.5');
  for (const paragraph of await content.locator('p').all()) await expect(paragraph).toHaveCSS('line-height', '24px');
  await page.getByRole('button', { name: 'Exportar documento' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Word \(\.docx\)/ }).click(),
  ]);
  const path = await download.path();
  const xml = new TextDecoder().decode(unzipSync(await readFile(path!))['word/document.xml']);
  expect(xml.match(/w:line="360"/g)).toHaveLength(3);
  await page.getByLabel('Conteúdo da página 1').click();
  await Promise.all([
    page.waitForResponse(response => /\/api\/designs\/[^/]+$/.test(response.url()) && response.request().method() === 'PUT' && response.ok()),
    page.keyboard.press('Control+s'),
  ]);
  await page.reload();
  await expect(page.getByLabel('Conteúdo da página 1').locator('p').first()).toHaveAttribute('style', /line-height: 1.5/);
});

test('Nova página cria uma segunda folha editável no documento', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar um design', exact: true }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Criar documento', exact: true }).click();

  await expect(page.locator('.document-page')).toHaveCount(1);
  await page.getByRole('button', { name: 'Usar modelo Proposta comercial' }).click();
  await expect(page.locator('.document-pages')).toContainText('Proposta de projeto');
  await page.getByRole('button', { name: 'Nova página' }).click();

  await expect(page.locator('.document-page')).toHaveCount(2);
  await expect(page.locator('.document-statusbar')).toContainText('2 páginas');
  await expect(page.getByLabel('Conteúdo da página 2')).toBeVisible();
  await page.getByLabel('Conteúdo da página 2').fill('Conteúdo da segunda folha');
  await expect(page.locator('.document-pages .document-page').nth(1)).toContainText('Conteúdo da segunda folha');

  const scrollArea = page.locator('.document-scroll-area');
  const scrollMetrics = await scrollArea.evaluate((element) => ({
    height: element.clientHeight,
    scrollHeight: element.scrollHeight,
  }));
  expect(scrollMetrics.scrollHeight).toBeGreaterThan(scrollMetrics.height);
  await scrollArea.evaluate((element) => { element.scrollTop = 0; });
  await scrollArea.hover();
  await page.mouse.wheel(0, 900);
  await expect.poll(() => scrollArea.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await scrollArea.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await expect(page.locator('.document-page').nth(1)).toBeInViewport();

  await page.getByRole('button', { name: 'Exportar documento' }).click();
  const exportDialog = page.getByRole('dialog', { name: 'Exportar documento' });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    exportDialog.getByRole('button', { name: /PDF/ }).click(),
  ]);
  const filePath = await download.path();
  expect(filePath).not.toBeNull();
  const pdf = (await readFile(filePath!)).toString('latin1');
  expect(pdf.startsWith('%PDF-')).toBe(true);
  expect([...pdf.matchAll(/\/Type\s*\/Page\b/g)]).toHaveLength(2);
  expect([...pdf.matchAll(/\/Subtype\s*\/Image\b/g)]).toHaveLength(2);
});

test('modelos preservam as cores das tabelas ao serem aplicados ao documento', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar um design', exact: true }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Criar documento', exact: true }).click();
  await page.getByRole('button', { name: 'Usar modelo Relatório executivo' }).click();

  const header = page.locator('.document-page th').first();
  await expect(header).toHaveCSS('background-color', 'rgb(49, 91, 83)');
  await expect(header).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(header).toHaveAttribute('style', /background-color:\s*rgb\(49,\s*91,\s*83\)/i);
});

test('os botões de formatação podem ser alternados para aplicar e remover estilos', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar um design', exact: true }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Criar documento', exact: true }).click();

  const content = page.getByLabel('Conteúdo da página 1');
  await content.fill('Texto para formatar');
  await content.press('Control+A');

  for (const [buttonName, markSelector] of [
    ['Negrito', 'strong'],
    ['Itálico', 'em'],
    ['Sublinhado', 'u'],
    ['Tachado', 's'],
    ['Realce', 'mark'],
  ]) {
    const button = page.getByRole('button', { name: buttonName, exact: true });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(button).toHaveClass(/active/);
    await expect(content.locator(markSelector)).toHaveCount(1);

    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await expect(button).not.toHaveClass(/active/);
    await expect(button).toHaveCSS('background-color', 'rgb(244, 245, 247)');
    await expect(content.locator(markSelector)).toHaveCount(0);
  }

  const center = page.getByRole('button', { name: 'Centralizar', exact: true });
  await center.click();
  await expect(center).toHaveAttribute('aria-pressed', 'true');
  await center.click();
  await expect(center).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('button', { name: 'Alinhar à esquerda', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('zoom do documento responde ao Ctrl+roda e se ajusta à largura no mobile', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar um design', exact: true }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Criar documento', exact: true }).click();

  const zoom = page.getByRole('slider', { name: 'Zoom do documento' });
  await expect(zoom).toHaveValue('100');
  const scrollArea = page.locator('.document-scroll-area');
  await scrollArea.evaluate((element) => element.dispatchEvent(new WheelEvent('wheel', { deltaY: -80, ctrlKey: true, bubbles: true, cancelable: true })));
  await expect(zoom).toHaveValue('105');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Ajustar zoom à largura' }).click();
  await expect(zoom).toHaveValue(/^(?:3[5-9]|4\d|50)$/);
  await expect(page.getByRole('button', { name: 'Aumentar zoom' })).toBeVisible();
  await scrollArea.evaluate((element) => {
    const touch = (identifier: number, clientX: number) => new Touch({ identifier, target: element, clientX, clientY: 180 });
    const first = [touch(1, 100), touch(2, 200)];
    const wider = [touch(1, 90), touch(2, 210)];
    element.dispatchEvent(new TouchEvent('touchstart', { touches: first, targetTouches: first, changedTouches: first, bubbles: true }));
    element.dispatchEvent(new TouchEvent('touchmove', { touches: wider, targetTouches: wider, changedTouches: wider, bubbles: true, cancelable: true }));
    element.dispatchEvent(new TouchEvent('touchend', { touches: [], targetTouches: [], changedTouches: wider, bubbles: true }));
  });
  await expect(zoom).toHaveValue('55');
});

test('cria e insere uma assinatura redimensionável no documento', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar um design', exact: true }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Criar documento', exact: true }).click();
  const pageContent = page.getByLabel('Conteúdo da página 1');
  await pageContent.fill('Texto acima da assinatura');
  await pageContent.press('End');

  await page.getByRole('button', { name: 'Inserir assinatura', exact: true }).click();
  const signatureDialog = page.getByRole('dialog', { name: 'Assinatura no documento' });
  await expect(signatureDialog.getByLabel('Nome completo da assinatura')).toBeVisible();
  const useSignature = signatureDialog.getByRole('button', { name: 'Usar assinatura', exact: true });
  await expect(useSignature).toBeEnabled();
  await useSignature.click();

  await expect(signatureDialog).toHaveCount(0);
  const signatureImage = page.locator('.document-image-node img[alt="Assinatura em texto"]');
  await expect(signatureImage).toBeVisible();
  await expect.poll(async () => (await signatureImage.boundingBox())?.width ?? 0).toBeGreaterThan(0);
  const rightInkPadding = await signatureImage.evaluate(async (image) => {
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    if (!context) return 0;
    context.drawImage(image, 0, 0);
    const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
    let rightmostInk = -1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 16) rightmostInk = Math.max(rightmostInk, x);
    }
    return width - 1 - rightmostInk;
  });
  expect(rightInkPadding).toBeGreaterThan(8);
  await expect(page.getByLabel('Redimensionar imagem')).toBeVisible();
  const signatureNode = page.locator('.document-image-node');
  const openPositionMenu = page.getByRole('button', { name: 'Escolher posição da imagem' });
  await openPositionMenu.click();
  await page.getByRole('menuitemradio', { name: 'Canto superior direito' }).click();
  await expect(signatureNode).toHaveAttribute('data-document-align', 'top-right');
  await openPositionMenu.click();
  await page.getByRole('menuitemradio', { name: 'Centro da página' }).click();
  await expect(signatureNode).toHaveAttribute('data-document-align', 'middle');
  await expect(signatureNode).toHaveAttribute('data-axis-offset', /^[1-9]\d*,/);
  const beforeFree = await signatureImage.boundingBox();
  await openPositionMenu.click();
  await page.getByRole('menuitemradio', { name: 'Mover livremente' }).click();
  await expect(signatureNode).toHaveAttribute('data-document-align', 'free');
  await expect(signatureNode).toHaveAttribute('data-axis-offset', /^[1-9]\d*,/);
  const afterFree = await signatureImage.boundingBox();
  expect(beforeFree).not.toBeNull();
  expect(afterFree).not.toBeNull();
  expect(Math.abs(afterFree!.x - beforeFree!.x)).toBeLessThan(2);
  expect(Math.abs(afterFree!.y - beforeFree!.y)).toBeLessThan(2);
  const moveHandle = page.getByRole('button', { name: 'Mover imagem', exact: true });
  const moveHandleBox = await moveHandle.boundingBox();
  const contentBox = await pageContent.boundingBox();
  expect(moveHandleBox).not.toBeNull();
  expect(contentBox).not.toBeNull();
  const startX = moveHandleBox!.x + moveHandleBox!.width / 2;
  const startY = moveHandleBox!.y + moveHandleBox!.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 60, startY, { steps: 8 });
  await page.mouse.up();
  await expect(signatureNode).toHaveAttribute('data-document-align', 'free');
  await expect(signatureNode).toHaveAttribute('data-axis-offset', /^[1-9]\d*,/);
  await page.getByRole('button', { name: 'Exportar documento' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Word \(\.docx\)/ }).click(),
  ]);
  const path = await download.path();
  expect(path).not.toBeNull();
  const wordXml = new TextDecoder().decode(unzipSync(await readFile(path!))['word/document.xml']);
  expect(wordXml).toContain('<w:jc w:val="left"/>');
  expect(wordXml).toMatch(/<w:ind w:left="[1-9]\d*"\/>/);
});
