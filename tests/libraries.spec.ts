import { readFile, mkdir } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import type { Page, Download, Locator } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import type { DesignDocument } from '../src/model';

async function create(page: Page, title: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar um design', exact: true }).click();
  const modal = page.getByRole('dialog');
  await modal.getByRole('button', { name: /Usar tamanho personalizado/ }).click();
  await modal.getByRole('textbox', { name: 'Nome do design' }).fill(title);
  await modal.getByRole('spinbutton', { name: 'Largura do design' }).fill('640');
  await modal.getByRole('spinbutton', { name: 'Altura do design' }).fill('640');
  await modal.getByRole('button', { name: 'Criar design', exact: true }).click();
  await expect(page.getByTestId('design-canvas')).toBeVisible();
}
async function titleText(page: Page) {
  await page.getByRole('button', { name: 'Texto', exact: true }).click();
  await page.getByRole('button', { name: 'Adicione um título', exact: true }).click();
}
async function exported(page: Page, format = 'axis') {
  await page.getByRole('button', { name: 'Exportar', exact: true }).click();
  const modal = page.getByRole('dialog');
  await modal.getByLabel('Formato do arquivo').selectOption(format);
  const download = page.waitForEvent('download');
  await modal.getByRole('button', { name: 'Baixar arquivo', exact: true }).click();
  const file = await download;
  expect(await file.failure()).toBeNull();
  return file;
}
async function bytes(file: Download) {
  return readFile((await file.path())!);
}
async function document(page: Page): Promise<DesignDocument> {
  return JSON.parse((await bytes(await exported(page))).toString('utf8'));
}

async function useEditablePdf(dialog: Locator) {
  await dialog.getByRole('checkbox', { name: /Importar como imagem, preservando a aparência original da página/ }).uncheck();
}

function paragraphPdf(lines: string[], pageCount = 1) {
  const content = [
    'BT',
    '/F1 14 Tf',
    ...lines.flatMap((line, index) => [`1 0 0 1 50 ${750 - index * 18} Tm`, `(${line}) Tj`]),
    'ET',
  ].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${Array.from({ length: pageCount }, (_, i) => `${i ? i + 5 : 3} 0 R`).join(' ')}] /Count ${pageCount} >>`,
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`,
  ];
  for (let i = 1; i < pageCount; i++) objects.push(objects[2]);
  return pdfBytes(objects);
}

function pdfBytes(objects: string[]) {
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, 'latin1');
}

function mixedLayoutPdf() {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  const refs: number[] = [];
  for (const [index, color] of ['1 0 0', '0 1 0', '0 0 1'].entries()) {
    const pageId = objects.length + 1;
    refs.push(pageId);
    const crop = index === 2 ? '80 100 320 460' : '40 60 360 500';
    const content = `q ${color} rg 20 30 400 600 re f Q\nBT /F1 16 Tf 1 0 0 1 120 200 Tm (Pagina ${index + 1}) Tj ET`;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [20 30 420 630] /CropBox [${crop}] /Rotate ${index === 1 ? 90 : 0} /UserUnit ${index === 2 ? 2 : 1} /Resources << /Font << /F1 3 0 R >> >> /Contents ${pageId + 1} 0 R >>`);
    objects.push(`<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`);
  }
  objects[1] = `<< /Type /Pages /Kids [${refs.map((ref) => `${ref} 0 R`).join(' ')}] /Count 3 >>`;
  return pdfBytes(objects);
}

test('PDF import converts text by default and offers appearance preservation', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar documento', exact: true }).click();
  let dialog = page.getByRole('dialog');
  await dialog.locator('input[type="file"]').setInputFiles('tests/fixtures/pdf-editable.pdf');
  const preserveAppearance = dialog.getByRole('checkbox', {
    name: /Importar como imagem, preservando a aparência original da página/,
  });
  await expect(preserveAppearance).not.toBeChecked();
  await dialog.getByRole('button', { name: 'Preparar importação', exact: true }).click();
  await expect(dialog).toContainText(/\d+ textos editáveis/);
  await dialog.getByRole('button', { name: 'Abrir no editor', exact: true }).click();
  let canvas = page.getByTestId('design-canvas');
  await expect(canvas.locator('[data-kind="image"]')).toHaveCount(2);
  await expect(canvas.locator('[data-kind="text"]')).not.toHaveCount(0);

  const importedText = canvas.locator('text');
  await expect(importedText.first()).toContainText('Editable PDF title');
  const layout = await importedText.evaluateAll((nodes) =>
    nodes.map((node) => ({
      text: node.textContent,
      textLength: node.getAttribute('textLength'),
      lengthAdjust: node.querySelector('tspan')?.getAttribute('lengthAdjust'),
    })),
  );
  expect(layout.length).toBeGreaterThan(1);
  expect(layout.every((item) => item.textLength === null && item.lengthAdjust === null)).toBe(true);
  expect(layout.some((item) => item.text?.includes('Native paragraph with accents'))).toBe(true);

  await canvas.locator('[data-kind="text"]').first().dblclick();
  const textEditor = page.getByRole('textbox', { name: 'Editar texto no design' });
  await textEditor.fill('Lista de atividades revisada');
  await textEditor.press('Control+Enter');
  await expect.poll(async () => (await canvas.locator('[data-kind="text"]').first().locator('tspan').allTextContents())
    .join(' ').replace(/\s+/g, ' ').trim()).toBe('Lista de atividades revisada');

  await page.getByRole('button', { name: 'Voltar ao início', exact: true }).click();
  await page.getByRole('button', { name: 'Importar documento', exact: true }).click();
  dialog = page.getByRole('dialog');
  await dialog.locator('input[type="file"]').setInputFiles('tests/fixtures/pdf-editable.pdf');
  await dialog
    .getByRole('checkbox', {
      name: /Importar como imagem, preservando a aparência original da página/,
    })
    .check();
  await dialog.getByRole('button', { name: 'Preparar importação', exact: true }).click();
  await expect(dialog).toContainText('0 textos editáveis');
  await dialog.getByRole('button', { name: 'Abrir no editor', exact: true }).click();
  canvas = page.getByTestId('design-canvas');
  await expect(canvas.locator('[data-kind="image"]')).toHaveCount(1);
  await expect(canvas.locator('[data-kind="text"]')).toHaveCount(0);
});

test('PDF pages keep distinct content, CropBox, rotation and proportions', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar documento', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[type="file"]').setInputFiles({ name: 'mixed-layout.pdf', mimeType: 'application/pdf', buffer: mixedLayoutPdf() });
  await dialog.getByRole('checkbox', { name: /Importar como imagem, preservando a aparência original da página/ }).check();
  await dialog.getByRole('button', { name: 'Preparar importação', exact: true }).click();
  await expect(dialog).toContainText('3 páginas');
  await dialog.getByRole('button', { name: 'Abrir no editor', exact: true }).click();
  const sources: string[] = [];
  for (const [index, ratio] of [320 / 440, 440 / 320, 240 / 360].entries()) {
    await page.getByRole('button', { name: `Ir para página ${index + 1}`, exact: true }).click();
    const canvas = page.getByTestId('design-canvas');
    await expect(canvas.locator('[data-kind="text"]')).toHaveCount(0);
    const image = canvas.locator('image');
    await expect(image).toHaveCount(1);
    const source = (await image.getAttribute('href'))!;
    sources.push(source);
    const pixels = await page.evaluate(async (src) => {
      const value = new Image();
      value.src = src;
      await value.decode();
      const surface = document.createElement('canvas');
      surface.width = value.naturalWidth;
      surface.height = value.naturalHeight;
      const context = surface.getContext('2d')!;
      context.drawImage(value, 0, 0);
      const center = [...context.getImageData(10, 10, 1, 1).data].slice(0, 3);
      const { data } = context.getImageData(0, 0, surface.width, surface.height);
      let ink = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] < 40 && data[i + 1] < 40 && data[i + 2] < 40) ink++;
      }
      return { ratio: surface.width / surface.height, color: center, ink };
    }, source);
    expect(pixels.color).toEqual([0, 1, 2].map((channel) => channel === index ? 255 : 0));
    expect(pixels.ratio).toBeCloseTo(ratio, 2);
    expect(pixels.ink).toBeGreaterThan(50);
  }
  expect(new Set(sources).size).toBe(3);
});

test('editable PDF text follows each page CropBox, rotation and UserUnit', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar documento', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[type="file"]').setInputFiles({ name: 'editable-layout.pdf', mimeType: 'application/pdf', buffer: mixedLayoutPdf() });
  await useEditablePdf(dialog);
  await dialog.getByRole('button', { name: 'Preparar importação', exact: true }).click();
  await expect(dialog).toContainText('3 páginas');
  await dialog.getByRole('button', { name: 'Abrir no editor', exact: true }).click();
  const imported = await document(page);
  const expectedBaselines = [[80, 300], [140, 80], [80, 520]];
  const sizes = [[320, 440], [440, 320], [480, 720]];
  for (const [index, importedPage] of imported.pages.entries()) {
    const text = importedPage.elements.find((element) => element.kind === 'text')!;
    expect(text.text).toBe(`Pagina ${index + 1}`);
    expect(text.rotation).toBe(index === 1 ? 90 : 0);
    const angle = text.rotation * Math.PI / 180;
    const localY = (text.fontSize ?? 0) * 0.86 - text.height / 2;
    const baselineX = text.x + text.width / 2 - Math.cos(angle) * text.width / 2 - Math.sin(angle) * localY;
    const baselineY = text.y + text.height / 2 - Math.sin(angle) * text.width / 2 + Math.cos(angle) * localY;
    const expectedWidth = Math.ceil(sizes[index][0] * 4 / 3);
    const expectedHeight = Math.ceil(sizes[index][1] * 4 / 3);
    expect(baselineX).toBeCloseTo(expectedBaselines[index][0] * 4 / 3 + (imported.width - expectedWidth) / 2, 1);
    expect(baselineY).toBeCloseTo(expectedBaselines[index][1] * 4 / 3 + (imported.height - expectedHeight) / 2, 1);
    expect(text.fontSize).toBeCloseTo(16 * 4 / 3 * (index === 2 ? 2 : 1));
  }
});

test('PDF import works without native Uint8Array.toHex in the browser and worker', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Uint8Array.prototype, 'toHex', { value: undefined, configurable: true, writable: true });
  });
  let workerRequests = 0;
  await page.route('**/assets/pdf.worker*.mjs*', async (route) => {
    workerRequests++;
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: `Object.defineProperty(Uint8Array.prototype, 'toHex', { value: undefined, configurable: true, writable: true });\n${await response.text()}`,
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar documento', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[type="file"]').setInputFiles('tests/fixtures/pdf-editable.pdf');
  await useEditablePdf(dialog);
  await dialog.getByRole('button', { name: 'Preparar importação', exact: true }).click();
  await expect(dialog).toContainText('Arquivo preparado para edição');
  expect(workerRequests).toBeGreaterThan(0);
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Abrir no editor', exact: true }).click();
  await expect(page.getByTestId('design-canvas').locator('[data-kind="text"]')).not.toHaveCount(0);
});

test('PDF import recovers from an incompatible cached reader without reloading the editor', async ({ page }) => {
  const { version } = JSON.parse(await readFile('node_modules/pdfjs-dist/package.json', 'utf8'));
  let requests = 0;
  await page.route('**/assets/pdf.worker*.mjs*', async (route) => {
    requests++;
    if (requests !== 1) return route.continue();
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replaceAll(version, '0.0.0') });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar documento', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[type="file"]').setInputFiles('tests/fixtures/pdf-editable.pdf');
  await useEditablePdf(dialog);
  await dialog.getByRole('button', { name: 'Preparar importação', exact: true }).click();
  await expect(dialog).toContainText('Arquivo preparado para edição');
  expect(requests).toBe(2);
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Abrir no editor', exact: true }).click();
  await expect(page.getByTestId('design-canvas').locator('[data-kind="text"]')).not.toHaveCount(0);
});

test('PDF import distinguishes invalid files from required and incorrect passwords', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar documento', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const file = dialog.locator('input[type="file"]');
  const prepare = dialog.getByRole('button', { name: 'Preparar importação', exact: true });
  await file.setInputFiles('tests/fixtures/pdf-invalid.pdf');
  await prepare.click();
  await expect(dialog.getByRole('alert')).toContainText('A estrutura deste PDF não pôde ser lida');
  await expect(dialog.getByRole('alert')).not.toContainText('senha');

  await file.setInputFiles('tests/fixtures/pdf-encrypted.pdf');
  await prepare.click();
  await expect(dialog.getByRole('alert')).toContainText('Este PDF exige uma senha');
  const password = dialog.getByLabel('Senha do PDF, se houver');
  await password.fill('incorrect-password');
  await prepare.click();
  await expect(dialog.getByRole('alert')).toContainText('A senha informada não abriu este PDF');

  await file.setInputFiles('tests/fixtures/pdf-editable.pdf');
  await expect(password).toHaveValue('');
  await prepare.click();
  await expect(dialog).toContainText('Arquivo preparado para edição');
});

test('PDF lines in one paragraph become a single multiline editable text box', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar documento', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[type="file"]').setInputFiles({
    name: 'paragraph.pdf',
    mimeType: 'application/pdf',
    buffer: paragraphPdf(['A primeira linha continua', 'na segunda linha do paragrafo.']),
  });
  await useEditablePdf(dialog);
  await dialog.getByRole('button', { name: 'Preparar importação', exact: true }).click();
  await expect(dialog).toContainText('1 textos editáveis');
  await dialog.getByRole('button', { name: 'Abrir no editor', exact: true }).click();
  const canvas = page.getByTestId('design-canvas');
  await expect(canvas.locator('[data-kind="text"]')).toHaveCount(1);
  await expect(canvas.locator('[data-kind="text"] tspan')).toHaveCount(2);
  await expect(canvas.locator('[data-kind="text"]')).toContainText('A primeira linha continua');
  await expect(canvas.locator('[data-kind="text"]')).toContainText('na segunda linha do paragrafo.');
});

test('multipage PDF shows progress and imports every page with editable text', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar documento', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[type="file"]').setInputFiles({
    name: 'twelve-pages.pdf', mimeType: 'application/pdf',
    buffer: paragraphPdf(Array.from({ length: 30 }, (_, i) => `Linha ${i + 1} com conteudo editavel.`), 12),
  });
  await useEditablePdf(dialog);
  await dialog.getByRole('button', { name: 'Preparar importação', exact: true }).click();
  await expect(dialog.getByRole('progressbar', { name: 'Progresso da importação' })).toBeVisible();
  await expect(dialog).toContainText('Arquivo preparado para edição');
  await expect(dialog).toContainText('12 páginas');
  await dialog.getByRole('button', { name: 'Abrir no editor', exact: true }).click();
  const imported = await document(page);
  expect(imported.pages).toHaveLength(12);
  for (const importedPage of imported.pages) {
    expect(importedPage.elements.some((element) => element.kind === 'text' && element.text?.includes('Linha 30'))).toBe(true);
    expect(importedPage.elements.filter((element) => element.kind === 'image')).toHaveLength(1);
  }
});

test('PDF import can be cancelled while loading and a new import still succeeds', async ({ page }) => {
  await page.route('**/assets/pdf.worker*.mjs*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar documento', exact: true }).click();
  let dialog = page.getByRole('dialog');
  await dialog.locator('input[type="file"]').setInputFiles('tests/fixtures/pdf-editable.pdf');
  await dialog.getByRole('button', { name: 'Preparar importação', exact: true }).click();
  await expect(dialog.getByRole('progressbar', { name: 'Progresso da importação' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Importar documento', exact: true }).click();
  dialog = page.getByRole('dialog');
  await dialog.locator('input[type="file"]').setInputFiles('tests/fixtures/pdf-editable.pdf');
  await dialog.getByRole('button', { name: 'Preparar importação', exact: true }).click();
  await expect(dialog).toContainText('Arquivo preparado para edição');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
});

test('PDF embedded images become separate movable and replaceable objects', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar documento', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[type="file"]').setInputFiles('tests/fixtures/pdf-scanned.pdf');
  await useEditablePdf(dialog);
  await dialog.getByRole('button', { name: 'Preparar importação', exact: true }).click();
  await expect(dialog).toContainText('2 imagens');
  await expect(dialog).toContainText('não foi encontrado texto selecionável');
  await dialog.getByRole('button', { name: 'Abrir no editor', exact: true }).click();

  const canvas = page.getByTestId('design-canvas');
  const image = canvas.locator('[data-kind="image"][data-locked="false"]');
  await expect(canvas.locator('[data-kind="image"]')).toHaveCount(2);
  await expect(image).toHaveCount(1);
  const canvasBounds = (await canvas.boundingBox())!;
  const extractedBounds = (await image.locator('image').boundingBox())!;
  expect(Math.abs(extractedBounds.x - canvasBounds.x)).toBeLessThan(2);
  expect(Math.abs(extractedBounds.y - canvasBounds.y)).toBeLessThan(2);
  expect(Math.abs(extractedBounds.width - canvasBounds.width)).toBeLessThan(2);
  expect(Math.abs(extractedBounds.height - canvasBounds.height)).toBeLessThan(2);
  const imageShape = image.locator('image');
  const originalSource = await imageShape.getAttribute('href');
  await image.click();
  const originalTransform = await image.locator('g[transform]').first().getAttribute('transform');
  await page.keyboard.press('ArrowRight');
  await expect(image.locator('g[transform]').first()).not.toHaveAttribute(
    'transform',
    originalTransform!,
  );
  const clipboardImage = await page.evaluate(() => {
    const source = document.createElement('canvas');
    source.width = 24;
    source.height = 24;
    const context = source.getContext('2d')!;
    context.fillStyle = '#3b8f62';
    context.fillRect(0, 0, 24, 24);
    return source.toDataURL('image/png').split(',')[1];
  });
  await page.getByRole('button', { name: 'Substituir imagem' }).click();
  await page.evaluate((base64) => {
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], 'imagem-colada.png', { type: 'image/png' }));
    document
      .querySelector('[data-testid="design-canvas"]')!
      .dispatchEvent(new ClipboardEvent('paste', { bubbles: true, clipboardData: transfer }));
  }, clipboardImage);
  await expect.poll(() => imageShape.getAttribute('href')).not.toBe(originalSource);
  await expect.poll(() => imageShape.getAttribute('href')).toContain('data:image/png;base64,');

  await page.getByRole('button', { name: 'Substituir imagem' }).click();
  const replacementDialog = page.getByRole('dialog');
  await replacementDialog.getByRole('tab', { name: 'Fotos' }).click();
  await replacementDialog.getByRole('button', { name: 'Usar foto Casa com luz natural' }).click();
  await expect(imageShape).toHaveAttribute('href', '/photos/interior.jpg');

  await page.getByRole('button', { name: 'Substituir imagem' }).click();
  await page.getByRole('dialog').getByRole('tab', { name: 'Do computador' }).click();
  const replacement = await page.evaluate(() => {
    const source = document.createElement('canvas');
    source.width = 24;
    source.height = 24;
    const context = source.getContext('2d')!;
    context.fillStyle = '#e64462';
    context.fillRect(0, 0, 24, 24);
    return source.toDataURL('image/png').split(',')[1];
  });
  await page.getByLabel('Arquivo de imagem para substituir').setInputFiles({
    name: 'nova-foto.png',
    mimeType: 'image/png',
    buffer: Buffer.from(replacement, 'base64'),
  });
  await expect(page.getByText('Imagem enviada e substituída.', { exact: true })).toBeVisible();
  await expect(imageShape).toHaveAttribute('href', /^data:image\/png;base64,/);

  await page.getByRole('button', { name: 'Substituir imagem' }).click();
  const uploadsDialog = page.getByRole('dialog');
  await uploadsDialog.getByRole('tab', { name: 'Uploads' }).click();
  await uploadsDialog.getByRole('button', { name: 'Usar upload nova-foto.png' }).click();
  await expect(uploadsDialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Ajustar', exact: true }).click();
  const radius = page.getByLabel('Arredondamento dos cantos');
  await radius.focus();
  await radius.press('End');
  await expect(radius).toHaveValue('100');
  await expect(image.locator('clipPath rect')).toHaveAttribute('rx', /[1-9]/);
});

test('full font catalog searches and favorites, applies local font offline and embeds actual font bytes', async ({
  page,
}) => {
  await page.route('https://api.fontsource.org/**', (route) => route.abort());
  await page.route('https://cdn.jsdelivr.net/**', (route) => route.abort());
  await create(page, 'Fontes que acompanham a ideia');
  await titleText(page);
  await page.getByRole('button', { name: 'Fonte', exact: true }).click();
  const modal = page.getByRole('dialog');
  await expect(modal).toContainText('2.095 famílias');
  await expect(modal.getByLabel('Buscar fontes')).toBeFocused();
  await modal.getByLabel('Buscar fontes').fill('Montserrat');
  await modal.getByRole('button', { name: 'Favoritar fonte Montserrat', exact: true }).click();
  await modal.getByRole('button', { name: 'Favoritas', exact: true }).click();
  await expect(
    modal.getByRole('button', { name: 'Usar fonte Montserrat', exact: true }),
  ).toBeVisible();
  await mkdir('docs/screenshots', { recursive: true });
  await page.screenshot({ path: 'docs/screenshots/font-library.png' });
  await modal.getByRole('button', { name: 'Usar fonte Montserrat', exact: true }).click();
  await expect(modal).toBeHidden();
  await expect(page.getByTestId('design-canvas').locator('text')).toHaveAttribute(
    'font-family',
    'Montserrat',
  );
  const doc = await document(page);
  const face = doc.fonts?.find((f) => f.family === 'Montserrat' && f.weight === '700');
  expect(face?.data).toMatch(/^data:font\/woff2;base64,/);
  const binary = Buffer.from(face!.data.split(',')[1], 'base64');
  expect(binary.subarray(0, 4).toString()).toBe('wOF2');
  const svg = (await bytes(await exported(page, 'svg'))).toString('utf8');
  expect(svg).toContain('font-family="Montserrat"');
  expect(svg).toContain(face!.data);
});

test('downloads an uncached catalog font and transports it into a fresh offline browser context', async ({
  page,
  browser,
}) => {
  const fixture = await readFile('tests/fixtures/abeezee.woff2');
  const metadata = JSON.parse(await readFile('tests/fixtures/abeezee.json', 'utf8'));
  let apiRequests = 0,
    cdnRequests = 0;
  await page.route('https://api.fontsource.org/v1/fonts/abeezee', (route) => {
    apiRequests++;
    return route.fulfill({
      json: { npmVersion: metadata.npmVersion },
      headers: { 'access-control-allow-origin': '*' },
    });
  });
  await page.route(
    'https://cdn.jsdelivr.net/fontsource/fonts/abeezee@*/latin-400-normal.woff2',
    (route) => {
      cdnRequests++;
      return route.fulfill({
        body: fixture,
        contentType: 'font/woff2',
        headers: { 'access-control-allow-origin': '*' },
      });
    },
  );
  await create(page, 'Uma fonte para levar');
  await titleText(page);
  await page.getByRole('button', { name: 'Fonte', exact: true }).click();
  await page.getByLabel('Buscar fontes').fill('ABeeZee');
  await page.getByRole('button', { name: 'Usar fonte ABeeZee', exact: true }).click();
  const doc = await document(page);
  const face = doc.fonts?.find((f) => f.family === 'ABeeZee');
  expect(Buffer.from(face!.data.split(',')[1], 'base64')).toEqual(fixture);
  expect(apiRequests).toBeGreaterThan(0);
  expect(cdnRequests).toBeGreaterThan(0);
  const fresh = await browser.newContext();
  const other = await fresh.newPage();
  await other.route('https://**/*', (route) => route.abort());
  try {
    await other.goto('http://127.0.0.1:4173/');
    await other.locator('input[type=file][accept=".axis,.json"]').setInputFiles({
      name: 'levada.axis',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(doc)),
    });
    await expect(other.getByTestId('design-canvas').locator('text')).toHaveAttribute(
      'font-family',
      'ABeeZee',
    );
    await expect
      .poll(() =>
        other.evaluate(() =>
          Array.from(window.document.fonts).some(
            (f) => f.family === 'ABeeZee' && f.status === 'loaded',
          ),
        ),
      )
      .toBe(true);
    const copy = await document(other);
    expect(copy.fonts?.find((f) => f.family === 'ABeeZee')?.data).toBe(face!.data);
  } finally {
    await fresh.close();
  }
});

test('an embedded regular font can still export a bold edit when other variants are offline', async ({
  page,
}) => {
  const manifest = JSON.parse(await readFile('public/fonts/manifest.json', 'utf8'));
  const record = manifest.find(
    (f: { family: string; weight: number; style: string }) =>
      f.family === 'Montserrat' && f.weight === 400 && f.style === 'normal',
  );
  const font = await readFile(`public${record.url}`);
  const doc: DesignDocument = {
    id: randomUUID(),
    version: 1,
    title: 'Continua offline',
    width: 640,
    height: 640,
    createdAt: 0,
    updatedAt: 0,
    favorite: false,
    pages: [{ id: randomUUID(), name: 'Página', background: '#ffffff', elements: [] }],
  };
  doc.fonts = [
    {
      family: 'Montserrat',
      weight: '400',
      style: 'normal',
      data: `data:font/woff2;base64,${font.toString('base64')}`,
    },
  ];
  doc.pages[0].elements = [
    {
      id: randomUUID(),
      kind: 'text',
      name: 'Texto',
      x: 100,
      y: 100,
      rotation: 0,
      fill: '#191c2e',
      opacity: 1,
      locked: false,
      hidden: false,
      text: 'Uma ideia persistente',
      fontFamily: 'Montserrat',
      fontWeight: 400,
      fontSize: 40,
      width: 440,
      height: 100,
    },
  ];
  await page.route('https://**/*', (route) => route.abort());
  await page.route('**/fonts/*700*.woff2', (route) => route.abort());
  await page.goto('/');
  await page.locator('input[type=file][accept=".axis,.json"]').setInputFiles({
    name: 'offline.axis',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(doc)),
  });
  const text = page.getByTestId('design-canvas').locator('[data-kind=text]');
  await text.click();
  await page.getByRole('button', { name: 'Negrito', exact: true }).click();
  const svg = (await bytes(await exported(page, 'svg'))).toString('utf8');
  expect(svg).toContain('font-weight="700"');
  expect(svg).toContain(doc.fonts[0].data);
});

test('custom font upload validates the binary and remains editable after project import', async ({
  page,
}) => {
  await create(page, 'Tipografia própria');
  await titleText(page);
  await page.getByRole('button', { name: 'Fonte', exact: true }).click();
  const modal = page.getByRole('dialog');
  const input = modal.locator('input[type=file]');
  await input.setInputFiles({
    name: 'Invalida.woff2',
    mimeType: 'font/woff2',
    buffer: Buffer.from('not-a-font'),
  });
  await expect(modal.getByRole('alert')).toContainText('não contém uma fonte válida');
  await input.setInputFiles({
    name: 'Minha Fonte.woff2',
    mimeType: 'font/woff2',
    buffer: await readFile('tests/fixtures/abeezee.woff2'),
  });
  await expect(modal).toBeHidden();
  const doc = await document(page);
  expect(doc.pages[0].elements[0].fontFamily).toBe('Minha Fonte');
  expect(doc.fonts?.some((f) => f.family === 'Minha Fonte')).toBe(true);
});

test('complete local element catalog searches in Portuguese, favorites, recolors and round-trips SVG vectors', async ({
  page,
}) => {
  await create(page, 'Um elemento para cada ideia');
  await page.getByRole('button', { name: 'Elementos', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Elementos', exact: true });
  await expect(panel).toContainText('1.594 elementos vetoriais');
  await panel.getByRole('button', { name: 'Ícones', exact: true }).click();
  await panel.getByLabel('Buscar elementos').fill('coração');
  const heart = panel.getByTestId('asset-icon:lucide-heart');
  await expect(heart).toBeVisible();
  const favorite = heart.locator('..').getByRole('button', { name: /Favoritar elemento/ });
  await favorite.click();
  await panel.getByRole('button', { name: 'Favoritos', exact: true }).click();
  await expect(heart).toBeVisible();
  await heart.click();
  await expect(page.getByTestId('design-canvas').locator('[data-kind=vector]')).toHaveCount(1);
  await page.getByLabel('Cor do elemento', { exact: true }).fill('#e25570');
  const doc = await document(page);
  const vector = doc.pages[0].elements[0];
  expect(vector.kind).toBe('vector');
  expect(vector.vectorPaths?.length).toBeGreaterThan(0);
  expect(vector.fill).toBe('#e25570');
  const svg = (await bytes(await exported(page, 'svg'))).toString('utf8');
  expect(svg).toContain(vector.vectorPaths![0].attrs.d);
  expect(svg).toContain('#e25570');
  await page.getByRole('button', { name: 'Voltar ao início', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible();
  await page.locator('input[type=file][accept=".axis,.json"]').setInputFiles({
    name: 'vetor.axis',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(doc)),
  });
  const imported = await document(page);
  expect(imported.pages[0].elements[0].vectorPaths).toEqual(vector.vectorPaths);
  await page.getByRole('button', { name: 'Elementos', exact: true }).click();
  await page.screenshot({ path: 'docs/screenshots/elements-library.png' });
});

for (const viewport of [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1366, height: 768 },
  { width: 1440, height: 1000 },
  { width: 1920, height: 1080 },
])
  test(`home layout and touch navigation at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'O que vamos criar hoje?' })).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => window.document.documentElement.scrollWidth <= window.innerWidth),
      )
      .toBe(true);
    const nav = page.getByRole('navigation', { name: 'Navegação principal' });
    const buttons = nav.getByRole('button');
    await expect(buttons).toHaveCount(5);
    for (const button of await buttons.all()) {
      const box = await button.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
    if (viewport.width <= 760) {
      const box = await nav.boundingBox();
      expect(box!.y).toBeGreaterThan(viewport.height - 100);
      await nav.getByRole('button', { name: 'Modelos', exact: true }).click();
      await expect(
        page.getByRole('heading', { name: 'Encontre seu próximo começo' }),
      ).toBeVisible();
      await nav.getByRole('button', { name: 'Início', exact: true }).click();
    }
    await page.getByRole('textbox', { name: 'Buscar no meu espaço', exact: true }).fill('essencia');
    await expect(
      page.getByRole('button', { name: 'Abrir Menos ruído. Mais essência.', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Limpar pesquisa do espaço' }).click();
    await mkdir('docs/screenshots', { recursive: true });
    await page.screenshot({ path: `docs/screenshots/home-${viewport.width}.png`, fullPage: true });
    await page.getByRole('button', { name: 'Criar um design', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });
