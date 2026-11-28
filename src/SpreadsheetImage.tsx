import { useSheetObjectGesture } from './useSheetObjectGesture';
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
  const gesture = useSheetObjectGesture(image, zoom,
    { minWidth: 20, minHeight: 20, maxWidth: 3000, maxHeight: 3000, aspectRatio: true }, onSelect, onChange);
  return <figure className={`sheet-image-object${selected ? ' is-selected' : ''}${gesture.dragging ? ' is-dragging' : ''}`} role="group" aria-label={`Imagem ${image.name}`} tabIndex={0}
    title="Arraste para mover · use as setas para ajustar"
    style={{ left: gesture.rect.x * zoom, top: gesture.rect.y * zoom, width: gesture.rect.width * zoom, height: gesture.rect.height * zoom }}
    {...gesture.handlers} onPointerDown={(event) => gesture.begin(event)} onKeyDown={(event) => {
      if (event.target !== event.currentTarget) return;
      if (['Delete', 'Backspace'].includes(event.key)) { event.preventDefault(); event.stopPropagation(); onDelete(); }
      if (event.key.startsWith('Arrow')) {
        event.preventDefault(); event.stopPropagation();
        const step = event.shiftKey ? 20 : 1;
        onChange({ x: Math.max(48, Math.min(100000, image.x + (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0))), y: Math.max(34, Math.min(100000, image.y + (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0))) });
      }
    }}>
    <img src={image.src} alt={image.name} draggable={false} />
    {selected && <><button type="button" className="sheet-image-delete" aria-label={`Excluir imagem ${image.name}`} onClick={onDelete}><Trash2 size={15} /></button><button type="button" className="sheet-image-resize" aria-label={`Redimensionar imagem ${image.name}`} onPointerDown={(event) => gesture.begin(event, 'resize')}><Maximize2 size={14} /></button></>}
  </figure>;
}
