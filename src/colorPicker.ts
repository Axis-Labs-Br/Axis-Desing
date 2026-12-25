import type { DesignElement } from './model';

export interface PickedColor {
  hex: string;
  rgb: string;
  source: string;
}

const RGB_PATTERN = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i;

function byteToHex(value: number) {
  return Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0');
}

export function normalizeHex(color: string | undefined | null): string | null {
  if (!color) return null;
  const trimmed = color.trim();
  if (!trimmed || trimmed === 'none' || trimmed === 'transparent') return null;
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-f]{8}$/i.test(trimmed)) return `#${trimmed.slice(1, 7).toUpperCase()}`;
  if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const rgbMatch = RGB_PATTERN.exec(trimmed);
  if (rgbMatch) {
    return `#${byteToHex(Number(rgbMatch[1]))}${byteToHex(Number(rgbMatch[2]))}${byteToHex(Number(rgbMatch[3]))}`.toUpperCase();
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#000000';
    ctx.fillStyle = trimmed;
    return normalizeHex(ctx.fillStyle);
  } catch {
    return null;
  }
}

export function hexToRgbString(hex: string): string {
  const clean = normalizeHex(hex) ?? '#000000';
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  return `rgb(${r}, ${g}, ${b})`;
}

export function pickElementColorValue(element: DesignElement): string | null {
  if (element.note?.color) return normalizeHex(element.note.color);
  if (element.kind === 'line') {
    return normalizeHex(element.stroke ?? element.fill);
  }
  if (element.kind === 'vector') {
    if (element.graphicColors) {
      const first = Object.values(element.graphicColors).find((c) => normalizeHex(c));
      if (first) return normalizeHex(first);
    }
    return normalizeHex(element.fill ?? element.stroke);
  }
  return normalizeHex(element.fill ?? element.stroke);
}

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadImageForSampling(src: string): Promise<HTMLImageElement | null> {
  const existing = imageCache.get(src);
  if (existing) return existing;
  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new window.Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageCache.delete(src);
      resolve(null);
    };
    img.src = src;
  });
  imageCache.set(src, promise);
  return promise;
}

export async function sampleImagePixel(
  element: DesignElement,
  pagePoint: { x: number; y: number },
): Promise<string | null> {
  if (!element.src) return null;
  const img = await loadImageForSampling(element.src);
  if (!img || !img.naturalWidth || !img.naturalHeight) return null;

  const cx = element.x + element.width / 2;
  const cy = element.y + element.height / 2;
  const rad = (-element.rotation * Math.PI) / 180;
  const dx = pagePoint.x - cx;
  const dy = pagePoint.y - cy;
  let localX = dx * Math.cos(rad) - dy * Math.sin(rad) + element.width / 2;
  let localY = dx * Math.sin(rad) + dy * Math.cos(rad) + element.height / 2;
  if (element.flipX) localX = element.width - localX;
  if (element.flipY) localY = element.height - localY;

  const u = Math.max(0, Math.min(0.9999, localX / Math.max(1, element.width)));
  const v = Math.max(0, Math.min(0.9999, localY / Math.max(1, element.height)));

  try {
    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = img.naturalWidth;
    sampleCanvas.height = img.naturalHeight;
    const ctx = sampleCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    const px = Math.floor(u * img.naturalWidth);
    const py = Math.floor(v * img.naturalHeight);
    const data = ctx.getImageData(px, py, 1, 1).data;
    if (data[3] === 0) return null;
    return `#${byteToHex(data[0])}${byteToHex(data[1])}${byteToHex(data[2])}`.toUpperCase();
  } catch {
    return null;
  }
}

export function isNativeEyeDropperSupported(): boolean {
  return typeof window !== 'undefined' && 'EyeDropper' in window;
}

export async function openNativeEyeDropper(): Promise<string | null> {
  if (!isNativeEyeDropperSupported()) return null;
  const Ctor = (window as unknown as {
    EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> };
  }).EyeDropper;
  const picker = new Ctor();
  const result = await picker.open();
  return normalizeHex(result?.sRGBHex);
}
