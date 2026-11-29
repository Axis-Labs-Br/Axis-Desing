import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { premiumEditorialDecks } from '../src/premiumEditorialDecks';
import { createDocument, parseDocument } from '../src/model';
describe('editorial architecture presentation', () => {
  it('contains eight complete, portable editable slides within the canvas', () => {
    const deck = premiumEditorialDecks[0];
    expect(deck.pages).toHaveLength(8);
    expect(() =>
      parseDocument({ ...createDocument(deck.title, deck.width, deck.height), pages: deck.pages }),
    ).not.toThrow();
    for (const page of deck.pages!) {
      expect(page.elements.some((e) => e.kind === 'text')).toBe(true);
      for (const item of page.elements) {
        expect(item.x).toBeGreaterThanOrEqual(0);
        expect(item.y).toBeGreaterThanOrEqual(0);
        expect(item.x + item.width).toBeLessThanOrEqual(1920);
        expect(item.y + item.height).toBeLessThanOrEqual(1080);
        if (item.kind === 'image') expect(existsSync('public' + item.src)).toBe(true);
      }
    }
  });
});
