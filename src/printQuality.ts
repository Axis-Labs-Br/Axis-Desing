/** A4 physical size stays fixed while raster resolution changes. */
export const PRINT_DPI = [150, 300, 600, 1200] as const;
export const A4_PDF_LIMIT = 160_000_000;
export const A4_RASTER_LIMIT = 40_000_000;
export function a4Scale(dpi: number, canvasWidth: number) {
  return (210 / 25.4 * dpi) / canvasWidth;
}

/** Bound raster memory by rendering high-resolution PDFs in horizontal strips. */
export function printStrips(width: number, height: number) {
  const stripHeight = Math.max(1, Math.floor(4_000_000 / width));
  return Array.from({length: Math.ceil(height / stripHeight)}, (_, index) => {
    const top = index * stripHeight;
    return {top, height: Math.min(stripHeight, height - top)};
  });
}

/** Pixel density at the physical size, independent from export DPI and zoom. */
export function imagePrintDensity(pixelWidth: number, pixelHeight: number, widthCm: number, heightCm: number): number | null {
  if (![pixelWidth, pixelHeight, widthCm, heightCm].every(value => Number.isFinite(value) && value > 0)) return null;
  return Math.min(pixelWidth / (widthCm / 2.54), pixelHeight / (heightCm / 2.54));
}
