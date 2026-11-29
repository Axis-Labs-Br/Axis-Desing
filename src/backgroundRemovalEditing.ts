export type BrushAction = 'remove' | 'restore';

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
