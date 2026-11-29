import { readEmbeddedImage } from './embeddedImage';
import { useSheetObjectGesture } from './useSheetObjectGesture';
import { Maximize2, Trash2 } from 'lucide-react';
import type { SpreadsheetImage } from './model';

export async function readSpreadsheetImage(file: File): Promise<{ src: string; width: number; height: number }> {
  return readEmbeddedImage(file, 3_000_000);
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
