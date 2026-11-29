import { withPrintResolution } from './rasterResolution';
import { A4_RASTER_LIMIT, A4_PDF_LIMIT, printStrips } from './printQuality';
import { renderToStaticMarkup } from 'react-dom/server';
import { Scene } from './Scene';
import type { DesignDocument, DesignPage } from './model';
import type { EmbeddedFont } from './fontTypes';
import { embeddedFontCss, mergeFonts, pageFontFaces } from './fontLibrary';
import dmSansUrl from '@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2?url';
import dmSansItalicUrl from '@fontsource-variable/dm-sans/files/dm-sans-latin-wght-italic.woff2?url';
import manropeUrl from '@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2?url';
import { exportPhysicalSize, whiteboardView } from './whiteboard';
import type { RenderDocument } from './whiteboard';
import { videoAssetPathPattern } from './videoValidation';

export type ExportFormat = 'png' | 'jpg' | 'jxl' | 'svg' | 'pdf' | 'axis';
const dataCache = new Map<string, Promise<string>>();
async function dataUrl(url: string): Promise<string> {
  if (url.startsWith('data:')) return url;
  if (!dataCache.has(url))
    dataCache.set(
      url,
      fetch(url)
        .then((r) => {
          if (!r.ok) throw new Error('Uma imagem não pôde ser carregada.');
          return r.blob();
        })
        .then(
          (blob) =>
            new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result as string);
              reader.onerror = () => reject(reader.error);
              reader.readAsDataURL(blob);
            }),
        )
        .catch((error) => {
          dataCache.delete(url);
          throw error;
        }),
    );
  return dataCache.get(url)!;
}
export async function portableDocument(doc: DesignDocument): Promise<DesignDocument> {
  const copy = structuredClone(doc);
  const faces = await pageFontFaces(copy.pages, copy.fonts);
  if (faces.length || copy.fonts?.length) copy.fonts = mergeFonts(copy.fonts ?? [], faces);
  await Promise.all(
    copy.pages.flatMap((p) =>
      p.elements.map(async (e) => {
        if (e.src) {
          const serverVideo = e.kind === 'video' && videoAssetPathPattern.test(e.src);
          e.src = await dataUrl(e.src);
          if (serverVideo && e.video) delete e.video.assetId;
        }
      }),
    ),
  );
  return copy;
}
export async function svgSource(
  page: DesignPage,
  width: number,
  height: number,
  transparent = false,
  embedded: EmbeddedFont[] = [],
) {
  const faces = await pageFontFaces([page], embedded);
  const [dm, dmItalic, manrope] = await Promise.all([
    dataUrl(dmSansUrl),
    dataUrl(dmSansItalicUrl),
    dataUrl(manropeUrl),
  ]);
  const copy = structuredClone(page);
  await Promise.all(
    copy.elements.map(async (e) => {
      if (e.src && e.kind !== 'video') e.src = await dataUrl(e.src);
    }),
  );
  const fonts = `<defs><style>@font-face{font-family:'DM Sans';src:url('${dm}') format('woff2');font-weight:100 1000;font-style:normal}@font-face{font-family:'DM Sans';src:url('${dmItalic}') format('woff2');font-weight:100 1000;font-style:italic}@font-face{font-family:'Manrope';src:url('${manrope}') format('woff2');font-weight:200 800}${embeddedFontCss(faces)}</style></defs>`;
  let svg = renderToStaticMarkup(<Scene page={copy} width={width} height={height} />);
  if (transparent) svg = svg.replace(/<rect[^>]*fill="[^"]*"[^>]*><\/rect>/, '');
  svg = svg.replace('aria-hidden="true"', '').replace(/(<svg[^>]*>)/, `$1${fonts}`);
  return `<?xml version="1.0" encoding="UTF-8"?>${svg}`;
}
export async function rasterPage(
  page: DesignPage,
  width: number,
  height: number,
  scale = 1,
  transparent = false,
  embedded: EmbeddedFont[] = [],
  pixelLimit = 32000000,
) {
  if (width * height * scale * scale > pixelLimit)
    throw new Error(`Escolha uma resolução menor: o limite de exportação é ${pixelLimit / 1000000} megapixels.`);
  if (Math.max(width, height) * scale > 32767)
    throw new Error('Escolha uma escala menor: a imagem pode ter até 32.767 pixels por lado.');
  const svg = await svgSource(page, width, height, transparent, embedded);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Não foi possível renderizar o design.'));
      i.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponível.');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export async function exportDocument(
  doc: RenderDocument,
  format: ExportFormat,
  pageIndexes: number[],
  scale = 1,
  transparent = false,
) {
  const name = doc.title.replace(/[<>:"/\\|?*\x00-\x1f]/g, '').trim() || 'Axis Design';
  if (format === 'axis') {
    const blob = new Blob([JSON.stringify(await portableDocument(doc), null, 2)], { type: 'application/json' });
    if (blob.size > 100 * 1024 * 1024) throw new Error('O projeto excede 100 MB. Use vídeos menores ou divida o conteúdo em mais de um projeto.');
    download(
      blob,
      `${name}.axis`,
    );
    return;
  }
  doc = whiteboardView(doc);
  if (format === 'pdf') {
    const { jsPDF } = await import('jspdf');
    // PDF pages have a physical size limit, independent of raster resolution.
    const physicalScale = Math.min(1, 18000 / doc.width, 18000 / doc.height);
    const printA4 = doc.printFormat === 'a4';
    const physical = exportPhysicalSize(doc);
    const pdfWidth = physical ? physical.width : doc.width * physicalScale, pdfHeight = physical ? physical.height : doc.height * physicalScale;
    const pdf = new jsPDF({
      orientation: printA4 ? 'portrait' : doc.width > doc.height ? 'landscape' : 'portrait',
      unit: physical ? 'mm' : 'px',
      format: [pdfWidth, pdfHeight],
      hotfixes: ['px_scaling'],
      compress: true,
    });
    for (let i = 0; i < pageIndexes.length; i++) {
      if (i)
        pdf.addPage([pdfWidth, pdfHeight], printA4 ? 'portrait' : doc.width > doc.height ? 'landscape' : 'portrait');
      if (printA4 && doc.width * doc.height * scale * scale > A4_RASTER_LIMIT) {
        const pixelWidth = Math.round(doc.width * scale), pixelHeight = Math.round(doc.height * scale);
        if (!Number.isFinite(pixelWidth * pixelHeight) || pixelWidth * pixelHeight > A4_PDF_LIMIT || Math.max(pixelWidth, pixelHeight) > 32767)
          throw new Error('Escolha uma resolução de até 1200 dpi para o PDF A4.');
        const source = await svgSource(doc.pages[pageIndexes[i]], doc.width, doc.height, false, doc.fonts);
        for (const strip of printStrips(pixelWidth, pixelHeight)) {
          const tile = source.replace(/<svg[^>]*>/, root => root
            .replace(/viewBox="[^"]*"/, `viewBox="0 ${strip.top / pixelHeight * doc.height} ${doc.width} ${strip.height / pixelHeight * doc.height}"`)
            .replace(/width="[^"]*"/, `width="${pixelWidth}"`)
            .replace(/height="[^"]*"/, `height="${strip.height}"`));
          const url = URL.createObjectURL(new Blob([tile], {type:'image/svg+xml;charset=utf-8'}));
          const image = new Image();
          const canvas = document.createElement('canvas');
          try {
            image.src = url; await image.decode();
            canvas.width = pixelWidth; canvas.height = strip.height;
            const context = canvas.getContext('2d');
            if (!context) throw new Error('Canvas indisponível.');
            context.drawImage(image, 0, 0, pixelWidth, strip.height);
            pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, strip.top / pixelHeight * pdfHeight, pdfWidth, strip.height / pixelHeight * pdfHeight, undefined, 'FAST');
          } finally {
            URL.revokeObjectURL(url); image.src = ''; canvas.width = 0; canvas.height = 0;
          }
          await new Promise(resolve => setTimeout(resolve, 0));
        }
        continue;
      }
      const canvas = await rasterPage(
        doc.pages[pageIndexes[i]],
        doc.width,
        doc.height,
        scale,
        false,
        doc.fonts,
        doc.printFormat === 'a4' ? A4_RASTER_LIMIT : 32000000,
      );
      try {
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
      } finally {canvas.width = 0; canvas.height = 0;}
    }
    pdf.save(`${name}.pdf`);
    return;
  }
  for (const index of pageIndexes) {
    const suffix = pageIndexes.length > 1 ? ` - ${index + 1}` : '';
    if (format === 'svg')
      download(
        new Blob(
          [await svgSource(doc.pages[index], doc.width, doc.height, transparent, doc.fonts)],
          {
            type: 'image/svg+xml',
          },
        ),
        `${name}${suffix}.svg`,
      );
    else {
      const canvas = await rasterPage(
        doc.pages[index],
        doc.width,
        doc.height,
        scale,
        (format === 'png' || format === 'jxl') && transparent,
        doc.fonts,
        doc.printFormat === 'a4' ? A4_RASTER_LIMIT : 32000000,
      );
      if (format === 'jxl') {
        const { encodeJxl } = await import('./jpegXL');
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas indisponível.');
        try {
          const blob = await encodeJxl(context.getImageData(0,0,canvas.width,canvas.height));
          download(blob, `${name}${suffix}.jxl`);
        } finally {canvas.width=0;canvas.height=0;}
        continue;
      }
      try {
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Erro ao gerar imagem.'))),
          format === 'png' ? 'image/png' : 'image/jpeg',
          0.95,
        ),
      );
      const physical = exportPhysicalSize(doc);
      const dpi = physical ? doc.width * scale / (physical.width / 25.4) : undefined;
      download(dpi ? await withPrintResolution(blob, dpi) : blob, `${name}${suffix}.${format}`);
      } finally {canvas.width=0;canvas.height=0;}
    }
  }
}
