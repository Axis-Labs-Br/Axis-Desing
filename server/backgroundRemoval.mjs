import { randomBytes } from 'node:crypto';
import { mkdir, rename, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

const modelUrl = 'https://huggingface.co/Ko033/isnet-general-use-onnx/resolve/main/onnx/model_quantized.onnx';
const modelFileName = 'isnet-general-use-quantized.onnx';
const modelSide = 1024;
const pixelCount = modelSide * modelSide;
const rgbaBytes = pixelCount * 4;
const maxModelBytes = 100 * 1024 * 1024;

export function rgbaToPlanarRgb(pixels, side = modelSide) {
  const count = side * side;
  if (!(pixels instanceof Uint8Array) || pixels.byteLength !== count * 4)
    throw new Error('A imagem enviada tem dimensões inválidas.');
  const input = new Float32Array(count * 3);
  for (let pixel = 0; pixel < count; pixel++) {
    const offset = pixel * 4;
    input[pixel] = pixels[offset] / 255 - 0.5;
    input[count + pixel] = pixels[offset + 1] / 255 - 0.5;
    input[count * 2 + pixel] = pixels[offset + 2] / 255 - 0.5;
  }
  return input;
}

export function normalizeBackgroundMask(values) {
  let min = Infinity;
  let max = -Infinity;
  for (let index = 0; index < values.length; index++) {
    const value = values[index];
    if (!Number.isFinite(value)) throw new Error('A IA retornou uma máscara inválida.');
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  const probabilities = min >= 0 && max <= 1;
  const range = max - min;
  if (!probabilities && range < 1e-6) throw new Error('A IA não conseguiu separar o objeto do fundo.');
  return Uint8Array.from(values, (value) =>
    Math.round(Math.max(0, Math.min(1, probabilities ? value : (value - min) / range)) * 255),
  );
}

export function createBackgroundRemovalService(cacheDirectory) {
  const modelPath = path.join(cacheDirectory, modelFileName);
  let sessionPromise = null;
  let status = { phase: 'idle', progress: 0 };
  let inferenceQueue = Promise.resolve();

  const setStatus = (phase, progress = 0) => {
    status = { phase, progress: Math.max(0, Math.min(100, Math.round(progress))) };
  };

  async function ensureModel() {
    const existing = await stat(modelPath).catch(() => null);
    if (existing?.isFile() && existing.size > 1_000_000) {
      setStatus('model', 72);
      return modelPath;
    }
    await unlink(modelPath).catch(() => {});
    await mkdir(cacheDirectory, { recursive: true });
    setStatus('download', 0);
    const response = await fetch(modelUrl, { signal: AbortSignal.timeout(120_000) });
    if (!response.ok) throw new Error(`O modelo de recorte não pôde ser baixado (${response.status}).`);
    const advertisedSize = Number(response.headers.get('content-length')) || 0;
    if (advertisedSize > maxModelBytes) throw new Error('O arquivo do modelo excede o limite permitido.');
    if (!response.body) throw new Error('O download do modelo de recorte veio vazio.');

    const reader = response.body.getReader();
    const chunks = [];
    let received = 0;
    let lastProgress = -1;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        received += value.byteLength;
        if (received > maxModelBytes) throw new Error('O arquivo do modelo excede o limite permitido.');
        chunks.push(Buffer.from(value));
        const progress = advertisedSize ? Math.min(99, Math.round(received / advertisedSize * 100)) : 0;
        if (progress !== lastProgress) {
          lastProgress = progress;
          setStatus('download', progress);
        }
      }
    } catch (error) {
      await reader.cancel().catch(() => {});
      throw error;
    }
    if (!received) throw new Error('O download do modelo de recorte veio vazio.');

    const temporaryPath = `${modelPath}.${randomBytes(6).toString('hex')}.tmp`;
    try {
      await writeFile(temporaryPath, Buffer.concat(chunks), { mode: 0o600 });
      await rename(temporaryPath, modelPath);
    } catch (error) {
      await unlink(temporaryPath).catch(() => {});
      throw error;
    }
    setStatus('model', 72);
    return modelPath;
  }

  async function getSession() {
    if (!sessionPromise) {
      sessionPromise = (async () => {
        const file = await ensureModel();
        setStatus('model', 78);
        const ort = await import('onnxruntime-node');
        const backends = await ort.listSupportedBackends();
        const canUseDirectMl = process.platform === 'win32' && backends.some((backend) => backend.name === 'dml');
        if (canUseDirectMl) {
          try {
            const session = await ort.InferenceSession.create(file, {
              executionProviders: ['dml', 'cpu'],
              graphOptimizationLevel: 'all',
            });
            setStatus('ready', 100);
            return { ort, session };
          } catch {
            // Some Windows graphics adapters do not support every model operator; CPU remains available.
          }
        }
        const session = await ort.InferenceSession.create(file, {
          executionProviders: ['cpu'],
          graphOptimizationLevel: 'all',
        });
        setStatus('ready', 100);
        return { ort, session };
      })().catch((error) => {
        sessionPromise = null;
        setStatus('error', 0);
        throw error;
      });
    }
    return sessionPromise;
  }

  async function infer(pixels) {
    const { ort, session } = await getSession();
    setStatus('inference', 10);
    const inputTensor = new ort.Tensor('float32', rgbaToPlanarRgb(pixels), [1, 3, modelSide, modelSide]);
    let output;
    try {
      output = await session.run({ input_image: inputTensor });
      const result = output.output_image;
      if (!result || result.data.length < pixelCount)
        throw new Error('A IA não retornou uma máscara de recorte válida.');
      const mask = normalizeBackgroundMask(result.data.subarray(0, pixelCount));
      setStatus('ready', 100);
      return mask;
    } finally {
      inputTensor.dispose();
      if (output) for (const tensor of Object.values(output)) tensor.dispose();
    }
  }

  return {
    getStatus: () => ({ ...status }),
    remove: (pixels) => {
      const task = inferenceQueue.then(() => infer(pixels), () => infer(pixels));
      inferenceQueue = task.catch(() => {});
      return task;
    },
  };
}

export const BACKGROUND_REMOVAL_INPUT_BYTES = rgbaBytes;
export const BACKGROUND_REMOVAL_MASK_BYTES = pixelCount;
