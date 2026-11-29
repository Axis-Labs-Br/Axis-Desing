import { readEmbeddedImage } from './embeddedImage';
import { useHorizontalWheel } from './useHorizontalWheel';
import { preserveSelectionWhitespace } from './aiTextSelection';
import { AiTextDialog } from './AiTextDialog';
import { RangeInput } from './RangeInput';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { EditorContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor, type NodeViewProps } from '@tiptap/react';
import type { Editor as TiptapEditor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyleKit } from '@tiptap/extension-text-style';
import ImageExtension from '@tiptap/extension-image';
import Highlight from '@tiptap/extension-highlight';
import { TableCell, TableHeader, TableKit } from '@tiptap/extension-table';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, ChevronDown,
  Download, FilePlus2, FileText, Highlighter, ImagePlus, Italic, List, ListOrdered,
  LoaderCircle, Minus, Move, PenLine, Plus, Quote, Redo2, Strikethrough, Table2,
  Underline, Undo2, X, WrapText, Sparkles,
} from 'lucide-react';
import type { DesignDocument, DesignElement } from './model';
import { ElementView, wrapText } from './Scene';
import { SignaturePanel } from './SignaturePanel';
import type { ImageUpload } from './uploadLibrary';
import { documentTemplates, type RichDocumentTemplate } from './documentTemplates';
import { sanitizeDocumentHtml } from './documentSafety';
import { DocumentLineSpacing } from './documentLineSpacing';
import { ensureFont } from './fontLibrary';

type DocPanel = 'design' | 'elements';

export function DocumentSidebar({
  panel,
  html,
  onApplyTemplate,
}: {
  panel: DocPanel;
  html: string;
  onApplyTemplate: (template: RichDocumentTemplate) => void;
}) {
  if (panel === 'elements') return <DocumentOutline html={html} />;
  return <>
    <p className="document-sidebar-intro">Modelos editáveis para propostas, relatórios, carreira e escrita.</p>
    <div className="document-template-grid">
      {documentTemplates.map((template) => <button key={template.id} className="document-template-card" onClick={() => onApplyTemplate(template)} aria-label={`Usar modelo ${template.title}`}>
        <DocumentTemplateThumb template={template} />
        <span><strong>{template.title}</strong><small>{template.category} · Editável</small></span>
      </button>)}
    </div>
  </>;
}

function DocumentOutline({ html }: { html: string }) {
  const headings = useMemo(() => {
    const parsed = new DOMParser().parseFromString(sanitizeDocumentHtml(html), 'text/html');
    const items: Array<{ level: number; title: string; pageIndex: number }> = [];
    let pageIndex = 0;
    for (const child of Array.from(parsed.body.children)) {
      if (child.matches('div[data-axis-page-break]')) { pageIndex++; continue; }
      const candidates = [...(child.matches('h1,h2,h3') ? [child] : []), ...Array.from(child.querySelectorAll('h1,h2,h3'))];
      for (const heading of candidates) items.push({
        level: Number(heading.tagName[1]),
        title: heading.textContent?.trim() || 'Sem título',
        pageIndex,
      });
    }
    return items;
  }, [html]);
  return <>
    <p className="document-sidebar-intro">Navegue pelo conteúdo e vá direto ao título que quer revisar.</p>
    <div className="document-outline">
      {headings.length ? headings.map((heading, index) => <button key={`${index}-${heading.title}`} className={`document-outline-level-${heading.level}`} onClick={() => window.dispatchEvent(new CustomEvent('axis:document-heading', { detail: { index: headings.slice(0, index).filter((item) => item.pageIndex === heading.pageIndex).length, pageIndex: heading.pageIndex } }))}>{heading.title}</button>) : <p>Adicione um título para criar o índice do documento.</p>}
    </div>
  </>;
}

function DocumentTemplateThumb({ template }: { template: RichDocumentTemplate }) {
  const preview = useMemo(() => sanitizeDocumentHtml(template.html), [template.html]);
  return <div className="document-template-thumb" style={{ '--doc-accent': template.accent, '--doc-paper': template.paper } as React.CSSProperties} aria-hidden="true">
    <div className="document-template-thumb-sheet" dangerouslySetInnerHTML={{ __html: preview }} />
  </div>;
}

function cleanLeadingPageBreaks(html: string) {
  const parsed = new DOMParser().parseFromString(sanitizeDocumentHtml(html), 'text/html');
  while (parsed.body.firstElementChild?.matches('div[data-axis-page-break]')) {
    parsed.body.firstElementChild.remove();
  }
  return parsed.body.innerHTML || '<p></p>';
}

function splitDocumentPages(html: string): string[] {
  const parsed = new DOMParser().parseFromString(cleanLeadingPageBreaks(html), 'text/html');
  const pages = [''];
  for (const child of Array.from(parsed.body.childNodes)) {
    if (child instanceof HTMLElement && child.matches('div[data-axis-page-break]')) {
      pages.push('');
    } else if (child instanceof HTMLElement) {
      pages[pages.length - 1] += child.outerHTML;
    } else if (child.textContent?.trim()) {
      const paragraph = parsed.createElement('p');
      paragraph.textContent = child.textContent;
      pages[pages.length - 1] += paragraph.outerHTML;
    }
  }
  return pages.map((page) => page.trim() || '<p></p>');
}

function serializeDocumentPages(pages: string[]): string {
  return pages.map((page) => sanitizeDocumentHtml(page)).join('<div data-axis-page-break="true"></div>');
}

function countDocumentWords(pages: string[]): number {
  const text = pages.map((html) => {
    const parsed = new DOMParser().parseFromString(sanitizeDocumentHtml(html), 'text/html');
    return parsed.body.textContent ?? '';
  }).join(' ').trim();
  return text ? text.split(/\s+/).length : 0;
}


async function documentSignatureSource(signature: DesignElement): Promise<string> {
  if (signature.kind === 'image' && signature.src) return signature.src;

  if (signature.kind === 'text') {
    const fontFamily = signature.fontFamily ?? 'DM Sans';
    const fontSize = signature.fontSize ?? 48;
    await ensureFont(fontFamily, signature.fontWeight ?? 400, signature.fontStyle ?? 'normal');
    const lines = wrapText(signature);
    const padding = Math.max(12, fontSize * 0.35);
    const width = Math.ceil(signature.width + padding * 2);
    const height = Math.ceil(Math.max(signature.height, lines.length * fontSize * (signature.lineHeight ?? 1.2)) + padding * 2);
    const scale = Math.min(3, 2400 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(width * scale));
    canvas.height = Math.max(1, Math.ceil(height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Não foi possível preparar a assinatura.');
    context.scale(scale, scale);
    context.font = `${signature.fontStyle ?? 'normal'} ${signature.fontWeight ?? 400} ${fontSize}px "${fontFamily}"`;
    context.fillStyle = signature.fill ?? '#181b22';
    context.textBaseline = 'alphabetic';
    context.textAlign = signature.textAlign ?? 'left';
    const x = signature.textAlign === 'center' ? width / 2 : signature.textAlign === 'right' ? width - padding : padding;
    lines.forEach((line, index) => context.fillText(line, x, padding + fontSize * 0.84 + index * fontSize * (signature.lineHeight ?? 1.2)));
    return canvas.toDataURL('image/png');
  }

  const width = Math.max(1, Math.ceil(signature.width));
  const height = Math.max(1, Math.ceil(signature.height));
  const element = { ...signature, x: 0, y: 0, rotation: 0, opacity: 1 };
  const markup = renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
    <ElementView e={element} />
  </svg>);
  const objectUrl = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const value = new Image();
      value.onload = () => resolve(value);
      value.onerror = () => reject(new Error('Não foi possível preparar a assinatura.'));
      value.src = objectUrl;
    });
    const scale = Math.min(3, 2400 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Não foi possível preparar a assinatura.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

const MIN_DOCUMENT_ZOOM = 35;
const MAX_DOCUMENT_ZOOM = 200;
const DOCUMENT_IMAGE_POSITIONS = ['free', 'top-left', 'top-right', 'middle', 'bottom-left', 'bottom-right'] as const;

function clampDocumentZoom(value: number) {
  return Math.max(MIN_DOCUMENT_ZOOM, Math.min(MAX_DOCUMENT_ZOOM, Math.round(value / 5) * 5));
}

function fitDocumentZoom(width: number) {
  return clampDocumentZoom((width / 794) * 100);
}

function parseDocumentOffset(value: unknown) {
  const match = /^(-?\d{1,4}(?:\.\d{1,6})?),(-?\d{1,4}(?:\.\d{1,6})?)$/.exec(String(value ?? '0,0'));
  if (!match) return { x: 0, y: 0 };
  return { x: Math.max(-2000, Math.min(2000, Math.round(Number(match[1])))), y: Math.max(-2000, Math.min(2000, Math.round(Number(match[2])))) };
}

function ResizableDocumentImage({ node, editor, getPos, updateAttributes, selected }: NodeViewProps) {
  const imageRef = useRef<HTMLImageElement>(null);
  const resizeStart = useRef<{ pointerId: number; x: number; width: number } | null>(null);
  const moveStart = useRef<{
    pointerId: number; x: number; y: number; moved: boolean; offsetX: number; offsetY: number; normalY: number; scale: number;
    image: { left: number; top: number; width: number; height: number };
    content: { left: number; right: number; top: number; bottom: number; width: number; height: number };
  } | null>(null);
  const moveListeners = useRef<{ move: (event: PointerEvent) => void; end: (event: PointerEvent) => void } | null>(null);
  const [previewWidth, setPreviewWidth] = useState<number | null>(null);
  const [previewOffset, setPreviewOffset] = useState<{ x: number; y: number } | null>(null);
  const [positionMenuOpen, setPositionMenuOpen] = useState(false);
  const savedWidth = Number(node.attrs.width) || null;
  const savedHeight = Number(node.attrs.height) || null;
  const rawAlignment = String(node.attrs.alignment ?? 'center');
  const alignment = DOCUMENT_IMAGE_POSITIONS.includes(rawAlignment as typeof DOCUMENT_IMAGE_POSITIONS[number]) || ['left', 'center', 'right'].includes(rawAlignment) ? rawAlignment : 'center';
  const savedOffset = parseDocumentOffset(node.attrs.offset);
  const activeOffset = previewOffset ?? savedOffset;
  const persistPosition = (alignment: string, offset: string) => {
    const position = getPos();
    if (typeof position !== 'number') return;
    const currentNode = editor.state.doc.nodeAt(position);
    if (!currentNode) return;
    editor.view.dispatch(editor.state.tr.setNodeMarkup(position, undefined, { ...currentNode.attrs, alignment, offset }));
  };
  const setPosition = (value: typeof DOCUMENT_IMAGE_POSITIONS[number]) => {
    const image = imageRef.current?.getBoundingClientRect();
    const content = imageRef.current?.closest('.document-prosemirror');
    const contentRect = content?.getBoundingClientRect();
    const page = imageRef.current?.closest('.document-page');
    if (!image || !content || !contentRect) return;
    const scale = Number.parseFloat(page ? getComputedStyle(page).zoom : '1') || 1;
    const width = content.clientWidth;
    const height = content.clientHeight;
    const imageWidth = image.width / scale;
    const imageHeight = image.height / scale;
    const currentX = (image.left - contentRect.left) / scale;
    const currentY = (image.top - contentRect.top) / scale;
    if (value === 'free') {
      persistPosition(value, `${Math.round(currentX)},${savedOffset.y}`);
      setPositionMenuOpen(false);
      return;
    }
    const targetX = value.endsWith('right') ? width - imageWidth : value === 'middle' ? (width - imageWidth) / 2 : 0;
    const targetY = value.startsWith('bottom') ? height - imageHeight : value === 'middle' ? (height - imageHeight) / 2 : 0;
    const normalY = currentY - savedOffset.y;
    persistPosition(value, `${Math.round(targetX)},${Math.round(targetY - normalY)}`);
    setPositionMenuOpen(false);
  };

  useEffect(() => setPreviewWidth(savedWidth), [savedWidth]);

  const startResize = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const page = imageRef.current?.closest('.document-page');
    const scale = Number.parseFloat(page ? getComputedStyle(page).zoom : '1') || 1;
    const width = (imageRef.current?.getBoundingClientRect().width ?? savedWidth ?? 360) / scale;
    resizeStart.current = { pointerId: event.pointerId, x: event.clientX, width };
    setPreviewWidth(width);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveResize = (event: React.PointerEvent<HTMLButtonElement>) => {
    const start = resizeStart.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const page = imageRef.current?.closest('.document-page');
    const scale = Number.parseFloat(page ? getComputedStyle(page).zoom : '1') || 1;
    const maxWidth = Math.max(120, (page?.clientWidth ?? 794) - 164);
    setPreviewWidth(Math.round(Math.min(maxWidth, Math.max(96, start.width + (event.clientX - start.x) / scale))));
  };
  const finishResize = (event: React.PointerEvent<HTMLButtonElement>) => {
    const start = resizeStart.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const page = imageRef.current?.closest('.document-page');
    const maxWidth = Math.max(120, (page?.clientWidth ?? 794) - 164);
    const width = Math.round(Math.min(maxWidth, Math.max(96, previewWidth ?? start.width)));
    resizeStart.current = null;
    const naturalWidth = imageRef.current?.naturalWidth || savedWidth || width;
    const naturalHeight = imageRef.current?.naturalHeight || savedHeight || width;
    updateAttributes({ width, height: Math.round(width * naturalHeight / naturalWidth) });
  };

  const startMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const image = imageRef.current?.getBoundingClientRect();
    const contentElement = imageRef.current?.closest('.document-prosemirror');
    const content = contentElement?.getBoundingClientRect();
    const page = imageRef.current?.closest('.document-page');
    if (!image || !content || !contentElement) return;
    const scale = Number.parseFloat(page ? getComputedStyle(page).zoom : '1') || 1;
    moveStart.current = {
      pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false,
      offsetX: (image.left - content.left) / scale, offsetY: savedOffset.y,
      normalY: (image.top - content.top) / scale - savedOffset.y, scale,
      image: { left: image.left, top: image.top, width: image.width, height: image.height },
      content: { left: content.left, right: content.right, top: content.top, bottom: content.bottom, width: contentElement.clientWidth, height: contentElement.clientHeight },
    };
    const move = (moveEvent: PointerEvent) => trackMove(moveEvent);
    const end = (endEvent: PointerEvent) => finishMove(endEvent);
    moveListeners.current = { move, end };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };
  const trackMove = (event: Pick<PointerEvent, 'pointerId' | 'clientX' | 'clientY'>) => {
    const start = moveStart.current;
    if (!start || start.pointerId !== event.pointerId) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) start.moved = true;
    if (!start.moved) return;
    const clamp = (value: number, min: number, max: number) => Math.round(Math.max(Math.min(min, max), Math.min(Math.max(min, max), value)));
    const x = clamp(start.offsetX + (event.clientX - start.x) / start.scale, 0, start.content.width - start.image.width / start.scale);
    const y = Math.round(clamp(start.normalY + start.offsetY + (event.clientY - start.y) / start.scale, 0, start.content.height - start.image.height / start.scale) - start.normalY);
    setPreviewOffset({ x, y });
  };
  const finishMove = (event: Pick<PointerEvent, 'pointerId' | 'clientX' | 'clientY'>) => {
    const start = moveStart.current;
    if (!start || start.pointerId !== event.pointerId) return;
    moveStart.current = null;
    if (moveListeners.current) {
      window.removeEventListener('pointermove', moveListeners.current.move);
      window.removeEventListener('pointerup', moveListeners.current.end);
      window.removeEventListener('pointercancel', moveListeners.current.end);
      moveListeners.current = null;
    }
    if (!start.moved) { setPreviewOffset(null); return; }
    const clamp = (value: number, min: number, max: number) => Math.round(Math.max(Math.min(min, max), Math.min(Math.max(min, max), value)));
    const offsetX = clamp(start.offsetX + (event.clientX - start.x) / start.scale, 0, start.content.width - start.image.width / start.scale);
    const offsetY = Math.round(clamp(start.normalY + start.offsetY + (event.clientY - start.y) / start.scale, 0, start.content.height - start.image.height / start.scale) - start.normalY);
    setPreviewOffset({ x: offsetX, y: offsetY });
    persistPosition('free', `${offsetX},${offsetY}`);
    window.requestAnimationFrame(() => setPreviewOffset(null));
  };

  useEffect(() => () => {
    if (!moveListeners.current) return;
    window.removeEventListener('pointermove', moveListeners.current.move);
    window.removeEventListener('pointerup', moveListeners.current.end);
    window.removeEventListener('pointercancel', moveListeners.current.end);
    moveListeners.current = null;
  }, []);

  const displayAlignment = previewOffset ? 'free' : alignment;
  return <NodeViewWrapper className={`document-image-node${selected ? ' is-selected' : ''}`} data-document-align={displayAlignment} data-axis-offset={`${activeOffset.x},${activeOffset.y}`} contentEditable={false} style={{ transform: `translate(${activeOffset.x}px, ${activeOffset.y}px)` }}>
    <img ref={imageRef} src={String(node.attrs.src ?? '')} alt={String(node.attrs.alt ?? '')} draggable={false} style={previewWidth ? { width: `${previewWidth}px` } : undefined} />
    <button type="button" className="document-image-resize" aria-label="Redimensionar imagem" title="Arraste para redimensionar" onPointerDown={startResize} onPointerMove={moveResize} onPointerUp={finishResize} onPointerCancel={finishResize} />
    {selected && <div className="document-image-position-controls" role="toolbar" aria-label="Posição da imagem" onMouseDown={(event) => event.preventDefault()}>
      <button type="button" className="document-image-move" aria-label="Mover imagem" title="Arraste para reposicionar" onPointerDown={startMove}><Move size={14} /></button>
      <button type="button" className="document-image-position-toggle" aria-label="Escolher posição da imagem" aria-expanded={positionMenuOpen} onClick={() => setPositionMenuOpen((open) => !open)}><span>Posição</span><ChevronDown size={12} /></button>
      {positionMenuOpen && <div className="document-image-position-menu" role="menu" aria-label="Posições da imagem">
        <button type="button" role="menuitemradio" aria-checked={alignment === 'free'} onClick={() => setPosition('free')}>Mover livremente</button>
        <button type="button" role="menuitemradio" aria-checked={alignment === 'top-left'} onClick={() => setPosition('top-left')}>Canto superior esquerdo</button>
        <button type="button" role="menuitemradio" aria-checked={alignment === 'top-right'} onClick={() => setPosition('top-right')}>Canto superior direito</button>
        <button type="button" role="menuitemradio" aria-checked={alignment === 'middle'} onClick={() => setPosition('middle')}>Centro da página</button>
        <button type="button" role="menuitemradio" aria-checked={alignment === 'bottom-left'} onClick={() => setPosition('bottom-left')}>Canto inferior esquerdo</button>
        <button type="button" role="menuitemradio" aria-checked={alignment === 'bottom-right'} onClick={() => setPosition('bottom-right')}>Canto inferior direito</button>
      </div>}
    </div>}
  </NodeViewWrapper>;
}

const DocumentImage = ImageExtension.extend({
  addAttributes() {
    const parent = this.parent?.() ?? {};
    return {
      ...parent,
      width: {
        default: null,
        parseHTML: (element: HTMLElement) => {
          const value = Number(element.getAttribute('width'));
          return Number.isFinite(value) && value > 0 ? value : null;
        },
        renderHTML: (attributes: Record<string, unknown>) => attributes.width ? { width: attributes.width } : {},
      },
      height: {
        default: null,
        parseHTML: (element: HTMLElement) => {
          const value = Number(element.getAttribute('height'));
          return Number.isFinite(value) && value > 0 ? value : null;
        },
        renderHTML: (attributes: Record<string, unknown>) => attributes.height ? { height: attributes.height } : {},
      },
      alignment: {
        default: 'center',
        parseHTML: (element: HTMLElement) => {
          const value = element.getAttribute('align');
          return ['left', 'right', 'center', ...DOCUMENT_IMAGE_POSITIONS].includes(value ?? '') ? value : 'center';
        },
        renderHTML: (attributes: Record<string, unknown>) => ({ align: ['left', 'right', 'center', ...DOCUMENT_IMAGE_POSITIONS].includes(String(attributes.alignment)) ? attributes.alignment : 'center' }),
      },
      offset: {
        default: '0,0',
        parseHTML: (element: HTMLElement) => {
          const { x, y } = parseDocumentOffset(element.getAttribute('data-axis-offset'));
          return `${x},${y}`;
        },
        renderHTML: (attributes: Record<string, unknown>) => {
          const { x, y } = parseDocumentOffset(attributes.offset);
          return { 'data-axis-offset': `${x},${y}`, style: `transform: translate(${x}px, ${y}px)` };
        },
      },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(ResizableDocumentImage);
  },
});

function createDocumentExtensions() {
  return [
    StarterKit,
    TextStyleKit,
    DocumentLineSpacing,
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    DocumentImage.configure({ inline: false, allowBase64: true }),
    Highlight.configure({ multicolor: false }),
    TableKit.configure({ table: { resizable: true }, tableCell: false, tableHeader: false }),
    DocumentTableCell,
    DocumentTableHeader,
    TaskList,
    TaskItem.configure({ nested: true }),
    Placeholder.configure({ placeholder: 'Comece a escrever ou escolha um modelo para estruturar seu documento.' }),
  ];
}

function readTableColor(value: string | null | undefined) {
  const color = value?.trim();
  if (!color) return null;
  return /^#[\da-f]{3,8}$/i.test(color)
    || /^[a-z]{3,24}$/i.test(color)
    || /^rgba?\([\d.,%\s]+\)$/i.test(color)
    ? color
    : null;
}

function createStyledTableCell(extension: typeof TableCell | typeof TableHeader) {
  return extension.extend({
    addAttributes() {
      return {
        ...this.parent?.(),
        backgroundColor: {
          default: null,
          parseHTML: (element: HTMLElement) => readTableColor(element.style.backgroundColor),
          renderHTML: (attributes: Record<string, unknown>) => {
            const color = readTableColor(String(attributes.backgroundColor ?? ''));
            return color ? { style: `background-color: ${color}` } : {};
          },
        },
        textColor: {
          default: null,
          parseHTML: (element: HTMLElement) => readTableColor(element.style.color),
          renderHTML: (attributes: Record<string, unknown>) => {
            const color = readTableColor(String(attributes.textColor ?? ''));
            return color ? { style: `color: ${color}` } : {};
          },
        },
      };
    },
  });
}

const DocumentTableCell = createStyledTableCell(TableCell);
const DocumentTableHeader = createStyledTableCell(TableHeader);

function DocumentPageSheet({
  pageIndex,
  html,
  zoom,
  onHtmlChange,
  onActivate,
  registerEditor,
  registerElement,
  active,
}: {
  pageIndex: number;
  html: string;
  zoom: number;
  onHtmlChange: (pageIndex: number, html: string) => void;
  onActivate: (pageIndex: number, editor: TiptapEditor) => void;
  registerEditor: (pageIndex: number, editor: TiptapEditor | null) => void;
  registerElement: (pageIndex: number, element: HTMLElement | null) => void;
  active: boolean;
}) {
  const callbacks = useRef({ onHtmlChange, onActivate });
  callbacks.current = { onHtmlChange, onActivate };
  const editor = useEditor({
    extensions: createDocumentExtensions(),
    content: html,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: { class: 'document-prosemirror', role: 'textbox', 'aria-label': `Conteúdo da página ${pageIndex + 1}`, 'aria-multiline': 'true', spellcheck: 'true' },
      transformPastedHTML: (pasted) => sanitizeDocumentHtml(pasted),
      handleKeyDown: (_view, event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
          event.preventDefault();
          return true;
        }
        return false;
      },
    },
    onCreate: ({ editor: instance }) => callbacks.current.onActivate(pageIndex, instance),
    onFocus: ({ editor: instance }) => callbacks.current.onActivate(pageIndex, instance),
    onUpdate: ({ editor: instance }) => callbacks.current.onHtmlChange(pageIndex, instance.getHTML()),
  }, []);

  useEffect(() => {
    registerEditor(pageIndex, editor);
    return () => registerEditor(pageIndex, null);
  }, [editor, pageIndex, registerEditor]);

  useEffect(() => {
    if (editor && sanitizeDocumentHtml(editor.getHTML()) !== sanitizeDocumentHtml(html)) {
      editor.commands.setContent(html, { emitUpdate: false });
    }
  }, [editor, html]);

  return <article
    className="document-page"
    aria-label={`Página ${pageIndex + 1} do documento`}
    data-active={active}
    ref={(element) => registerElement(pageIndex, element)}
    style={{ '--document-zoom': zoom / 100 } as React.CSSProperties}
    onMouseDown={() => editor && callbacks.current.onActivate(pageIndex, editor)}
  >
    {editor ? <EditorContent editor={editor} /> : <div className="document-page-loading"><LoaderCircle className="spin" size={18} /></div>}
  </article>;
}

const nativeDocumentFonts = new Set([
  'Arial', 'Arial Black', 'Calibri', 'Cambria', 'Consolas', 'Courier New', 'DM Sans',
  'Garamond', 'Georgia', 'Helvetica', 'Impact', 'Manrope', 'Tahoma', 'Times New Roman',
  'Trebuchet MS', 'Verdana',
]);
const documentFontOptions = [
  'Arial', 'Calibri', 'Cambria', 'Consolas', 'Courier New', 'DM Sans', 'Garamond', 'Georgia',
  'Helvetica', 'Impact', 'Lato', 'Manrope', 'Merriweather', 'Montserrat', 'Open Sans',
  'Playfair Display', 'Poppins', 'Roboto', 'Source Sans 3', 'Tahoma', 'Times New Roman',
  'Trebuchet MS', 'Verdana',
];

export function DocumentEditor({ doc, onChange, toast, account, onUpload }: {
  doc: DesignDocument;
  onChange: (html: string) => void;
  toast: (message: string) => void;
  account: string;
  onUpload: (uploads: ImageUpload[]) => Promise<void>;
}) {
  const toolbarWheelRef = useHorizontalWheel();
  const inputRef = useRef<HTMLInputElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const pinchStartRef = useRef<{ distance: number; zoom: number } | null>(null);
  const initialPages = useRef(splitDocumentPages(doc.documentContent?.html ?? '<p></p>')).current;
  const [pages, setPages] = useState(initialPages);
  const pagesRef = useRef(pages);
  const incoming = useRef(serializeDocumentPages(initialPages));
  const editorRefs = useRef<Array<TiptapEditor | null>>([]);
  const pageElements = useRef<Array<HTMLElement | null>>([]);
  const pendingFocus = useRef<number | null>(null);
  const activePageRef = useRef(0);
  const [activePage, setActivePage] = useState(0);
  const [editor, setEditor] = useState<TiptapEditor | null>(null);
  const [aiTextTarget,setAiTextTarget]=useState<{ editor: TiptapEditor; from: number; to: number; text: string; snapshot: string } | null>(null);
  const [aiSelectionAnchor,setAiSelectionAnchor]=useState<{left:number;top:number} | null>(null);
  const openTextAi=()=>{
    if(!editor || editor.isDestroyed || editor.state.selection.empty) return;
    const {from,to}=editor.state.selection;
    const text=editor.state.doc.textBetween(from,to,'\n');
    if(!text.trim()) return;
    if(text.length>8000){toast('Selecione até 8.000 caracteres para usar a IA.');return;}
    setAiTextTarget({editor,from,to,text,snapshot:JSON.stringify(editor.getJSON())});
  };
  useEffect(()=>{
    if(!editor) return;
    const refresh=()=>{
      if(editor.isDestroyed || editor.state.selection.empty || !editor.state.doc.textBetween(editor.state.selection.from,editor.state.selection.to,'\n').trim()){setAiSelectionAnchor(null);return;}
      try{
        const start=editor.view.coordsAtPos(editor.state.selection.from);
        const end=editor.view.coordsAtPos(editor.state.selection.to);
        if(end.bottom<130 || start.top>window.innerHeight){setAiSelectionAnchor(null);return;}
        setAiSelectionAnchor({left:Math.max(12,Math.min(window.innerWidth-150,start.left)),top:Math.max(132,Math.min(window.innerHeight-55,start.top-42))});
      }catch{setAiSelectionAnchor(null);}
    };
    editor.on('selectionUpdate',refresh);editor.on('transaction',refresh);
    window.addEventListener('scroll',refresh,true);window.addEventListener('resize',refresh);refresh();
    return ()=>{editor.off('selectionUpdate',refresh);editor.off('transaction',refresh);window.removeEventListener('scroll',refresh,true);window.removeEventListener('resize',refresh);};
  },[editor]);
  const [, setToolbarRevision] = useState(0);
  useEffect(() => {
    if (!editor) return;
    const refresh = () => setToolbarRevision((revision) => revision + 1);
    editor.on('selectionUpdate', refresh);
    editor.on('transaction', refresh);
    return () => { editor.off('selectionUpdate', refresh); editor.off('transaction', refresh); };
  }, [editor]);
  const onChangeRef = useRef(onChange);
  const toastRef = useRef(toast);
  onChangeRef.current = onChange;
  toastRef.current = toast;
  const [zoom, setZoom] = useState(() => window.innerWidth <= 760 ? fitDocumentZoom(window.innerWidth - 24) : 100);
  const zoomRef = useRef(zoom);
  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  const [wordCount, setWordCount] = useState(() => countDocumentWords(initialPages));
  const [exportOpen, setExportOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [signatureOpen, setSignatureOpen] = useState(false);
  const [fontSize, setFontSize] = useState('12');
  const toolbarDrag = useRef<{ id: number; x: number; left: number; moved: boolean } | null>(null);
  const toolbarDragged = useRef(false);

  const commitPages = useCallback((nextPages: string[]) => {
    const serialized = serializeDocumentPages(nextPages);
    if (serialized.length > 8_000_000) {
      toastRef.current('O documento chegou ao limite de 8 MB. Reduza imagens para continuar.');
      return false;
    }
    pagesRef.current = nextPages;
    setPages(nextPages);
    incoming.current = serialized;
    setWordCount(countDocumentWords(nextPages));
    onChangeRef.current(serialized);
    return true;
  }, []);

  const handlePageHtmlChange = useCallback((pageIndex: number, html: string) => {
    const nextPages = [...pagesRef.current];
    nextPages[pageIndex] = sanitizeDocumentHtml(html);
    commitPages(nextPages);
  }, [commitPages]);

  const activatePage = useCallback((pageIndex: number, instance: TiptapEditor) => {
    activePageRef.current = pageIndex;
    setActivePage(pageIndex);
    setEditor(instance);
  }, []);

  const registerPageEditor = useCallback((pageIndex: number, instance: TiptapEditor | null) => {
    editorRefs.current[pageIndex] = instance;
    if (activePageRef.current === pageIndex) setEditor(instance);
  }, []);

  const registerPageElement = useCallback((pageIndex: number, element: HTMLElement | null) => {
    pageElements.current[pageIndex] = element;
  }, []);

  useEffect(() => {
    const value = serializeDocumentPages(splitDocumentPages(doc.documentContent?.html ?? '<p></p>'));
    if (value !== incoming.current) {
      const nextPages = splitDocumentPages(value);
      pagesRef.current = nextPages;
      incoming.current = serializeDocumentPages(nextPages);
      setPages(nextPages);
      setWordCount(countDocumentWords(nextPages));
      activePageRef.current = 0;
      setActivePage(0);
      setEditor(editorRefs.current[0] ?? null);
    }
  }, [doc.documentContent?.html]);

  useEffect(() => {
    const area = scrollAreaRef.current;
    if (!area) return;
    const distance = (touches: TouchList) => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      setZoom((value) => clampDocumentZoom(value + (event.deltaY < 0 ? 5 : -5)));
    };
    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length === 2) pinchStartRef.current = { distance: distance(event.touches), zoom: zoomRef.current };
      else if (event.touches.length < 2) pinchStartRef.current = null;
    };
    const onTouchMove = (event: TouchEvent) => {
      const start = pinchStartRef.current;
      if (!start || event.touches.length !== 2) return;
      event.preventDefault();
      event.stopPropagation();
      setZoom(clampDocumentZoom(start.zoom * distance(event.touches) / start.distance));
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) pinchStartRef.current = null;
    };
    area.addEventListener('wheel', onWheel, { passive: false });
    area.addEventListener('touchstart', onTouchStart, { passive: true });
    area.addEventListener('touchmove', onTouchMove, { passive: false });
    area.addEventListener('touchend', onTouchEnd, { passive: true });
    area.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      area.removeEventListener('wheel', onWheel);
      area.removeEventListener('touchstart', onTouchStart);
      area.removeEventListener('touchmove', onTouchMove);
      area.removeEventListener('touchend', onTouchEnd);
      area.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  useEffect(() => {
    const pageIndex = pendingFocus.current;
    if (pageIndex === null) return;
    const targetEditor = editorRefs.current[pageIndex];
    if (!targetEditor) return;
    pendingFocus.current = null;
    targetEditor.commands.focus('start');
    pageElements.current[pageIndex]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [pages.length, editor]);

  useEffect(() => {
    const parsed = new DOMParser().parseFromString(sanitizeDocumentHtml(doc.documentContent?.html ?? ''), 'text/html');
    const families = new Set(Array.from(parsed.body.querySelectorAll<HTMLElement>('[style*="font-family"]')).map((element) => element.style.fontFamily.split(',')[0]?.replace(/["']/g, '').trim()).filter((family): family is string => Boolean(family) && !nativeDocumentFonts.has(family)));
    for (const family of families) void ensureFont(family).catch(() => {});
  }, [doc.id, editor]);

  useEffect(() => {
    const openExport = () => setExportOpen(true);
    const jumpToHeading = (event: Event) => {
      const detail = (event as CustomEvent).detail as number | { index: number; pageIndex: number };
      const index = typeof detail === 'number' ? detail : detail.index;
      const pageIndex = typeof detail === 'number' ? 0 : detail.pageIndex;
      const targetEditor = editorRefs.current[pageIndex];
      if (!targetEditor) return;
      let seen = 0;
      let target = 0;
      targetEditor.state.doc.descendants((node, position) => {
        if (node.type.name === 'heading') {
          if (seen === index) { target = position + 1; return false; }
          seen++;
        }
        return true;
      });
      if (target) targetEditor.chain().focus().setTextSelection(target).run();
    };
    window.addEventListener('axis:document-export', openExport);
    window.addEventListener('axis:document-heading', jumpToHeading);
    return () => {
      window.removeEventListener('axis:document-export', openExport);
      window.removeEventListener('axis:document-heading', jumpToHeading);
    };
  }, []);

  const applyTemplate = useCallback((event: Event) => {
    const template = (event as CustomEvent<RichDocumentTemplate>).detail;
    if (!template) return;
    const nextPages = splitDocumentPages(template.html);
    activePageRef.current = 0;
    setActivePage(0);
    setEditor(editorRefs.current[0] ?? null);
    pendingFocus.current = 0;
    commitPages(nextPages);
  }, [commitPages]);
  useEffect(() => {
    window.addEventListener('axis:apply-document-template', applyTemplate);
    return () => window.removeEventListener('axis:apply-document-template', applyTemplate);
  }, [applyTemplate]);

  const chooseImage = async (file?: File) => {
    if (!editor || !file) return;
    const originalName = file.name;
    try {
      const remaining = Math.max(0, 8_000_000 - serializeDocumentPages(pagesRef.current).length - 1024);
      const {src} = await readEmbeddedImage(file, Math.min(6_000_000, remaining), true);
      if (editor.isDestroyed || !editorRefs.current.includes(editor)) return;
      // Other edits may have used the remaining storage while the codec was running.
      if (serializeDocumentPages(pagesRef.current).length + src.length + 1024 > 8_000_000)
        throw new Error('O documento atingiu o limite de 8 MB. Use uma imagem menor ou outro documento.');
      editor.chain().focus().setImage({ src, alt: originalName.replace(/\.[^.]+$/, '').slice(0, 180) }).run();
    } catch (error) { toastRef.current(error instanceof Error ? error.message : 'Não foi possível inserir esta imagem.'); }
  };

  const word = async (format: 'docx' | 'pdf') => {
    if (exportBusy) return;
    setExportBusy(true);
    try {
      const html = serializeDocumentPages(pagesRef.current);
      if (format === 'docx') await (await import('./documentExport')).downloadDocumentWord(doc.title, html);
      else if (pageRef.current) await (await import('./documentExport')).downloadDocumentPdf(doc.title, pageRef.current);
      setExportOpen(false);
      toastRef.current(format === 'docx' ? 'Documento Word exportado.' : 'Documento PDF exportado.');
    } catch (error) {
      toastRef.current(error instanceof Error ? error.message : 'Não foi possível exportar o documento.');
    } finally { setExportBusy(false); }
  };

  const tool = (label: string, active: boolean, icon: React.ReactNode, callback: () => void, disabled = false) => <button type="button" className={`document-tool ${active ? 'active' : ''}`} title={label} aria-label={label} aria-pressed={active} disabled={disabled} onMouseDown={(event) => event.preventDefault()} onClick={callback}>{icon}</button>;
  const toggleAlignment = (alignment: 'center' | 'right' | 'justify') => {
    if (!editor) return;
    const nextAlignment = editor.isActive({ textAlign: alignment }) ? 'left' : alignment;
    editor.chain().focus().setTextAlign(nextAlignment).run();
  };
  const activeFont = String(editor?.getAttributes('textStyle').fontFamily ?? 'Arial').replace(/["']/g, '').trim();
  const visibleFontOptions = Array.from(new Set([activeFont, ...documentFontOptions]));
  const addPage = () => {
    const newIndex = pagesRef.current.length;
    const nextPages = [...pagesRef.current, '<p></p>'];
    activePageRef.current = newIndex;
    setActivePage(newIndex);
    pendingFocus.current = newIndex;
    commitPages(nextPages);
  };
  const insertSignature = async (signature: DesignElement) => {
    if (!editor) return;
    try {
      const src = await documentSignatureSource(signature);
      const width = Math.min(420, Math.max(80, Math.round(signature.width)));
      const height = Math.max(1, Math.round(width * signature.height / Math.max(1, signature.width)));
      editor.chain().focus().setImage({ src, alt: signature.name || 'Assinatura', width, height }).run();
      setSignatureOpen(false);
      toastRef.current('Assinatura inserida. Arraste para mudar a posição ou use os controles de alinhamento e redimensionamento.');
    } catch (error) {
      toastRef.current(error instanceof Error ? error.message : 'Não foi possível inserir a assinatura.');
    }
  };

  return <div className="document-app">
    {aiSelectionAnchor && !aiTextTarget && <button type="button" className="ai-text-trigger ai-document-selection-trigger" aria-label="IA na seleção do documento" style={{position:'fixed',left:aiSelectionAnchor.left,top:aiSelectionAnchor.top,zIndex:150}} onMouseDown={event=>event.preventDefault()} onClick={openTextAi}><Sparkles size={15}/> Pedir à IA</button>}
    {aiTextTarget && <AiTextDialog text={aiTextTarget.text} onClose={()=>setAiTextTarget(null)} onApply={text=>{
      const target=aiTextTarget.editor;
      if(target.isDestroyed || !editorRefs.current.includes(target) || JSON.stringify(target.getJSON())!==aiTextTarget.snapshot)
        throw new Error('O documento foi alterado. Feche esta janela e selecione o trecho novamente.');
      const {from,to}=aiTextTarget;
      const marks=target.state.doc.resolve(from).marks();
      const replacement=preserveSelectionWhitespace(aiTextTarget.text,text);
      const content=replacement.split('\n').flatMap((line,index)=>[
        ...(index?[target.schema.nodes.hardBreak.create()]:[]),
        ...(line?[target.schema.text(line,marks)]:[]),
      ]);
      const transaction=target.state.tr.replaceWith(from,to,content).scrollIntoView();
      target.view.dispatch(transaction);target.view.focus();
      toast('Texto atualizado. Use Desfazer para restaurar o trecho anterior.');
    }}/>}

    {editor ? <div ref={toolbarWheelRef} className="document-toolbar" role="toolbar" aria-label="Formatação do documento" title="Arraste para os lados para ver todas as ferramentas"
      onPointerDown={(event) => {
        toolbarDragged.current = false;
        if (event.pointerType !== 'mouse' || event.button !== 0 || (event.target as Element).closest('input,select')) return;
        toolbarDrag.current = { id: event.pointerId, x: event.clientX, left: event.currentTarget.scrollLeft, moved: false };
      }}
      onPointerMove={(event) => {
        const drag = toolbarDrag.current;
        if (!drag || drag.id !== event.pointerId) return;
        const distance = event.clientX - drag.x;
        if (!drag.moved && Math.abs(distance) < 5) return;
        if (!drag.moved) {
          drag.moved = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.classList.add('is-dragging');
        }
        event.preventDefault();
        event.currentTarget.scrollLeft = drag.left - distance;
      }}
      onPointerUp={(event) => {
        const drag = toolbarDrag.current;
        if (!drag || drag.id !== event.pointerId) return;
        toolbarDragged.current = drag.moved;
        toolbarDrag.current = null;
        event.currentTarget.classList.remove('is-dragging');
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={(event) => { toolbarDrag.current = null; toolbarDragged.current = false; event.currentTarget.classList.remove('is-dragging'); }}
      onLostPointerCapture={(event) => { toolbarDrag.current = null; event.currentTarget.classList.remove('is-dragging'); }}
      onClickCapture={(event) => {
        if (toolbarDragged.current) { toolbarDragged.current = false; event.preventDefault(); event.stopPropagation(); }
      }}>
      <button type="button" className="ai-text-trigger" aria-label="IA para o texto selecionado" disabled={editor.state.selection.empty} onPointerDown={event=>event.stopPropagation()} onMouseDown={event=>event.preventDefault()} onClick={openTextAi}><Sparkles size={15}/> IA</button>
      <label className="document-style-select" title="Estilo do parágrafo"><select aria-label="Estilo do texto" value={editor.isActive('heading', { level: 1 }) ? 'h1' : editor.isActive('heading', { level: 2 }) ? 'h2' : editor.isActive('heading', { level: 3 }) ? 'h3' : 'p'} onChange={(event) => {
        const level = Number(event.target.value.slice(1));
        if (event.target.value === 'p') editor.chain().focus().setParagraph().run();
        else editor.chain().focus().toggleHeading({ level: level as 1 | 2 | 3 }).run();
      }}><option value="p">Texto</option><option value="h1">Título</option><option value="h2">Subtítulo</option><option value="h3">Cabeçalho</option></select><ChevronDown size={14} /></label>
      <select className="document-font-select" aria-label="Fonte" value={activeFont} onChange={(event) => {
        const family = event.target.value;
        editor.chain().focus().setFontFamily(family).run();
        if (!nativeDocumentFonts.has(family)) void ensureFont(family).catch(() => toast(`A fonte ${family} não carregou. O texto continua editável com uma fonte substituta.`));
      }}>{visibleFontOptions.map((family) => <option key={family} value={family}>{family}</option>)}</select>
      <input className="document-size-input" aria-label="Tamanho da fonte" type="number" min="8" max="96" value={fontSize} onChange={(event) => setFontSize(event.target.value)} onBlur={() => { const size = Math.min(96, Math.max(8, Number(fontSize) || 12)); setFontSize(String(size)); editor.chain().focus().setFontSize(`${size}pt`).run(); }} onKeyDown={(event) => { if (event.key === 'Enter') { event.currentTarget.blur(); } }} />
      <span className="document-toolbar-divider" />
      {tool('Negrito', editor.isActive('bold'), <Bold size={17} />, () => editor.chain().focus().toggleBold().run())}
      {tool('Itálico', editor.isActive('italic'), <Italic size={17} />, () => editor.chain().focus().toggleItalic().run())}
      {tool('Sublinhado', editor.isActive('underline'), <Underline size={17} />, () => editor.chain().focus().toggleUnderline().run())}
      {tool('Tachado', editor.isActive('strike'), <Strikethrough size={17} />, () => editor.chain().focus().toggleStrike().run())}
      {tool('Realce', editor.isActive('highlight'), <Highlighter size={17} />, () => editor.chain().focus().toggleHighlight().run())}
      <label className="document-color-tool" title="Cor do texto"><span>A</span><input type="color" aria-label="Cor do texto" defaultValue="#252a35" onChange={(event) => editor.chain().focus().setColor(event.target.value).run()} /></label>
      <span className="document-toolbar-divider" />
      {tool('Alinhar à esquerda', editor.isActive({ textAlign: 'left' }), <AlignLeft size={17} />, () => editor.chain().focus().setTextAlign('left').run())}
      {tool('Centralizar', editor.isActive({ textAlign: 'center' }), <AlignCenter size={17} />, () => toggleAlignment('center'))}
      {tool('Alinhar à direita', editor.isActive({ textAlign: 'right' }), <AlignRight size={17} />, () => toggleAlignment('right'))}
      {tool('Justificar', editor.isActive({ textAlign: 'justify' }), <AlignJustify size={17} />, () => toggleAlignment('justify'))}
      <label className="document-line-spacing" title="Espaçamento entre as linhas dos parágrafos selecionados">
        <WrapText size={17} />
        <select aria-label="Espaçamento entre linhas" value={String(editor.getAttributes(editor.isActive('heading') ? 'heading' : 'paragraph').lineHeight ?? '')}
          onChange={(event) => {
            const lineHeight = event.target.value ? Number(event.target.value) : null;
            editor.chain().focus().updateAttributes('paragraph', { lineHeight }).updateAttributes('heading', { lineHeight }).run();
          }}>
          <option value="">Padrão</option>
          <option value="1">1,0 · Simples</option><option value="1.15">1,15</option>
          <option value="1.5">1,5</option><option value="2">2,0 · Duplo</option>
          <option value="2.5">2,5</option><option value="3">3,0</option>
        </select>
      </label>
      <span className="document-toolbar-divider" />
      {tool('Lista com marcadores', editor.isActive('bulletList'), <List size={17} />, () => editor.chain().focus().toggleBulletList().run())}
      {tool('Lista numerada', editor.isActive('orderedList'), <ListOrdered size={17} />, () => editor.chain().focus().toggleOrderedList().run())}
      {tool('Citação', editor.isActive('blockquote'), <Quote size={17} />, () => editor.chain().focus().toggleBlockquote().run())}
      {tool('Inserir tabela', false, <Table2 size={17} />, () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())}
      {tool('Nova página', false, <FilePlus2 size={17} />, addPage)}
      {tool('Inserir imagem', false, <ImagePlus size={17} />, () => inputRef.current?.click())}
      {tool('Inserir assinatura', false, <PenLine size={17} />, () => setSignatureOpen(true))}
      {tool('Linha divisória', false, <Minus size={17} />, () => editor.chain().focus().setHorizontalRule().run())}
      <input ref={inputRef} hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/jxl,.jxl" onChange={(event) => { const file = event.target.files?.[0]; void chooseImage(file); event.currentTarget.value = ''; }} />
      <span className="document-toolbar-divider" />
      {tool('Desfazer', false, <Undo2 size={17} />, () => editor.chain().focus().undo().run(), !editor.can().undo())}
      {tool('Refazer', false, <Redo2 size={17} />, () => editor.chain().focus().redo().run(), !editor.can().redo())}
      <button className="document-export-trigger" onClick={() => setExportOpen(true)}><Download size={16} /><span>Exportar</span></button>
    </div> : <div className="document-loading document-toolbar-loading"><LoaderCircle className="spin" size={18} /> Abrindo documento…</div>}
    {signatureOpen && <div className="document-signature-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSignatureOpen(false); }} onKeyDown={(event) => { if (event.key === 'Escape') setSignatureOpen(false); }}>
      <section className="document-signature-dialog" role="dialog" aria-modal="true" aria-label="Assinatura no documento">
        <SignaturePanel account={account} onClose={() => setSignatureOpen(false)} onInsert={(signature) => { void insertSignature(signature); }} onUpload={onUpload} toast={toast} />
      </section>
    </div>}
    <div className="document-workspace">
      <div className="document-scroll-area" ref={scrollAreaRef}>
        <div className="document-pages" ref={pageRef}>
          {pages.map((html, index) => <DocumentPageSheet
            key={`${doc.id}-page-${index}`}
            pageIndex={index}
            html={html}
            zoom={zoom}
            onHtmlChange={handlePageHtmlChange}
            onActivate={activatePage}
            registerEditor={registerPageEditor}
            registerElement={registerPageElement}
            active={activePage === index}
          />)}
        </div>
      </div>
      <footer className="document-statusbar"><span>{pages.length} {pages.length === 1 ? 'página' : 'páginas'} · {wordCount.toLocaleString('pt-BR')} {wordCount === 1 ? 'palavra' : 'palavras'}</span><span className="document-zoom-control"><button aria-label="Diminuir zoom" onClick={() => setZoom((value) => clampDocumentZoom(value - 10))}><Minus size={14} /></button><RangeInput aria-label="Zoom do documento" min={MIN_DOCUMENT_ZOOM} max={MAX_DOCUMENT_ZOOM} step="5" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} /><span>{zoom}%</span><button aria-label="Aumentar zoom" onClick={() => setZoom((value) => clampDocumentZoom(value + 10))}><Plus size={14} /></button><button className="document-zoom-fit" aria-label="Ajustar zoom à largura" title="Ajustar à largura" onClick={() => { const area = scrollAreaRef.current; const styles = area ? getComputedStyle(area) : null; const available = (area?.clientWidth ?? window.innerWidth) - (Number.parseFloat(styles?.paddingLeft ?? '0') || 0) - (Number.parseFloat(styles?.paddingRight ?? '0') || 0); setZoom(fitDocumentZoom(available)); }}>Ajustar</button></span></footer>
    </div>
    {exportOpen && <div className="document-export-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !exportBusy) setExportOpen(false); }}><section className="document-export-dialog" role="dialog" aria-modal="true" aria-labelledby="document-export-title"><button className="document-export-close" aria-label="Fechar" onClick={() => setExportOpen(false)}><X size={18} /></button><span className="document-export-icon"><FileText size={22} /></span><h2 id="document-export-title">Exportar documento</h2><p>Escolha um formato para baixar seu arquivo.</p><button className="document-export-option" disabled={exportBusy} onClick={() => void word('docx')}><span className="document-file-icon word">W</span><span><strong>Word (.docx)</strong><small>Abre no Microsoft Word e em editores compatíveis.</small></span><Download size={17} /></button><button className="document-export-option" disabled={exportBusy} onClick={() => void word('pdf')}><span className="document-file-icon pdf">PDF</span><span><strong>PDF</strong><small>Documento pronto para compartilhar e imprimir.</small></span><Download size={17} /></button>{exportBusy && <span className="document-export-progress"><LoaderCircle className="spin" size={16} /> Preparando arquivo…</span>}</section></div>}
  </div>;
}
