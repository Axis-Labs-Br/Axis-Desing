import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { Maximize2, Trash2 } from 'lucide-react';
import type { SpreadsheetImage } from './model';

export async function readSpreadsheetImage(file: File): Promise<{ src: string; width: number; height: number }> {
  if (!file.type.startsWith('image/')) throw new Error('Escolha uma imagem PNG, JPG, WebP ou GIF.');
  if (file.size > 15 * 1024 * 1024) throw new Error('Escolha uma imagem de até 15 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const factor = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * factor));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * factor));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Não foi possível preparar a imagem.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    let src = canvas.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', .9);
    if (src.length > 3000000) src = canvas.toDataURL('image/jpeg', .85);
    if (src.length > 3000000) throw new Error('Esta imagem é muito detalhada. Envie uma versão menor.');
    return { src, width: canvas.width, height: canvas.height };
  } finally { URL.revokeObjectURL(url); }
}

export function SpreadsheetImageObject({ image, zoom, selected, onSelect, onChange, onDelete }: {
  image: SpreadsheetImage; zoom: number; selected: boolean; onSelect: () => void;
  onChange: (patch: Partial<SpreadsheetImage>) => void; onDelete: () => void;
}) {
  const gesture = useRef<{ id: number; x: number; y: number; resize: boolean } | null>(null);
  const [delta, setDelta] = useState({ x: 0, y: 0, resize: false });
  const deltaRef = useRef(delta);
  const begin = (event: PointerEvent<HTMLElement>, resize = false) => {
    if (event.button !== 0 || (!resize && (event.target as Element).closest('button'))) return;
    event.preventDefault(); event.stopPropagation(); onSelect();
    event.currentTarget.focus({ preventScroll: true });
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, resize };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const dimensions = (offset: typeof delta) => {
    const ratio = image.height / image.width;
    const width = Math.max(Math.max(20, 20 / ratio), Math.min(3000, 3000 / ratio, image.width + offset.x));
    return { width, height: width * ratio };
  };
  const finish = (event: PointerEvent<HTMLElement>) => {
    if (gesture.current?.id !== event.pointerId) return;
    event.stopPropagation();
    const offset = deltaRef.current;
    if (event.type !== 'pointercancel' && (Math.abs(offset.x) > 2 || Math.abs(offset.y) > 2)) onChange(offset.resize
      ? dimensions(offset) : { x: Math.max(48, Math.min(100000, image.x + offset.x)), y: Math.max(34, Math.min(100000, image.y + offset.y)) });
    gesture.current = null;
    deltaRef.current = { x: 0, y: 0, resize: false }; setDelta(deltaRef.current);
  };
  const size = delta.resize ? dimensions(delta) : image;
  return <figure className={`sheet-image-object${selected ? ' is-selected' : ''}`} role="group" aria-label={`Imagem ${image.name}`} tabIndex={0}
    style={{ left: (image.x + (delta.resize ? 0 : delta.x)) * zoom, top: (image.y + (delta.resize ? 0 : delta.y)) * zoom, width: size.width * zoom, height: size.height * zoom }}
    onPointerDown={(event) => begin(event)} onPointerMove={(event) => {
      const start = gesture.current;
      if (!start || start.id !== event.pointerId) return;
      deltaRef.current = { x: (event.clientX - start.x) / zoom, y: (event.clientY - start.y) / zoom, resize: start.resize };
      setDelta(deltaRef.current);
    }} onPointerUp={finish} onPointerCancel={finish} onKeyDown={(event) => {
      if (event.target !== event.currentTarget) return;
      if (['Delete', 'Backspace'].includes(event.key)) { event.preventDefault(); event.stopPropagation(); onDelete(); }
      if (event.key.startsWith('Arrow')) {
        event.preventDefault(); event.stopPropagation();
        const step = event.shiftKey ? 20 : 1;
        onChange({ x: Math.max(48, Math.min(100000, image.x + (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0))), y: Math.max(34, Math.min(100000, image.y + (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0))) });
      }
    }}>
    <img src={image.src} alt={image.name} draggable={false} />
    {selected && <><button type="button" className="sheet-image-delete" aria-label={`Excluir imagem ${image.name}`} onClick={onDelete}><Trash2 size={15} /></button><button type="button" className="sheet-image-resize" aria-label={`Redimensionar imagem ${image.name}`} onPointerDown={(event) => begin(event, true)}><Maximize2 size={14} /></button></>}
  </figure>;
}
