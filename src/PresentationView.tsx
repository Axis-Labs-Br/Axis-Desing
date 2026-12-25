import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { ChevronLeft, ChevronRight, Maximize, Minimize, X } from 'lucide-react';
import type { DesignDocument } from './model';
import { MediaScene } from './MediaScene';
import { IconButton } from './ui';
import { prepareDocumentFonts } from './fontLibrary';
import './presentation.css';
import { whiteboardView } from './whiteboard';

interface Props { doc: DesignDocument; index: number; onPageChange: (index: number) => void; onClose: () => void }
export function PresentationView({ doc: original, index, onPageChange, onClose }: Props) {
  const doc = useMemo(() => whiteboardView(original), [original]);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStart = useRef<{ x: number; y: number; id: number } | null>(null);
  const [immersive, setImmersive] = useState(false);
  const [idle, setIdle] = useState(false);
  const [size, setSize] = useState({ width: innerWidth, height: innerHeight - 150 });
  const actions = useRef({ index, total: doc.pages.length, onPageChange, onClose, immersive });
  actions.current = { index, total: doc.pages.length, onPageChange, onClose, immersive };
  const conceal = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (document.activeElement instanceof HTMLElement &&
        document.activeElement.closest('.design-presentation-header,.design-presentation-footer'))
      root.current?.focus({ preventScroll: true });
    setIdle(true);
  };
  const goTo = (index: number) => {
    const action = actions.current;
    if (action.immersive) conceal();
    action.onPageChange(Math.max(0, Math.min(action.total - 1, index)));
  };
  const move = (delta: number) => goTo(actions.current.index + delta);
  const close = () => {
    if (document.fullscreenElement === root.current) void document.exitFullscreen().catch(() => {});
    actions.current.onClose();
  };
  const reveal = () => {
    setIdle(false);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(conceal, 2600);
  };
  const toggleFullscreen = async () => {
    if (immersive) {
      if (document.fullscreenElement === root.current) await document.exitFullscreen().catch(() => {});
      setImmersive(false);
    } else {
      setImmersive(true);
      conceal();
      // Browsers without the Fullscreen API still get an expanded viewport presentation.
      await root.current?.requestFullscreen?.().catch(() => {});
      root.current?.focus({ preventScroll: true });
    }
  };
  useEffect(() => {
    void prepareDocumentFonts(doc).catch(() => {});
  }, [doc]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const element = root.current;
    element?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); close(); return; }
      if ((event.target as HTMLElement).closest('video,iframe,input,textarea,select')) return;
      if (event.key === 'ArrowRight' || event.key === 'PageDown' || (event.key === ' ' && !(event.target as HTMLElement).closest('button'))) { event.preventDefault(); move(1); }
      if (event.key === 'ArrowLeft' || event.key === 'PageUp') { event.preventDefault(); move(-1); }
      if (event.key === 'Home') { event.preventDefault(); goTo(0); }
      if (event.key === 'End') { event.preventDefault(); goTo(actions.current.total - 1); }
      if (event.key === 'Tab') {
        flushSync(reveal);
        const buttons = [...(element?.querySelectorAll<HTMLElement>('button:not(:disabled),iframe,video') ?? [])];
        if (!buttons.length) return;
        if (event.shiftKey && (document.activeElement === buttons[0] || document.activeElement === element)) { event.preventDefault(); buttons.at(-1)?.focus(); }
        else if (!event.shiftKey && document.activeElement === buttons.at(-1)) { event.preventDefault(); buttons[0].focus(); }
      }
    };
    let wasFullscreen = false;
    const fullscreen = () => {
      const active = document.fullscreenElement === element;
      if (active) { wasFullscreen = true; setImmersive(true); conceal(); }
      else if (wasFullscreen && !element?.contains(document.fullscreenElement)) { setImmersive(false); setIdle(false); }
    };
    window.addEventListener('keydown', keydown);
    document.addEventListener('fullscreenchange', fullscreen);
    return () => {
      window.removeEventListener('keydown', keydown);
      document.removeEventListener('fullscreenchange', fullscreen);
      if (timer.current) clearTimeout(timer.current);
      if (document.fullscreenElement === element) void document.exitFullscreen().catch(() => {});
      previous?.focus();
    };
  }, []);
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const scale = Math.max(0.001, Math.min(size.width / doc.width, size.height / doc.height));
  const page = doc.pages[Math.min(index, doc.pages.length - 1)];
  return createPortal(<div ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Visualização do design"
    className={`design-presentation${immersive ? ' is-presenting' : ''}${idle ? ' is-idle' : ''}`}
    onFocusCapture={event => {
      if ((event.target as HTMLElement).closest('.design-presentation-header,.design-presentation-footer')) reveal();
    }}>
    <header className="design-presentation-header" inert={immersive && idle} aria-hidden={immersive && idle}>
      <div><span>{immersive ? 'APRESENTANDO' : 'VISUALIZAÇÃO'}</span><strong>{doc.title}</strong></div>
      <IconButton
        className="presentation-fullscreen"
        label={immersive ? 'Sair da tela cheia' : 'Apresentar em tela cheia'}
        onClick={() => void toggleFullscreen()}
      >
        {immersive ? <Minimize size={19} /> : <Maximize size={19} />}
      </IconButton>
      <IconButton label="Fechar visualização" onClick={close}><X size={21} /></IconButton>
    </header>
    <div ref={stage} className="design-presentation-stage" onPointerDown={event => {
      if (event.button !== 0 || (event.target as HTMLElement).closest('.video-player-shell,video,iframe,button,input,select')) return;
      touchStart.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
    }} onPointerUp={event => {
      const start = touchStart.current; touchStart.current = null;
      if (start?.id !== event.pointerId) return;
      const dx = event.clientX - start.x, dy = event.clientY - start.y;
      if (event.pointerType === 'touch' && Math.abs(dx) > 65 && Math.abs(dy) < 70) move(dx < 0 ? 1 : -1);
      else if (actions.current.immersive && Math.hypot(dx, dy) < 8) {
        if (idle) reveal(); else conceal();
      }
    }} onPointerCancel={() => { touchStart.current = null; }}>
      <div className="design-presentation-canvas" style={{ width: doc.width * scale, height: doc.height * scale }}>
        <MediaScene key={page.id} page={page} width={doc.width} height={doc.height} />
      </div>
    </div>
    <footer className="design-presentation-footer" inert={immersive && idle} aria-hidden={immersive && idle}>
      <span className="presentation-keyboard-tip">Use as setas para navegar</span>
      <nav aria-label="Páginas da apresentação">
        <IconButton label="Página anterior" disabled={index === 0} onClick={() => move(-1)}><ChevronLeft size={22} /></IconButton>
        <span aria-live="polite">{index + 1} / {doc.pages.length}</span>
        <IconButton label="Próxima página" disabled={index === doc.pages.length - 1} onClick={() => move(1)}><ChevronRight size={22} /></IconButton>
      </nav>
      <span className="presentation-keyboard-tip">Esc para sair</span>
    </footer>
    <span className="presentation-page-status" role="status" aria-live="polite">Página {index + 1} de {doc.pages.length}</span>
  </div>, document.body);
}
