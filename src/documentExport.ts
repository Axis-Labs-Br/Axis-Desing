import {
  AlignmentType,
  Document,
  HeadingLevel,
  ImageRun,
  LineRuleType,
  PageBreak,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { sanitizeDocumentHtml } from './documentSafety';
import { readLineSpacing } from './documentLineSpacing';

const safeName = (value: string) => value.trim().replace(/[\\/:*?"<>|]/g, '-').slice(0, 90) || 'documento';
const download = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
};

interface InlineStyle { bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; color?: string; font?: string; size?: number; highlight?: 'yellow' | 'green' }
function runs(node: Node, styles: InlineStyle = {}): TextRun[] {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ? [new TextRun({ text: node.textContent, bold: styles.bold, italics: styles.italic, underline: styles.underline ? { type: 'single' } : undefined, strike: styles.strike, color: styles.color, font: styles.font, size: styles.size, highlight: styles.highlight })] : [];
  if (!(node instanceof HTMLElement)) return [];
  const next = { ...styles };
  if (['STRONG', 'B'].includes(node.tagName)) next.bold = true;
  if (['EM', 'I'].includes(node.tagName)) next.italic = true;
  if (node.tagName === 'U') next.underline = true;
  if (['S', 'DEL'].includes(node.tagName)) next.strike = true;
  if (node.tagName === 'MARK') next.highlight = 'yellow';
  const color = node.style.color;
  if (/^#[\da-f]{3,6}$/i.test(color)) next.color = color.replace('#', '').toUpperCase();
  else {
    const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i.exec(color);
    if (rgb) next.color = rgb.slice(1, 4).map((channel) => Number(channel).toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  const family = node.style.fontFamily.split(',')[0]?.trim().replace(/^['"]|['"]$/g, '');
  if (/^[\p{L}\p{N} ._-]{1,80}$/u.test(family)) next.font = family;
  const size = /^([\d.]+)(px|pt)$/.exec(node.style.fontSize);
  if (size) next.size = Math.round(Number(size[1]) * (size[2] === 'px' ? 1.5 : 2));
  if (node.tagName === 'BR') return [new TextRun({ break: 1 })];
  return Array.from(node.childNodes).flatMap((child) => runs(child, next));
}

function paragraphSpacing(element: Element, defaultValue = 1.15) {
  const value = readLineSpacing((element as HTMLElement).style.lineHeight) ?? defaultValue;
  return { line: Math.round(value * 240), lineRule: LineRuleType.AUTO };
}

function tableFrom(element: HTMLTableElement): Table {
  const sourceRows = Array.from(element.rows).slice(0, 100);
  const count = Math.max(1, Math.min(12, ...sourceRows.map((row) => Math.max(1, row.cells.length))));
  const rowsOut = sourceRows.map((row, rowIndex) => new TableRow({
    children: Array.from({ length: count }, (_, index) => {
      const cell = row.cells[index];
      const isHeader = cell?.tagName === 'TH' || rowIndex === 0;
      return new TableCell({
        children: cell ? Array.from(cell.querySelectorAll('p,h1,h2,h3')).map((paragraph) => new Paragraph({ children: runs(paragraph, isHeader ? { bold: true } : {}), spacing: paragraphSpacing(paragraph) })).concat(cell.querySelector('p,h1,h2,h3') ? [] : [new Paragraph({ children: runs(cell, isHeader ? { bold: true } : {}), spacing: paragraphSpacing(cell) })]) : [new Paragraph('')],
        width: { size: 100 / count, type: WidthType.PERCENTAGE },
        shading: isHeader ? { fill: 'EEF1F5' } : undefined,
      });
    }),
  }));
  return new Table({ rows: rowsOut.length ? rowsOut : [new TableRow({ children: [new TableCell({ children: [new Paragraph('')] })] })], width: { size: 100, type: WidthType.PERCENTAGE } });
}

async function documentBlocks(html: string): Promise<(Paragraph | Table)[]> {
  const host = document.createElement('div');
  host.innerHTML = sanitizeDocumentHtml(html);
  const output: (Paragraph | Table)[] = [];
  const readBlock = async (node: Element, level: number, listIndex = 0): Promise<void> => {
    if (output.length > 1200) return;
    if (node.tagName === 'TABLE') { output.push(tableFrom(node as HTMLTableElement)); return; }
    if (node.tagName === 'UL' || node.tagName === 'OL') {
      for (const [index, item] of Array.from(node.children).entries()) {
        const content = Array.from(item.childNodes).filter((child) => !(child instanceof HTMLElement && ['UL', 'OL'].includes(child.tagName))).flatMap((child) => runs(child));
        const prefix = node.tagName === 'UL' ? '•  ' : `${index + 1}.  `;
        output.push(new Paragraph({ children: [new TextRun({ text: prefix }), ...content], indent: { left: 420 }, spacing: paragraphSpacing(item.querySelector('p') ?? item) }));
        for (const child of Array.from(item.children).filter((itemChild) => ['UL', 'OL'].includes(itemChild.tagName))) await readBlock(child, level + 1, index);
      }
      return;
    }
    if (node.tagName === 'IMG') {
      const src = node.getAttribute('src') ?? '';
      const match = /^data:image\/(png|jpe?g|gif|webp);base64,([\da-z+/=]+)$/i.exec(src);
      if (!match) return;
      try {
        const binary = atob(match[2]);
        let bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
        let type: 'png' | 'jpg' | 'gif' = match[1].startsWith('jp') ? 'jpg' : match[1].toLowerCase() as 'png' | 'gif';
        if (match[1].toLowerCase() === 'webp') {
          const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }));
          const canvas = document.createElement('canvas');
          canvas.width = bitmap.width; canvas.height = bitmap.height;
          canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
          bitmap.close();
          const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Imagem WebP inválida.')), 'image/png'));
          bytes = new Uint8Array(await png.arrayBuffer()); type = 'png';
        }
        const width = Math.min(560, Math.max(80, Number(node.getAttribute('width')) || 480));
        const height = Math.min(420, Math.max(60, Number(node.getAttribute('height')) || 270));
        const alignment = node.getAttribute('align') ?? '';
        const offset = /^(-?\d{1,4}),(-?\d{1,4})$/.exec(node.getAttribute('data-axis-offset') ?? '');
        const offsetX = offset ? Number(offset[1]) : 0;
        const offsetY = offset ? Number(offset[2]) : 0;
        output.push(new Paragraph({
          children: [new ImageRun({ data: bytes, transformation: { width, height }, type })],
          alignment: ['right', 'top-right', 'bottom-right'].includes(alignment) ? AlignmentType.RIGHT : ['center', 'middle'].includes(alignment) ? AlignmentType.CENTER : AlignmentType.LEFT,
          indent: offsetX ? { left: offsetX * 15 } : undefined,
          spacing: { before: Math.max(0, offsetY * 15), after: 160 },
        }));
      } catch { /* Ignore an image with invalid data. */ }
      return;
    }
    if (node.tagName === 'DIV' && node.hasAttribute('data-axis-page-break')) {
      output.push(new Paragraph({ children: [new PageBreak()] }));
      return;
    }
    if (node.tagName === 'HR') { output.push(new Paragraph({ border: { bottom: { color: 'D8DDE5', style: 'single' as never, size: 4, space: 5 } }, spacing: { after: 160 } })); return; }
    const content = Array.from(node.childNodes).flatMap((child) => runs(child));
    if (['H1', 'H2', 'H3'].includes(node.tagName)) {
      const heading = node.tagName === 'H1' ? HeadingLevel.HEADING_1 : node.tagName === 'H2' ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3;
      output.push(new Paragraph({ children: content, heading, spacing: { before: 240, after: 100, ...paragraphSpacing(node, 1.2) } }));
    } else {
      const alignment = (node as HTMLElement).style.textAlign;
      output.push(new Paragraph({
        children: content.length ? content : [new TextRun('')],
        alignment: alignment === 'center' ? AlignmentType.CENTER : alignment === 'right' ? AlignmentType.RIGHT : alignment === 'justify' ? AlignmentType.JUSTIFIED : AlignmentType.LEFT,
        indent: node.tagName === 'BLOCKQUOTE' ? { left: 500 } : undefined,
        spacing: { after: 160, ...paragraphSpacing(node) },
      }));
    }
    for (const child of Array.from(node.children).filter((item) => ['UL', 'OL', 'TABLE'].includes(item.tagName))) await readBlock(child, level + 1, listIndex);
  };
  for (const node of Array.from(host.children)) await readBlock(node, 0);
  return output.length ? output : [new Paragraph('')];
}

export async function downloadDocumentWord(title: string, html: string) {
  const word = new Document({
    creator: 'AxisDesign',
    title,
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, right: 1247, bottom: 1134, left: 1247 } } },
      children: await documentBlocks(html),
    }],
  });
  download(await Packer.toBlob(word), `${safeName(title)}.docx`);
}

export async function downloadDocumentPdf(title: string, page: HTMLElement) {
  const { jsPDF } = await import('jspdf');
  const { default: html2canvas } = await import('html2canvas');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const sourcePages = Array.from(page.querySelectorAll<HTMLElement>(':scope > .document-page'));
  const sheets = sourcePages.length ? sourcePages : [page];
  const renderHost = document.createElement('div');
  renderHost.setAttribute('aria-hidden', 'true');
  renderHost.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;pointer-events:none;z-index:-1;';
  document.body.append(renderHost);
  try {
    await document.fonts.ready;
    for (const [index, source] of sheets.entries()) {
      const clone = source.cloneNode(true) as HTMLElement;
      clone.style.setProperty('--document-zoom', '1');
      clone.style.setProperty('zoom', '1');
      clone.style.setProperty('width', '794px');
      clone.style.setProperty('height', 'auto');
      clone.style.setProperty('min-height', '1123px');
      clone.style.setProperty('margin', '0');
      clone.style.setProperty('box-shadow', 'none');
      clone.querySelectorAll('.document-image-resize').forEach((handle) => handle.remove());
      renderHost.append(clone);
      await Promise.all(Array.from(clone.querySelectorAll('img')).map((image) => image.decode().catch(() => undefined)));
      const captureHeight = Math.max(1123, clone.offsetHeight, clone.scrollHeight);
      const scale = Math.min(2, 4096 / 794, 4096 / captureHeight);
      const canvas = await html2canvas(clone, {
        backgroundColor: '#ffffff',
        scale,
        useCORS: true,
        logging: false,
        width: 794,
        height: captureHeight,
        windowWidth: 794,
        windowHeight: captureHeight,
        scrollX: 0,
        scrollY: 0,
      });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const fit = Math.min(pageWidth / canvas.width, pageHeight / canvas.height);
      const imageWidth = canvas.width * fit;
      const imageHeight = canvas.height * fit;
      if (index > 0) pdf.addPage();
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', (pageWidth - imageWidth) / 2, (pageHeight - imageHeight) / 2, imageWidth, imageHeight, undefined, 'FAST');
      canvas.width = 0;
      canvas.height = 0;
      clone.remove();
    }
  } finally {
    renderHost.remove();
  }
  pdf.save(`${safeName(title)}.pdf`);
}
