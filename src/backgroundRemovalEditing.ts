export type BrushAction = 'remove' | 'restore';

/** Keep calibrated probabilities intact rather than stretching every result to 0–255. */
export function normalizeSegmentationMask(values: ArrayLike<number>): Uint8Array {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < values.length; i++) {
    if (!Number.isFinite(values[i])) throw new Error('A IA retornou um recorte inválido. Tente novamente.');
    min = Math.min(min, values[i]);
    max = Math.max(max, values[i]);
  }
  const probabilities = min >= 0 && max <= 1;
  const range = max - min;
  if (!probabilities && range < 1e-6) throw new Error('A IA não conseguiu separar o objeto do fundo.');
  return Uint8Array.from(values, (value) =>
    Math.round(Math.max(0, Math.min(1, probabilities ? value : (value - min) / range)) * 255),
  );
}

/** The neutral settings preserve partial opacity, including fine hair and translucent edges. */
export function adjustMaskConfidence(value: number, sensitivity: number, feather: number): number {
  if (value === 0 || value === 255) return value;
  const probability = Math.pow(value / 255, Math.pow(2, (sensitivity - 50) / 25));
  if (feather === 0) return probability >= 0.5 ? 255 : 0;
  const contrast = Math.max(0.75, 18 / feather);
  const foreground = Math.pow(probability, contrast);
  const background = Math.pow(1 - probability, contrast);
  return Math.round(255 * foreground / (foreground + background));
}

export function paintMaskDab(
  remove: Uint8Array,
  restore: Uint8Array,
  width: number,
  height: number,
  point: { x: number; y: number },
  radius: number,
  action: BrushAction,
  hardness: number,
) {
  const inner = radius * Math.min(1, Math.max(0, hardness / 100));
  const edge = Math.max(0.001, radius - inner);
  const radiusSquared = radius * radius;
  for (let y = Math.max(0, Math.floor(point.y - radius)); y <= Math.min(height - 1, Math.ceil(point.y + radius)); y++) {
    for (let x = Math.max(0, Math.floor(point.x - radius)); x <= Math.min(width - 1, Math.ceil(point.x + radius)); x++) {
      const distanceSquared = (x - point.x) ** 2 + (y - point.y) ** 2;
      if (distanceSquared > radiusSquared) continue;
      const t = Math.max(0, Math.min(1, (radius - Math.sqrt(distanceSquared)) / edge));
      const coverage = Math.round(t * t * (3 - 2 * t) * 255);
      if (!coverage) continue;
      const pixel = y * width + x;
      if (action === 'remove') {
        remove[pixel] = Math.min(remove[pixel], 255 - coverage);
        restore[pixel] = Math.round(restore[pixel] * (255 - coverage) / 255);
      } else {
        restore[pixel] = Math.max(restore[pixel], coverage);
        remove[pixel] = 255 - Math.round((255 - remove[pixel]) * (255 - coverage) / 255);
      }
    }
  }
}

export function composeEditedMask(base: Uint8Array, remove: Uint8Array, restore: Uint8Array, output: Uint8ClampedArray) {
  for (let pixel = 0; pixel < base.length; pixel++) {
    const offset = pixel * 4;
    output[offset] = output[offset + 1] = output[offset + 2] = 255;
    output[offset + 3] = Math.max(Math.round(base[pixel] * remove[pixel] / 255), restore[pixel]);
  }
}
