import { JXL_MAX_BYTES, readJxlDimensions, validateJxlDimensions } from './jpegXLHeader';
export function isJxlFile(file: Pick<File,'name'|'type'>) {
  return /\.jxl$/i.test(file.name) || file.type.toLowerCase() === 'image/jxl';
}
type Reply = {type:'encoded';data:ArrayBuffer} | {type:'decoded';width:number;height:number;pixels:ArrayBuffer};
let queue: Promise<unknown> = Promise.resolve();
function run(request: object, transfer: Transferable[]): Promise<Reply> {
  // Serialize codecs to bound peak WASM memory across multi-file uploads.
  const job = queue.then(() => new Promise<Reply>((resolve,reject) => {
    const worker = new Worker(new URL('./jpegXL.worker.ts',import.meta.url),{type:'module'});
    const finish = () => {clearTimeout(timer);worker.terminate();};
    const timer = setTimeout(()=>{finish();reject(new Error('O JPEG XL demorou demais para processar. Tente uma imagem menor.'));},120000);
    worker.onmessage = event => {
      finish();
      if(event.data.type === 'error') reject(new Error(event.data.message));
      else resolve(event.data as Reply);
    };
    worker.onerror = () => {finish();reject(new Error('Não foi possível carregar o processador JPEG XL.'));};
    try {worker.postMessage(request,transfer);} catch(error) {finish();reject(error);}
  }));
  queue = job.catch(()=>{});
  return job;
}
export async function encodeJxl(imageData: ImageData): Promise<Blob> {
  validateJxlDimensions(imageData.width,imageData.height);
  const pixels = new Uint8ClampedArray(imageData.data).buffer;
  const result = await run({type:'encode',width:imageData.width,height:imageData.height,pixels},[pixels]);
  if(result.type !== 'encoded') throw new Error('Resposta JPEG XL inválida.');
  return new Blob([result.data],{type:'image/jxl'});
}
/** Normalize JPEG XL once at ingestion so all existing render/export tools can use PNG. */
export async function normalizeJxlFile(file: File): Promise<File> {
  if(!isJxlFile(file)) return file;
  if(file.size > JXL_MAX_BYTES) throw new Error('O JPEG XL deve ter até 50 MB.');
  const data = await file.arrayBuffer();
  readJxlDimensions(data);
  const result = await run({type:'decode',data},[data]);
  if(result.type !== 'decoded') throw new Error('Resposta JPEG XL inválida.');
  const canvas = document.createElement('canvas');
  canvas.width=result.width;canvas.height=result.height;
  try {
    const context=canvas.getContext('2d');
    if(!context) throw new Error('Não foi possível converter o JPEG XL.');
    context.putImageData(new ImageData(new Uint8ClampedArray(result.pixels),result.width,result.height),0,0);
    const png = await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Não foi possível converter o JPEG XL.')),'image/png'));
    const name = /\.jxl$/i.test(file.name) ? file.name.replace(/\.jxl$/i,'.png') : `${file.name}.png`;
    return new File([png],name,{type:'image/png',lastModified:file.lastModified});
  } finally {
    canvas.width=0; canvas.height=0;
  }
}
