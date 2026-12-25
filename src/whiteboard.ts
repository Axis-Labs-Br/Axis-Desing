import type { DesignDocument, DesignElement } from './model';
import { skewVector } from './elementGeometry';

// World coordinates stay independent of the camera and of exported image sizes.
export const WHITEBOARD_RADIUS = 1000000;
export const WHITEBOARD_WORLD = { x: -WHITEBOARD_RADIUS, y: -WHITEBOARD_RADIUS, width: WHITEBOARD_RADIUS * 2, height: WHITEBOARD_RADIUS * 2 };

export function contentBounds(elements: DesignElement[], padding = 32) {
  const visible = elements.filter(element => !element.hidden);
  if (!visible.length) return null;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const element of visible) {
    const angle = element.rotation * Math.PI / 180;
    const cx = element.x + element.width / 2, cy = element.y + element.height / 2;
    const stroke = (element.strokeWidth ?? 0) / 2;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const point = skewVector({ x: x * element.width / 2, y: y * element.height / 2 }, element.skewX ?? 0, element.skewY ?? 0);
      const rotatedX = point.x * Math.cos(angle) - point.y * Math.sin(angle);
      const rotatedY = point.x * Math.sin(angle) + point.y * Math.cos(angle);
      left = Math.min(left, cx + rotatedX - stroke); top = Math.min(top, cy + rotatedY - stroke);
      right = Math.max(right, cx + rotatedX + stroke); bottom = Math.max(bottom, cy + rotatedY + stroke);
    }
  }
  const x = Math.floor(left - padding), y = Math.floor(top - padding);
  return { x, y, width: Math.max(1, Math.ceil(right + padding) - x), height: Math.max(1, Math.ceil(bottom + padding) - y) };
}

/** A render-only view. The saved project keeps its original world coordinates. */
export function whiteboardView(doc: DesignDocument, selection?: { pageIndex: number; ids: string[] }, padding = 32): DesignDocument {
  if (doc.mode !== 'whiteboard' && !selection) return doc;
  const pages = selection
    ? [{ ...doc.pages[selection.pageIndex], elements: doc.pages[selection.pageIndex].elements.filter(element => selection.ids.includes(element.id)) }]
    : doc.pages;
  const box = contentBounds(pages.flatMap(page => page.elements), padding) ?? { x: 0, y: 0, width: doc.width, height: doc.height };
  return { ...doc, mode: undefined, printFormat: undefined, width: box.width, height: box.height,
    pages: pages.map(page => ({ ...page, elements: page.elements.filter(element => !element.hidden)
      .map(element => ({ ...element, x: element.x - box.x, y: element.y - box.y })) })),
  };
}
