import type { DesignDocument } from './model';

export const printDpis = [150, 300, 600, 1200] as const;
export function printSize(doc: Pick<DesignDocument, 'width' | 'height' | 'printFormat'>) {
  if (doc.printFormat === 'a4' || (doc.width === 2480 && doc.height === 3508) || (doc.width === 1240 && doc.height === 1754))
    return { width: 210, height: 297 };
  return null;
}
export const printPixels = (mm: number, dpi: number) => Math.round(mm / 25.4 * dpi);

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) { crc ^= byte; for (let bit=0;bit<8;bit++) crc = (crc>>>1)^((crc&1)?0xedb88320:0); }
  return (crc ^ 0xffffffff) >>> 0;
}
/** Canvas uses 96 DPI by default. Replace density metadata with the chosen value. */
export async function withPrintDensity(blob: Blob, dpi: number): Promise<Blob> {
  if (!Number.isInteger(dpi) || dpi<72 || dpi>1200) throw new Error('DPI inválido.');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (blob.type === 'image/png') {
    const chunk = new Uint8Array(21), view = new DataView(chunk.buffer);
    view.setUint32(0,9); chunk.set([112,72,89,115],4);
    const ppm=Math.round(dpi/0.0254);view.setUint32(8,ppm);view.setUint32(12,ppm);chunk[16]=1;
    view.setUint32(17,crc32(chunk.subarray(4,17)));
    const parts:BlobPart[]=[bytes.slice(0,8)];
    let offset=8;
    while(offset+12<=bytes.length){
      const size=new DataView(bytes.buffer,bytes.byteOffset+offset,4).getUint32(0)+12;
      if(offset+size>bytes.length)throw new Error('PNG incompleto.');
      const type=String.fromCharCode(...bytes.subarray(offset+4,offset+8));
      if(type!=='pHYs')parts.push(bytes.slice(offset,offset+size));
      if(type==='IHDR')parts.push(chunk);
      offset+=size;
    }
    return new Blob(parts,{type:blob.type});
  }
  if(blob.type==='image/jpeg'){
    // Add a standard JFIF density segment and replace the existing one if present.
    const jfif=new Uint8Array([255,224,0,16,74,70,73,70,0,1,1,1,dpi>>8,dpi&255,dpi>>8,dpi&255,0,0]);
    let offset=2;
    if(bytes[2]===255&&bytes[3]===224&&String.fromCharCode(...bytes.subarray(6,11))==='JFIF\0')offset=4+(bytes[4]<<8|bytes[5]);
    return new Blob([bytes.slice(0,2),jfif,bytes.slice(offset)],{type:blob.type});
  }
  return blob;
}
