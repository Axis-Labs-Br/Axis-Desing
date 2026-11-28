import type { ImageAdjustments } from './model';

export const defaultImageAdjustments: ImageAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  temperature: 0,
  blur: 0,
};

export const imageAdjustmentPresets: { name: string; adjustments: ImageAdjustments | null }[] = [
  { name: 'Original', adjustments: null },
  { name: 'Vivo', adjustments: { ...defaultImageAdjustments, contrast: 112, saturation: 138 } },
  { name: 'Quente', adjustments: { ...defaultImageAdjustments, temperature: 42, saturation: 108 } },
  { name: 'P&B', adjustments: { ...defaultImageAdjustments, saturation: 0, contrast: 108 } },
  { name: 'Suave', adjustments: { ...defaultImageAdjustments, brightness: 106, contrast: 94, saturation: 86 } },
];

export function hasImageAdjustments(adjustments?: ImageAdjustments) {
  return Boolean(adjustments && (
    adjustments.brightness !== 100 || adjustments.contrast !== 100 ||
    adjustments.saturation !== 100 || adjustments.temperature !== 0 || adjustments.blur !== 0
  ));
}

export function imageTemperatureMatrix(temperature: number) {
  const warmth = temperature / 100;
  return [
    1 + 0.1 * warmth, 0.04 * warmth, 0, 0, 0,
    0.02 * warmth, 1, -0.02 * warmth, 0, 0,
    0, -0.04 * warmth, 1 - 0.1 * warmth, 0, 0,
    0, 0, 0, 1, 0,
  ].join(' ');
}
