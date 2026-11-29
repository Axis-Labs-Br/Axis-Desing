/** Physical print density for freshly rendered PNG/JPEG files. Pixel data stays unchanged. */
function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
export async function withPrintResolution(blob: Blob, dpi: number): Promise<Blob> {
  if (!Number.isFinite(dpi) || dpi <= 0 || dpi > 65535) throw new Error('Resolução de impressão inválida.');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (blob.type === 'image/png') {
    const density = Math.round(dpi / 0.0254);
    const chunk = new Uint8Array(21), view = new DataView(chunk.buffer);
    view.setUint32(0,9); chunk.set([112,72,89,115],4);
    view.setUint32(8,density); view.setUint32(12,density); chunk[16]=1;
    view.setUint32(17,crc32(chunk.subarray(4,17)));
    const parts: BlobPart[] = [bytes.slice(0,8)];
    let offset=8, inserted=false;
    const source = new DataView(bytes.buffer);
    while(offset+12<=bytes.length){
      const size=source.getUint32(offset)+12;
      if(offset+size>bytes.length)throw new Error('PNG inválido.');
      const type=String.fromCharCode(...bytes.subarray(offset+4,offset+8));
      if(type!=='pHYs') parts.push(bytes.slice(offset,offset+size));
      if(type==='IHDR'){parts.push(chunk);inserted=true;}
      offset+=size;
    }
    if(!inserted || offset!==bytes.length)throw new Error('PNG inválido.');
    return new Blob(parts,{type:blob.type});
  }
  if(blob.type==='image/jpeg'){
    if(bytes[0]!==255 || bytes[1]!==216)throw new Error('JPEG inválido.');
    const density=Math.round(dpi);
    // Canvas JPEG files contain JFIF; patch it without touching compressed image data.
    let offset=2;
    while(offset+4<bytes.length && bytes[offset]===255){
      const marker=bytes[offset+1]; if(marker===218 || marker===217)break;
      const size=(bytes[offset+2]<<8)|bytes[offset+3];
      if(size<2 || offset+2+size>bytes.length)break;
      if(marker===224 && size>=16 && String.fromCharCode(...bytes.subarray(offset+4,offset+9))==='JFIF\0'){
        bytes[offset+11]=1;
        bytes[offset+12]=bytes[offset+14]=density>>>8;
        bytes[offset+13]=bytes[offset+15]=density&255;
        return new Blob([bytes],{type:blob.type});
      }
      offset+=size+2;
    }
    const jfif=new Uint8Array([255,224,0,16,74,70,73,70,0,1,2,1,density>>>8,density&255,density>>>8,density&255,0,0]);
    return new Blob([bytes.slice(0,2),jfif,bytes.slice(2)],{type:blob.type});
  }
  return blob;
}
