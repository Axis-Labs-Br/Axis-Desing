import type { DesignElement } from './model';

let context: CanvasRenderingContext2D | null = null;

/** Circular baseline and conservative ink bounds, in unscaled text coordinates. */
export function curvedTextLayout(element: DesignElement) {
  const size = element.fontSize ?? 48;
  const text = (element.text ?? '').replace(/\r?\n/g, ' ');
  if (!context && typeof document !== 'undefined') context = document.createElement('canvas').getContext('2d');
  if (context) context.font = `${element.fontStyle ?? 'normal'} ${element.fontWeight ?? 400} ${size}px "${element.fontFamily ?? 'DM Sans'}"`;
  const advance = Math.max(size * 0.1, (context?.measureText(text).width ?? Array.from(text).length * size * 0.6) +
    Math.max(0, Array.from(text).length - 1) * (element.letterSpacing ?? 0));
  const curve = Math.max(-100, Math.min(100, element.textCurve ?? 0));
  const angle = Math.max(0.0001, Math.abs(curve) * Math.PI / 100);
  const radius = advance / angle;
  const half = angle / 2, sine = Math.sin(half), cosine = Math.cos(half);
  const chord = 2 * radius * sine, sag = radius * (1 - cosine);
  const ascent = size * 0.95, descent = size * 0.3, margin = size * 0.16 + 1;
  const up = curve >= 0;
  const halfWidth = Math.max(size / 2, (up ? radius + ascent : Math.max(radius + descent, Math.abs(radius - ascent))) * sine) + margin;
  const top = (up ? -ascent : Math.min(-ascent, -sag - ascent * cosine)) - margin;
  const bottom = (up ? Math.max(descent, sag + descent * cosine) : descent) + margin;
  const y = up ? sag : -sag;
  return { text, width: halfWidth * 2, height: bottom - top, left: -halfWidth, top,
    path: `M ${-chord / 2} ${y} A ${radius} ${radius} 0 0 ${up ? 1 : 0} ${chord / 2} ${y}`,
  };
}

export function fitCurvedText(element: DesignElement): DesignElement {
  if (element.kind !== 'text' || element.note || !element.textCurve) return element;
  let layout = curvedTextLayout(element);
  const ratio = Math.min(1, element.width / layout.width);
  const fontSize = Math.max(1, (element.fontSize ?? 48) * ratio);
  const next = Math.abs(fontSize - (element.fontSize ?? 48)) > 0.001 ? { ...element, fontSize,
    ...(element.letterSpacing == null ? {} : { letterSpacing: element.letterSpacing * ratio }),
  } : element;
  if (next !== element) layout = curvedTextLayout(next);
  const height = Math.min(32000, Math.max(1, Math.ceil(layout.height * Math.min(1, element.width / layout.width))));
  return next.height === height ? next : { ...next, height };
}
