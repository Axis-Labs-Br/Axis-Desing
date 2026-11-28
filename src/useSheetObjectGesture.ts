import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';

export interface SheetObjectRect { x: number; y: number; width: number; height: number }
type Kind = 'move' | 'resize';
interface Limits { minWidth: number; minHeight: number; maxWidth: number; maxHeight: number; aspectRatio?: boolean }

export function transformSheetObject(rect: SheetObjectRect, dx: number, dy: number, kind: Kind, limits: Limits): SheetObjectRect {
  if (kind === 'move') return { ...rect, x: Math.max(48, Math.min(100000, rect.x + dx)), y: Math.max(34, Math.min(100000, rect.y + dy)) };
  if (limits.aspectRatio) {
    const ratio = rect.height / rect.width;
    // Project the movement onto the image diagonal, so either axis resizes naturally.
    const change = (dx + dy * ratio) / (1 + ratio * ratio);
    const width = Math.max(limits.minWidth, limits.minHeight / ratio, Math.min(limits.maxWidth, limits.maxHeight / ratio, rect.width + change));
    return { ...rect, width, height: width * ratio };
  }
  return { ...rect, width: Math.max(limits.minWidth, Math.min(limits.maxWidth, rect.width + dx)), height: Math.max(limits.minHeight, Math.min(limits.maxHeight, rect.height + dy)) };
}

export function useSheetObjectGesture(rect: SheetObjectRect, zoom: number, limits: Limits, onSelect: () => void, onChange: (rect: SheetObjectRect) => void) {
  const [preview, setPreview] = useState<SheetObjectRect | null>(null);
  const gesture = useRef<{
    id: number; clientX: number; clientY: number; startX: number; startY: number;
    gridX: number; gridY: number; kind: Kind; rect: SheetObjectRect; zoom: number;
    grid: HTMLElement; scroller: HTMLElement; moved: boolean;
  } | null>(null);
  const frame = useRef(0);
  const skipClick = useRef(false);
  const callbacks = useRef({ onChange, limits });
  callbacks.current = { onChange, limits };
  const cancelFrame = () => { cancelAnimationFrame(frame.current); frame.current = 0; };
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const calculate = () => {
    const start = gesture.current;
    if (!start) return null;
    const bounds = start.grid.getBoundingClientRect();
    const dx = (start.clientX - start.startX + start.gridX - bounds.left) / start.zoom;
    const dy = (start.clientY - start.startY + start.gridY - bounds.top) / start.zoom;
    if (Math.hypot(start.clientX - start.startX, start.clientY - start.startY) > 3) start.moved = true;
    return transformSheetObject(start.rect, dx, dy, start.kind, callbacks.current.limits);
  };
  const tick = () => {
    const start = gesture.current;
    if (!start) return;
    if (start.moved) {
      const bounds = start.scroller.getBoundingClientRect();
      const speed = (point: number, min: number, max: number) => point < min + 36 ? -Math.min(16, (min + 36 - point) / 3) : point > max - 36 ? Math.min(16, (point - max + 36) / 3) : 0;
      start.scroller.scrollLeft += speed(start.clientX, bounds.left, bounds.right);
      start.scroller.scrollTop += speed(start.clientY, bounds.top, bounds.bottom);
      setPreview(calculate());
    }
    frame.current = requestAnimationFrame(tick);
  };
  const begin = (event: PointerEvent<HTMLElement>, kind: Kind = 'move') => {
    if (event.button !== 0 || gesture.current || (kind === 'move' && (event.target as Element).closest('button,input,select,a'))) return;
    const grid = event.currentTarget.closest<HTMLElement>('.sheet-grid');
    const scroller = grid?.closest<HTMLElement>('.sheet-grid-scroller');
    if (!grid || !scroller) return;
    event.preventDefault(); event.stopPropagation();
    const bounds = grid.getBoundingClientRect();
    gesture.current = { id: event.pointerId, clientX: event.clientX, clientY: event.clientY, startX: event.clientX, startY: event.clientY, gridX: bounds.left, gridY: bounds.top, kind, rect, zoom, grid, scroller, moved: false };
    onSelect();
    (event.currentTarget.closest<HTMLElement>('.sheet-chart-card,.sheet-image-object'))?.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    frame.current = requestAnimationFrame(tick);
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    event.stopPropagation();
    start.clientX = event.clientX; start.clientY = event.clientY;
    setPreview(calculate());
  };
  const finish = (event: PointerEvent<HTMLElement>) => {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    event.stopPropagation();
    const result = calculate();
    skipClick.current = event.type === 'pointerup' && start.moved;
    if (event.type === 'pointerup' && start.moved && result) callbacks.current.onChange(result);
    gesture.current = null; cancelFrame(); setPreview(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };
  return { rect: preview ?? rect, dragging: !!preview && !!gesture.current?.moved, begin,
    handlers: { onPointerMove: move, onPointerUp: finish, onPointerCancel: finish, onLostPointerCapture: finish,
      onClickCapture: (event: React.MouseEvent<HTMLElement>) => { if (skipClick.current) { skipClick.current = false; event.preventDefault(); event.stopPropagation(); } },
    },
  };
}
