import { useCallback, useRef } from 'react';

type WheelInput = Pick<
  WheelEvent,
  'deltaX' | 'deltaY' | 'deltaMode' | 'ctrlKey' | 'metaKey' | 'shiftKey'
>;
type ScrollSize = Pick<HTMLElement, 'scrollLeft' | 'scrollWidth' | 'clientWidth'>;

/** Return only the horizontal distance the toolbar can actually consume. */
export function horizontalWheelOffset(
  event: WheelInput,
  area: ScrollSize,
  linePixels = 16,
): number {
  if (
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.deltaX !== 0 ||
    !Number.isFinite(event.deltaY)
  )
    return 0;
  const maximum = Math.max(0, area.scrollWidth - area.clientWidth);
  if (maximum <= 0 || !event.deltaY) return 0;
  const multiplier =
    event.deltaMode === 1 ? linePixels : event.deltaMode === 2 ? area.clientWidth : 1;
  const destination = Math.max(0, Math.min(maximum, area.scrollLeft + event.deltaY * multiplier));
  const offset = destination - area.scrollLeft;
  return Math.abs(offset) >= 0.5 ? offset : 0;
}

/** Convert a mouse wheel to horizontal toolbar scrolling without taking over trackpad X or zoom. */
export function useHorizontalWheel<T extends HTMLElement = HTMLDivElement>() {
  const detach = useRef<(() => void) | null>(null);
  const ref = useCallback((element: T | null) => {
    detach.current?.();
    detach.current = null;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      if (event.defaultPrevented || !event.cancelable) return;
      const select = event.target instanceof Element ? event.target.closest('select') : null;
      if (select) {
        // Keep native selection menus usable; closed selects scroll with their toolbar.
        try {
          if (select.matches(':open')) return;
        } catch {
          if (select === select.ownerDocument.activeElement) return;
        }
      }
      const style = element.ownerDocument.defaultView?.getComputedStyle(element);
      const measuredLineHeight = Number.parseFloat(style?.lineHeight ?? '');
      const linePixels =
        Number.isFinite(measuredLineHeight) && measuredLineHeight > 0 ? measuredLineHeight : 16;
      const offset = horizontalWheelOffset(event, element, linePixels);
      if (!offset) return;
      event.preventDefault();
      element.scrollLeft += offset;
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    detach.current = () => element.removeEventListener('wheel', onWheel);
  }, []);
  // Callback refs receive null on unmount and before node replacement, including StrictMode.

  return ref;
}
