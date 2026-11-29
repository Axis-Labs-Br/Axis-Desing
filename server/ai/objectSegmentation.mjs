import { spawn } from 'node:child_process';
import { access } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { z } from 'zod';
import { projectRoot } from './catalog.mjs';
import { validatedRasterDataUri } from './editableComposition.mjs';
import { AiError } from './service.mjs';
const script = path.join(projectRoot,'scripts','segment_objects.py');
const python = process.env.AXIS_PYTHON || 'python';
const modelPath = process.env.AXIS_SAM2_PATH || path.join(projectRoot,'.axis-data','models','sam2-tiny');
const settings = {cwd:projectRoot,windowsHide:true,env:{...process.env,PYTHONUTF8:'1',HF_HUB_OFFLINE:'1',TRANSFORMERS_OFFLINE:'1'},stdio:['pipe','pipe','pipe']};
let active = false;
let worker=null, nextId=0, cachedStatus=null, initializing=null;
const pending=new Map();
function stopWorker(error=new AiError('O processador SAM 2 foi reiniciado.',503)) {
  const current=worker;worker=null;cachedStatus=null;
  current?.kill();
  for(const job of pending.values())job.finish(error);
  pending.clear();
}
function getWorker() {
  if(worker)return worker;
  const child=spawn(python,[script,'--serve'],settings);worker=child;
  let stdout='';
  child.stdout.setEncoding('utf8');
  child.stdout.on('data',data=>{
    if(worker!==child)return;
    stdout+=data;
    if(stdout.length>32_000_000)return stopWorker(new AiError('As máscaras excederam o limite permitido.',502));
    let newline;
    while((newline=stdout.indexOf('\n'))!==-1){
      const line=stdout.slice(0,newline);stdout=stdout.slice(newline+1);
      let reply;try{reply=JSON.parse(line);}catch{stopWorker(new AiError('O processador local não retornou máscaras válidas.',502));return;}
      const job=pending.get(reply.id);
      if(job && reply.error){stopWorker(new AiError(reply.error,503));return;}
      if(job)job.finish(null,reply.result);
    }
  });
  child.stderr.on('data',()=>{});
  child.stdin.on('error',()=>{});
  child.on('error',()=>{if(worker===child)stopWorker(new AiError('Python de segmentação indisponível. Configure AXIS_PYTHON.',503));});
  child.on('close',()=>{if(worker===child)stopWorker(new AiError('O processador SAM 2 encerrou. Tente novamente.',503));});
  // Keep the daemon resident while the API is alive without keeping CLI tests alive.
  child.unref();child.stdin.unref?.();child.stdout.unref?.();child.stderr.unref?.();
  return child;
}
function runPython(input,{signal,status=false}={}) {
  if(signal?.aborted)return Promise.reject(new AiError('Segmentação cancelada.',499));
  return new Promise((resolve,reject)=>{
    const child=getWorker(),id=++nextId;
    let done=false;
    const finish=(error,value)=>{if(done)return;done=true;clearTimeout(timer);pending.delete(id);signal?.removeEventListener('abort',abort);error?reject(error):resolve(value);};
    const abort=()=>stopWorker(new AiError('Segmentação cancelada.',499));
    const timer=setTimeout(()=>stopWorker(new AiError('A segmentação excedeu o tempo. Tente uma imagem menor.',504)),240000);
    signal?.addEventListener('abort',abort,{once:true});
    pending.set(id,{finish});
    child.stdin.write(JSON.stringify({id,action:status?'warmup':'infer',input})+'\n',error=>{if(error && worker===child)stopWorker(new AiError('Não foi possível enviar a imagem ao SAM 2.',503));});
  });
}
export async function getObjectSegmentationStatus() {
  if(cachedStatus?.ready)return cachedStatus;
  return initializeObjectSegmentation();
}
export async function initializeObjectSegmentation() {
  if(cachedStatus?.ready)return cachedStatus;
  if(initializing)return initializing;
  initializing=(async()=>{
  try {
    await Promise.all(['config.json','model.safetensors','preprocessor_config.json','processor_config.json'].map(file=>access(path.join(modelPath,file))));
    cachedStatus=await runPython({}, {status:true});
  } catch (error) {
    cachedStatus={available:false,installed:false,ready:false,message:error.message || 'Prepare o recorte de objetos local com python scripts/segment_objects.py --setup.'};
  }
  return cachedStatus;
  })();
  try{return await initializing;}finally{initializing=null;}
}
export function shutdownObjectSegmentation(){stopWorker();}
process.once('exit',()=>worker?.kill());
const box=z.object({x:z.number().min(0).max(1000),y:z.number().min(0).max(1000),width:z.number().positive().max(1000),height:z.number().positive().max(1000),layerIndex:z.number().int().min(0).max(39)}).strict();
const responseSchema=z.object({masks:z.array(z.object({layerIndex:z.number().int().min(0).max(39),mask:z.string().max(8_000_000),score:z.number().optional()})).max(16),notes:z.array(z.string().max(500)).max(20),model:z.string().optional(),device:z.string().optional()});
export async function segmentReconstruction(input,layers,{signal}={}) {
  if(signal?.aborted)throw new AiError('Segmentação cancelada.',499);
  if(active)throw new AiError('Já existe uma segmentação em andamento. Aguarde e tente novamente.',429);
  if(!Array.isArray(layers)||layers.length>40)throw new AiError('Envie até 40 camadas para segmentação.',400);
  let boxes;
  try {boxes=layers.flatMap((layer,layerIndex)=>layer.kind==='image'?[box.parse({...Object.fromEntries(['x','y','width','height'].map(key=>[key,layer[key]])),layerIndex})]:[]);} catch {throw new AiError('As caixas de segmentação são inválidas.',400);}
  if(boxes.length>16)throw new AiError('Segmente no máximo 16 camadas de imagem por vez.',400);
  if(boxes.some(item=>item.x+item.width>1000.01||item.y+item.height>1000.01))throw new AiError('Uma caixa de segmentação ultrapassa a imagem.',400);
  if(!boxes.length)return {masks:[],notes:['Nenhuma camada de imagem foi indicada para segmentação.']};
  try{validatedRasterDataUri(input.image);}catch{throw new AiError('Envie uma imagem PNG ou JPEG válida.',400);}
  const bytes=Buffer.from(input.image.split(',')[1],'base64');
  if(bytes.length>4*1024*1024||!Number.isInteger(input.width)||!Number.isInteger(input.height)||Math.max(input.width,input.height)>4096)throw new AiError('A imagem de análise deve ter até 4 MB e 4096 pixels por lado.',400);
  active=true;
  const cancel=()=>stopWorker(new AiError('Segmentação cancelada.',499));
  signal?.addEventListener('abort',cancel,{once:true});
  try{
    let metadata;
    try {metadata=await sharp(bytes,{limitInputPixels:40_000_000}).metadata();} catch {throw new AiError('A imagem de análise não pôde ser lida.',400);}
    if(metadata.width!==input.width||metadata.height!==input.height)throw new AiError('As dimensões da imagem de análise não correspondem ao arquivo.',400);
    const status=await getObjectSegmentationStatus();
    if(signal?.aborted)throw new AiError('Segmentação cancelada.',499);
    if(!status.available)throw new AiError(status.message,503);
    const result=responseSchema.parse(await runPython({...input,boxes},{signal}));
    for(const mask of result.masks)validatedRasterDataUri(mask.mask);
    return result;
  }finally{signal?.removeEventListener('abort',cancel);active=false;}
}
