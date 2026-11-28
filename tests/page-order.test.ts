import { describe, expect, it } from 'vitest';
import { blankPage, element } from '../src/model';
import { reorderPages } from '../src/pageOrder';

describe('page ordering', () => {
  it('moves complete pages in both directions without changing their content or identities', () => {
    const pages = ['A', 'B', 'C', 'D'].map(name => ({ ...blankPage(), name, elements: [element('text', { text: name })] }));
    const snapshot = structuredClone(pages);
    const last = reorderPages(pages, pages[0].id, pages[3].id, 'after');
    expect(last.map(page => page.name)).toEqual(['B', 'C', 'D', 'A']);
    expect(last[3]).toBe(pages[0]);
    expect(pages).toEqual(snapshot);
    const first = reorderPages(last, pages[3].id, pages[1].id, 'before');
    expect(first.map(page => page.name)).toEqual(['D', 'B', 'C', 'A']);
    expect(first.flatMap(page => page.elements)).toEqual([pages[3], pages[1], pages[2], pages[0]].flatMap(page => page.elements));
  });

  it('treats adjacent drops, a drop on itself and missing pages as no-ops', () => {
    const pages = [blankPage(), blankPage()];
    expect(reorderPages(pages, pages[0].id, pages[1].id, 'before')).toBe(pages);
    expect(reorderPages(pages, pages[1].id, pages[0].id, 'after')).toBe(pages);
    expect(reorderPages(pages, pages[0].id, pages[0].id, 'after')).toBe(pages);
    expect(reorderPages(pages, 'missing', pages[0].id, 'after')).toBe(pages);
    expect(reorderPages(pages, pages[0].id, 'missing', 'before')).toBe(pages);
  });
});
