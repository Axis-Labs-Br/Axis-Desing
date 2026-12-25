import { describe, expect, it } from 'vitest';
import { createBackgroundMask, detectCornerBackground } from '../src/backgroundRemoval';
import { adjustMaskConfidence, composeEditedMask, normalizeSegmentationMask, paintMaskDab } from '../src/backgroundRemovalEditing';

function rgba(width: number, height: number, color: [number, number, number]) {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let offset = 0; offset < pixels.length; offset += 4) {
    pixels.set([...color, 255], offset);
  }
  return pixels;
}

describe('remoção local de fundo', () => {
  it('detecta a cor repetida nos cantos e só remove a região conectada', () => {
    const width = 5;
    const height = 5;
    const pixels = rgba(width, height, [240, 240, 240]);
    for (let y = 1; y < 4; y++) {
      for (let x = 1; x < 4; x++) pixels.set([220, 35, 50, 255], (y * width + x) * 4);
    }
    // A mesma cor do fundo, isolada dentro do objeto, deve ser preservada.
    pixels.set([240, 240, 240, 255], (2 * width + 2) * 4);

    const background = detectCornerBackground(pixels, width, height);
    const mask = createBackgroundMask(pixels, width, height, background, 8, 0);

    expect(background).toMatchObject({ r: 240, g: 240, b: 240 });
    expect(mask[0]).toBe(0);
    expect(mask[2 * width + 2]).toBe(255);
    expect(mask[width + 1]).toBe(255);
    const allBorders = createBackgroundMask(pixels, width, height, background, 8, 0, true);
    expect(allBorders[2 * width + 2]).toBe(255);
  });

  it('suaviza pixels de borda próximos à cor escolhida', () => {
    const pixels = rgba(3, 1, [100, 100, 100]);
    pixels.set([120, 120, 120, 255], 4);
    pixels.set([230, 20, 20, 255], 8);

    const mask = createBackgroundMask(
      pixels,
      3,
      1,
      { r: 100, g: 100, b: 100, sampleX: 0, sampleY: 0 },
      10,
      40,
    );

    expect(mask[0]).toBe(0);
    expect(mask[1]).toBe(64);
    expect(mask[2]).toBe(255);
  });

  it('remove o fundo dividido pelo objeto sem exigir uma seleção em cada lado', () => {
    const pixels = rgba(7, 5, [240, 240, 240]);
    for (let y = 0; y < 5; y++) pixels.set([220, 35, 50, 255], (y * 7 + 3) * 4);
    const color = { r: 240, g: 240, b: 240, sampleX: 0, sampleY: 0 };
    expect(createBackgroundMask(pixels, 7, 5, color, 8, 0)[6]).toBe(255);
    const mask = createBackgroundMask(pixels, 7, 5, color, 8, 0, true);
    expect(mask[0]).toBe(0);
    expect(mask[6]).toBe(0);
    expect(mask[3]).toBe(255);
  });
});

describe('qualidade e correções do recorte', () => {
  it('preserva transparências graduais nos ajustes padrão', () => {
    for (let alpha = 0; alpha <= 255; alpha++) expect(adjustMaskConfidence(alpha, 50, 18)).toBe(alpha);
    expect(adjustMaskConfidence(100, 75, 18)).toBeLessThan(100);
    expect(adjustMaskConfidence(100, 25, 18)).toBeGreaterThan(100);
    expect(adjustMaskConfidence(0, 0, 48)).toBe(0);
    expect(adjustMaskConfidence(255, 100, 48)).toBe(255);
  });

  it('não transforma diferenças mínimas de confiança em um recorte totalmente opaco', () => {
    expect([...normalizeSegmentationMask([0.1, 0.11, 0.5])]).toEqual([26, 28, 128]);
    expect([...normalizeSegmentationMask([0.5, 0.5])]).toEqual([128, 128]);
    expect([...normalizeSegmentationMask([0, 0])]).toEqual([0, 0]);
    expect(() => normalizeSegmentationMask([0, NaN])).toThrow(/inválido/);
  });

  it('permite apagar, restaurar e apagar novamente, inclusive sobre fundo já removido', () => {
    const remove = new Uint8Array(25).fill(255);
    const restore = new Uint8Array(25);
    const base = new Uint8Array(25);
    base[12] = 180;
    const output = new Uint8ClampedArray(100);
    const paint = (action: 'remove' | 'restore') => {
      paintMaskDab(remove, restore, 5, 5, { x: 2, y: 2 }, 1.5, action, 100);
      composeEditedMask(base, remove, restore, output);
      return output[12 * 4 + 3];
    };
    expect(paint('remove')).toBe(0);
    expect(paint('restore')).toBe(255);
    expect(output[11 * 4 + 3]).toBe(255);
    expect(paint('remove')).toBe(0);
    expect(output[11 * 4 + 3]).toBe(0);
  });

  it('limita o pincel ao círculo mostrado e permite bordas suaves', () => {
    const remove = new Uint8Array(81).fill(255);
    const restore = new Uint8Array(81);
    paintMaskDab(remove, restore, 9, 9, { x: 4, y: 4 }, 3, 'remove', 0);
    expect(remove[4 * 9 + 4]).toBe(0);
    expect(remove[4 * 9 + 6]).toBeGreaterThan(0);
    expect(remove[4 * 9 + 6]).toBeLessThan(255);
    expect(remove[4 * 9 + 8]).toBe(255);
    expect(remove[0]).toBe(255);
  });
});
