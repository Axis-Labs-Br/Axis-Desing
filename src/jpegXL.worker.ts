import decoderFactory from '@jsquash/jxl/codec/dec/jxl_dec.js';
import encoderFactory from '@jsquash/jxl/codec/enc/jxl_enc.js';
import decoderWasm from '@jsquash/jxl/codec/dec/jxl_dec.wasm?url';
import encoderWasm from '@jsquash/jxl/codec/enc/jxl_enc.wasm?url';
import { defaultOptions } from '@jsquash/jxl/meta.js';
import { readJxlDimensions, validateJxlDimensions } from './jpegXLHeader';

type Request = {type:'encode';width:number;height:number;pixels:ArrayBuffer} | {type:'decode';data:ArrayBuffer};
self.onmessage = async (event: MessageEvent<Request>) => {
  try {
    const request = event.data;
    if(request.type === 'encode') {
      validateJxlDimensions(request.width,request.height);
      if(request.pixels.byteLength !== request.width * request.height * 4) throw new Error('Os pixels da imagem são inválidos.');
      // Use the single-thread factory in our worker; no cross-origin isolation or nested workers needed.
      const encoder = await encoderFactory({noInitialRun:true,locateFile:()=>encoderWasm});
      const result = encoder.encode(new Uint8Array(request.pixels),request.width,request.height,{...defaultOptions,lossless:true,quality:100,effort:3});
      if(!result) throw new Error('Não foi possível criar o JPEG XL.');
      const data = new Uint8Array(result).buffer;
      self.postMessage({type:'encoded',data},[data]);
    } else {
      const size = readJxlDimensions(request.data); // Reject oversized dimensions before allocating decoder pixels.
      const decoder = await decoderFactory({noInitialRun:true,locateFile:()=>decoderWasm});
      const result = decoder.decode(request.data);
      if(!result) throw new Error('Não foi possível abrir o JPEG XL.');
      validateJxlDimensions(result.width,result.height);
      if (result.width * result.height !== size.width * size.height) throw new Error('As dimensões do JPEG XL são inconsistentes.');
      const pixels = new Uint8ClampedArray(result.data).buffer;
      self.postMessage({type:'decoded',width:result.width,height:result.height,pixels},[pixels]);
    }
  } catch(error) {
    self.postMessage({type:'error',message:error instanceof Error ? error.message : 'Falha ao processar JPEG XL.'});
  }
};
