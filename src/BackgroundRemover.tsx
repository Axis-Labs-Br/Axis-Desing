import './background-refinement.css';
import { RangeInput } from './RangeInput';
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Eraser, Eye, Hand, LoaderCircle, Redo2, RotateCcw, Sparkles, Undo2 } from 'lucide-react';
import { Modal } from './ui';
import { detectCornerBackground } from './backgroundRemoval';
import type { BackgroundColor } from './backgroundRemoval';
import { adjustMaskConfidence, composeEditedMask, paintMaskDab } from './backgroundRemovalEditing';
import { getBackgroundRemovalServerStatus, removeBackgroundOnServer } from './accountApi';

interface Props {
  src: string;
  onClose: () => void;
  onApply: (src: string) => Promise<boolean>;
}

interface SourceImage {
  image: HTMLImageElement;
  width: number;
  height: number;
  fit: { x: number; y: number; width: number; height: number };
  inputPixels: Uint8ClampedArray;
  previewPixels: Uint8ClampedArray;
}

type WorkerMessage =
  | { type: 'progress'; id: number; stage: 'download' | 'model' | 'inference'; progress: number }
  | { type: 'result'; id: number; mask: ArrayBuffer }
  | { type: 'error'; id: number; message: string };
type ColorWorkerMessage =
  | { type: 'ready' }
  | { type: 'mask'; id: number; mask: ArrayBuffer }
  | { type: 'error'; id: number };

const MODEL_SIDE = 1024;
const MAX_PREVIEW_SIDE = 1200;
const MAX_OUTPUT_PIXELS = 30_000_000;
const HISTORY_BYTES = 24 * 1024 * 1024;
type BrushSnapshot = { remove: Uint8Array; restore: Uint8Array };

export function BackgroundRemover({ src, onClose, onApply }: Props) {
  const previewViewportRef = useRef<HTMLDivElement>(null);
  const panRef = useRef<{ pointerId: number; x: number; y: number; left: number; top: number } | null>(null);
  const spaceRef = useRef(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [panning, setPanning] = useState(false);
  const [previewZoom, setPreviewZoom] = useState(1);
  const [previewFit, setPreviewFit] = useState(1);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sourceRef = useRef<SourceImage | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseMaskRef = useRef<Uint8Array | null>(null);
  const maskPixelsRef = useRef<ImageData | null>(null);
  const undoRef = useRef<BrushSnapshot[]>([]);
  const redoRef = useRef<BrushSnapshot[]>([]);
  const cursorRef = useRef<HTMLSpanElement>(null);
  const brushPointerRef = useRef<number | null>(null);
  const manualRemoveRef = useRef<Uint8Array | null>(null);
  const manualRestoreRef = useRef<Uint8Array | null>(null);
  const lastBrushPointRef = useRef<{ x: number; y: number } | null>(null);
  const manualFrameRef = useRef<number | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const colorWorkerRef = useRef<Worker | null>(null);
  const requestId = useRef(0);
  const colorRequestId = useRef(0);
  const modeRef = useRef<'smart' | 'color' | 'manual'>('smart');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [previewReady, setPreviewReady] = useState(false);
  const [error, setError] = useState('');
  const [applyError, setApplyError] = useState('');
  const [mask, setMask] = useState<Uint8Array | null>(null);
  const [manualMask, setManualMask] = useState<Uint8Array | null>(null);
  const [mode, setMode] = useState<'smart' | 'color' | 'manual'>('smart');
  const [color, setColor] = useState<BackgroundColor | null>(null);
  const [picking, setPicking] = useState(false);
  const [stage, setStage] = useState<'download' | 'model' | 'inference'>('download');
  const [progress, setProgress] = useState(0);
  const [processingLocation, setProcessingLocation] = useState<'server' | 'device'>('server');
  const [manualEditing, setManualEditing] = useState(false);
  const [brushAction, setBrushAction] = useState<'remove' | 'restore'>('remove');
  const [brushSize, setBrushSize] = useState(34);
  const [manualRevision, setManualRevision] = useState(0);
  const [baseRevision, setBaseRevision] = useState(0);
  const [history, setHistory] = useState({ undo: 0, redo: 0 });
  const [drawing, setDrawing] = useState(false);
  const [hardness, setHardness] = useState(75);
  const [showOriginal, setShowOriginal] = useState(false);
  const [previewBackground, setPreviewBackground] = useState('transparent');
  const [retry, setRetry] = useState(0);
  const [colorProcessing, setColorProcessing] = useState(false);
  const [includeMatchingBorders, setIncludeMatchingBorders] = useState(true);
  const [applying, setApplying] = useState(false);
  const [sensitivity, setSensitivity] = useState(50);
  const [feather, setFeather] = useState(18);
  modeRef.current = mode;

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || /INPUT|TEXTAREA|SELECT/.test((event.target as HTMLElement)?.tagName)) return;
      event.preventDefault(); event.stopPropagation(); spaceRef.current = true; setSpacePressed(true);
    };
    const up = (event: KeyboardEvent) => { if (event.code === 'Space') { spaceRef.current = false; setSpacePressed(false); } };
    const blur = () => { spaceRef.current = false; setSpacePressed(false); };
    window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); window.removeEventListener('blur', blur); };
  }, []);

  useEffect(() => {
    const viewport = previewViewportRef.current;
    if (!viewport) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault(); event.stopPropagation();
      if (brushPointerRef.current !== null || panRef.current || applying) return;
      setPreviewZoom(value => Math.max(1, Math.min(4, value * Math.exp(-event.deltaY * 0.002))));
    };
    viewport.addEventListener('wheel', wheel, { passive: false });
    return () => viewport.removeEventListener('wheel', wheel);
  }, [applying]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setProcessing(true);
    setError('');
    setApplyError('');
    setMask(null);
    setManualMask(null);
    setPreviewReady(false);
    setManualEditing(false);
    setApplying(false);
    setProgress(0);
    setShowOriginal(false);
    setPreviewZoom(1);
    setHistory({ undo: 0, redo: 0 });
    undoRef.current = [];
    redoRef.current = [];
    baseMaskRef.current = null;
    maskPixelsRef.current = null;
    brushPointerRef.current = null;
    lastBrushPointRef.current = null;
    setDrawing(false);
    ++requestId.current;
    ++colorRequestId.current;
    const image = new Image();
    image.onload = () => {
      if (!active) return;
      try {
        const scale = Math.min(1, MAX_PREVIEW_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
        const width = Math.max(1, Math.round(image.naturalWidth * scale));
        const height = Math.max(1, Math.round(image.naturalHeight * scale));
        const preview = document.createElement('canvas');
        preview.width = width;
        preview.height = height;
        const previewContext = preview.getContext('2d', { willReadFrequently: true });
        if (!previewContext) throw new Error('Não foi possível preparar a imagem para edição.');
        previewContext.drawImage(image, 0, 0, width, height);

        const fitScale = Math.min(MODEL_SIDE / image.naturalWidth, MODEL_SIDE / image.naturalHeight);
        const fitWidth = Math.max(1, Math.round(image.naturalWidth * fitScale));
        const fitHeight = Math.max(1, Math.round(image.naturalHeight * fitScale));
        const fit = {
          x: Math.floor((MODEL_SIDE - fitWidth) / 2),
          y: Math.floor((MODEL_SIDE - fitHeight) / 2),
          width: fitWidth,
          height: fitHeight,
        };
        const input = document.createElement('canvas');
        input.width = MODEL_SIDE;
        input.height = MODEL_SIDE;
        const inputContext = input.getContext('2d', { willReadFrequently: true });
        if (!inputContext) throw new Error('Não foi possível preparar a imagem para a IA.');
        inputContext.fillStyle = 'rgb(127, 127, 127)';
        inputContext.fillRect(0, 0, MODEL_SIDE, MODEL_SIDE);
        inputContext.drawImage(image, fit.x, fit.y, fit.width, fit.height);
        const inputPixels = inputContext.getImageData(0, 0, MODEL_SIDE, MODEL_SIDE).data;
        const previewPixels = previewContext.getImageData(0, 0, width, height).data;
        sourceRef.current = { image, width, height, fit, inputPixels, previewPixels };
        manualRemoveRef.current = new Uint8Array(width * height).fill(255);
        manualRestoreRef.current = new Uint8Array(width * height);
        setManualRevision((revision) => revision + 1);
        setColor(detectCornerBackground(previewPixels, width, height));
        const canvas = canvasRef.current;
        if (canvas) {
          canvas.width = width;
          canvas.height = height;
          canvas.getContext('2d')?.drawImage(preview, 0, 0);
        }
        setLoading(false);
        const colorWorker = new Worker(new URL('./backgroundRemoval.worker.ts', import.meta.url), { type: 'module' });
        const colorPixels = new Uint8ClampedArray(previewPixels).buffer;
        colorWorker.postMessage({ type: 'init', width, height, pixels: colorPixels }, [colorPixels]);
        colorWorker.onmessage = (event: MessageEvent<ColorWorkerMessage>) => {
          if (!active) return;
          if (event.data.type === 'mask' && event.data.id === colorRequestId.current) {
            setManualMask(new Uint8Array(event.data.mask));
            setColorProcessing(false);
          } else if (event.data.type === 'error' && event.data.id === colorRequestId.current && modeRef.current === 'color') {
            setError('O recorte por cor não pôde ser concluído. Selecione outra cor do fundo.');
            setColorProcessing(false);
          }
        };
        colorWorker.onerror = () => {
          if (!active || modeRef.current !== 'color') return;
          setError('O recorte por cor não carregou. Feche e abra a ferramenta para tentar novamente.');
          setColorProcessing(false);
        };
        colorWorkerRef.current?.terminate();
        colorWorkerRef.current = colorWorker;
      } catch (caught) {
        setError(
          caught instanceof Error && caught.name === 'SecurityError'
            ? 'O navegador bloqueou esta imagem para processamento. Envie uma cópia do arquivo.'
            : caught instanceof Error
              ? caught.message
              : 'Não foi possível abrir esta imagem.',
        );
        setLoading(false);
        setProcessing(false);
      }
    };
    image.onerror = () => {
      if (!active) return;
      setError('Não foi possível abrir esta imagem para remover o fundo.');
      setLoading(false);
      setProcessing(false);
    };
    image.src = src;
    return () => {
      active = false;
      workerRef.current?.terminate();
      workerRef.current = null;
      colorWorkerRef.current?.terminate();
      colorWorkerRef.current = null;
      sourceRef.current = null;
      maskCanvasRef.current = null;
      baseMaskRef.current = null;
      maskPixelsRef.current = null;
      manualRemoveRef.current = null;
      manualRestoreRef.current = null;
      if (manualFrameRef.current !== null) cancelAnimationFrame(manualFrameRef.current);
      manualFrameRef.current = null;
    };
  }, [src]);

  useEffect(() => {
    const viewport = previewViewportRef.current;
    if (!viewport || loading) return;
    const updateFit = () => {
      const source = sourceRef.current;
      if (!source) return;
      const mobile = window.matchMedia('(max-width: 760px)').matches;
      const availableHeight = Math.min(window.innerHeight * (mobile ? 0.36 : 0.48), 480) - 26;
      setPreviewFit(Math.min(1, Math.max(1, viewport.clientWidth - 26) / source.width, Math.max(1, availableHeight) / source.height));
      if (cursorRef.current) cursorRef.current.style.visibility = 'hidden';
    };
    const observer = new ResizeObserver(updateFit);
    observer.observe(viewport);
    window.addEventListener('resize', updateFit);
    updateFit();
    return () => { observer.disconnect(); window.removeEventListener('resize', updateFit); };
  }, [loading]);

  useEffect(() => { if (cursorRef.current) cursorRef.current.style.visibility = 'hidden'; }, [previewZoom, manualEditing, brushSize]);

  useEffect(() => {
    const source = sourceRef.current;
    if (loading || mode !== 'smart' || !source || mask) return;
    let active = true;
    let finished = false;
    const controller = new AbortController();
    setError('');
    setProcessing(true);
    setProcessingLocation('server');
    setStage('download');
    setProgress(0);
    const id = ++requestId.current;

    const pollServer = async () => {
      while (active && !finished && !controller.signal.aborted) {
        try {
          const status = await getBackgroundRemovalServerStatus(controller.signal);
          if (!active || finished) return;
          if (status.phase === 'download') {
            setStage('download');
            setProgress(status.progress);
          } else if (status.phase === 'model') {
            setStage('model');
            setProgress(status.progress);
          } else if (status.phase === 'inference') {
            setStage('inference');
            setProgress(status.progress);
          } else if (status.phase === 'ready') {
            setStage('model');
            setProgress(100);
          }
        } catch {
          return;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 400));
      }
    };
    const statusPolling = pollServer();

    const startDeviceWorker = async () => {
      finished = true;
      controller.abort();
      await statusPolling;
      if (!active) return;
      setProcessingLocation('device');
      setStage('download');
      setProgress(0);
      const worker = new Worker(new URL('./backgroundRemoval.ai.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
        if (!active || event.data.id !== requestId.current) return;
        if (event.data.type === 'progress') {
          setStage(event.data.stage);
          setProgress(event.data.progress);
        } else if (event.data.type === 'result') {
          setMask(new Uint8Array(event.data.mask));
          setProcessing(false);
        } else {
          setError(event.data.message || 'O recorte inteligente não pôde ser concluído.');
          setProcessing(false);
        }
      };
      worker.onerror = () => {
        if (active) {
          setError('A IA de recorte não carregou. Confira a conexão e tente novamente.');
          setProcessing(false);
        }
      };
      workerRef.current?.terminate();
      workerRef.current = worker;
      const pixels = new Uint8ClampedArray(source.inputPixels).buffer;
      worker.postMessage({ type: 'segment', id, pixels }, [pixels]);
    };

    void (async () => {
      try {
        const pixels = new Uint8ClampedArray(source.inputPixels).buffer;
        const result = await removeBackgroundOnServer(pixels, controller.signal);
        if (!active) return;
        finished = true;
        controller.abort();
        await statusPolling;
        if (!active) return;
        setMask(result);
        setProcessing(false);
      } catch {
        if (!active) return;
        await startDeviceWorker();
      }
    })();

    return () => {
      active = false;
      finished = true;
      controller.abort();
      workerRef.current?.terminate();
      workerRef.current = null;
      setProcessing(false);
    };
  }, [loading, mask, mode, retry, src]);

  useEffect(() => {
    if (mode !== 'color' || !color || loading || !colorWorkerRef.current) return;
    setError('');
    setColorProcessing(true);
    const id = ++colorRequestId.current;
    const timer = window.setTimeout(() => {
      colorWorkerRef.current?.postMessage({ type: 'process', id, color, sensitivity: sensitivity * 1.5, feather: feather * 0.75, includeMatchingBorders });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [color, feather, includeMatchingBorders, loading, mode, sensitivity]);

  useEffect(() => {
    const source = sourceRef.current;
    if (!source) return;
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = source.width;
    maskCanvas.height = source.height;
    const maskContext = maskCanvas.getContext('2d', { willReadFrequently: true });
    if (!maskContext) return;

    if (mode !== 'smart') {
      if (!manualMask || manualMask.length !== source.width * source.height) {
        maskCanvasRef.current = null;
        baseMaskRef.current = null;
        setPreviewReady(false);
        setBaseRevision((revision) => revision + 1);
        return;
      }
      const alpha = new Uint8ClampedArray(manualMask.length * 4);
      for (let pixel = 0; pixel < manualMask.length; pixel++) {
        const offset = pixel * 4;
        alpha[offset] = alpha[offset + 1] = alpha[offset + 2] = 255;
        alpha[offset + 3] = manualMask[pixel];
      }
      maskContext.putImageData(new ImageData(alpha, source.width, source.height), 0, 0);
    } else {
      if (!mask || mask.length !== MODEL_SIDE * MODEL_SIDE) {
        maskCanvasRef.current = null;
        baseMaskRef.current = null;
        setPreviewReady(false);
        setBaseRevision((revision) => revision + 1);
        return;
      }
      const modelCanvas = document.createElement('canvas');
      modelCanvas.width = MODEL_SIDE;
      modelCanvas.height = MODEL_SIDE;
      const modelContext = modelCanvas.getContext('2d');
      if (!modelContext) return;
      const alpha = new Uint8ClampedArray(mask.length * 4);
      const confidence = Uint8Array.from({ length: 256 }, (_, value) => adjustMaskConfidence(value, sensitivity, feather));
      for (let pixel = 0; pixel < mask.length; pixel++) {
        const offset = pixel * 4;
        alpha[offset] = alpha[offset + 1] = alpha[offset + 2] = 255;
        alpha[offset + 3] = confidence[mask[pixel]];
      }
      modelContext.putImageData(new ImageData(alpha, MODEL_SIDE, MODEL_SIDE), 0, 0);
      maskContext.drawImage(
        modelCanvas,
        source.fit.x,
        source.fit.y,
        source.fit.width,
        source.fit.height,
        0,
        0,
        source.width,
        source.height,
      );
    }

    const pixels = maskContext.getImageData(0, 0, source.width, source.height);
    baseMaskRef.current = Uint8Array.from({ length: source.width * source.height }, (_, i) => pixels.data[i * 4 + 3]);
    maskPixelsRef.current = pixels;
    maskCanvasRef.current = maskCanvas;
    setBaseRevision((revision) => revision + 1);
  }, [feather, loading, manualMask, mask, mode, sensitivity]);

  // Brush strokes reuse the prepared mask and canvases; model resampling happens only when settings change.
  useEffect(() => {
    const source = sourceRef.current;
    const canvas = canvasRef.current;
    if (!source || !canvas) return;
    if (canvas.width !== source.width) canvas.width = source.width;
    if (canvas.height !== source.height) canvas.height = source.height;
    const context = canvas.getContext('2d');
    if (!context) return;
    const base = baseMaskRef.current;
    const maskCanvas = maskCanvasRef.current;
    const pixels = maskPixelsRef.current;
    const remove = manualRemoveRef.current;
    const restore = manualRestoreRef.current;
    if (base && maskCanvas && pixels && remove && restore) {
      composeEditedMask(base, remove, restore, pixels.data);
      maskCanvas.getContext('2d')?.putImageData(pixels, 0, 0);
      setPreviewReady(true);
    } else {
      setPreviewReady(false);
    }
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source.image, 0, 0, source.width, source.height);
    if (!showOriginal && base && maskCanvas) {
      context.globalCompositeOperation = 'destination-in';
      context.drawImage(maskCanvas, 0, 0);
      context.globalCompositeOperation = 'source-over';
    }
  }, [baseRevision, loading, manualRevision, showOriginal]);

  const apply = async () => {
    const source = sourceRef.current;
    const maskCanvas = maskCanvasRef.current;
    if (!source || !maskCanvas || !previewReady || drawing || !baseMaskRef.current ||
      (mode === 'smart' ? !mask || processing : !manualMask || colorProcessing)) return;
    // Include the latest dab even if its animation frame has not painted yet.
    const pixels = maskPixelsRef.current;
    if (pixels && manualRemoveRef.current && manualRestoreRef.current) {
      composeEditedMask(baseMaskRef.current, manualRemoveRef.current, manualRestoreRef.current, pixels.data);
      maskCanvas.getContext('2d')?.putImageData(pixels, 0, 0);
    }
    const width = source.image.naturalWidth;
    const height = source.image.naturalHeight;
    if (width * height > MAX_OUTPUT_PIXELS) {
      setApplyError('Esta imagem é grande demais para criar o recorte. Reduza a imagem e tente novamente.');
      return;
    }
    const output = document.createElement('canvas');
    output.width = width;
    output.height = height;
    const context = output.getContext('2d');
    if (!context) {
      setApplyError('Não foi possível criar a imagem final.');
      return;
    }
    context.drawImage(source.image, 0, 0, width, height);
    context.globalCompositeOperation = 'destination-in';
    context.drawImage(maskCanvas, 0, 0, width, height);
    try {
      setApplying(true);
      setApplyError('');
      const applied = await onApply(output.toDataURL('image/png'));
      if (!applied) setApplyError('A imagem processada não foi aplicada. Confira se o elemento continua selecionado e tente novamente.');
    } catch {
      setApplyError('O navegador não conseguiu guardar a imagem processada. Tente usar uma imagem menor.');
    } finally {
      setApplying(false);
    }
  };

  const paintPoint = (point: { x: number; y: number }, radius: number) => {
    const source = sourceRef.current;
    const remove = manualRemoveRef.current;
    const restore = manualRestoreRef.current;
    if (!source || !remove || !restore) return;
    paintMaskDab(remove, restore, source.width, source.height, point, radius, brushAction, hardness);
    scheduleManualPreview();
  };

  const snapshot = (): BrushSnapshot | null => {
    const remove = manualRemoveRef.current;
    const restore = manualRestoreRef.current;
    return remove && restore ? { remove: remove.slice(), restore: restore.slice() } : null;
  };

  const rememberBrushState = () => {
    const state = snapshot();
    if (!state) return;
    undoRef.current.push(state);
    const limit = Math.max(1, Math.min(20, Math.floor(HISTORY_BYTES / (state.remove.length * 2))));
    while (undoRef.current.length > limit) undoRef.current.shift();
    redoRef.current = [];
    setHistory({ undo: undoRef.current.length, redo: 0 });
  };

  const restoreBrushState = (direction: 'undo' | 'redo') => {
    if (brushPointerRef.current !== null || applying) return;
    const from = direction === 'undo' ? undoRef.current : redoRef.current;
    const to = direction === 'undo' ? redoRef.current : undoRef.current;
    const current = snapshot();
    const state = from.pop();
    if (!state || !current) return;
    to.push(current);
    manualRemoveRef.current = state.remove;
    manualRestoreRef.current = state.restore;
    setHistory({ undo: undoRef.current.length, redo: redoRef.current.length });
    scheduleManualPreview();
  };

  const scheduleManualPreview = () => {
    if (manualFrameRef.current !== null) return;
    manualFrameRef.current = requestAnimationFrame(() => {
      manualFrameRef.current = null;
      setManualRevision((revision) => revision + 1);
    });
  };

  const canvasPoint = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const source = sourceRef.current;
    const rect = event.currentTarget.getBoundingClientRect();
    return source
      ? {
          x: ((event.clientX - rect.left) / rect.width) * source.width,
          y: ((event.clientY - rect.top) / rect.height) * source.height,
          radius: (brushSize * source.width) / rect.width / 2,
        }
      : null;
  };

  const startBrush = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (panRef.current || spaceRef.current || !manualEditing || showOriginal || !previewReady || applying || colorProcessing ||
      (mode === 'smart' && processing) || brushPointerRef.current !== null || event.button !== 0) return;
    const point = canvasPoint(event);
    if (!point) return;
    event.preventDefault();
    event.currentTarget.focus({preventScroll: true});
    event.currentTarget.setPointerCapture(event.pointerId);
    brushPointerRef.current = event.pointerId;
    setDrawing(true);
    rememberBrushState();
    lastBrushPointRef.current = point;
    paintPoint(point, point.radius);
  };

  const moveBrush = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const cursor = cursorRef.current;
    if (cursor) {
      const rect = event.currentTarget.getBoundingClientRect();
      cursor.style.left = `${event.clientX - rect.left}px`;
      cursor.style.top = `${event.clientY - rect.top}px`;
      cursor.style.visibility = manualEditing && !spaceRef.current && !panRef.current && !showOriginal ? 'visible' : 'hidden';
    }
    const previous = lastBrushPointRef.current;
    if (!manualEditing || !previous || event.pointerId !== brushPointerRef.current) return;
    const point = canvasPoint(event);
    if (!point) return;
    const distance = Math.hypot(point.x - previous.x, point.y - previous.y);
    const steps = Math.max(1, Math.ceil(distance / Math.max(1, point.radius * 0.32)));
    for (let step = 1; step <= steps; step++) {
      const ratio = step / steps;
      paintPoint(
        { x: previous.x + (point.x - previous.x) * ratio, y: previous.y + (point.y - previous.y) * ratio },
        point.radius,
      );
    }
    lastBrushPointRef.current = point;
  };

  const finishBrush = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.pointerId !== brushPointerRef.current) return;
    lastBrushPointRef.current = null;
    brushPointerRef.current = null;
    setDrawing(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (event.pointerType !== 'mouse' && cursorRef.current) cursorRef.current.style.visibility = 'hidden';
    scheduleManualPreview();
  };

  const resetManualBrush = () => {
    const source = sourceRef.current;
    if (!source) return;
    rememberBrushState();
    manualRemoveRef.current = new Uint8Array(source.width * source.height).fill(255);
    manualRestoreRef.current = new Uint8Array(source.width * source.height);
    if (manualFrameRef.current !== null) cancelAnimationFrame(manualFrameRef.current);
    manualFrameRef.current = null;
    setManualRevision((revision) => revision + 1);
    setManualEditing(false);
  };

  const pickColor = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const source = sourceRef.current;
    if (!source || !picking || mode !== 'color' || manualEditing || spaceRef.current || panRef.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(source.width - 1, Math.floor(((event.clientX - rect.left) / rect.width) * source.width)));
    const y = Math.max(0, Math.min(source.height - 1, Math.floor(((event.clientY - rect.top) / rect.height) * source.height)));
    const offset = (y * source.width + x) * 4;
    if (!source.previewPixels[offset + 3]) {
      setError('Selecione uma parte visível do fundo, fora da área transparente.');
      return;
    }
    setError('');
    setColor({ r: source.previewPixels[offset], g: source.previewPixels[offset + 1], b: source.previewPixels[offset + 2], sampleX: x, sampleY: y });
    setPicking(false);
  };

  const activeMask = mode === 'smart' ? mask : manualMask;

  const status =
    stage === 'download'
      ? progress > 0
        ? processingLocation === 'server'
          ? `Preparando a IA no servidor… ${progress}%`
          : `Baixando o modelo de recorte… ${progress}%`
        : processingLocation === 'server'
          ? 'Conectando à IA no servidor…'
          : 'Baixando o modelo de recorte (cerca de 46 MB)…'
      : stage === 'model'
        ? processingLocation === 'server' ? 'Preparando a IA no servidor…' : 'Preparando o modelo de IA…'
        : processingLocation === 'server' ? 'Analisando a imagem no servidor…' : 'Analisando a imagem…';

  return (
    <Modal
      title="Remover fundo da imagem"
      subtitle="Remova o fundo automaticamente e refine os detalhes com o pincel. Confira o resultado antes de aplicar."
      onClose={onClose}
      wide
      className="background-remover-modal"
    >
      <div className="background-remover">
        <div className="background-remover-preview-column">
        <div ref={previewViewportRef}
          data-navigation={!manualEditing || spacePressed || panning}
          data-panning={panning}
          onPointerDownCapture={event => {
            if (brushPointerRef.current !== null || applying || (picking && event.button !== 1 && !spaceRef.current) || !(event.button === 1 || (event.button === 0 && (!manualEditing || spaceRef.current)))) return;
            event.preventDefault(); event.stopPropagation();
            const viewport = event.currentTarget;
            viewport.focus({ preventScroll: true }); viewport.setPointerCapture(event.pointerId);
            panRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop };
            setPanning(true);
            if (cursorRef.current) cursorRef.current.style.visibility = 'hidden';
          }}
          onPointerMoveCapture={event => {
            const pan = panRef.current;
            if (!pan || pan.pointerId !== event.pointerId) return;
            event.preventDefault(); event.stopPropagation();
            event.currentTarget.scrollLeft = pan.left + pan.x - event.clientX;
            event.currentTarget.scrollTop = pan.top + pan.y - event.clientY;
          }}
          onPointerUpCapture={event => {
            if (panRef.current?.pointerId !== event.pointerId) return;
            event.preventDefault(); event.stopPropagation(); panRef.current = null; setPanning(false);
            if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
          }}
          onLostPointerCapture={() => { panRef.current = null; setPanning(false); }}
          onPointerCancel={() => { panRef.current = null; setPanning(false); }}
          tabIndex={0} onScroll={() => {if(cursorRef.current) cursorRef.current.style.visibility = 'hidden';}} className="background-remover-preview checkerboard refinement-viewport" data-backdrop={previewBackground} aria-busy={loading || (mode === 'smart' ? processing : colorProcessing)}>
          {loading ? (
            <div className="background-remover-state"><LoaderCircle className="spin" /> Abrindo imagem…</div>
          ) : (
            <div className="background-remover-canvas-wrap" style={sourceRef.current ? {width: sourceRef.current.width * previewFit * previewZoom, height: sourceRef.current.height * previewFit * previewZoom} : undefined}>
            <canvas
              ref={canvasRef}
              tabIndex={0}
              onKeyDown={event => {
                if (event.ctrlKey || event.metaKey) {
                  if (event.key.toLowerCase() === 'z' || event.key.toLowerCase() === 'y') {
                    event.preventDefault(); event.stopPropagation();
                    restoreBrushState(event.shiftKey || event.key.toLowerCase() === 'y' ? 'redo' : 'undo');
                  }
                } else if (manualEditing && (event.key === '[' || event.key === ']')) {
                  event.preventDefault(); setBrushSize(size => Math.max(2, Math.min(120, size + (event.key === ']' ? 2 : -2))));
                }
              }}
              aria-label={showOriginal ? 'Imagem original' : 'Prévia do recorte com transparência'}
              className={`${picking ? 'picking' : ''}${manualEditing && !showOriginal && previewReady ? ' painting' : ''}`}
              onClick={pickColor}
              onPointerDown={startBrush}
              onPointerMove={moveBrush}
              onPointerUp={finishBrush}
              onPointerCancel={finishBrush}
              onLostPointerCapture={finishBrush}
              onPointerLeave={() => { if (cursorRef.current) cursorRef.current.style.visibility = 'hidden'; }}
            />
            {manualEditing && !showOriginal && previewReady && <span ref={cursorRef} className={`background-remover-cursor ${brushAction}`} style={{ width: brushSize, height: brushSize }} aria-hidden="true" />}
            </div>
          )}
        </div>
        <div className="background-remover-zoom" role="group" aria-label="Ampliação do recorte">
          <button type="button" className="secondary" aria-label="Mover prévia" aria-pressed={!manualEditing && !picking} disabled={drawing || applying} onClick={() => {setManualEditing(false); setPicking(false);}}><Hand size={15} /> Mover</button>
          <span>Zoom da prévia</span>
          <button type="button" className="secondary" aria-label="Diminuir zoom do recorte" disabled={previewZoom <= 1 || drawing || applying} onClick={() => setPreviewZoom(value => Math.max(1, value - 0.5))}>−</button>
          <output aria-label="Zoom do recorte">{Math.round(previewZoom * 100)}%</output>
          <button type="button" className="secondary" aria-label="Aumentar zoom do recorte" disabled={previewZoom >= 4 || drawing || applying} onClick={() => setPreviewZoom(value => Math.min(4, value + 0.5))}>+</button>
          <button type="button" className="text-button" disabled={drawing || applying} onClick={() => {setPreviewZoom(1); previewViewportRef.current?.scrollTo(0, 0);}}>Enquadrar imagem</button>
        </div>
        <div className="background-remover-preview-toolbar">
          <div role="group" aria-label="Fundo da prévia" className="background-remover-backdrops">
            {['transparent', 'white', 'dark'].map((background) => <button key={background} type="button" data-backdrop={background} aria-label={`Prévia com fundo ${background === 'transparent' ? 'transparente' : background === 'white' ? 'branco' : 'escuro'}`} aria-pressed={previewBackground === background} disabled={drawing || applying} onClick={() => setPreviewBackground(background)} />)}
          </div>
          <button type="button" className="text-button" aria-pressed={showOriginal} disabled={!previewReady || drawing || applying} onClick={() => { setShowOriginal(!showOriginal); setPicking(false); }}><Eye size={14} /> {showOriginal ? 'Ver recorte' : 'Ver original'}</button>
        </div>
        <p className="background-remover-preview-caption">{showOriginal ? 'Imagem original · alterações preservadas' : picking ? 'Toque ou clique na cor que deseja remover.' : 'Role para ampliar · Espaço + arrastar ou botão do meio para mover.'}</p>
        </div>
        <fieldset className="background-remover-controls" disabled={drawing || applying}>
          <div className="background-remover-mode-tabs" role="tablist" aria-label="Modo de remoção de fundo">
            <button type="button" role="tab" aria-selected={mode === 'smart'} className={mode === 'smart' ? 'active' : ''} onClick={() => { setMode('smart'); setError(''); setPicking(false); }}><Sparkles size={14} /> Inteligente</button>
            <button type="button" role="tab" aria-selected={mode === 'color'} className={mode === 'color' ? 'active' : ''} onClick={() => { setMode('color'); setError(''); setPicking(false); }}><Eraser size={14} /> Cor uniforme</button>
            <button type="button" role="tab" aria-selected={mode === 'manual'} className={mode === 'manual' ? 'active' : ''} disabled={loading} onClick={() => {
              const source = sourceRef.current;
              if (!source) return;
              ++colorRequestId.current;
              setMode('manual'); setManualMask(new Uint8Array(source.width * source.height).fill(255));
              setColorProcessing(false); setManualEditing(true); setPicking(false); setShowOriginal(false); setError('');
            }}><Eraser size={14} /> Só pincel</button>
          </div>
          <div className="background-remover-heading">{mode === 'smart' ? <><Sparkles size={16} /> Recorte inteligente</> : mode === 'manual' ? <><Eraser size={16} /> Refinamento manual</> : <><Eraser size={16} /> Recorte por cor</>}</div>
          <p className="background-remover-copy">
            {manualEditing
              ? brushAction === 'remove'
                ? 'Pinte sobre as partes que deseja apagar. A prévia acompanha cada movimento.'
                : 'Pinte sobre detalhes do objeto que a IA removeu para recuperá-los.'
              : mode === 'smart'
              ? 'A segmentação separa o primeiro plano do fundo por forma e contexto, sem depender de uma cor uniforme.'
              : mode === 'manual' ? 'Apague e restaure partes da imagem original, sem depender de IA.' : picking
                ? 'Clique na área do fundo que você quer remover.'
                : 'Ideal para fundos de cor uniforme. Selecione outra cor caso o fundo tenha tons diferentes.'}
          </p>
          {mode === 'color' && (
            <>
              <button type="button" className="secondary background-remover-sample" onClick={() => { setPicking(true); setManualEditing(false); setShowOriginal(false); }} disabled={loading}>
                {picking ? 'Clique no fundo da imagem' : 'Selecionar cor do fundo'}
              </button>
              {color && <div className="background-remover-color"><span style={{ backgroundColor: `rgb(${color.r}, ${color.g}, ${color.b})` }} /> Cor selecionada <code>#{[color.r, color.g, color.b].map((v) => v.toString(16).padStart(2, '0')).join('')}</code></div>}
              <label className="background-remover-border-option"><input type="checkbox" checked={includeMatchingBorders} onChange={(event) => setIncludeMatchingBorders(event.target.checked)} /> Remover a mesma cor em todas as bordas</label>
            </>
          )}
          <div className="background-remover-brush-tools">
            <div className="background-remover-brush-actions" role="group" aria-label="Pincel manual">
              <button type="button" aria-pressed={manualEditing && brushAction === 'remove'} className={manualEditing && brushAction === 'remove' ? 'active' : ''} onClick={() => { setBrushAction('remove'); setManualEditing(!(manualEditing && brushAction === 'remove')); setPicking(false); setShowOriginal(false); }} disabled={!previewReady || loading || (mode === 'smart' ? processing : colorProcessing)}>
                <Eraser size={14} /> Apagar área
              </button>
              <button type="button" aria-pressed={manualEditing && brushAction === 'restore'} className={manualEditing && brushAction === 'restore' ? 'active' : ''} onClick={() => { setBrushAction('restore'); setManualEditing(!(manualEditing && brushAction === 'restore')); setPicking(false); setShowOriginal(false); }} disabled={!previewReady || loading || (mode === 'smart' ? processing : colorProcessing)}>
                <Undo2 size={14} /> Restaurar área
              </button>
            </div>
            {manualEditing && <>
              <label className="background-remover-slider">
                Tamanho do pincel <strong>{brushSize}px na tela</strong>
                <RangeInput aria-label="Tamanho do pincel manual" min="2" max="120" value={brushSize} onChange={(event) => setBrushSize(Number(event.target.value))} />
              </label>
              <label className="background-remover-slider">
                Dureza do pincel <strong>{hardness}%</strong>
                <RangeInput aria-label="Dureza do pincel" min="0" max="100" value={hardness} onChange={(event) => setHardness(Number(event.target.value))} />
                <span>Amplie para retocar detalhes; o círculo mantém o tamanho na tela. Com a imagem focada: [ e ] ajustam o pincel; Ctrl+Z desfaz.</span>
              </label>
              <button type="button" className="text-button background-remover-reset" onClick={resetManualBrush}>
                <RotateCcw size={14} /> Limpar marcações
              </button>
            </>}
            <div className="background-remover-history" role="group" aria-label="Histórico das correções">
              <button type="button" className="text-button" disabled={!history.undo} onClick={() => restoreBrushState('undo')}><Undo2 size={14} /> Desfazer</button>
              <button type="button" className="text-button" disabled={!history.redo} onClick={() => restoreBrushState('redo')}><Redo2 size={14} /> Refazer</button>
            </div>
          </div>
          {mode !== 'manual' && <><label className="background-remover-slider">
            Sensibilidade <strong>{sensitivity}</strong>
            <RangeInput
              aria-label="Sensibilidade do recorte"
              min="0"
              max="100"
              value={sensitivity}
              onChange={(event) => setSensitivity(Number(event.target.value))}
              disabled={mode === 'smart' ? !mask : !manualMask}
            />
            <span>{mode === 'smart' ? 'Aumente se sobrar fundo; diminua para recuperar detalhes do objeto.' : 'Aumente para incluir tons de fundo próximos à cor escolhida.'}</span>
          </label>
          <label className="background-remover-slider">
            Suavizar bordas <strong>{feather}</strong>
            <RangeInput
              aria-label="Suavização das bordas"
              min="0"
              max="48"
              value={feather}
              onChange={(event) => setFeather(Number(event.target.value))}
              disabled={mode === 'smart' ? !mask : !manualMask}
            />
            <span>Suaviza cabelos e contornos para reduzir o halo.</span>
          </label></>}
          <button
            type="button"
            className="text-button background-remover-reset"
            onClick={() => {
              setSensitivity(50);
              setFeather(18);
              setIncludeMatchingBorders(true);
              resetManualBrush();
              const source = sourceRef.current;
              if (source && mode === 'color') setColor(detectCornerBackground(source.previewPixels, source.width, source.height));
              setError('');
              setApplyError('');
            }}
          >
            <RotateCcw size={14} /> Restaurar ajustes
          </button>
        </fieldset>
      </div>
      {(error || applyError || (mode === 'smart' ? processing : colorProcessing)) && (
        <div className={error || applyError ? 'error-message' : 'background-remover-status'} role={error || applyError ? 'alert' : 'status'}>
          {error || applyError ? (
            <>{error || applyError}{error && mode === 'smart' && !mask && !loading && sourceRef.current && <button type="button" className="text-button" onClick={() => setRetry((value) => value + 1)}><RotateCcw size={14} /> Tentar novamente</button>}</>
          ) : (
            <><LoaderCircle size={14} className="spin" /> {mode === 'smart' ? status : 'Atualizando o recorte…'}</>
          )}
        </div>
      )}
      <div className="modal-footer">
        <span className="background-remover-local-note"><Eraser size={14} /> {mode === 'smart' ? processingLocation === 'server' ? 'IA processada no servidor' : 'IA processada neste dispositivo' : mode === 'manual' ? 'Pincel local · sem IA' : 'Recorte por cor processado localmente'}</span>
        <button className="secondary" onClick={onClose}>Cancelar</button>
        <button className="primary" onClick={() => void apply()} disabled={loading || applying || drawing || (mode === 'smart' ? processing : colorProcessing) || !previewReady || !activeMask || Boolean(error)}>
          {applying || (processing && mode === 'smart') ? <LoaderCircle size={16} className="spin" /> : <Eraser size={16} />}
          {applying ? 'Aplicando recorte…' : 'Aplicar recorte'}
        </button>
      </div>
    </Modal>
  );
}
