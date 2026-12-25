import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { DesignDocument } from '../src/model';
import type { ProjectSummary } from '../src/projects';

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jbe8AAAAASUVORK5CYII=';

async function galleryFixture(page: Page) {
  const docs: DesignDocument[] = [];
  for (const [width, height] of [[1080, 1080], [1080, 1920], [1920, 1080]]) {
    const id = randomUUID(), now = Date.now();
    const doc: DesignDocument = { id, version: 1, title: `Galeria ${width}x${height} ${id.slice(0, 6)}`,
      width, height, createdAt: now, updatedAt: now, favorite: false,
      pages: [{ id: randomUUID(), name: 'Página 1', background: '#dbe8ff', elements: [] }] };
    expect((await page.request.put(`/api/designs/${id}`, { data: { document: doc } })).ok()).toBe(true);
    docs.push(doc);
  }
  await page.route('**/api/projects', async route => {
    const response = await route.fetch();
    const data = await response.json() as { projects: ProjectSummary[] };
    await route.fulfill({ response, json: { projects: data.projects.filter(project => docs.some(doc => doc.id === project.id)) } });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Meus projetos', exact: true }).click();
  await expect(page.locator('.project-card')).toHaveCount(3);
  return docs;
}

test('gallery uses equal card frames for portrait, square and landscape designs', async ({ page }) => {
  const docs = await galleryFixture(page);
  const boxes = await page.locator('.project-card .project-preview').evaluateAll(nodes => nodes.map(node => {
    const box = node.getBoundingClientRect(); return { width: box.width, height: box.height };
  }));
  for (const box of boxes) {
    expect(box.width).toBeCloseTo(boxes[0].width, 1);
    expect(box.height).toBeCloseTo(boxes[0].height, 1);
    expect(box.width / box.height).toBeCloseTo(1.6, 1);
  }
  for (const doc of docs) {
    const saved = (await (await page.request.get(`/api/designs/${doc.id}`)).json()).document;
    expect([saved.width, saved.height]).toEqual([doc.width, doc.height]);
  }
  await page.getByRole('button', { name: 'Modelos', exact: true }).click();
  await expect(page.locator('.template-card').first()).toBeVisible();
  const sizes = await page.locator('.template-card .project-preview').evaluateAll(nodes => nodes.slice(0, 24).map(node => node.getBoundingClientRect().height));
  for (const height of sizes) expect(height).toBeCloseTo(sizes[0], 1);
  await page.getByRole('button', { name: /^Opções do modelo / }).first().click();
  await expect(page.locator('.card-actions-menu').getByRole('button', { name: 'Usar modelo', exact: true })).toBeVisible();
});

for (const viewport of [{ width: 987, height: 581 }, { width: 390, height: 844 }]) {
  test(`project actions remain clickable and can trash and restore at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const [doc] = await galleryFixture(page);
    const trigger = page.getByRole('button', { name: `Opções de ${doc.title}`, exact: true });
    await trigger.click();
    const menu = page.locator('.card-actions-menu');
    await expect(menu).toBeVisible();
    const box = (await menu.boundingBox())!, anchor = (await trigger.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(11);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width - 11);
    expect(box.y).toBeGreaterThanOrEqual(11);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height - 11);
    if (viewport.height === 581) expect(box.y).toBeLessThan(anchor.y);
    expect(await menu.evaluate(node => node.parentElement === document.body)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await trigger.click();
    await menu.getByRole('button', { name: 'Mover para a lixeira', exact: true }).click();
    await expect(trigger).toHaveCount(0);
    await expect.poll(async () => (await (await page.request.get(`/api/designs/${doc.id}`)).json()).document.deletedAt).toBeTruthy();
    await page.getByRole('button', { name: 'Lixeira', exact: true }).click();
    await trigger.click();
    await menu.getByRole('button', { name: 'Restaurar', exact: true }).click();
    await page.getByRole('button', { name: 'Meus projetos', exact: true }).click();
    await expect(trigger).toBeVisible();
  });
}

async function createProject(page: Page) {
  const id = randomUUID(), now = Date.now();
  const document: DesignDocument = {
    version: 1, id, title: `Biblioteca ${id.slice(0, 8)}`, width: 800, height: 600,
    createdAt: now, updatedAt: now, favorite: false,
    pages: Array.from({ length: 4 }, (_, i) => ({
      id: randomUUID(), name: `Página ${i + 1}`, background: '#ffffff',
      elements: [{ id: randomUUID(), kind: 'text', name: 'Texto', x: 60, y: 60, width: 600, height: 120,
        rotation: 0, fill: '#222222', opacity: 1, locked: false, hidden: false, fontSize: 24,
        text: i ? 'Conteúdo preservado. '.repeat(3500) : 'Lista de atividades',
      }, ...(i ? [] : [{ id: randomUUID(), kind: 'image' as const, name: 'Imagem', x: 100, y: 250,
        width: 64, height: 48, rotation: 0, fill: 'transparent', opacity: 1, locked: false, hidden: false,
        src: png, flipX: true, flipY: true,
      }])],
    })),
  };
  const response = await page.request.put(`/api/designs/${id}`, { data: { document } });
  expect(response.ok()).toBe(true);
  return (await response.json()).document as DesignDocument;
}

test('catalog is lightweight and preview media remains private', async ({ page, browser }) => {
  const doc = await createProject(page);
  const response = await page.request.get('/api/projects');
  expect(response.ok()).toBe(true);
  const { projects } = await response.json() as { projects: ProjectSummary[] };
  const project = projects.find(project => project.id === doc.id)!;
  expect(project).toBeTruthy();
  expect(project.pageCount).toBe(4);
  expect(project.preview.pages).toHaveLength(1);
  expect(JSON.stringify(project)).not.toContain('data:image');
  expect(JSON.stringify(project).length).toBeLessThan(JSON.stringify(doc).length / 20);
  const image = project.preview.pages[0].elements.find(element => element.kind === 'image')!;
  expect(image.src).toMatch(/^\/api\/designs\/.+\/preview\//);
  const preview = await page.request.get(image.src!);
  expect(preview.ok()).toBe(true);
  expect(preview.headers()['content-type']).toBe('image/png');
  expect(preview.headers()['cache-control']).toBe('no-store');
  expect((await preview.body()).toString('base64')).toBe(png.split(',')[1]);
  const guest = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  try {
    expect((await guest.request.get('http://127.0.0.1:4173/api/projects')).status()).toBe(401);
    expect((await guest.request.get(`http://127.0.0.1:4173${image.src}`)).status()).toBe(401);
    const suffix = randomUUID();
    expect((await guest.request.post('http://127.0.0.1:4173/api/auth/register', { data: {
      username: `catalog_${suffix.slice(0, 8)}`, email: `catalog-${suffix}@example.test`, password: 'AxisDesign-Test-Password-2026',
    } })).ok()).toBe(true);
    expect((await guest.request.get(`http://127.0.0.1:4173${image.src}`)).status()).toBe(404);
    const other = await (await guest.request.get('http://127.0.0.1:4173/api/projects')).json();
    expect(other.projects.some((project: ProjectSummary) => project.id === doc.id)).toBe(false);
  } finally { await guest.close(); }
  // Preview data must never be accepted as a replacement for the full project.
  expect((await page.request.put(`/api/designs/${doc.id}`, { data: { document: project } })).status()).toBe(400);
  expect((await (await page.request.get(`/api/designs/${doc.id}`)).json()).document.pages).toEqual(doc.pages);
});

test('opens the chosen project on demand and shows loading until its full content arrives', async ({ page }) => {
  const doc = await createProject(page);
  let release!: () => void;
  const ready = new Promise<void>(resolve => { release = resolve; });
  let requested = 0;
  await page.route(`**/api/designs/${doc.id}`, async route => {
    requested++;
    await ready;
    await route.continue();
  });
  try {
    await page.goto('/');
    const open = page.getByRole('button', { name: `Abrir ${doc.title}`, exact: true });
    await expect(open).toBeVisible();
    expect(requested).toBe(0);
    await open.click();
    await expect(open).toHaveAttribute('aria-busy', 'true');
    await expect(page.getByText('Abrindo projeto…', { exact: true })).toBeVisible();
    await expect(page.getByTestId('design-canvas')).toHaveCount(0);
    release();
    await expect(page.getByTestId('design-canvas')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ir para página 4', exact: true })).toBeVisible();
    expect(requested).toBe(1);
  } finally { release(); }
});

test('opening failure leaves the catalog usable and the project can be opened again', async ({ page }) => {
  const doc = await createProject(page);
  let fail = true;
  await page.route(`**/api/designs/${doc.id}`, route => fail
    ? route.fulfill({ status: 500, json: { error: 'Falha temporária ao abrir projeto.' } }) : route.continue());
  await page.goto('/');
  const open = page.getByRole('button', { name: `Abrir ${doc.title}`, exact: true });
  await open.click();
  await expect(page.getByText('Falha temporária ao abrir projeto.', { exact: true })).toBeVisible();
  await expect(open).toBeEnabled();
  await expect(open).toHaveAttribute('aria-busy', 'false');
  fail = false;
  await open.click();
  await expect(page.getByTestId('design-canvas')).toBeVisible();
});

test('renaming, favorites and duplication from the catalog preserve all content', async ({ page }) => {
  const doc = await createProject(page);
  const title = `${doc.title} renomeada`;
  await page.goto('/');
  await page.getByRole('button', { name: `Opções de ${doc.title}`, exact: true }).click();
  await page.getByRole('button', { name: 'Renomear', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Nome do design', exact: true }).fill(title);
  await dialog.getByRole('button', { name: 'Salvar nome', exact: true }).click();
  await expect(page.getByRole('button', { name: `Abrir ${title}`, exact: true })).toBeVisible();
  let saved = (await (await page.request.get(`/api/designs/${doc.id}`)).json()).document as DesignDocument;
  expect(saved.pages).toEqual(doc.pages);
  await page.getByRole('button', { name: `Opções de ${title}`, exact: true }).click();
  await page.getByRole('button', { name: 'Adicionar aos favoritos', exact: true }).click();
  await expect.poll(async () => (await (await page.request.get(`/api/designs/${doc.id}`)).json()).document.favorite).toBe(true);
  // A page reload forces both operations below to start from a summary again.
  await page.reload();
  await page.getByRole('button', { name: `Opções de ${title}`, exact: true }).click();
  await page.getByRole('button', { name: 'Fazer uma cópia', exact: true }).click();
  await expect(page.getByRole('button', { name: `Abrir ${title} (cópia)`, exact: true })).toBeVisible();
  const list = await (await page.request.get('/api/projects')).json() as { projects: ProjectSummary[] };
  const copy = list.projects.find(project => project.title === `${title} (cópia)`)!;
  saved = (await (await page.request.get(`/api/designs/${copy.id}`)).json()).document;
  expect(saved.pages).toHaveLength(4);
  expect(saved.pages[3].elements[0].text).toBe(doc.pages[3].elements[0].text);
  expect(saved.pages[0].elements.find(element => element.kind === 'image')).toMatchObject({ src: png, flipX: true, flipY: true });
  expect(list.projects.find(project => project.id === doc.id)).toMatchObject({ title, favorite: true });
});

test('catalog updates after saving and limits the initial number of mounted project cards', async ({ page }) => {
  const doc = await createProject(page);
  await page.request.get('/api/projects');
  const updated = { ...doc, title: `${doc.title} atualizada` };
  expect((await page.request.put(`/api/designs/${doc.id}`, { data: { document: updated } })).ok()).toBe(true);
  const { projects } = await (await page.request.get('/api/projects')).json() as { projects: ProjectSummary[] };
  const project = projects.find(project => project.id === doc.id)!;
  expect(project.title).toBe(updated.title);
  const many = Array.from({ length: 30 }, (_, index) => ({ ...project, id: randomUUID(), title: `Projeto ${index + 1}` }));
  await page.route('**/api/projects', route => route.fulfill({ json: { projects: many } }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Meus projetos', exact: true }).click();
  await expect(page.locator('.project-card')).toHaveCount(24);
  await page.getByRole('button', { name: 'Mostrar mais projetos', exact: true }).click();
  await expect(page.locator('.project-card')).toHaveCount(30);
  const heights = await page.locator('.project-card').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height));
  // Offscreen cards must keep the same frame, rather than a larger placeholder.
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(1);
});

test('document and spreadsheet cards keep usable previews on mobile', async ({ page }, testInfo) => {
  const document = await createProject(page);
  document.documentContent = { version: 1, html: '<h1>Proposta de atividades</h1><p>Uma proposta para a próxima aula.</p>' };
  expect((await page.request.put(`/api/designs/${document.id}`, { data: { document } })).ok()).toBe(true);
  const sheet = await createProject(page);
  sheet.spreadsheet = { version: 1, activeSheetId: 'sheet-1', sheets: [{ id: 'sheet-1', name: 'Orçamento', charts: [],
    cells: { A1: { value: 'Material' }, B1: { value: 'Valor' }, A2: { value: 'Caderno' }, B2: { value: '25', format: 'currency' } },
  }, { id: 'sheet-2', name: 'Resumo', cells: {}, charts: [] }] };
  expect((await page.request.put(`/api/designs/${sheet.id}`, { data: { document: sheet } })).ok()).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Meus projetos', exact: true }).click();
  const documentCard = page.locator('.project-card').filter({ has: page.getByRole('button', { name: `Abrir ${document.title}`, exact: true }) });
  const sheetCard = page.locator('.project-card').filter({ has: page.getByRole('button', { name: `Abrir ${sheet.title}`, exact: true }) });
  await expect(documentCard.getByLabel('Prévia do documento')).toContainText('Proposta de atividades');
  await expect(sheetCard.getByLabel('Prévia da planilha')).toContainText('Caderno');
  await expect(sheetCard).toContainText('2 abas');
  expect(await page.locator('.dashboard').evaluate(node => node.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('project-catalog-mobile.png') });
});
