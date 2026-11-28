import type { DesignPage } from './model';

export type PagePlacement = 'before' | 'after';

/** Move the complete page; keep its identity, objects and media intact. */
export function reorderPages(pages: DesignPage[], sourceId: string, targetId: string, placement: PagePlacement): DesignPage[] {
  if (sourceId === targetId) return pages;
  const source = pages.find(page => page.id === sourceId);
  if (!source || !pages.some(page => page.id === targetId)) return pages;
  const result = pages.filter(page => page.id !== sourceId);
  const target = result.findIndex(page => page.id === targetId);
  result.splice(target + (placement === 'after' ? 1 : 0), 0, source);
  return result.every((page, index) => page === pages[index]) ? pages : result;
}
