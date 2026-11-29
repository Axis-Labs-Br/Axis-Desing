import {readFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {createImagePreparationService} from '../server/imagePreparation.mjs';
const file=process.argv[2] || 'public/photos/mountain.jpg';
const original=await readFile(file);
const results=[];
for(const useNative of [true,false]){
 const service=createImagePreparationService({useNative});
 try{
  let start=performance.now();const result=await service.prepare(original);const coldMs=performance.now()-start;
  start=performance.now();await service.prepare(original);const cachedMs=performance.now()-start;
  const previewBytes=Buffer.byteLength(result.thumbnail.split(',')[1],'base64');
  results.push({engine:result.engine,originalBytes:original.length,previewBytes,previewReductionPercent:Number((100-previewBytes/original.length*100).toFixed(1)),coldMs:Number(coldMs.toFixed(2)),cachedMs:Number(cachedMs.toFixed(2))});
 }finally{service.close();}
}
console.log(JSON.stringify({file,results},null,2));
