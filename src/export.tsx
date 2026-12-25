import { renderToStaticMarkup } from 'react-dom/server';
import { Scene } from './Scene';
import type { DesignDocument, DesignPage } from './model';
import type { EmbeddedFont } from './fontTypes';
import { embeddedFontCss, mergeFonts, pageFontFaces } from './fontLibrary';
import dmSansUrl from '@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2?url';
import dmSansItalicUrl from '@fontsource-variable/dm-sans/files/dm-sans-latin-wght-italic.woff2?url';
import manropeUrl from '@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2?url';
import { printSize, printPixels, withPrintDensity } from './printSettings';
import { whiteboardView } from './whiteboard';
import { videoAssetPathPattern } from './videoValidation';

export type ExportFormat = 'png' | 'jpg' | 'svg' | 'pdf' | 'pdf-print' | 'axis';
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
  pixelSize?: {width:number;height:number},
) {
  const outputWidth=pixelSize?.width??Math.round(width*scale),outputHeight=pixelSize?.height??Math.round(height*scale);
  if (outputWidth * outputHeight > 40000000)
    throw new Error('Escolha uma escala menor: o limite de exportação é 40 megapixels.');
  if (Math.max(outputWidth, outputHeight) > 32767)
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
    canvas.width = outputWidth;
    canvas.height = outputHeight;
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
  doc: DesignDocument,
  format: ExportFormat,
  pageIndexes: number[],
  scale = 1,
  transparent = false,
  dpi?: number,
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
  const physical = printSize(doc);
  if (format === 'pdf' || format === 'pdf-print') {
    const { jsPDF } = await import('jspdf');
    const size = physical ?? {width:doc.width*25.4/96,height:doc.height*25.4/96};
    if(Math.max(size.width,size.height)>5000)throw new Error('A página excede o tamanho permitido para PDF.');
    const pdf = new jsPDF({ orientation:size.width>size.height?'landscape':'portrait',unit:'mm',format:[size.width,size.height],compress:true });
    const density=dpi??(format==='pdf-print'?300:96*scale);
    const pixelW=printPixels(size.width,density),pixelH=printPixels(size.height,density);
    // Render bounded tiles: a 1200 DPI A4 must not allocate a single 140 MP canvas.
    for(let pageNumber=0;pageNumber<pageIndexes.length;pageNumber++){
      if(pageNumber)pdf.addPage([size.width,size.height],size.width>size.height?'landscape':'portrait');
      const index=pageIndexes[pageNumber];
      const svg=await svgSource(doc.pages[index],doc.width,doc.height,false,doc.fonts);
      const columns=Math.ceil(pixelW/2048),rows=Math.ceil(pixelH/2048);
      for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
        const left=Math.round(col*pixelW/columns),top=Math.round(row*pixelH/rows);
        const right=Math.round((col+1)*pixelW/columns),bottom=Math.round((row+1)*pixelH/rows);
        const w=right-left,h=bottom-top;
        const region=svg.replace(/viewBox="[^"]*"/,`viewBox="${left/pixelW*doc.width} ${top/pixelH*doc.height} ${w/pixelW*doc.width} ${h/pixelH*doc.height}"`).replace(/<svg([^>]*?)width="[^"]*"/,`<svg$1width="${w}"`).replace(/<svg([^>]*?)height="[^"]*"/,`<svg$1height="${h}"`);
        const url=URL.createObjectURL(new Blob([region],{type:'image/svg+xml'}));
        const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
        try{
          const image=await new Promise<HTMLImageElement>((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('Falha ao renderizar o PDF.'));image.src=url;});
          const context=canvas.getContext('2d');if(!context)throw new Error('Canvas indisponível.');
          context.fillStyle='#ffffff';context.fillRect(0,0,w,h);context.drawImage(image,0,0,w,h);
          pdf.addImage(canvas.toDataURL('image/png'),'PNG',left/pixelW*size.width,top/pixelH*size.height,w/pixelW*size.width,h/pixelH*size.height,undefined,'FAST');
        }finally{URL.revokeObjectURL(url);canvas.width=1;canvas.height=1;}
        await new Promise(resolve=>setTimeout(resolve,0));
      }
    }
    pdf.save(`${name}${format==='pdf-print'?' - impressão':''}.pdf`);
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
        dpi&&physical?printPixels(physical.width,dpi)/doc.width:scale,
        format === 'png' && transparent,
        doc.fonts,
        dpi&&physical?{width:printPixels(physical.width,dpi),height:printPixels(physical.height,dpi)}:undefined,
      );
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Erro ao gerar imagem.'))),
          format === 'png' ? 'image/png' : 'image/jpeg',
          0.95,
        ),
      );
      download(dpi ? await withPrintDensity(blob,dpi) : blob, `${name}${suffix}.${format}`);
      canvas.width=1;canvas.height=1;
    }
  }
}
