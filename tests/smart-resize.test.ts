import { describe, expect, it } from 'vitest';
import { createDocument, element } from '../src/model';
import { createAdaptedCopy } from '../src/smartResize';

describe('smart format copies', () => {
  it('creates an independent copy, preserves every page, and fits rotated content in the target format', () => {
    const original = createDocument('Campanha', 1200, 800);
    original.pages[0].elements = [
      element('text', { x: 180, y: 150, width: 360, height: 100, fontSize: 40, text: 'Novidade' }),
      element('image', { x: 650, y: 220, width: 350, height: 420, rotation: 12, imageAdjustments: {
        brightness: 110, contrast: 100, saturation: 125, temperature: 10, blur: 0,
      } }),
    ];
    original.pages.push({ ...original.pages[0], id: 'page-two', name: 'Página 2', elements: [element('ellipse', { x: 80, y: 60, width: 120, height: 120 })] });
    const snapshot = structuredClone(original);

    const copy = createAdaptedCopy(original, 1080, 1920, 'Story e Reels');

    expect(copy).not.toBe(original);
    expect(copy.id).not.toBe(original.id);
    expect(copy.title).toBe('Campanha — Story e Reels');
    expect([copy.width, copy.height]).toEqual([1080, 1920]);
    expect(copy.pages).toHaveLength(2);
    expect(copy.pages[0].elements[1].imageAdjustments).toEqual(original.pages[0].elements[1].imageAdjustments);
    expect(copy.pages[0].elements[0].width).toBeGreaterThan(original.pages[0].elements[0].width);
    expect(copy.pages[0].elements[1].y - copy.pages[0].elements[0].y).toBeGreaterThan(400);
    expect(original).toEqual(snapshot);

    for (const page of copy.pages) for (const item of page.elements) {
      expect(Number.isFinite(item.x)).toBe(true);
      expect(Number.isFinite(item.y)).toBe(true);
      expect(item.width).toBeGreaterThan(0);
      expect(item.height).toBeGreaterThan(0);
    }
  });

  it('rejects dimensions outside the project limits', () => {
    const original = createDocument();
    expect(() => createAdaptedCopy(original, 20, 1000, 'Inválido')).toThrow('Escolha um formato entre 100 e 8.000 px.');
  });
});


it('marks an explicit A4 preset with physical sizing while leaving pixel-only formats unchanged', () => {
  const source = createDocument('Post', 1080, 1080);
  const result = createAdaptedCopy(source, 2100, 2970, 'Documento A4', 'a4');
  expect(result.printFormat).toBe('a4');
  expect(source.printFormat).toBeUndefined();
  expect(createAdaptedCopy(result, 1920,1080,'Apresentação').printFormat).toBeUndefined();
  expect(() => createAdaptedCopy(source,1920,1080,'Inválido','a4')).toThrow();
});
