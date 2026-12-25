import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const element = (id: string, x: number, y: number, width: number, height: number, extra = {}) => ({
  id,
  kind: 'rect',
  name: id,
  x,
  y,
  width,
  height,
  rotation: 0,
  fill: '#6671df',
  opacity: 1,
  locked: false,
  hidden: false,
  ...extra,
});
const overlappingElements = (front: 'image' | 'text') => {
  const text = element('overlay-text', 140, 120, 240, 72, {
    kind: 'text', text: 'Texto', fontSize: 42, fontFamily: 'DM Sans',
  });
  const image = element('background-image', 100, 100, 400, 250, {
    kind: 'image', src: '/photos/leaves.jpg', opacity: 0.6,
  });
  return front === 'image' ? [text, image] : [image, text];
};
async function fixture(
  page: Page,
  elements = [
    element('first', 100, 100, 160, 100),
    element('second', 450, 350, 120, 80, { fill: '#d879b0' }),
    element('locked', 550, 100, 100, 100, { locked: true, fill: '#93bca2' }),
    element('title', 100, 440, 280, 80, {
      kind: 'text',
      text: 'Texto original',
      fontSize: 24,
      fontFamily: 'DM Sans',
    }),
  ],
) {
  await page.goto('/');
  const doc = {
    version: 1,
    id: 'stage-test',
    title: 'Canvas integration',
    width: 800,
    height: 600,
    createdAt: 1,
    updatedAt: 1,
    favorite: false,
    pages: [
      {
        id: 'page-test',
        name: 'Página',
        background: '#ffffff',
        elements,
      },
    ],
  };
  await page
    .locator('input[type="file"][accept=".axis,.json"]')
    .setInputFiles({
      name: 'canvas.axis',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(doc)),
    });
  await expect(page.getByTestId('design-canvas')).toBeVisible();
  await expect(page.getByTestId('design-canvas').locator('[data-element-id]')).toHaveCount(elements.length);
}
async function geometry(locator: Locator) {
  return locator.evaluate((node) => {
    const transform = node.querySelector('g[transform]')!.getAttribute('transform')!;
    const [x, y, rotation] = [...transform.matchAll(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)].map(
      (match) => Number(match[0]),
    );
    const hit = node.querySelector('.stage-hitarea');
    const shape = node.querySelector('rect');
    return {
      x,
      y,
      rotation,
      width: Number((hit ?? shape)?.getAttribute('width')),
      height: Number((hit ?? shape)?.getAttribute('height')),
    };
  });
}
async function pageOrderFixture(page: Page, count = 3) {
  await page.goto('/');
  const doc = {
    version: 1, id: 'page-order-test', title: 'Ordem das páginas', width: 800, height: 600,
    createdAt: 1, updatedAt: 1, favorite: false,
    pages: Array.from({ length: count }, (_, index) => ({
      id: `page-${index}`, name: `Quadro ${index + 1}`, background: ['#fae1df', '#dceedd', '#dce8fa'][index % 3],
      elements: [element(`text-${index}`, 100, 100, 500, 90, { kind: 'text', text: `Quadro ${index + 1}`, fontSize: 36, fill: '#192034' })],
    })),
  };
  await page.locator('input[type="file"][accept=".axis,.json"]').setInputFiles({
    name: 'ordem.axis', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)),
  });
  await expect(page.locator('.page-thumbnail')).toHaveCount(count);
}
async function canvasPoint(page: Page, x: number, y: number) {
  const box = (await page.getByTestId('design-canvas').boundingBox())!;
  return { x: box.x + (x * box.width) / 800, y: box.y + (y * box.height) / 600 };
}
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
}

test('a small diagonal finger movement does not amplify resizing a wide text box', async ({ page }) => {
  await fixture(page, [element('wide-title', 50, 180, 700, 50, {
    kind: 'text', text: 'Um título', fontSize: 36, fontFamily: 'DM Sans',
  })]);
  await page.getByLabel('Zoom', { exact: true }).fill('50');
  const title = page.getByTestId('design-canvas').locator('[data-kind="text"]');
  await title.click();
  const before = await geometry(title);
  const h = (await page.getByTestId('resize-se').boundingBox())!;
  const x = h.x + h.width / 2, y = h.y + h.height / 2;
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 8, y: y + 6 }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const after = await geometry(title);
  // 8 screen pixels must not turn into 100+ pixels along the wide edge.
  expect((after.width - before.width) * .5).toBeLessThan(12);
});

test('text side grips respond to two-pixel touches and Escape restores the original box', async ({ page }) => {
  await fixture(page, [element('precise-title', 90, 180, 600, 70, {
    kind: 'text', text: 'Controle preciso', fontSize: 40, fontFamily: 'DM Sans',
  })]);
  await page.getByLabel('Zoom', { exact: true }).fill('50');
  const title = page.getByTestId('design-canvas').locator('[data-kind="text"]');
  await title.click();
  await expect(page.getByTestId('resize-n')).toHaveCount(0);
  const before = await geometry(title);
  const handle = (await page.getByTestId('resize-e').boundingBox())!;
  expect(handle.height).toBeGreaterThan(handle.width * 2);
  const x = handle.x + handle.width / 2, y = handle.y + handle.height / 2;
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await expect(page.getByTestId('text-resize-hint')).toContainText('Largura do texto');
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 2, y }] });
  expect((await geometry(title)).width).toBeCloseTo(before.width + 4, 1);
  await page.keyboard.press('Escape');
  expect(await geometry(title)).toEqual(before);
  await expect(page.getByTestId('text-resize-hint')).toHaveCount(0);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
});

test('touch resize uses finger displacement even when the page moves during text reflow', async ({ page }) => {
  await fixture(page, [element('touch-title', 80, 100, 500, 100, {
    kind: 'text', text: 'Inserir um título', fontSize: 60, fontFamily: 'DM Sans',
  })]);
  await page.getByLabel('Zoom', { exact: true }).fill('45');
  await page.setViewportSize({ width: 390, height: 844 });
  const title = page.getByTestId('design-canvas').locator('[data-kind="text"]');
  await title.click();
  const before = await geometry(title);
  const handle = (await page.getByTestId('resize-e').boundingBox())!;
  const start = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 };
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
  // Reproduce layout movement from a panel/scroll change during the gesture.
  await page.getByTestId('design-canvas').evaluate(node => {
    (node as SVGElement).style.transform = 'translateX(25px)';
  });
  const finger = { x: start.x - 18, y: start.y };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [finger] });
  const resized = await geometry(title);
  const zoom = await page.getByTestId('design-canvas').evaluate(node => node.getBoundingClientRect().width / 800);
  expect(resized.width).toBeCloseTo(before.width - 18 / zoom, 1);
  for (let i = 0; i < 4; i++)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [finger] });
  expect(await geometry(title)).toEqual(resized);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
});

for (const zoom of [50, 85]) {
  test(`text handles reflow the box and scale the font without crossing the text at ${zoom}% zoom`, async ({ page }) => {
    await fixture(page, [element('resize-title', 70, 100, 650, 150, {
      kind: 'text', text: 'Inserir um título', fontSize: 68,
      fontFamily: 'DM Sans', fontWeight: 700, fill: '#192034',
    })]);
    await page.evaluate(() => document.fonts.ready);
    await page.getByLabel('Zoom', { exact: true }).fill(String(zoom));
    const canvas = page.getByTestId('design-canvas');
    const title = canvas.locator('[data-kind="text"]');
    await title.click();
    const before = await geometry(title);
    const scale = (await canvas.boundingBox())!.width / 800;
    const handle = (await page.getByTestId('resize-e').boundingBox())!;
    const start = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 };
    const end = { x: start.x - 250 * scale, y: start.y };
    await drag(page, start, end);
    const wrapped = await geometry(title);
    expect(wrapped.width).toBeCloseTo(before.width - 250, 2);
    expect(wrapped.x).toBeCloseTo(before.x, 2);
    expect(wrapped.y).toBeCloseTo(before.y, 2);
    expect(wrapped.height).toBeGreaterThan(before.height);
    await expect(title.locator('text')).toHaveAttribute('font-size', '68');
    expect(await title.locator('tspan').count()).toBeGreaterThan(1);
    const movedHandle = (await page.getByTestId('resize-e').boundingBox())!;
    expect(movedHandle.x + movedHandle.width / 2).toBeCloseTo(end.x, 1);
    const content = await title.locator('text').evaluate(node => {
      const context = document.createElement('canvas').getContext('2d')!;
      context.font = getComputedStyle(node).font;
      const lines = Array.from(node.querySelectorAll('tspan')).map(span => {
        const metrics = context.measureText(span.textContent ?? '');
        const x = Number(span.getAttribute('x')), y = Number(span.getAttribute('y'));
        return { x: x - metrics.actualBoundingBoxLeft, y: y - metrics.actualBoundingBoxAscent,
          right: x + metrics.actualBoundingBoxRight, bottom: y + metrics.actualBoundingBoxDescent };
      });
      return { x: Math.min(...lines.map(line => line.x)), y: Math.min(...lines.map(line => line.y)),
        right: Math.max(...lines.map(line => line.right)), bottom: Math.max(...lines.map(line => line.bottom)) };
    });
    expect(content.x).toBeGreaterThanOrEqual(-1);
    expect(content.y).toBeGreaterThanOrEqual(-1);
    expect(content.right).toBeLessThanOrEqual(wrapped.width + 1);
    expect(content.bottom).toBeLessThanOrEqual(wrapped.height + 1);

    const corner = (await page.getByTestId('resize-se').boundingBox())!;
    const cornerStart = { x: corner.x + corner.width / 2, y: corner.y + corner.height / 2 };
    await drag(page, cornerStart, { x: cornerStart.x - wrapped.width * .25 * scale, y: cornerStart.y - wrapped.height * .25 * scale });
    const scaled = await geometry(title);
    const font = Number(await title.locator('text').getAttribute('font-size'));
    expect(font).toBeCloseTo(68 * .75, 1);
    expect(scaled.width).toBeCloseTo(wrapped.width * .75, 1);
    expect(scaled.x).toBeCloseTo(wrapped.x, 1);
    expect(scaled.y).toBeCloseTo(wrapped.y, 1);
    await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
    expect(await geometry(title)).toEqual(wrapped);
    // A side handle stops at the longest word, rather than covering its letters.
    const side = (await page.getByTestId('resize-e').boundingBox())!;
    const sideStart = { x: side.x + side.width / 2, y: side.y + side.height / 2 };
    await drag(page, sideStart, { x: sideStart.x - wrapped.width * scale, y: sideStart.y });
    const narrow = await geometry(title);
    const longestWord = await title.locator('text').evaluate(node => {
      const context = document.createElement('canvas').getContext('2d')!;
      context.font = getComputedStyle(node).font;
      return context.measureText('Inserir').width;
    });
    expect(narrow.width).toBeGreaterThanOrEqual(longestWord);
    expect(narrow.y).toBeCloseTo(wrapped.y, 1);
    await expect(title.locator('text')).toHaveAttribute('font-size', '68');
  });
}

test('canvas drag uses design coordinates, one undo restores gesture, resize and rotation work', async ({
  page,
}) => {
  await fixture(page);
  await page.getByLabel('Zoom', { exact: true }).fill('50');
  const rect = page.getByTestId('design-canvas').locator('[data-kind="rect"]').nth(0);
  const original = await geometry(rect);
  const start = await canvasPoint(page, 150, 150);
  await drag(page, start, { x: start.x + 40, y: start.y + 30 });
  let changed = await geometry(rect);
  expect(changed.x).toBeCloseTo(original.x + 80, 3);
  expect(changed.y).toBeCloseTo(original.y + 60, 3);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  expect(await geometry(rect)).toEqual(original);
  await page.getByRole('button', { name: 'Refazer', exact: true }).click();
  expect((await geometry(rect)).x).toBeCloseTo(original.x + 80, 3);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  expect(await geometry(rect)).toEqual(original);
  await rect.click();
  const handle = (await page.getByTestId('resize-se').boundingBox())!;
  await drag(
    page,
    { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 },
    { x: handle.x + handle.width / 2 + 30, y: handle.y + handle.height / 2 + 20 },
  );
  changed = await geometry(rect);
  expect(changed.width).toBeCloseTo(original.width + 60, 3);
  expect(changed.height).toBeCloseTo(original.height + 40, 3);
  const rotationHandle = (await page.getByTestId('rotate-handle').boundingBox())!;
  const center = await canvasPoint(
    page,
    changed.x + changed.width / 2,
    changed.y + changed.height / 2,
  );
  await drag(
    page,
    {
      x: rotationHandle.x + rotationHandle.width / 2,
      y: rotationHandle.y + rotationHandle.height / 2,
    },
    { x: center.x + 100, y: center.y },
  );
  changed = await geometry(rect);
  expect(Number.isFinite(changed.rotation)).toBe(true);
  expect(Math.abs(changed.rotation)).toBeGreaterThan(30);
});

test('flips a rotated element in both directions with undo, redo and repeat toggles', async ({ page }) => {
  await fixture(page, [element('triangle', 200, 200, 160, 100, { kind: 'triangle', rotation: 30 })]);
  const shape = page.getByTestId('design-canvas').locator('[data-kind="triangle"]');
  await shape.click();
  const original = await geometry(shape);
  const horizontal = page.getByRole('button', { name: 'Virar horizontalmente', exact: true });
  const vertical = page.getByRole('button', { name: 'Virar verticalmente', exact: true });
  await vertical.click();
  await expect(shape.locator('g[transform="translate(0 100) scale(1 -1)"]')).toHaveCount(1);
  await expect(vertical).toHaveAttribute('aria-pressed', 'true');
  expect(await geometry(shape)).toEqual(original);
  await horizontal.click();
  await expect(shape.locator('g[transform="translate(160 100) scale(-1 -1)"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(shape.locator('g[transform="translate(0 100) scale(1 -1)"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Refazer', exact: true }).click();
  await expect(shape.locator('g[transform="translate(160 100) scale(-1 -1)"]')).toHaveCount(1);
  await horizontal.click();
  await vertical.click();
  await expect(horizontal).toHaveAttribute('aria-pressed', 'false');
  await expect(vertical).toHaveAttribute('aria-pressed', 'false');
  await expect(shape.locator('g[transform*="scale("]')).toHaveCount(0);
  expect(await geometry(shape)).toEqual(original);
});

test('flips a selection together while preserving locked elements', async ({ page }) => {
  await fixture(page);
  const shapes = page.getByTestId('design-canvas').locator('[data-kind="rect"]');
  const originals = await Promise.all([geometry(shapes.nth(0)), geometry(shapes.nth(1)), geometry(shapes.nth(2))]);
  await shapes.nth(0).click();
  await shapes.nth(1).click({ modifiers: ['Shift'] });
  await shapes.nth(2).click({ modifiers: ['Shift'] });
  await page.getByRole('button', { name: 'Virar horizontalmente', exact: true }).click();
  expect((await geometry(shapes.nth(0))).x).toBe(410);
  expect((await geometry(shapes.nth(1))).x).toBe(100);
  expect(await geometry(shapes.nth(2))).toEqual(originals[2]);
  await expect(shapes.nth(0).locator('g[transform="translate(160 0) scale(-1 1)"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Virar horizontalmente', exact: true }).click();
  expect(await geometry(shapes.nth(0))).toEqual(originals[0]);
  expect(await geometry(shapes.nth(1))).toEqual(originals[1]);
  await page.getByRole('button', { name: 'Virar verticalmente', exact: true }).click();
  expect((await geometry(shapes.nth(0))).y).toBe(330);
  expect((await geometry(shapes.nth(1))).y).toBe(100);
  expect(await geometry(shapes.nth(2))).toEqual(originals[2]);
});

for (const zoom of [50, 100]) {
  test(`rotation shows the live angle at ${zoom}% zoom and clears it on cancel and release`, async ({ page }) => {
    await fixture(page, [element('rotated', 200, 200, 160, 100, { rotation: 30 })]);
    await page.getByLabel('Zoom', { exact: true }).fill(String(zoom));
    const shape = page.getByTestId('design-canvas').locator('[data-kind="rect"]');
    await shape.click();
    const original = await geometry(shape);
    const center = await canvasPoint(page, 280, 250);
    const hint = page.getByTestId('rotation-angle');
    const startRotation = async () => {
      const handle = (await page.getByTestId('rotate-handle').boundingBox())!;
      await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
      await page.mouse.down();
    };
    await startRotation();
    await expect(hint).toHaveText('30°');
    await page.mouse.move(center.x + 90, center.y, { steps: 8 });
    await expect(hint).toHaveText('90°');
    expect((await geometry(shape)).rotation).toBeCloseTo(90, 0);
    await page.keyboard.down('Shift');
    await page.mouse.move(center.x + 100, center.y + 80, { steps: 8 });
    await expect(hint).toHaveText('135°');
    expect((await geometry(shape)).rotation).toBeCloseTo(135, 0);
    await page.keyboard.up('Shift');
    await page.keyboard.press('Escape');
    await expect(hint).toHaveCount(0);
    expect(await geometry(shape)).toEqual(original);
    await page.mouse.up();
    await startRotation();
    await page.mouse.move(center.x + 90, center.y, { steps: 8 });
    await expect(hint).toHaveText('90°');
    await page.mouse.up();
    await expect(hint).toHaveCount(0);
    expect((await geometry(shape)).rotation).toBeCloseTo(90, 0);
    await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
    expect(await geometry(shape)).toEqual(original);
  });
}

test('rotation shows the applied angle for multiple selected objects', async ({ page }) => {
  await fixture(page, [element('first', 100, 100, 160, 100), element('second', 450, 350, 120, 80)]);
  const shapes = page.getByTestId('design-canvas').locator('[data-kind="rect"]');
  await shapes.first().click();
  await shapes.last().click({ modifiers: ['Shift'] });
  const handle = (await page.getByTestId('rotate-handle').boundingBox())!;
  const center = await canvasPoint(page, 335, 265);
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(center.x + 100, center.y, { steps: 8 });
  await expect(page.getByTestId('rotation-angle')).toHaveText('90°');
  expect((await geometry(shapes.first())).rotation).toBeCloseTo(90, 0);
  expect((await geometry(shapes.last())).rotation).toBeCloseTo(90, 0);
  await page.mouse.up();
  await expect(page.getByTestId('rotation-angle')).toHaveCount(0);
});

test('shift multiselect and marquee move only editable elements and empty click clears selection', async ({
  page,
}) => {
  await fixture(page);
  const rects = page.getByTestId('design-canvas').locator('[data-kind="rect"]');
  const before = await Promise.all([
    geometry(rects.nth(0)),
    geometry(rects.nth(1)),
    geometry(rects.nth(2)),
  ]);
  await rects.nth(0).click();
  await rects.nth(1).click({ modifiers: ['Shift'] });
  await expect(page.getByText('2 elementos selecionados', { exact: true })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  expect((await geometry(rects.nth(0))).x).toBe(before[0].x + 1);
  expect((await geometry(rects.nth(1))).x).toBe(before[1].x + 1);
  expect(await geometry(rects.nth(2))).toEqual(before[2]);
  const blank = await canvasPoint(page, 30, 30);
  await page.mouse.click(blank.x, blank.y);
  await expect(page.locator('.stage-handle')).toHaveCount(0);
  await expect(page.getByText('2 elementos selecionados', { exact: true })).toHaveCount(0);
  await drag(page, await canvasPoint(page, 50, 50), await canvasPoint(page, 700, 550));
  await expect(page.getByText('3 elementos selecionados', { exact: true })).toBeVisible();
  await page.keyboard.press('Shift+ArrowDown');
  expect((await geometry(rects.nth(0))).y).toBe(before[0].y + 10);
  expect((await geometry(rects.nth(1))).y).toBe(before[1].y + 10);
  expect(await geometry(rects.nth(2))).toEqual(before[2]);
  await page.mouse.click(blank.x, blank.y);
  await rects.nth(2).click();
  await expect(page.locator('.stage-handle')).toHaveCount(0);
});

for (const [zoom, rotation] of [[35, 0], [100, 30]]) {
  test(`resize handle tolerates near misses over another element at ${zoom}% and ${rotation} degrees`, async ({ page }) => {
    await fixture(page, [
      element('behind', 80, 80, 520, 400),
      element('photo', 100, 100, 240, 160, { kind: 'image', src: '/photos/leaves.jpg', rotation }),
    ]);
    await page.getByLabel('Zoom', { exact: true }).fill(String(zoom));
    const canvas = page.getByTestId('design-canvas');
    const image = canvas.locator('[data-kind="image"]');
    const behind = canvas.locator('[data-kind="rect"]');
    const before = await geometry(image);
    const beforeBehind = await geometry(behind);
    await image.click();
    const handle = (await page.getByTestId('resize-e').boundingBox())!;
    const angle = rotation * Math.PI / 180;
    const start = {
      x: handle.x + handle.width / 2 + 8 * Math.cos(angle),
      y: handle.y + handle.height / 2 + 8 * Math.sin(angle),
    };
    await drag(page, start, { x: start.x + 32 * Math.cos(angle), y: start.y + 32 * Math.sin(angle) });
    const resized = await geometry(image);
    expect(resized.width).toBeCloseTo(before.width + 32 / (zoom / 100), 2);
    expect(resized.height).toBeCloseTo(before.height, 2);
    expect(await geometry(behind)).toEqual(beforeBehind);
    await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
    expect(await geometry(image)).toEqual(before);
    const otherPoint = await canvasPoint(page, 450, 380);
    await page.mouse.click(otherPoint.x, otherPoint.y);
    await page.keyboard.press('ArrowRight');
    expect((await geometry(behind)).x).toBe(beforeBehind.x + 1);
    expect(await geometry(image)).toEqual(before);
  });
}

test('small selections keep a draggable center between resize targets', async ({ page }) => {
  await fixture(page, [element('small', 120, 120, 50, 40)]);
  await page.getByLabel('Zoom', { exact: true }).fill('35');
  const shape = page.getByTestId('design-canvas').locator('[data-kind="rect"]');
  await shape.click();
  const before = await geometry(shape);
  const center = await canvasPoint(page, 145, 140);
  await drag(page, center, { x: center.x + 20, y: center.y + 15 });
  const moved = await geometry(shape);
  expect(moved.width).toBe(before.width);
  expect(moved.height).toBe(before.height);
  expect(moved.x).toBeCloseTo(before.x + 20 / 0.35, 2);
});

test('reorders pages with arrows, follows the same page through undo and saves the new order', async ({ page }) => {
  await pageOrderFixture(page);
  const order = page.locator('.page-thumbnail svg text');
  const active = page.locator('.page-thumbnail[aria-current="page"]');
  const canvas = page.getByTestId('design-canvas');
  await expect(page.getByRole('button', { name: 'Mover página para antes' })).toBeDisabled();
  await page.getByRole('button', { name: 'Ir para página 2', exact: true }).click();
  await page.getByRole('button', { name: 'Mover página para depois' }).click();
  await expect(order).toHaveText(['Quadro 1', 'Quadro 3', 'Quadro 2']);
  await expect(canvas).toContainText('Quadro 2');
  await expect(active).toHaveAttribute('aria-label', 'Ir para página 3');
  await expect(page.getByRole('button', { name: 'Mover página para depois' })).toBeDisabled();
  await page.getByRole('button', { name: 'Mover página para antes' }).click();
  await page.getByRole('button', { name: 'Mover página para antes' }).click();
  await expect(order).toHaveText(['Quadro 2', 'Quadro 1', 'Quadro 3']);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(order).toHaveText(['Quadro 1', 'Quadro 2', 'Quadro 3']);
  await expect(active).toHaveAttribute('aria-label', 'Ir para página 2');
  await expect(canvas).toContainText('Quadro 2');
  await page.getByRole('button', { name: 'Refazer', exact: true }).click();
  await expect(order).toHaveText(['Quadro 2', 'Quadro 1', 'Quadro 3']);
  await expect(active).toHaveAttribute('aria-label', 'Ir para página 1');
  await page.getByRole('button', { name: 'Exportar', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Formato do arquivo').selectOption('axis');
  const downloading = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Baixar arquivo', exact: true }).click();
  const download = await downloading;
  const exported = JSON.parse((await readFile((await download.path())!)).toString());
  expect(exported.pages.map((page: { name: string }) => page.name)).toEqual(['Quadro 2', 'Quadro 1', 'Quadro 3']);
  await expect(page.locator('.save-status')).toHaveAttribute('title', 'Salvo na sua conta');
  await page.reload();
  await expect(page.locator('.page-thumbnail svg text')).toHaveText(['Quadro 2', 'Quadro 1', 'Quadro 3']);
});

test('reorders page thumbnails by dragging in both directions and using the keyboard', async ({ page }) => {
  await pageOrderFixture(page);
  const thumbnails = page.locator('.page-thumbnail');
  const order = page.locator('.page-thumbnail svg text');
  await thumbnails.nth(0).dragTo(thumbnails.nth(2), { targetPosition: { x: 48, y: 20 } });
  await expect(order).toHaveText(['Quadro 2', 'Quadro 3', 'Quadro 1']);
  await expect(page.getByTestId('design-canvas')).toContainText('Quadro 1');
  await expect(page.locator('.page-thumbnail[aria-current="page"]')).toHaveAttribute('aria-label', 'Ir para página 3');
  await thumbnails.nth(2).dragTo(thumbnails.nth(0), { targetPosition: { x: 3, y: 20 } });
  await expect(order).toHaveText(['Quadro 1', 'Quadro 2', 'Quadro 3']);
  await thumbnails.nth(1).focus();
  await page.keyboard.press('Alt+ArrowLeft');
  await expect(order).toHaveText(['Quadro 2', 'Quadro 1', 'Quadro 3']);
  await expect(page.getByTestId('design-canvas')).toContainText('Quadro 2');
  await page.keyboard.press('Alt+ArrowRight');
  await expect(order).toHaveText(['Quadro 1', 'Quadro 2', 'Quadro 3']);
  await expect(page.getByTestId('design-canvas').locator('[data-element-id]')).toHaveCount(1);
});

test('photo frames fill from the library, crop independently, undo and survive exports', async ({ page }) => {
  await fixture(page, []);
  await page.getByRole('button', { name: 'Elementos', exact: true }).click();
  await page.getByRole('button', { name: 'Molduras', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Molduras para fotos' }).getByRole('button', { name: /Adicionar moldura/ })).toHaveCount(12);
  await page.getByRole('button', { name: 'Adicionar moldura Círculo', exact: true }).click();
  const frame = page.getByTestId('design-canvas').locator('[data-image-frame]');
  await expect(frame).toHaveAttribute('data-image-frame', 'circle');
  await expect(frame.locator('image')).toHaveCount(0);
  const before = await geometry(frame);
  await page.getByRole('button', { name: 'Fotos', exact: true }).click();
  await page.locator('.panel-photo-grid > button').first().click();
  await expect(frame.locator('image')).toHaveCount(1);
  expect(await geometry(frame)).toEqual(before);
  await expect(page.getByTestId('design-canvas').locator('[data-element-id]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Enquadrar imagem', exact: true }).click();
  await page.getByRole('slider', { name: 'Zoom da imagem' }).fill('2');
  await page.getByRole('slider', { name: 'Posição horizontal' }).fill('0.2');
  const preview = (await page.getByRole('img', { name: 'Prévia do enquadramento' }).boundingBox())!;
  await drag(page, { x: preview.x + preview.width / 2, y: preview.y + preview.height / 2 },
    { x: preview.x + preview.width / 2 + 25, y: preview.y + preview.height / 2 });
  await expect(page.getByRole('slider', { name: 'Posição horizontal' })).not.toHaveValue('0.2');
  await page.getByRole('slider', { name: 'Posição horizontal' }).fill('0.2');
  await page.getByRole('button', { name: 'Aplicar enquadramento', exact: true }).click();
  const croppedWidth = await frame.locator('image').getAttribute('width');
  await page.getByRole('button', { name: 'Enquadrar imagem', exact: true }).click();
  await page.getByRole('slider', { name: 'Zoom da imagem' }).fill('3');
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(frame.locator('image')).toHaveAttribute('width', croppedWidth!);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(frame.locator('image')).not.toHaveAttribute('width', croppedWidth!);
  await page.getByRole('button', { name: 'Refazer', exact: true }).click();
  await expect(frame.locator('image')).toHaveAttribute('width', croppedWidth!);
  await page.getByLabel('Formato da moldura').selectOption('heart');
  await expect(frame).toHaveAttribute('data-image-frame', 'heart');
  for (const format of ['svg', 'png', 'pdf', 'axis']) {
    await page.getByRole('button', { name: 'Exportar', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Formato do arquivo').selectOption(format);
    const downloading = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Baixar arquivo', exact: true }).click();
    const file = await downloading;
    expect(await file.failure()).toBeNull();
    const bytes = await readFile((await file.path())!);
    if (format === 'svg') { expect(bytes.toString()).toContain('data-frame-shape="heart"'); expect(bytes.toString()).toContain('<clipPath'); }
    if (format === 'png') {
      expect(bytes.subarray(1, 4).toString()).toBe('PNG');
      const colors = await page.evaluate(async source => {
        const image = new Image(); image.src = source; await image.decode();
        const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d')!; context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        const colors = new Set<string>();
        for (let i = 0; i < pixels.length; i += 40) colors.add(`${pixels[i]},${pixels[i + 1]},${pixels[i + 2]}`);
        return colors.size;
      }, `data:image/png;base64,${bytes.toString('base64')}`);
      expect(colors).toBeGreaterThan(20);
    }
    if (format === 'pdf') expect(bytes.subarray(0, 4).toString()).toBe('%PDF');
    if (format === 'axis') {
      const doc = JSON.parse(bytes.toString());
      expect(doc.pages[0].elements[0]).toMatchObject({ imageFrame: 'heart', imageCrop: { zoom: 2, x: 0.2, y: 0.5 } });
      await page.getByRole('button', { name: 'Voltar ao início', exact: true }).click();
      await page.locator('input[type="file"][accept=".axis,.json"]').setInputFiles({ name: 'moldura.axis', mimeType: 'application/json', buffer: bytes });
      await expect(page.getByTestId('design-canvas').locator('[data-image-frame="heart"] image')).toHaveCount(1);
    }
  }
});

test('frames accept pasted images and file drops, remain editable and can be emptied', async ({ page }) => {
  await fixture(page, [element('frame', 150, 100, 300, 300, { kind: 'image', imageFrame: 'arch' })]);
  const frame = page.getByTestId('design-canvas').locator('[data-image-frame]');
  await frame.click();
  const paste = async (drop: boolean) => page.evaluate(async drop => {
    const canvas = document.createElement('canvas'); canvas.width = 80; canvas.height = 40;
    canvas.getContext('2d')!.fillRect(0, 0, 80, 40);
    const blob = await new Promise<Blob>(resolve => canvas.toBlob(blob => resolve(blob!), 'image/png'));
    const data = new DataTransfer(); data.items.add(new File([blob], 'moldura.png', { type: 'image/png' }));
    const target = document.querySelector('[data-image-frame]')!;
    if (drop) target.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }));
    else window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, drop);
  await paste(false);
  await expect(frame.locator('image')).toHaveCount(1);
  await expect(page.getByTestId('design-canvas').locator('[data-element-id]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Esvaziar moldura', exact: true }).click();
  await expect(frame.locator('image')).toHaveCount(0);
  await paste(true);
  await expect(frame.locator('image')).toHaveCount(1);
  await expect(frame).toHaveAttribute('data-image-frame', 'arch');
  await page.getByRole('button', { name: 'Duplicar elemento', exact: true }).click();
  await expect(frame).toHaveCount(2);
  const clipIds = await frame.locator('clipPath').evaluateAll(nodes => nodes.map(node => node.id));
  expect(new Set(clipIds).size).toBe(2);
});

test('photo frames accept a photo dragged from the gallery', async ({ page }) => {
  await fixture(page, [element('frame', 150, 100, 300, 300, { kind: 'image', imageFrame: 'hexagon' })]);
  await page.getByRole('button', { name: 'Fotos', exact: true }).click();
  const frame = page.getByTestId('design-canvas').locator('[data-image-frame]');
  await page.locator('.panel-photo-grid > button').first().dragTo(frame);
  await expect(frame.locator('image')).toHaveCount(1);
  await expect(page.getByTestId('design-canvas').locator('[data-element-id]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Esvaziar moldura', exact: true }).click();
  await page.getByRole('button', { name: 'Desenho', exact: true }).click();
  await page.getByRole('button', { name: 'Adicionar imagem', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Adicionar imagem à moldura' })).toBeVisible();
});

test('selects the page background, changes its color and keeps objects independent', async ({ page }) => {
  await fixture(page);
  const canvas = page.getByTestId('design-canvas');
  const surface = page.locator('.stage-surface');
  const rect = canvas.locator('[data-kind="rect"]').first();
  const original = await geometry(rect);
  await rect.click();
  const blank = await canvasPoint(page, 30, 30);
  await page.mouse.click(blank.x, blank.y);
  await expect(surface).toHaveAttribute('data-background-selected', 'true');
  await expect(page.getByText('Fundo da página 1', { exact: true })).toBeVisible();
  await page.getByLabel('Cor da página', { exact: true }).fill('#ffcc88');
  await expect(page.getByTestId('page-background')).toHaveAttribute('fill', '#ffcc88');
  await expect(surface).toHaveAttribute('data-background-selected', 'true');
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(page.getByTestId('page-background')).toHaveAttribute('fill', '#ffffff');
  await expect(surface).toHaveAttribute('data-background-selected', 'true');
  await page.keyboard.press('Delete');
  await expect(canvas.locator('[data-element-id]')).toHaveCount(4);
  expect(await geometry(rect)).toEqual(original);
  await page.keyboard.press('Escape');
  await expect(surface).not.toHaveAttribute('data-background-selected', 'true');
  await page.getByRole('button', { name: 'Selecionar fundo da página', exact: true }).click();
  await expect(surface).toHaveAttribute('data-background-selected', 'true');
  await rect.click();
  await expect(surface).not.toHaveAttribute('data-background-selected', 'true');
  await expect(page.getByLabel('Cor do elemento', { exact: true })).toBeVisible();
});

test('pastes onto the selected background after changing its color', async ({ page }) => {
  await fixture(page, []);
  await page.getByRole('button', { name: 'Selecionar fundo da página', exact: true }).click();
  await page.getByLabel('Cor da página', { exact: true }).fill('#ffcc88');
  await page.getByLabel('Cor da página', { exact: true }).focus();
  await page.evaluate(async () => {
    const image = document.createElement('canvas'); image.width = 40; image.height = 30;
    const blob = await new Promise<Blob>(resolve => image.toBlob(value => resolve(value!), 'image/png'));
    const clipboard = new DataTransfer(); clipboard.items.add(new File([blob], 'colada.png', { type: 'image/png' }));
    document.activeElement!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: clipboard, bubbles: true, cancelable: true }));
  });
  await expect(page.getByTestId('design-canvas').locator('[data-kind="image"]')).toHaveCount(1);
  await expect(page.getByTestId('page-background')).toHaveAttribute('fill', '#ffcc88');
});

test('selects the background through toolbar and layers when an image covers the page', async ({ page }) => {
  await fixture(page, [element('cover', 0, 0, 800, 600, { kind: 'image', src: '/photos/leaves.jpg' })]);
  const image = page.getByTestId('design-canvas').locator('[data-kind="image"]');
  await image.click();
  await page.getByRole('button', { name: 'Selecionar fundo da página', exact: true }).click();
  await expect(page.locator('.stage-surface')).toHaveAttribute('data-background-selected', 'true');
  await page.getByLabel('Cor da página', { exact: true }).fill('#c5e8a7');
  await expect(image.locator('image')).toHaveAttribute('href', '/photos/leaves.jpg');
  await image.click();
  await page.getByRole('button', { name: 'Camadas', exact: true }).click();
  await page.getByRole('button', { name: 'Selecionar fundo nas camadas' }).click();
  await expect(page.locator('.stage-surface')).toHaveAttribute('data-background-selected', 'true');
  await expect(page.locator('.stage-handle')).toHaveCount(0);
});

test('pastes into the selected page even when switching pages while the clipboard image loads', async ({ page }) => {
  await fixture(page, []);
  await page.getByRole('button', { name: 'Adicionar página', exact: true }).click();
  await page.getByRole('button', { name: 'Ir para página 2', exact: true }).click();
  await expect(page.getByText('Fundo da página 2', { exact: true })).toBeVisible();
  await page.getByLabel('Cor da página', { exact: true }).fill('#aabbcc');
  await page.evaluate(() => {
    Object.defineProperty(navigator.clipboard, 'read', { configurable: true, value: async () => [{
      types: ['image/png'],
      getType: () => new Promise<Blob>(resolve => {
        (window as unknown as { finishPaste: () => void }).finishPaste = () => {
          const canvas = document.createElement('canvas'); canvas.width = 40; canvas.height = 30;
          canvas.toBlob(blob => resolve(blob!), 'image/png');
        };
      }),
    }] });
  });
  await page.getByRole('button', { name: 'Colar imagem', exact: true }).click();
  await page.waitForFunction(() => typeof (window as unknown as { finishPaste: () => void }).finishPaste === 'function');
  await page.getByRole('button', { name: 'Ir para página 1', exact: true }).click();
  await page.evaluate(() => (window as unknown as { finishPaste: () => void }).finishPaste());
  await expect(page.getByText('Imagem adicionada ao design.', { exact: true })).toBeVisible();
  const canvas = page.getByTestId('design-canvas');
  await expect(canvas.locator('[data-kind="image"]')).toHaveCount(0);
  await expect(page.getByTestId('page-background')).toHaveAttribute('fill', '#ffffff');
  await expect(page.locator('.stage-surface')).toHaveAttribute('data-background-selected', 'true');
  await page.getByRole('button', { name: 'Ir para página 2', exact: true }).click();
  await expect(canvas.locator('[data-kind="image"]')).toHaveCount(1);
  await expect(page.getByTestId('page-background')).toHaveAttribute('fill', '#aabbcc');
  expect(await geometry(canvas.locator('[data-kind="image"]'))).toMatchObject({ x: 380, y: 285, width: 40, height: 30 });
});

test('pasting an image from the clipboard adds it to the design', async ({ page }) => {
  await fixture(page);
  const wasHandled = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 3;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#e34b6f';
    context.fillRect(0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/png'));
    const clipboard = new DataTransfer();
    clipboard.items.add(new File([blob], 'copiada.png', { type: 'image/png' }));
    const event = new ClipboardEvent('paste', {
      clipboardData: clipboard,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(wasHandled).toBe(true);
  await expect(page.getByTestId('design-canvas').locator('[data-kind="image"]')).toHaveCount(1);
  await expect(page.getByText('Imagem adicionada ao design.')).toBeVisible();
});

test('pasting several images adds new objects without replacing the selected image or losing earlier pastes', async ({ page }) => {
  await fixture(page, [element('photo', 100, 100, 200, 150, { kind: 'image', src: '/photos/leaves.jpg' }), element('rectangle', 500, 400, 100, 80)]);
  const canvas = page.getByTestId('design-canvas');
  await canvas.locator('[data-kind="rect"]').click();
  await page.keyboard.press('Control+c');
  const original = canvas.locator('[data-kind="image"]').first();
  await original.click();
  await page.evaluate(async () => {
    const source = document.createElement('canvas'); source.width = 24; source.height = 16;
    source.getContext('2d')!.fillRect(0, 0, 24, 16);
    const blob = await new Promise<Blob>(resolve => source.toBlob(blob => resolve(blob!), 'image/png'));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'v', ctrlKey: true }));
    for (let i = 0; i < 3; i++) {
      const data = new DataTransfer(); data.items.add(new File([blob], `colada-${i}.png`, { type: 'image/png' }));
      window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, cancelable: true }));
    }
  });
  await expect(canvas.locator('[data-kind="image"]')).toHaveCount(4);
  await expect(original.locator('image')).toHaveAttribute('href', '/photos/leaves.jpg');
  await expect(canvas.locator('[data-kind="rect"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(canvas.locator('[data-kind="image"]')).toHaveCount(3);
  await page.getByRole('button', { name: 'Refazer', exact: true }).click();
  await expect(canvas.locator('[data-kind="image"]')).toHaveCount(4);
});

test('pastes copied image bytes from the canvas context menu, toolbar and uploads panel', async ({ page }) => {
  await fixture(page, []);
  await page.evaluate(() => {
    const source = document.createElement('canvas'); source.width = 80; source.height = 60;
    const ctx = source.getContext('2d')!; ctx.fillStyle = '#e64b76'; ctx.fillRect(0, 0, 80, 60);
    const bytes = Uint8Array.from(atob(source.toDataURL('image/png').split(',')[1]), value => value.charCodeAt(0));
    // Exercise the Clipboard API without changing the user's system clipboard.
    Object.defineProperty(navigator.clipboard, 'read', { configurable: true, value: async () => [
      new ClipboardItem({ 'image/png': new Blob([bytes], { type: 'image/png' }) }),
    ] });
  });
  const canvas = page.getByTestId('design-canvas');
  const blank = await canvasPoint(page, 30, 30);
  await page.mouse.click(blank.x, blank.y, { button: 'right' });
  await page.getByRole('menuitem', { name: /Colar imagem/ }).click();
  await expect(canvas.locator('[data-kind="image"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Colar imagem', exact: true }).click();
  await expect(canvas.locator('[data-kind="image"]')).toHaveCount(2);
  await page.getByRole('button', { name: 'Uploads', exact: true }).click();
  await page.getByRole('complementary', { name: 'Uploads' }).getByRole('button', { name: 'Colar imagem copiada' }).click();
  await expect(canvas.locator('[data-kind="image"]')).toHaveCount(3);
  await expect(page.getByRole('complementary', { name: 'Uploads' }).locator('.panel-upload-item')).toHaveCount(1);
});

test('accepts clipboard files and HTML image content as new canvas images', async ({ page }) => {
  await fixture(page, []);
  const handled = await page.evaluate(async () => {
    const source = document.createElement('canvas'); source.width = 18; source.height = 12;
    const ctx = source.getContext('2d')!; ctx.fillStyle = '#308f63'; ctx.fillRect(0, 0, 18, 12);
    const blob = await new Promise<Blob>(resolve => source.toBlob(blob => resolve(blob!), 'image/png'));
    const files = new DataTransfer(); files.items.add(new File([blob], 'arquivo.png', { type: 'image/png' }));
    Object.defineProperty(files, 'items', { value: [] });
    const fileEvent = new ClipboardEvent('paste', { clipboardData: files, cancelable: true });
    window.dispatchEvent(fileEvent);
    const html = new DataTransfer(); html.setData('text/html', `<img src="${source.toDataURL('image/png')}">`);
    const htmlEvent = new ClipboardEvent('paste', { clipboardData: html, cancelable: true });
    window.dispatchEvent(htmlEvent);
    return [fileEvent.defaultPrevented, htmlEvent.defaultPrevented];
  });
  expect(handled).toEqual([true, true]);
  await expect(page.getByTestId('design-canvas').locator('[data-kind="image"]')).toHaveCount(2);
});

test('blocked clipboard button explains how to paste with the keyboard', async ({ page }) => {
  await fixture(page, []);
  await page.evaluate(() => Object.defineProperty(navigator.clipboard, 'read', { configurable: true, value: async () => {
    throw new DOMException('Permission denied', 'NotAllowedError');
  } }));
  await page.getByRole('button', { name: 'Colar imagem', exact: true }).click();
  await expect(page.getByText('O navegador bloqueou a leitura. Copie a imagem e pressione Ctrl+V dentro do quadro.')).toBeVisible();
  await expect(page.getByTestId('design-canvas').locator('[data-kind="image"]')).toHaveCount(0);
});

test('text selects on click, edits on double click, and deselects when clicking outside', async ({
  page,
}) => {
  await fixture(page);
  const text = page.getByTestId('design-canvas').locator('[data-kind="text"]');
  await text.click();
  await expect(page.getByRole('textbox', { name: 'Editar texto no design' })).toHaveCount(0);
  await expect(page.locator('.stage-handle')).toHaveCount(8);
  const blank = await canvasPoint(page, 30, 30);
  await page.mouse.click(blank.x, blank.y);
  await expect(page.locator('.stage-handle')).toHaveCount(0);

  await text.dblclick();
  let editor = page.getByRole('textbox', { name: 'Editar texto no design' });
  await editor.fill('Não salvar');
  await editor.press('Escape');
  await expect(text).toContainText('Texto original');
  await expect(editor).toHaveCount(0);
  await text.dblclick();
  editor = page.getByRole('textbox', { name: 'Editar texto no design' });
  await editor.fill('Texto salvo');
  await editor.press('Control+Enter');
  await expect(text).toContainText('Texto salvo');
  await text.dblclick();
  editor = page.getByRole('textbox', { name: 'Editar texto no design' });
  await editor.fill('Salvo ao sair');
  await page.mouse.click(blank.x, blank.y);
  await expect(text).toContainText('Salvo ao sair');
  await expect(editor).toHaveCount(0);
  await expect(page.locator('.stage-handle')).toHaveCount(0);

  await text.dblclick();
  editor = page.getByRole('textbox', { name: 'Editar texto no design' });
  await editor.fill('Salvo ao arrastar');
  await drag(page, await canvasPoint(page, 160, 150), await canvasPoint(page, 200, 190));
  await expect(text).toContainText('Salvo ao arrastar');
  await expect(editor).toHaveCount(0);
});

test('clicking text over an image selects the text instead of the image', async ({ page }) => {
  await fixture(page, overlappingElements('text'));

  const textPoint = await canvasPoint(page, 165, 155);
  await page.mouse.click(textPoint.x, textPoint.y);
  await expect(page.getByRole('button', { name: 'Fonte' })).toBeVisible();
  await page.mouse.dblclick(textPoint.x, textPoint.y);
  await expect(page.getByRole('textbox', { name: 'Editar texto no design' })).toBeVisible();

  const imagePoint = await canvasPoint(page, 450, 260);
  await page.mouse.click(imagePoint.x, imagePoint.y);
  await expect(page.getByRole('textbox', { name: 'Editar texto no design' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Fonte' })).toHaveCount(0);
});

test('selecting text and immediately dragging it does not open editing, while a clean double click does', async ({ page }) => {
  await fixture(page);
  await page.getByLabel('Zoom', { exact: true }).fill('50');
  const text = page.getByTestId('design-canvas').locator('[data-kind="text"]');
  const original = await geometry(text);
  const editor = page.getByRole('textbox', { name: 'Editar texto no design' });
  const start = await canvasPoint(page, 240, 480);
  await page.mouse.click(start.x, start.y);
  await page.mouse.down({ clickCount: 2 });
  await expect(editor).toHaveCount(0);
  await page.mouse.move(start.x + 35, start.y - 15, { steps: 8 });
  await expect(editor).toHaveCount(0);
  await page.mouse.up({ clickCount: 2 });
  await expect(editor).toHaveCount(0);
  expect((await geometry(text)).x).toBeGreaterThan(original.x + 50);
  await expect(text).toContainText('Texto original');
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  expect(await geometry(text)).toEqual(original);
  await text.dblclick();
  await expect(editor).toBeFocused();
});

test('an image in front receives clicks, dragging and context actions instead of the text behind', async ({ page }) => {
  await fixture(page, overlappingElements('image'));
  const canvas = page.getByTestId('design-canvas');
  const image = canvas.locator('[data-kind="image"]');
  const text = canvas.locator('[data-kind="text"]');
  const originalImage = await geometry(image);
  const originalText = await geometry(text);
  const overlap = await canvasPoint(page, 165, 155);
  await page.mouse.click(overlap.x, overlap.y);
  await expect(page.getByRole('button', { name: 'Fonte' })).toHaveCount(0);
  await page.mouse.dblclick(overlap.x, overlap.y);
  await expect(page.getByRole('textbox', { name: 'Editar texto no design' })).toHaveCount(0);
  await drag(page, overlap, await canvasPoint(page, 195, 185));
  await expect.poll(async () => (await geometry(image)).x).toBeCloseTo(originalImage.x + 30, 1);
  expect(await geometry(text)).toEqual(originalText);
  await page.mouse.click(overlap.x, overlap.y, { button: 'right' });
  await page.getByRole('menuitem', { name: /Excluir/ }).click();
  await expect(image).toHaveCount(0);
  await expect(text).toHaveCount(1);
  await page.mouse.dblclick(overlap.x, overlap.y);
  await expect(page.getByRole('textbox', { name: 'Editar texto no design' })).toBeVisible();
});

test('group shortcuts persist selection and multiple elements scale and rotate as a unit', async ({
  page,
}) => {
  await fixture(page);
  const rects = page.getByTestId('design-canvas').locator('[data-kind="rect"]');
  await rects.nth(0).click();
  await rects.nth(1).click({ modifiers: ['Shift'] });
  await page.keyboard.press('Control+g');
  await expect(page.getByRole('button', { name: 'Desagrupar', exact: true })).toBeVisible();
  const blank = await canvasPoint(page, 30, 30);
  await page.mouse.click(blank.x, blank.y);
  await rects.nth(0).click();
  await expect(page.getByText('2 elementos selecionados', { exact: true })).toBeVisible();
  await rects.nth(0).click({ modifiers: ['Shift'] });
  await expect(page.locator('.stage-handle')).toHaveCount(0);
  await rects.nth(0).click();
  const before = await Promise.all([
    geometry(rects.nth(0)),
    geometry(rects.nth(1)),
    geometry(rects.nth(2)),
  ]);
  const scale = (await page.getByTestId('design-canvas').boundingBox())!.width / 800;
  const handle = (await page.getByTestId('resize-se').boundingBox())!;
  await drag(
    page,
    { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 },
    { x: handle.x + handle.width / 2 + 47 * scale, y: handle.y + handle.height / 2 + 33 * scale },
  );
  expect((await geometry(rects.nth(0))).width).toBeCloseTo(before[0].width * 1.1, 2);
  expect((await geometry(rects.nth(1))).width).toBeCloseTo(before[1].width * 1.1, 2);
  expect((await geometry(rects.nth(1))).x).toBeCloseTo(100 + (before[1].x - 100) * 1.1, 2);
  expect(await geometry(rects.nth(2))).toEqual(before[2]);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  expect(await geometry(rects.nth(0))).toEqual(before[0]);
  expect(await geometry(rects.nth(1))).toEqual(before[1]);
  const rotationHandle = (await page.getByTestId('rotate-handle').boundingBox())!;
  const center = await canvasPoint(page, 335, 265);
  await drag(
    page,
    {
      x: rotationHandle.x + rotationHandle.width / 2,
      y: rotationHandle.y + rotationHandle.height / 2,
    },
    { x: center.x + 100, y: center.y },
  );
  expect((await geometry(rects.nth(0))).rotation).toBeCloseTo(90, 2);
  expect((await geometry(rects.nth(1))).rotation).toBeCloseTo(90, 2);
  expect(await geometry(rects.nth(2))).toEqual(before[2]);
  await page.keyboard.press('Control+Shift+g');
  await expect(page.getByRole('button', { name: 'Agrupar', exact: true })).toBeVisible();
  await page.mouse.click(blank.x, blank.y);
  await rects.nth(0).click();
  await expect(page.getByText('2 elementos selecionados', { exact: true })).toHaveCount(0);
  await expect(page.locator('.stage-handle')).toHaveCount(8);
});

test('sticky notes place at a chosen position, grow live and move as one object', async ({ page }) => {
  await fixture(page, []);
  await page.getByRole('button', { name: 'Desenho', exact: true }).click();
  const tools = page.getByRole('toolbar', { name: 'Ferramentas de desenho' });
  await tools.getByRole('button', { name: 'Nota adesiva', exact: true }).click();
  await page.getByRole('button', { name: 'Criar nota amarela', exact: true }).click();
  const chosen = await canvasPoint(page, 480, 250);
  await page.mouse.click(chosen.x, chosen.y);
  const note = page.getByTestId('design-canvas').locator('[data-note="true"]');
  const editor = page.getByRole('textbox', { name: 'Editar nota adesiva' });
  await expect(editor).toBeFocused();
  const original = await geometry(note);
  expect(original.x).toBeCloseTo(368, 1);
  await editor.fill('a'.repeat(600));
  await expect.poll(async () => (await geometry(note)).height).toBeGreaterThan(original.height * 2);
  await editor.fill('Minha ideia\ncomeça aqui.');
  await expect.poll(async () => (await geometry(note)).height).toBe(original.height);
  await editor.press('Control+Enter');
  await expect(note).toContainText('Minha ideia');
  await tools.getByRole('button', { name: 'Selecionar', exact: true }).click();
  const start = await canvasPoint(page, original.x + 70, original.y + 70);
  await drag(page, start, { x: start.x + 30, y: start.y + 15 });
  expect((await geometry(note)).x).toBeGreaterThan(original.x);
  await expect(page.getByTestId('design-canvas').locator('[data-element-id]')).toHaveCount(1);
  await page.getByLabel('Cor da nota', { exact: true }).fill('#aedbff');
  await expect(note.locator('path').first()).toHaveAttribute('fill', '#aedbff');
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(note.locator('path').first()).toHaveAttribute('fill', '#fff9a8');
});

test('drawing toolbar keeps the pencil active, erases only strokes and undoes the erase', async ({ page }) => {
  await fixture(page, [element('background', 0, 0, 800, 600, { fill: '#fff5e8' })]);
  await page.getByRole('button', { name: 'Desenho', exact: true }).click();
  const tools = page.getByRole('toolbar', { name: 'Ferramentas de desenho' });
  await tools.getByRole('button', { name: 'Lápis', exact: true }).click();
  await page.getByRole('button', { name: 'Fechar ajustes do desenho' }).click();
  const canvas = page.getByTestId('design-canvas');
  await drag(page, await canvasPoint(page, 260, 200), await canvasPoint(page, 500, 200));
  await drag(page, await canvasPoint(page, 260, 340), await canvasPoint(page, 500, 340));
  await expect(canvas.locator('[data-kind="vector"]')).toHaveCount(2);
  await expect(tools.getByRole('button', { name: 'Lápis', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await tools.getByRole('button', { name: 'Borracha de desenho' }).click();
  await drag(page, await canvasPoint(page, 380, 160), await canvasPoint(page, 380, 240));
  await expect(canvas.locator('[data-kind="vector"]')).toHaveCount(1);
  await expect(canvas.locator('[data-kind="rect"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(canvas.locator('[data-kind="vector"]')).toHaveCount(2);
  await tools.getByRole('button', { name: 'Linha', exact: true }).click();
  await page.getByRole('button', { name: 'Fechar ajustes do desenho' }).click();
  await drag(page, await canvasPoint(page, 280, 440), await canvasPoint(page, 540, 470));
  await expect(canvas.locator('[data-kind="vector"]')).toHaveCount(3);
});

test('drawing tools adapt to a short desktop canvas and stay above the page strip', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 550 });
  await fixture(page, []);
  await page.getByRole('button', { name: 'Desenho', exact: true }).click();
  const tools = page.getByRole('toolbar', { name: 'Ferramentas de desenho' });
  const strip = (await page.locator('.pages-strip').boundingBox())!;
  const box = (await tools.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(strip.y - 8);
  await expect(tools).toHaveCSS('flex-direction', 'column');
  expect(await tools.evaluate(node => node.scrollHeight > node.clientHeight)).toBe(true);
  const zoomBeforeScroll = await page.getByLabel('Zoom', { exact: true }).inputValue();
  await tools.hover();
  await page.mouse.wheel(0, 400);
  await expect.poll(() => tools.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveValue(zoomBeforeScroll);
  for (const button of await tools.getByRole('button').all()) {
    const control = (await button.boundingBox())!;
    expect(control.x).toBeGreaterThanOrEqual(box.x);
    expect(control.x + control.width).toBeLessThanOrEqual(box.x + box.width);
  }
  await tools.getByRole('button', { name: 'Criar assinatura' }).click();
  await expect(page.getByRole('complementary', { name: 'Criar assinatura' })).toBeVisible();
  await page.getByRole('button', { name: 'Fechar assinatura', exact: true }).click();
  await tools.getByRole('button', { name: 'Nota adesiva', exact: true }).click();
  const colors = page.getByRole('group', { name: 'Cores de notas adesivas' });
  const palette = (await colors.boundingBox())!;
  expect(palette.y + palette.height).toBeLessThanOrEqual(strip.y - 8);
  await colors.getByRole('button', { name: 'Criar nota lilás' }).click();
  await expect(page.getByRole('button', { name: 'Cancelar posicionamento' })).toBeVisible();
});

test('Ctrl plus mouse wheel zooms and the element context menu copies, duplicates, and deletes', async ({
  page,
}) => {
  await fixture(page);
  const zoom = page.getByLabel('Zoom', { exact: true });
  await zoom.fill('50');
  const workspace = page.locator('.canvas-workspace');
  const workspaceBox = (await workspace.boundingBox())!;
  await page.mouse.move(workspaceBox.x + 8, workspaceBox.y + 8);
  await page.mouse.wheel(0, -120);
  await page.waitForTimeout(200);
  await expect(zoom).toHaveValue('50');
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -120);
  await expect.poll(async () => Number(await zoom.inputValue())).toBeGreaterThan(50);
  await zoom.fill('50');
  const canvas = page.getByTestId('design-canvas');
  const canvasBox = (await canvas.boundingBox())!;
  await page.mouse.move(canvasBox.x + canvasBox.width / 2, canvasBox.y + canvasBox.height / 2);
  await page.mouse.wheel(0, -120);
  await expect.poll(async () => Number(await zoom.inputValue())).toBeGreaterThan(50);

  await zoom.fill('150');
  const focusedBox = (await canvas.boundingBox())!;
  const pointer = {
    x: focusedBox.x + focusedBox.width * 0.72,
    y: focusedBox.y + focusedBox.height * 0.68,
  };
  const designPoint = {
    x: ((pointer.x - focusedBox.x) / focusedBox.width) * 800,
    y: ((pointer.y - focusedBox.y) / focusedBox.height) * 600,
  };
  await page.mouse.move(pointer.x, pointer.y);
  await page.mouse.wheel(0, -120);
  await expect.poll(async () => Number(await zoom.inputValue())).toBeGreaterThan(150);
  await expect
    .poll(async () => {
      const nextBox = (await canvas.boundingBox())!;
      return ((pointer.x - nextBox.x) / nextBox.width) * 800;
    })
    .toBeCloseTo(designPoint.x, 0);
  await expect
    .poll(async () => {
      const nextBox = (await canvas.boundingBox())!;
      return ((pointer.y - nextBox.y) / nextBox.height) * 600;
    })
    .toBeCloseTo(designPoint.y, 0);
  await page.mouse.wheel(0, 120);
  await expect.poll(async () => Number(await zoom.inputValue())).toBeCloseTo(150, 0);
  await page.keyboard.up('Control');
  expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);

  const rects = canvas.locator('[data-kind="rect"]');
  const first = rects.nth(0);
  const rightClick = async (target: Locator) => {
    const box = (await target.boundingBox())!;
    await page.mouse.click(box.x + 2, box.y + 2, { button: 'right' });
  };
  await rightClick(first);
  await page.getByRole('menuitem', { name: /Copiar/ }).click();
  await page.keyboard.press('Control+v');
  await expect(rects).toHaveCount(4);

  await rightClick(first);
  await page.getByRole('menuitem', { name: /Duplicar/ }).click();
  await expect(rects).toHaveCount(5);

  await rightClick(first);
  await page.getByRole('menuitem', { name: /Excluir/ }).click();
  await expect(rects).toHaveCount(4);

  await rightClick(rects.nth(1));
  await expect(page.getByRole('menuitem', { name: /Excluir/ })).toBeDisabled();

  await zoom.fill('80');
  const burstPoint = (await workspace.boundingBox())!;
  await page.mouse.move(burstPoint.x + burstPoint.width / 2, burstPoint.y + burstPoint.height / 2);
  await page.keyboard.down('Control');
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -120);
  await page.keyboard.up('Control');
  await expect.poll(async () => Number(await zoom.inputValue())).toBeGreaterThan(150);
});

test('dragging snaps text to the center of the space beside an image', async ({ page }) => {
  await fixture(page, [
    element('heading', 70, 180, 160, 60, {
      kind: 'text', text: 'Apresentação', fontSize: 24, fontFamily: 'DM Sans', textAlign: 'center',
    }),
    element('photo', 420, 0, 380, 600, { kind: 'image', src: '/photos/leaves.jpg' }),
  ]);
  await page.getByLabel('Zoom', { exact: true }).fill('50');
  const start = await canvasPoint(page, 150, 210);
  const destination = await canvasPoint(page, 212, 210);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(destination.x, destination.y, { steps: 8 });
  await expect(page.getByTestId('alignment-guide-x')).toHaveAttribute('x1', '210');
  await expect(page.getByTestId('gap-guide-x')).toBeVisible();
  await expect(page.getByTestId('gap-guide-x').getByTestId('gap-distance')).toHaveText(['130 px', '130 px']);
  const heading = page.getByTestId('design-canvas').locator('[data-kind="text"]');
  expect((await geometry(heading)).x).toBeCloseTo(130, 3);
  await page.mouse.up();
  await expect(page.getByTestId('gap-guide-x')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('alignment.png') });
  const blank = await canvasPoint(page, 30, 30);
  await page.mouse.click(blank.x, blank.y);
  await expect(page.getByTestId('gap-guide-x')).toHaveCount(0);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  expect((await geometry(heading)).x).toBe(70);
});

for (const layout of [
  { name: 'left image', image: [0, 0, 380, 600], text: [470, 180],
    start: [550, 210], end: [592, 210], axis: 'x', center: '590', position: 510, distance: '130 px' },
  { name: 'bottom image', image: [0, 380, 800, 220], text: [200, 70],
    start: [280, 100], end: [280, 192], axis: 'y', center: '190', position: 160, distance: '160 px' },
]) {
  test(`free space guides adapt to a ${layout.name}`, async ({ page }) => {
    await fixture(page, [
      element('heading', layout.text[0], layout.text[1], 160, 60, {
        kind: 'text', text: 'Apresentação', fontSize: 24, fontFamily: 'DM Sans', textAlign: 'center',
      }),
      element('photo', layout.image[0], layout.image[1], layout.image[2], layout.image[3], {
        kind: 'image', src: '/photos/leaves.jpg',
      }),
    ]);
    await page.getByLabel('Zoom', { exact: true }).fill('50');
    const start = await canvasPoint(page, layout.start[0], layout.start[1]);
    const end = await canvasPoint(page, layout.end[0], layout.end[1]);
    await drag(page, start, end);
    await expect(page.getByTestId(`alignment-guide-${layout.axis}`)).toHaveAttribute(`${layout.axis}1`, layout.center);
    await expect(page.getByTestId(`gap-guide-${layout.axis}`).getByTestId('gap-distance'))
      .toHaveText([layout.distance, layout.distance]);
    const actual = await geometry(page.getByTestId('design-canvas').locator('[data-kind="text"]'));
    expect(actual[layout.axis as 'x' | 'y']).toBeCloseTo(layout.position, 3);
  });
}

test('typography composition inserts the same editable text and fonts as its preview', async ({ page }) => {
  await fixture(page, []);
  await page.locator('.editor-rail').getByRole('button', { name: 'Texto', exact: true }).click();
  const preset = page.getByRole('button', { name: 'Inserir composição Essência editorial', exact: true });
  await expect(preset).toContainText('Menos,');
  await expect(preset).toContainText('mas melhor.');
  await preset.click();
  const canvas = page.getByTestId('design-canvas');
  await expect(canvas.locator('[data-element-id]')).toHaveCount(4);
  await expect(canvas).toContainText('Menos,mas melhor.');
  await expect(canvas.locator('text[font-family="Playfair Display"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(canvas.locator('[data-element-id]')).toHaveCount(0);
});

test('new photographic template applies with its photo and editable text', async ({ page }) => {
  await fixture(page, []);
  await page.getByTitle('Aplicar modelo Arquitetura essencial · Post editorial', { exact: true }).click();
  const canvas = page.getByTestId('design-canvas');
  await expect(canvas.locator('[data-kind="image"]')).toHaveCount(1);
  await expect(canvas.locator('image')).toHaveAttribute('href', '/photos/editorial-architecture.jpg');
  await expect(canvas).toContainText('Espaços para');
  await expect(canvas.locator('[data-kind="text"]')).toHaveCount(4);
});

test.describe('mobile canvas navigation', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('reorders pages with touch arrows while thumbnails scroll without overflowing the screen', async ({ page }) => {
    await pageOrderFixture(page, 6);
    await page.locator('.editor-rail > button.active').click();
    await page.getByRole('button', { name: 'Ir para página 6', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Mover página para depois' })).toBeDisabled();
    await page.getByRole('button', { name: 'Mover página para antes' }).tap();
    await expect(page.locator('.page-thumbnail svg text')).toHaveText(['Quadro 1', 'Quadro 2', 'Quadro 3', 'Quadro 4', 'Quadro 6', 'Quadro 5']);
    await expect(page.getByTestId('design-canvas')).toContainText('Quadro 6');
    await expect(page.locator('.page-thumbnail[aria-current="page"]')).toHaveAttribute('aria-label', 'Ir para página 5');
    const actions = (await page.getByRole('group', { name: 'Ações da página' }).boundingBox())!;
    expect(actions.x + actions.width).toBeLessThanOrEqual(390);
    await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
    await expect(page.locator('.page-thumbnail[aria-current="page"]')).toHaveAttribute('aria-label', 'Ir para página 6');
    await expect(page.getByTestId('design-canvas')).toContainText('Quadro 6');
  });

  test('photo frames fill and crop on mobile without overflowing the dialog', async ({ page }) => {
    await fixture(page, [element('frame', 200, 100, 200, 300, { kind: 'image', imageFrame: 'arch' })]);
    await page.locator('.editor-rail > button.active').click();
    const location = await canvasPoint(page, 300, 200);
    await page.touchscreen.tap(location.x, location.y);
    await page.getByRole('button', { name: 'Adicionar imagem', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('tab', { name: 'Fotos', exact: true }).click();
    await dialog.getByRole('button', { name: /Usar foto/ }).first().click();
    const frame = page.getByTestId('design-canvas').locator('[data-image-frame]');
    await expect(frame.locator('image')).toHaveCount(1);
    await page.getByRole('button', { name: 'Enquadrar imagem', exact: true }).click();
    await page.getByRole('slider', { name: 'Zoom da imagem' }).fill('1.8');
    const preview = await page.getByRole('img', { name: 'Prévia do enquadramento' }).boundingBox();
    expect(preview!.x).toBeGreaterThanOrEqual(0);
    expect(preview!.x + preview!.width).toBeLessThanOrEqual(390);
    await page.getByRole('button', { name: 'Aplicar enquadramento', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(frame).toHaveAttribute('data-image-frame', 'arch');
  });

  test('a tap selects the page background while a pan keeps it deselected', async ({ page }) => {
    await fixture(page, []);
    await page.locator('.editor-rail > button.active').click();
    await page.getByLabel('Zoom', { exact: true }).fill('35');
    const blank = await canvasPoint(page, 100, 100);
    await page.touchscreen.tap(blank.x, blank.y);
    await expect(page.locator('.stage-surface')).toHaveAttribute('data-background-selected', 'true');
    await expect(page.getByLabel('Cor da página', { exact: true })).toBeVisible();
    const client = await page.context().newCDPSession(page);
    const touch = (dx: number) => [{ id: 1, x: blank.x + dx, y: blank.y, radiusX: 2, radiusY: 2, force: 1 }];
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touch(0) });
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touch(30) });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.locator('.stage-surface')).not.toHaveAttribute('data-background-selected', 'true');
  });

  test('a second touch on text remains draggable and only two completed taps start editing', async ({ page }) => {
    await fixture(page);
    await page.locator('.editor-rail > button.active').click();
    await page.getByLabel('Zoom', { exact: true }).fill('35');
    const text = page.getByTestId('design-canvas').locator('[data-kind="text"]');
    const original = await geometry(text);
    const editor = page.getByRole('textbox', { name: 'Editar texto no design' });
    let location = await canvasPoint(page, 240, 480);
    await page.touchscreen.tap(location.x, location.y);
    location = await canvasPoint(page, 240, 480);
    const client = await page.context().newCDPSession(page);
    const touch = (dx: number, dy: number) => [{ id: 1, x: location.x + dx, y: location.y + dy, radiusX: 2, radiusY: 2, force: 1 }];
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touch(0, 0) });
    await expect(editor).toHaveCount(0);
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touch(15, -6) });
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touch(35, -12) });
    await expect(editor).toHaveCount(0);
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(editor).toHaveCount(0);
    const moved = await geometry(text);
    expect(moved.x).toBeGreaterThan(original.x + 80);
    await expect(text).toContainText('Texto original');
    const first = await canvasPoint(page, moved.x + moved.width / 2, moved.y + moved.height / 2);
    await page.touchscreen.tap(first.x, first.y);
    await expect(editor).toHaveCount(0);
    const second = await canvasPoint(page, moved.x + moved.width / 2, moved.y + moved.height / 2);
    await page.touchscreen.tap(second.x, second.y);
    await expect(editor).toBeFocused();
    await client.detach();
  });

  test('mobile notes place with a tap, focus typing and grow without horizontal page overflow', async ({ page }) => {
    await fixture(page, []);
    await page.getByRole('button', { name: 'Desenho', exact: true }).click();
    const tools = page.getByRole('toolbar', { name: 'Ferramentas de desenho' });
    await tools.getByRole('button', { name: 'Nota adesiva', exact: true }).click();
    await page.getByRole('button', { name: 'Criar nota rosa' }).click();
    await page.getByLabel('Zoom', { exact: true }).fill('35');
    const chosen = await canvasPoint(page, 400, 280);
    await page.touchscreen.tap(chosen.x, chosen.y);
    const editor = page.getByRole('textbox', { name: 'Editar nota adesiva' });
    await expect(editor).toBeFocused();
    const height = (await editor.boundingBox())!.height;
    await editor.fill('Uma ideia que cresce.\n'.repeat(18));
    await expect.poll(async () => (await editor.boundingBox())!.height).toBeGreaterThan(height * 2);
    const blank = await canvasPoint(page, 740, 70);
    await page.touchscreen.tap(blank.x, blank.y);
    await expect(editor).toHaveCount(0);
    await expect(page.getByTestId('design-canvas').locator('[data-note="true"]')).toContainText('Uma ideia que cresce.');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test('mobile signature pad accepts finger strokes, clears them and places a reusable signature', async ({ page }) => {
    await fixture(page, []);
    await page.getByRole('button', { name: 'Desenho', exact: true }).click();
    await page.getByRole('toolbar', { name: 'Ferramentas de desenho' }).getByRole('button', { name: 'Criar assinatura' }).click();
    const panel = page.getByRole('complementary', { name: 'Criar assinatura' });
    await panel.getByRole('tab', { name: 'Desenho', exact: true }).click();
    const pad = panel.getByLabel('Área para desenhar assinatura');
    const client = await page.context().newCDPSession(page);
    const draw = async () => {
      const box = (await pad.boundingBox())!;
      const touch = (x: number, y: number) => [{ id: 1, x: box.x + x, y: box.y + y, radiusX: 2, radiusY: 2, force: 1 }];
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touch(30, 80) });
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touch(80, 30) });
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touch(190, 90) });
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await draw();
    const insert = panel.getByRole('button', { name: 'Usar assinatura', exact: true });
    await expect(insert).toBeEnabled();
    await panel.getByRole('button', { name: 'Limpar', exact: true }).click();
    await expect(insert).toBeDisabled();
    await draw();
    await insert.click();
    const location = await canvasPoint(page, 400, 260);
    await page.touchscreen.tap(location.x, location.y);
    await expect(page.getByTestId('design-canvas').locator('[data-kind="vector"]')).toHaveCount(1);
    await page.getByRole('toolbar', { name: 'Ferramentas de desenho' }).getByRole('button', { name: 'Criar assinatura' }).click();
    await expect(panel.getByRole('button', { name: 'Usar assinatura salva 1' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await client.detach();
  });

  test('finger resizing tolerates missing the visible dot without moving the element underneath', async ({ page }) => {
    await fixture(page, [
      element('behind', 80, 80, 520, 400),
      element('photo', 100, 100, 240, 160, { kind: 'image', src: '/photos/leaves.jpg' }),
    ]);
    await page.locator('.editor-rail > button.active').click();
    await page.getByLabel('Zoom', { exact: true }).fill('35');
    const canvas = page.getByTestId('design-canvas');
    const image = canvas.locator('[data-kind="image"]');
    const behind = canvas.locator('[data-kind="rect"]');
    const before = await geometry(image);
    const beforeBehind = await geometry(behind);
    const center = await canvasPoint(page, 220, 180);
    await page.touchscreen.tap(center.x, center.y);
    const handle = (await page.getByTestId('resize-e').boundingBox())!;
    const x = handle.x + handle.width / 2 + 14, y = handle.y + handle.height / 2;
    const client = await page.context().newCDPSession(page);
    const touch = (nextX: number) => [{ id: 1, x: nextX, y, radiusX: 2, radiusY: 2, force: 1 }];
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touch(x) });
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touch(x + 12) });
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touch(x + 24) });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(async () => (await geometry(image)).width).toBeCloseTo(before.width + 24 / 0.35, 1);
    expect((await geometry(image)).height).toBe(before.height);
    expect(await geometry(behind)).toEqual(beforeBehind);
    const otherPoint = await canvasPoint(page, 450, 380);
    await page.touchscreen.tap(otherPoint.x, otherPoint.y);
    await page.keyboard.press('ArrowRight');
    expect((await geometry(behind)).x).toBe(beforeBehind.x + 1);
    await client.detach();
  });

  for (const front of ['image', 'text'] as const) {
    test(`overlapping layers on mobile select and double tap the front ${front}`, async ({ page }) => {
      await fixture(page, overlappingElements(front));
      await page.locator('.editor-rail > button.active').click();
      await page.getByLabel('Zoom', { exact: true }).fill('35');
      const overlap = await canvasPoint(page, 165, 155);
      await page.touchscreen.tap(overlap.x, overlap.y);
      const editor = page.getByRole('textbox', { name: 'Editar texto no design' });
      await expect(editor).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Fonte', exact: true })).toHaveCount(front === 'text' ? 1 : 0);
      const second = await canvasPoint(page, 165, 155);
      await page.touchscreen.tap(second.x, second.y);
      if (front === 'text') await expect(editor).toBeFocused();
      else await expect(editor).toHaveCount(0);
    });
  }

  test('mobile panel follows touch dragging and can be pulled down to close', async ({ page }) => {
    await fixture(page);
    const panel = page.locator('.panel-holder');
    const handle = page.getByRole('separator', { name: 'Ajustar altura do painel' });
    const original = (await panel.boundingBox())!.height;
    const client = await page.context().newCDPSession(page);
    const moveHandle = async (dy: number) => {
      const box = (await handle.boundingBox())!;
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      const touch = (nextY: number) => [{ id: 1, x, y: nextY, radiusX: 2, radiusY: 2, force: 1 }];
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touch(y) });
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touch(y + dy) });
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await moveHandle(-100);
    await expect.poll(async () => (await panel.boundingBox())!.height).toBeGreaterThan(original + 80);
    await moveHandle(130);
    await expect.poll(async () => (await panel.boundingBox())!.height).toBeLessThan(original);
    await handle.press('Home');
    await expect.poll(async () => (await panel.boundingBox())!.height).toBeCloseTo(160, 0);
    await moveHandle(90);
    await expect(panel).toBeHidden();
    await expect(page.locator('.editor-footer')).toBeVisible();
    await client.detach();
  });

  test('two finger taps on text open a focused editor and outside tap saves', async ({ page }) => {
    await fixture(page);
    await page.locator('.editor-rail > button.active').click();
    await page.getByLabel('Zoom', { exact: true }).fill('35');
    const editor = page.getByRole('textbox', { name: 'Editar texto no design' });
    const location = await canvasPoint(page, 240, 480);
    await page.touchscreen.tap(location.x, location.y);
    await expect(editor).toHaveCount(0);
    const second = await canvasPoint(page, 240, 480);
    await page.touchscreen.tap(second.x, second.y);
    await expect(editor).toBeFocused();
    await editor.fill('Editado pelo celular');
    const blank = await canvasPoint(page, 30, 30);
    await page.touchscreen.tap(blank.x, blank.y);
    await expect(editor).toHaveCount(0);
    await expect(page.getByTestId('design-canvas').locator('[data-kind="text"]')).toContainText('Editado pelo celular');
    await expect(page.locator('.stage-handle')).toHaveCount(0);
  });

  test('pinch zooms around the fingers and dragging blank canvas pans it', async ({ page }) => {
    await fixture(page);
    await page.locator('.editor-rail > button.active').click();
    const zoom = page.getByLabel('Zoom', { exact: true });
    await zoom.fill('50');
    const canvas = page.getByTestId('design-canvas');
    const box = (await canvas.boundingBox())!;
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const client = await page.context().newCDPSession(page);
    const dispatch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: object[]) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints });
    const touch = (id: number, x: number, y: number) => ({ id, x, y, radiusX: 2, radiusY: 2, force: 1 });

    await dispatch('touchStart', [touch(1, center.x - 20, center.y), touch(2, center.x + 20, center.y)]);
    await dispatch('touchMove', [touch(1, center.x - 50, center.y), touch(2, center.x + 50, center.y)]);
    await dispatch('touchEnd', []);
    await expect.poll(async () => Number(await zoom.inputValue())).toBeGreaterThan(100);

    const workspace = page.locator('.canvas-workspace');
    const before = await workspace.evaluate((node) => node.scrollLeft);
    const afterZoom = (await canvas.boundingBox())!;
    const panPoint = { x: afterZoom.x + afterZoom.width / 2, y: afterZoom.y + afterZoom.height / 2 };
    await dispatch('touchStart', [touch(3, panPoint.x, panPoint.y)]);
    await dispatch('touchMove', [touch(3, panPoint.x - 35, panPoint.y)]);
    await dispatch('touchEnd', []);
    await expect.poll(() => workspace.evaluate((node) => node.scrollLeft)).toBeGreaterThan(before + 20);
    await client.detach();
  });
});
