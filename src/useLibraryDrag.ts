import { useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { DesignElement } from './model';

/** A short hold starts touch dragging; an ordinary swipe still scrolls the library. */
export function useLibraryDrag() {
  const cleanup = useRef<(() => void) | null>(null);
  useEffect(() => () => cleanup.current?.(), []);
  return { bind: (create: () => DesignElement, immediate = false) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0) return;
      cleanup.current?.();
      const button = event.currentTarget, origin = { x: event.clientX, y: event.clientY };
      let active = false, ghost: HTMLDivElement | null = null;
      const start = () => {
        active = true;
        ghost = document.createElement('div');
        ghost.className = 'library-drag-ghost';
        ghost.textContent = button.getAttribute('title') || 'Solte na página';
        ghost.style.left = `${origin.x + 16}px`; ghost.style.top = `${origin.y - 20}px`;
        document.body.append(ghost);
        document.body.classList.add('library-dragging');
        window.dispatchEvent(new Event('axis:library-drag-start'));
      };
      const timer = setTimeout(start, immediate ? 0 : event.pointerType === 'touch' ? 300 : 180);
      const move = (next: PointerEvent) => {
        if (next.pointerId !== event.pointerId) return;
        if (!active && Math.hypot(next.clientX-origin.x,next.clientY-origin.y)>8) {
          clearTimeout(timer);
          if (event.pointerType === 'touch') { finish(); return; }
          start();
        }
        if (active) { next.preventDefault(); if (ghost) { ghost.style.left=`${next.clientX+16}px`;ghost.style.top=`${next.clientY-20}px`; } }
      };
      const finish = () => { clearTimeout(timer);ghost?.remove();document.body.classList.remove('library-dragging');window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',cancel);cleanup.current=null; };
      const up = (next: PointerEvent) => {
        if(next.pointerId!==event.pointerId)return;
        if(active){
          next.preventDefault();
          const blockClick=(click:MouseEvent)=>{click.preventDefault();click.stopImmediatePropagation();};
          window.addEventListener('click',blockClick,{capture:true,once:true});
          setTimeout(()=>window.removeEventListener('click',blockClick,true),100);
          window.dispatchEvent(new CustomEvent('axis:library-drop',{detail:{element:create(),clientX:next.clientX,clientY:next.clientY}}));
        }
        finish();
      };
      const cancel = () => finish();
      window.addEventListener('pointermove',move,{passive:false});window.addEventListener('pointerup',up);window.addEventListener('pointercancel',cancel);
      cleanup.current=finish;
      if(immediate){clearTimeout(timer);start();}
    },
  }) };
}
