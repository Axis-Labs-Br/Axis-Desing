import { duplicateDocument } from './model';
import type { DesignDocument, DesignElement } from './model';

interface Bounds { left: number; top: number; right: number; bottom: number }

function elementBounds(element: DesignElement): Bounds {
  const radians = (element.rotation * Math.PI) / 180;
  const halfWidth = element.width / 2;
  const halfHeight = element.height / 2;
  const extentX = Math.abs(Math.cos(radians)) * halfWidth + Math.abs(Math.sin(radians)) * halfHeight;
  const extentY = Math.abs(Math.sin(radians)) * halfWidth + Math.abs(Math.cos(radians)) * halfHeight;
  const centerX = element.x + halfWidth;
  const centerY = element.y + halfHeight;
  return {
    left: centerX - extentX,
    top: centerY - extentY,
    right: centerX + extentX,
    bottom: centerY + extentY,
  };
}

function contentBounds(elements: DesignElement[], width: number, height: number): Bounds {
  const visible = elements.filter((element) => !element.hidden);
  if (!visible.length) return { left: 0, top: 0, right: width, bottom: height };
  const bounds = visible.map(elementBounds);
  return {
    left: Math.min(...bounds.map((item) => item.left)),
    top: Math.min(...bounds.map((item) => item.top)),
    right: Math.max(...bounds.map((item) => item.right)),
    bottom: Math.max(...bounds.map((item) => item.bottom)),
  };
}

function overlaps(a: Bounds, b: Bounds) {
  const width = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const height = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const smallerArea = Math.min((a.right - a.left) * (a.bottom - a.top), (b.right - b.left) * (b.bottom - b.top));
  return smallerArea > 0 && width * height > smallerArea * 0.015;
}

function scaleElement(element: DesignElement, x: number, y: number, scale: number): DesignElement {
  const nextWidth = Math.max(1, element.width * scale);
  const nextHeight = Math.max(1, element.height * scale);
  return {
    ...element,
    x: x - nextWidth / 2,
    y: y - nextHeight / 2,
    width: nextWidth,
    height: nextHeight,
    fontSize: element.fontSize == null ? undefined : Math.max(1, element.fontSize * scale),
    textWidth: element.textWidth == null ? undefined : Math.max(0.01, element.textWidth * scale),
    letterSpacing: element.letterSpacing == null ? undefined : element.letterSpacing * scale,
    radius: element.radius == null ? undefined : element.radius * scale,
    strokeWidth: element.strokeWidth == null ? undefined : element.strokeWidth * scale,
    note: element.note ? { ...element.note, minHeight: element.note.minHeight * scale } : undefined,
  };
}

function reflowIsSafe(before: DesignElement[], after: DesignElement[], width: number, height: number, padding: number) {
  const previous = before.filter((element) => !element.hidden);
  const next = after.filter((element) => !element.hidden);
  const bounds = next.map(elementBounds);
  if (bounds.some((item) => item.left < padding - 1 || item.top < padding - 1 || item.right > width - padding + 1 || item.bottom > height - padding + 1)) return false;
  for (let i = 0; i < next.length; i++) for (let j = i + 1; j < next.length; j++) {
    if (!overlaps(elementBounds(previous[i]), elementBounds(previous[j])) && overlaps(bounds[i], bounds[j])) return false;
  }
  return true;
}

/** Makes a separate project copy and fits each page's composition inside the requested format. */
export function createAdaptedCopy(
  source: DesignDocument,
  width: number,
  height: number,
  formatName: string,
  printFormat?: 'a4',
): DesignDocument {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 100 || width > 8000 || height < 100 || height > 8000)
    throw new Error('Escolha um formato entre 100 e 8.000 px.');

  if (printFormat && width / height !== 2100 / 2970) throw new Error('O formato de impressão deve manter as proporções A4.');
  const copy = duplicateDocument(source);
  const suffix = ` — ${formatName}`;
  copy.title = `${source.title.slice(0, Math.max(1, 200 - suffix.length))}${suffix}`;
  copy.printFormat = width / height === 2100 / 2970 ? printFormat ?? source.printFormat : undefined;
  copy.width = width;
  copy.height = height;
  copy.updatedAt = Date.now();

  const baseScale = Math.min(width / source.width, height / source.height);
  copy.pages = copy.pages.map((page, index) => {
    const bounds = contentBounds(source.pages[index].elements, source.width, source.height);
    const contentWidth = Math.max(1, bounds.right - bounds.left);
    const contentHeight = Math.max(1, bounds.bottom - bounds.top);
    const padding = Math.min(width, height) * 0.06;
    const mapX = (width - padding * 2) / contentWidth;
    const mapY = (height - padding * 2) / contentHeight;
    // Avoid dramatically enlarging a small logo or detail just because the original page has empty space.
    const scale = Math.min(mapX, mapY, baseScale * 1.35);
    const centerX = (bounds.left + bounds.right) / 2;
    const centerY = (bounds.top + bounds.bottom) / 2;
    const reflowed = page.elements.map((element) => {
      const oldCenterX = element.x + element.width / 2;
      const oldCenterY = element.y + element.height / 2;
      return scaleElement(
        element,
        padding + (oldCenterX - bounds.left) * mapX,
        padding + (oldCenterY - bounds.top) * mapY,
        scale,
      );
    });
    const reflowSafe = reflowIsSafe(source.pages[index].elements, reflowed, width, height, padding);
    const fitted = reflowSafe ? reflowed : page.elements.map((element) => {
      const oldCenterX = element.x + element.width / 2;
      const oldCenterY = element.y + element.height / 2;
      return scaleElement(
        element,
        width / 2 + (oldCenterX - centerX) * scale,
        height / 2 + (oldCenterY - centerY) * scale,
        scale,
      );
    });
    return {
      ...page,
      elements: fitted,
    };
  });
  return copy;
}
