import { describe, expect, it } from 'vitest';
import { normalizeBackgroundMask, rgbaToPlanarRgb } from './backgroundRemoval.mjs';

describe('pré-processamento do recorte inteligente no servidor', () => {
  it('converte RGBA para canais RGB planares no intervalo esperado pelo modelo', () => {
    const planar = rgbaToPlanarRgb(new Uint8Array([0, 127, 255, 0]), 1);

    expect([...planar]).toEqual([-0.5, 127 / 255 - 0.5, 0.5]);
  });

  it('rejeita dimensões incorretas antes de iniciar a inferência', () => {
    expect(() => rgbaToPlanarRgb(new Uint8Array(12), 2)).toThrow(/dimensões inválidas/);
  });

  it('normaliza probabilidades e logits na máscara alpha', () => {
    expect([...normalizeBackgroundMask(new Float32Array([0, 0.5, 1]))]).toEqual([0, 128, 255]);
    expect([...normalizeBackgroundMask(new Float32Array([-2, 0, 2]))]).toEqual([0, 128, 255]);
    expect(() => normalizeBackgroundMask(new Float32Array([0.5, 0.5]))).toThrow(/separar o objeto/);
  });
});
