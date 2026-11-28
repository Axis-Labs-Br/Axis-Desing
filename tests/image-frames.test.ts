import { describe, expect, it } from 'vitest';
import { createDocument, element, parseDocument } from '../src/model';
import { frameImageLayout, imageFrames } from '../src/imageFrames';

describe('image frames', () => {
  it('preserves empty and filled shapes, source dimensions and focal point in portable documents', () => {
    const doc = createDocument();
    doc.pages[0].elements = imageFrames.flatMap(frame => [
      element('image', { imageFrame: frame.id }),
      element('image', { imageFrame: frame.id, src: '/photos/leaves.jpg', imageSize: { width: 1200, height: 800 }, imageCrop: { zoom: 2, x: 0.15, y: 0.9 } }),
    ]);
    const parsed = parseDocument(JSON.parse(JSON.stringify(doc)));
    expect(parsed.pages[0].elements.map(e => [e.imageFrame, e.src, e.imageSize, e.imageCrop]))
      .toEqual(doc.pages[0].elements.map(e => [e.imageFrame, e.src, e.imageSize, e.imageCrop]));
  });

  it.each([
    { imageFrame: 'unknown' }, { kind: 'rect', imageFrame: 'circle' },
    { imageFrame: 'circle', imageCrop: { zoom: 0.5, x: 0, y: 0 } },
    { imageFrame: 'circle', imageCrop: { zoom: 6, x: 0, y: 0 } },
    { imageFrame: 'circle', imageCrop: { zoom: 1, x: 2, y: 0 } },
    { imageFrame: 'circle', imageCrop: { zoom: 1, x: 0, y: -1 } },
    { imageFrame: 'circle', imageSize: { width: 0, height: 40 } },
  ])('rejects malformed frame data %j', patch => {
    const doc = createDocument();
    doc.pages[0].elements = [{ ...element('image'), ...patch } as ReturnType<typeof element>];
    expect(() => parseDocument(JSON.parse(JSON.stringify(doc)))).toThrow();
  });

  it('covers portrait, landscape and square frames at all focal extremes without empty edges', () => {
    for (const [width, height] of [[100, 300], [300, 100], [200, 200]])
      for (const [sourceWidth, sourceHeight] of [[1200, 800], [800, 1200]])
        for (const zoom of [1, 1.5, 5]) for (const x of [0, 0.5, 1]) for (const y of [0, 0.5, 1]) {
          const result = frameImageLayout({ width, height, imageSize: { width: sourceWidth, height: sourceHeight }, imageCrop: { zoom, x, y } });
          expect(result.x).toBeLessThanOrEqual(0);
          expect(result.y).toBeLessThanOrEqual(0);
          expect(result.x + result.width).toBeGreaterThanOrEqual(width - 1e-9);
          expect(result.y + result.height).toBeGreaterThanOrEqual(height - 1e-9);
          expect(result.width / result.height).toBeCloseTo(sourceWidth / sourceHeight);
        }
  });
});
