import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { signatureFonts } from './drawingAssets';
import { ensureFont } from './fontLibrary';

interface Props { index: number; onChange: (index: number) => void; previewText: string }

export function SignatureFontPicker({ index, onChange, previewText }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(index);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const options = useRef<Array<HTMLButtonElement | null>>([]);
  const id = useId();
  const selected = signatureFonts[index];

  useEffect(() => {
    if (!open) return;
    // The font files are bundled locally, so the list can preview every style.
    void Promise.allSettled(signatureFonts.map(font => ensureFont(font.family, font.weight, font.style)));
    const frame = requestAnimationFrame(() => {
      options.current[index]?.scrollIntoView({ block: 'nearest' });
      root.current?.scrollIntoView({ block: 'nearest' });
    });
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('pointerdown', outside); };
  }, [open, index]);

  const focusOption = (next: number) => {
    setActive(next);
    options.current[next]?.focus({ preventScroll: true });
    options.current[next]?.scrollIntoView({ block: 'nearest' });
  };
  const choose = (next: number) => {
    onChange(next); setOpen(false); trigger.current?.focus({ preventScroll: true });
  };
  const navigate = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus({ preventScroll: true });
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault(); event.stopPropagation();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? signatureFonts.length - 1
        : (active + (event.key === 'ArrowDown' ? 1 : -1) + signatureFonts.length) % signatureFonts.length;
      focusOption(next);
    }
  };

  return <div ref={root} className="signature-font-picker" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
  }}>
    <span className="signature-field" id={`${id}-label`}>Fonte</span>
    <button ref={trigger} type="button" className="signature-font-trigger" aria-label="Fonte da assinatura"
      aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? `${id}-list` : undefined}
      onClick={() => { setActive(index); setOpen(value => !value); }}
      onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault(); event.stopPropagation(); setActive(index); setOpen(true);
          requestAnimationFrame(() => options.current[index]?.focus({ preventScroll: true }));
        } else if (event.key === 'Escape' && open) {
          event.preventDefault(); event.stopPropagation(); setOpen(false);
        }
      }}>
      <span><strong>{selected.family}</strong><small>{selected.label.split(' · ')[1]}</small></span>
      <ChevronDown size={17} aria-hidden="true" />
    </button>
    {open && <div className="signature-font-menu">
      <div className="signature-font-menu-heading">Estilos de assinatura <span>{signatureFonts.length}</span></div>
      <div id={`${id}-list`} className="signature-font-list" role="listbox" aria-labelledby={`${id}-label`}
        onKeyDown={navigate}>
        {signatureFonts.map((font, i) => <button key={font.label} type="button" role="option"
          aria-label={font.label} aria-selected={index === i} tabIndex={active === i ? 0 : -1}
          ref={node => { options.current[i] = node; }} className="signature-font-option"
          onFocus={() => setActive(i)} onClick={() => choose(i)}>
          <span className="signature-font-option-title"><span>{font.family}<small>{font.label.split(' · ')[1]}</small></span>{index === i && <Check size={14} aria-hidden="true" />}</span>
          <span aria-hidden="true" className="signature-font-sample" style={{ fontFamily: `"${font.family}", cursive`, fontWeight: font.weight, fontStyle: font.style }}>
            {previewText.trim().slice(0, 40) || 'Sua assinatura'}
          </span>
        </button>)}
      </div>
    </div>}
  </div>;
}
