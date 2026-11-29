import { expect, it } from 'vitest';
import { a4Scale, A4_RASTER_LIMIT, A4_PDF_LIMIT, PRINT_DPI, printStrips } from '../src/printQuality';
it('fits all A4 print resolutions in the raster budget while preserving physical proportions', () => {
  for (const dpi of PRINT_DPI) {
    const scale = a4Scale(dpi, 2100);
    const width = Math.round(2100 * scale), height = Math.round(2970 * scale);
    expect(width * height).toBeLessThan(dpi > 600 ? A4_PDF_LIMIT : A4_RASTER_LIMIT);
    expect(width / dpi * 25.4).toBeCloseTo(210, 0);
    expect(height / dpi * 25.4).toBeCloseTo(297, 0);
  }
  expect(Math.round(2100 * a4Scale(300, 2100))).toBe(2480);
  expect(Math.round(2970 * a4Scale(600, 2100))).toBe(7016);
});

it('covers every 1200 dpi pixel exactly once with bounded strips', () => {
  const width = Math.round(2100 * a4Scale(1200, 2100));
  const height = Math.round(2970 * a4Scale(1200, 2100));
  expect([width,height]).toEqual([9921,14031]);
  const strips = printStrips(width,height);
  let end = 0;
  for (const strip of strips) {
    expect(strip.top).toBe(end);
    expect(strip.height * width).toBeLessThanOrEqual(4_000_000);
    end += strip.height;
  }
  expect(end).toBe(height);
});
