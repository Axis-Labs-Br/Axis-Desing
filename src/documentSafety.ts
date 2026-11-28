import DOMPurify from 'dompurify';
import { readLineSpacing } from './documentLineSpacing';

const tags = [
  'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 's', 'del',
  'span', 'a', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'table', 'tbody', 'thead',
  'tr', 'th', 'td', 'img', 'div',
];
const attributes = ['style', 'href', 'target', 'rel', 'src', 'alt', 'width', 'height', 'align', 'colspan', 'rowspan', 'scope', 'data-axis-offset', 'data-axis-page-break'];

export function sanitizeDocumentHtml(value: string): string {
  if (typeof value !== 'string') return '<p></p>';
  const safe = DOMPurify.sanitize(value.slice(0, 8_000_000), {
    ALLOWED_TAGS: tags,
    ALLOWED_ATTR: attributes,
    ALLOW_DATA_ATTR: false,
  });
  const parsed = new DOMParser().parseFromString(safe, 'text/html');
  for (const node of parsed.body.querySelectorAll<HTMLElement>('*')) {
    const rawStyle = node.getAttribute('style');
    if (rawStyle) {
      const allowed: string[] = [];
      for (const declaration of rawStyle.split(';')) {
        const separator = declaration.indexOf(':');
        if (separator < 0) continue;
        const property = declaration.slice(0, separator).trim().toLowerCase();
        const content = declaration.slice(separator + 1).trim();
        if (!content || /url\s*\(|expression\s*\(|[<>]/i.test(content)) continue;
        if (property === 'color' || property === 'background-color') {
          if (/^#[\da-f]{3,8}$/i.test(content) || /^[a-z]{3,24}$/i.test(content) || /^rgba?\([\d.,%\s]+\)$/i.test(content)) allowed.push(`${property}: ${content}`);
        } else if (property === 'font-size' && /^(?:[1-9]\d?|1\d\d)(?:px|pt|em|rem)$/.test(content)) allowed.push(`${property}: ${content}`);
        else if (property === 'line-height' && readLineSpacing(content) !== null) allowed.push(`line-height: ${readLineSpacing(content)}`);
        else if (property === 'font-family' && /^[\p{L}\p{N} .,_'-]{1,80}$/u.test(content)) allowed.push(`${property}: ${content}`);
        else if (property === 'font-weight' && /^(normal|bold|[1-9]00)$/.test(content)) allowed.push(`${property}: ${content}`);
        else if (property === 'font-style' && /^(normal|italic)$/.test(content)) allowed.push(`${property}: ${content}`);
        else if (property === 'text-decoration' && /^(underline|line-through|none)$/.test(content)) allowed.push(`${property}: ${content}`);
        else if (property === 'text-align' && /^(left|center|right|justify)$/.test(content)) allowed.push(`${property}: ${content}`);
        else if (property === 'transform' && /^translate\(-?\d{1,4}px,\s*-?\d{1,4}px\)$/.test(content)) allowed.push(`${property}: ${content}`);
      }
      if (allowed.length) node.setAttribute('style', allowed.join('; '));
      else node.removeAttribute('style');
    }
    if (node instanceof HTMLAnchorElement) {
      const href = node.getAttribute('href') ?? '';
      if (!/^(https?:|mailto:|tel:|\/)/i.test(href) || href.startsWith('//')) node.removeAttribute('href');
      node.setAttribute('rel', 'noopener noreferrer');
    }
    if (node instanceof HTMLImageElement) {
      const source = node.getAttribute('src') ?? '';
      if (!/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[\da-z+/=]+$/i.test(source) && !/^\/(?!\/)[\w./-]+\.(?:png|jpe?g|webp|gif)$/i.test(source)) node.remove();
      const alignment = node.getAttribute('align');
      if (alignment && !['left', 'center', 'right', 'free', 'top-left', 'top-right', 'middle', 'bottom-left', 'bottom-right'].includes(alignment)) node.removeAttribute('align');
      const offset = node.getAttribute('data-axis-offset');
      const offsetMatch = /^(-?\d{1,4}(?:\.\d{1,6})?),(-?\d{1,4}(?:\.\d{1,6})?)$/.exec(offset ?? '');
      if (offsetMatch) {
        const x = Math.max(-2000, Math.min(2000, Math.round(Number(offsetMatch[1]))));
        const y = Math.max(-2000, Math.min(2000, Math.round(Number(offsetMatch[2]))));
        node.setAttribute('data-axis-offset', `${x},${y}`);
        if (x || y) node.style.transform = `translate(${x}px, ${y}px)`;
      } else {
        node.removeAttribute('data-axis-offset');
        node.style.removeProperty('transform');
      }
    }
  }
  return parsed.body.innerHTML || '<p></p>';
}
