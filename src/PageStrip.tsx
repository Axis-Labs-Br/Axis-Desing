import { useEffect, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { ArrowLeft, ArrowRight, Copy, Plus, Trash2 } from 'lucide-react';
import type { DesignDocument } from './model';
import type { PagePlacement } from './pageOrder';
import { Scene } from './Scene';
import { IconButton } from './ui';

export function PageStrip({ doc, activeId, onSelect, onReorder, onAdd, onCopy, onDelete }: {
  doc: DesignDocument; activeId: string; onSelect: (id: string) => void;
  onReorder: (source: string, target: string, placement: PagePlacement) => void;
  onAdd: () => void; onCopy: () => void; onDelete: () => void;
}) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const source = useRef<string | null>(null);
  const [drop, setDrop] = useState<{ id: string; placement: PagePlacement } | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const index = doc.pages.findIndex(page => page.id === activeId);
  useEffect(() => {
    // Keep the active thumbnail reachable after a move or keyboard navigation.
    strip.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeId, index]);
  const resetDrag = () => { source.current = null; setDraggedId(null); setDrop(null); };
  const placementAt = (event: DragEvent<HTMLButtonElement>): PagePlacement =>
    event.clientX < event.currentTarget.getBoundingClientRect().left + event.currentTarget.offsetWidth / 2 ? 'before' : 'after';
  const moveActive = (offset: -1 | 1) => {
    const target = doc.pages[index + offset];
    if (target) onReorder(activeId, target.id, offset === -1 ? 'before' : 'after');
  };
  return <div className="pages-strip" role="region" aria-label="Páginas do projeto">
    <div className="page-thumbnails" ref={strip}>
      {doc.pages.map((page, i) => <button key={page.id}
        className={`page-thumbnail${page.id === activeId ? ' active' : ''}${page.id === draggedId ? ' page-dragging' : ''}${drop?.id === page.id ? ` page-drop-${drop.placement}` : ''}`}
        aria-label={`Ir para página ${i + 1}`} aria-current={page.id === activeId ? 'page' : undefined}
        title={`Página ${i + 1} · Arraste para reorganizar. Alt + ←/→ também muda a ordem.`}
        draggable={doc.pages.length > 1} onClick={() => onSelect(page.id)}
        onKeyDown={event => {
          if (!event.altKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
          event.preventDefault(); event.stopPropagation();
          const offset = event.key === 'ArrowLeft' ? -1 : 1;
          const target = doc.pages[i + offset];
          if (target) onReorder(page.id, target.id, offset === -1 ? 'before' : 'after');
        }}
        onDragStart={event => {
          source.current = page.id; setDraggedId(page.id); onSelect(page.id);
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('application/x-axis-page', page.id);
        }} onDragEnd={resetDrag}
        onDragOver={event => {
          if (!source.current || source.current === page.id) { setDrop(null); return; }
          event.preventDefault(); event.dataTransfer.dropEffect = 'move';
          setDrop({ id: page.id, placement: placementAt(event) });
          const bounds = strip.current?.getBoundingClientRect();
          if (bounds) strip.current?.scrollBy({ left: event.clientX < bounds.left + 28 ? -12 : event.clientX > bounds.right - 28 ? 12 : 0 });
        }}
        onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDrop(null); }}
        onDrop={event => {
          if (!source.current || event.dataTransfer.getData('application/x-axis-page') !== source.current) return;
          event.preventDefault();
          onReorder(source.current, page.id, placementAt(event)); resetDrag();
        }}>
        <span className="page-thumb-number">{i + 1}</span>
        <Scene page={page} width={doc.width} height={doc.height} />
      </button>)}
      <button className="add-page-thumb" onClick={onAdd} aria-label="Adicionar página"><Plus size={19} /></button>
    </div>
    <div className="page-strip-actions" role="group" aria-label="Ações da página">
      <IconButton label="Mover página para antes" disabled={index <= 0} onClick={() => moveActive(-1)}><ArrowLeft size={16} /></IconButton>
      <IconButton label="Mover página para depois" disabled={index >= doc.pages.length - 1} onClick={() => moveActive(1)}><ArrowRight size={16} /></IconButton>
      <IconButton label="Duplicar página" onClick={onCopy}><Copy size={16} /></IconButton>
      <IconButton label="Excluir página" disabled={doc.pages.length === 1} onClick={onDelete}><Trash2 size={16} /></IconButton>
    </div>
  </div>;
}
