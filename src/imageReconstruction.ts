import { createDocument, element, parseDocument } from './model';
import type { DesignDocument } from './model';

export interface ReconstructionLayer {
  kind: 'text' | 'rect' | 'ellipse' | 'image';
  name: string;
  x: number; y: number; width: number; height: number;
  confidence?: number;
  alphaMask?: string;
  text?: string; fill?: string; radius?: number;
  fontFamily?: string; fontSize?: number; fontWeight?: number;
  textAlign?: 'left' | 'center' | 'right';
}
export interface ReconstructionPlan {
  model: string;
  title: string;
  width: number; height: number;
  background: string;
  layers: ReconstructionLayer[];
  notes: string[];
  coverage: 'partial';
}
export interface PreparedReconstruction {
  image: string; width: number; height: number;
}
function cancelled(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException('Reconstrução cancelada.', 'AbortError');
}
async function loadImage(src: string, signal?: AbortSignal): Promise<HTMLImageElement> {
  cancelled(signal);
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    const cleanup = () => { image.onload = null; image.onerror = null; signal?.removeEventListener('abort', abort); };
    const abort = () => { cleanup(); image.src = ''; reject(new DOMException('Reconstrução cancelada.', 'AbortError')); };
    image.onload = () => { cleanup(); resolve(); };
    image.onerror = () => { cleanup(); reject(new Error('Não foi possível abrir a imagem para reconstrução.')); };
    signal?.addEventListener('abort', abort, {once:true});
    image.src = src;
  });
  const {naturalWidth: width,naturalHeight: height} = image;
  if (!width || !height || width * height > 40_000_000 || Math.max(width,height) > 32767)
    throw new Error('Use uma imagem de até 40 megapixels e 32.767 pixels por lado.');
  return image;
}
/** Only the analysis copy is reduced. The editor keeps crops from the original pixels. */
export async function prepareReconstructionImage(src: string, signal?: AbortSignal): Promise<PreparedReconstruction> {
  const image = await loadImage(src, signal);
  const ratio = Math.min(1, 1600 / Math.max(image.naturalWidth,image.naturalHeight));
  const width = Math.max(1,Math.round(image.naturalWidth * ratio));
  const height = Math.max(1,Math.round(image.naturalHeight * ratio));
  const canvas = document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  try {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Não foi possível preparar a imagem.');
    context.fillStyle='#ffffff';context.fillRect(0,0,width,height);
    context.drawImage(image,0,0,width,height);
    let data=canvas.toDataURL('image/png');
    if (data.length > 4_000_000) data=canvas.toDataURL('image/jpeg',.9);
    if (data.length > 4_000_000) throw new Error('A imagem é muito detalhada para analisar. Envie uma versão menor.');
    cancelled(signal);
    return {image:data,width,height};
  } finally {canvas.width=0;canvas.height=0;}
}
export function reconstructionBox(layer: Pick<ReconstructionLayer,'x'|'y'|'width'|'height'>, width: number, height: number) {
  if (![layer.x,layer.y,layer.width,layer.height].every(Number.isFinite) || layer.x<0 || layer.y<0 || layer.width<=0 || layer.height<=0 || layer.x+layer.width>1000.00001 || layer.y+layer.height>1000.00001)
    throw new Error('A análise retornou uma camada fora dos limites da imagem.');
  return {x:layer.x/1000*width,y:layer.y/1000*height,width:layer.width/1000*width,height:layer.height/1000*height};
}
/** Builds new native objects; an image region remains a rectangular raster crop. */
export async function buildReconstructedDocument(src: string, plan: ReconstructionPlan, signal?: AbortSignal): Promise<DesignDocument> {
  cancelled(signal);
  if (!plan || !Array.isArray(plan.layers) || plan.layers.length<1 || plan.layers.length>40 || !/^#[0-9a-f]{6}$/i.test(plan.background))
    throw new Error('A análise não retornou camadas válidas.');
  const original = await loadImage(src,signal);
  const ratio = Math.max(Math.min(1,8000/Math.max(original.naturalWidth,original.naturalHeight)),100/Math.min(original.naturalWidth,original.naturalHeight));
  const width=Math.round(original.naturalWidth*ratio);
  const height=Math.round(original.naturalHeight*ratio);
  if (Math.max(width,height)>8000)throw new Error('A proporção desta imagem é muito estreita para reconstruir. Recorte uma região menor.');
  const doc=createDocument(`${plan.title || 'Imagem'} · Reconstrução`.slice(0,200),width,height);
  doc.pages[0].background=plan.background;
  let sourceBytes=0;
  for (const layer of plan.layers) {
    cancelled(signal);
    const mapped=reconstructionBox(layer,width,height);
    const box={x:Math.min(width-1,mapped.x),y:Math.min(height-1,mapped.y),width:Math.max(1,mapped.width),height:Math.max(1,mapped.height)};
    const name=String(layer.name || 'Camada reconstruída').slice(0,80);
    if (layer.kind==='text') {
      if (!layer.text || layer.text.length>3000) throw new Error('Uma camada de texto está inválida.');
      doc.pages[0].elements.push(element('text',{...box,name,text:layer.text,fill:layer.fill || '#222222',fontFamily:layer.fontFamily || 'Inter',fontSize:Math.max(1,Math.min(4000,(layer.fontSize || 32)/1000*height)),fontWeight:layer.fontWeight || 400,textAlign:layer.textAlign || 'left',lineHeight:1.15,letterSpacing:0}));
    } else if (layer.kind==='rect' || layer.kind==='ellipse') {
      doc.pages[0].elements.push(element(layer.kind,{...box,name,fill:layer.fill || '#222222',radius:Math.max(0,Math.min(box.width,box.height,(layer.radius || 0)/1000*height))}));
    } else if (layer.kind==='image') {
      const crop=reconstructionBox(layer,original.naturalWidth,original.naturalHeight);
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(crop.width));canvas.height=Math.max(1,Math.round(crop.height));
      try {
        const context=canvas.getContext('2d');
        if(!context)throw new Error('Não foi possível separar um recorte da imagem.');
        context.drawImage(original,crop.x,crop.y,crop.width,crop.height,0,0,canvas.width,canvas.height);
        if(layer.alphaMask) {
          if(!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(layer.alphaMask) || layer.alphaMask.length>14_000_000)
            throw new Error('A segmentação retornou uma máscara inválida.');
          const mask=await loadImage(layer.alphaMask,signal);
          context.globalCompositeOperation='destination-in';
          context.drawImage(mask,0,0,canvas.width,canvas.height);
          context.globalCompositeOperation='source-over';
        }
        const data=canvas.toDataURL('image/png');sourceBytes+=data.length;
        if(data.length>14_000_000 || sourceBytes>40_000_000)throw new Error('Os recortes ficaram muito grandes. Analise uma versão menor da imagem.');
        doc.pages[0].elements.push(element('image',{...box,name,src:data,imageFit:'stretch'}));
      } finally {canvas.width=0;canvas.height=0;}
    } else throw new Error('A análise retornou um tipo de camada desconhecido.');
    // Yield between crops so cancel/close stays responsive.
    await new Promise(resolve=>setTimeout(resolve,0));
  }
  cancelled(signal);
  return parseDocument(doc);
}
