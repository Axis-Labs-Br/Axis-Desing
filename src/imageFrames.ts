import type { DesignElement } from './model';

export const imageFrames = [
  { id: 'rectangle', name: 'Retângulo', ratio: 1.4 },
  { id: 'rounded', name: 'Cantos arredondados', ratio: 1.2 },
  { id: 'circle', name: 'Círculo', ratio: 1 },
  { id: 'oval', name: 'Oval', ratio: 0.72 },
  { id: 'heart', name: 'Coração', ratio: 1 },
  { id: 'arch', name: 'Arco', ratio: 0.76 },
  { id: 'triangle', name: 'Triângulo', ratio: 1 },
  { id: 'diamond', name: 'Losango', ratio: 1 },
  { id: 'hexagon', name: 'Hexágono', ratio: 1 },
  { id: 'star', name: 'Estrela', ratio: 1 },
  { id: 'blob', name: 'Orgânica', ratio: 1 },
  { id: 'polaroid', name: 'Foto instantânea', ratio: 0.84 },
] as const;
export type ImageFrameShape = typeof imageFrames[number]['id'];
export const defaultImageCrop = { zoom: 1, x: 0.5, y: 0.5 };

/** Cover the frame without exposing empty edges, at every zoom and focal position. */
export function frameImageLayout(e: Pick<DesignElement, 'width' | 'height' | 'imageSize' | 'imageCrop'>) {
  const crop = e.imageCrop ?? defaultImageCrop;
  const source = e.imageSize ?? { width: e.width, height: e.height };
  const scale = Math.max(e.width / source.width, e.height / source.height) * crop.zoom;
  const width = source.width * scale, height = source.height * scale;
  return { width, height, x: (e.width - width) * crop.x, y: (e.height - height) * crop.y };
}
