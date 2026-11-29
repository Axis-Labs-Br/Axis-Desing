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
  // Centimeter conversions may land a few ulps above an integer; avoid adding a phantom pixel.
  const stable = (value: number) => Math.abs(value - Math.round(value)) < 1e-7 ? Math.round(value) : value;
  const x = Math.floor(stable(left - padding)), y = Math.floor(stable(top - padding));
  return { x, y, width: Math.max(1, Math.ceil(stable(right + padding)) - x), height: Math.max(1, Math.ceil(stable(bottom + padding)) - y) };
}

export type RenderDocument = DesignDocument & { exportSizeMm?: {width: number; height: number} };
/** Physical size belongs to the temporary render view, never the saved project. */
export function exportPhysicalSize(doc: RenderDocument) {
  return doc.printFormat === 'a4' ? {width:210,height:297} : doc.exportSizeMm;
}
/** A render-only view. The saved project keeps its original world coordinates. */
export function whiteboardView(doc: RenderDocument, selection?: { pageIndex: number; ids: string[] }, padding = 32): RenderDocument {
  if (doc.mode !== 'whiteboard' && !selection) return doc;
  const pages = selection
    ? [{ ...doc.pages[selection.pageIndex], elements: doc.pages[selection.pageIndex].elements.filter(element => selection.ids.includes(element.id)) }]
    : doc.pages;
  const box = contentBounds(pages.flatMap(page => page.elements), padding) ?? { x: 0, y: 0, width: doc.width, height: doc.height };
  const physical = exportPhysicalSize(doc);
  return { ...doc, mode: undefined, printFormat: undefined,
    exportSizeMm: physical ? {width:box.width / doc.width * physical.width, height:box.height / doc.height * physical.height} : undefined,
    width: box.width, height: box.height,
    pages: pages.map(page => ({ ...page, elements: page.elements.filter(element => !element.hidden)
      .map(element => ({ ...element, x: element.x - box.x, y: element.y - box.y })) })),
  };
}
