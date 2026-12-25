import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDownUp, X } from 'lucide-react';
import { RangeInput } from './RangeInput';
import type { DesignElement } from './model';
import './textSpacing.css';

export function TextSpacing({ element, onChange, onBegin }: {
  element: DesignElement;
  onChange: (value: Partial<DesignElement>, commit?: boolean) => void;
  onBegin: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  useEffect(() => { setOpen(false); }, [element.id]);
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const box = trigger.current?.getBoundingClientRect();
      if (!box) return;
      const height = panel.current?.offsetHeight ?? 240;
      setPosition({ left: Math.max(12, Math.min(box.left, window.innerWidth - 292)),
        top: Math.max(12, Math.min(box.bottom + 8, window.innerHeight - height - 12)) });
    };
    place();
    const outside = (event: PointerEvent) => {
      if (!panel.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) setOpen(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
    };
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', key, true);
    };
  }, [open]);
  const fields = [
    { key: 'lineHeight', label: 'Espaçamento entre linhas', value: element.lineHeight ?? 1.2, min: 0.5, max: 3, step: 0.05 },
    { key: 'letterSpacing', label: 'Espaçamento entre letras', value: element.letterSpacing ?? 0, min: -20, max: 50, step: 0.5 },
  ] as const;
  return <>
    <button ref={trigger} type="button" className={`icon-button text-spacing-trigger${open ? ' active' : ''}`}
      aria-label="Espaçamento do texto" title="Espaçamento do texto" aria-haspopup="dialog" aria-expanded={open}
      onClick={() => setOpen(value => !value)}><ArrowDownUp size={18} /></button>
    {open && createPortal(<div ref={panel} className="text-spacing-popover" role="dialog" aria-label="Espaçamento do texto"
      style={position} onKeyDown={event => { if (event.key !== 'Tab') event.stopPropagation(); }}>
      <header><strong>Espaçamento</strong><button type="button" aria-label="Fechar espaçamento" onClick={() => { setOpen(false); trigger.current?.focus(); }}><X size={16} /></button></header>
      {fields.map(field => <div className="text-spacing-field" key={field.key}>
        <label htmlFor={`spacing-${field.key}`}>{field.label}</label>
        <div className="text-spacing-inputs">
          <RangeInput aria-label={field.label} min={field.min} max={field.max} step={field.step} value={field.value}
            onPointerDown={() => { onBegin(); dragging.current = true; }}
            onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}
            onBlur={() => { dragging.current = false; }}
            onChange={event => onChange({ [field.key]: Number(event.target.value) }, !dragging.current)} />
          <input id={`spacing-${field.key}`} aria-label={`${field.label} — valor`} type="number" min={field.min} max={field.max} step={field.step}
            value={Number(field.value.toFixed(2))} onChange={event => {
              if (event.target.value === '') return;
              const value = Number(event.target.value);
              if (Number.isFinite(value)) onChange({ [field.key]: Math.max(field.min, Math.min(field.max, value)) });
            }} />
        </div>
      </div>)}
      <button type="button" className="text-spacing-reset" onClick={() => onChange({ lineHeight: 1.2, letterSpacing: 0 })}>Restaurar espaçamento</button>
    </div>, document.body)}
  </>;
}
