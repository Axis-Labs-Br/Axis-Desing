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
function runPython(input,{signal,status=false}={}) {
  if(signal?.aborted)return Promise.reject(new AiError('Segmentação cancelada.',499));
  return new Promise((resolve,reject)=>{
    const child=spawn(python,[script,...(status?['--status']:[])],settings);
    let stdout='',stderr='',done=false;
    const finish=(error,value)=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);error?reject(error):resolve(value);};
    const abort=()=>{child.kill();finish(new AiError('Segmentação cancelada.',499));};
    const timer=setTimeout(()=>{child.kill();finish(new AiError('A segmentação excedeu o tempo. Tente menos objetos ou uma imagem menor.',504));},status?10000:240000);
    signal?.addEventListener('abort',abort,{once:true});
    child.on('error',()=>finish(new AiError('Python de segmentação indisponível. Configure AXIS_PYTHON e prepare o SAM 2 local.',503)));
    child.stdout.on('data',data=>{stdout+=data.toString('utf8');if(stdout.length>32_000_000){child.kill();finish(new AiError('As máscaras excederam o limite permitido.',502));}});
    child.stderr.on('data',data=>{if(stderr.length<10000)stderr+=data.toString('utf8');});
    child.on('close',code=>{
      if(done)return;
      let result;try{result=JSON.parse(stdout.trim());}catch{return finish(new AiError('O processador local não retornou máscaras válidas. Verifique o ambiente Python/SAM 2.',502));}
      if(code!==0||result.error)return finish(new AiError(result.error?.includes('CUDA out of memory')?'Memória de vídeo insuficiente. Tente menos objetos ou configure AXIS_SEGMENTATION_DEVICE=cpu.':result.error||'Falha na segmentação local.',503));
      finish(null,result);
    });
    child.stdin.on('error',()=>{});
    child.stdin.end(status?'':JSON.stringify(input));
  });
}
export async function getObjectSegmentationStatus() {
  try {
    await Promise.all(['config.json','model.safetensors','preprocessor_config.json','processor_config.json'].map(file=>access(path.join(modelPath,file))));
    return await runPython({}, {status:true});
  } catch {
    return {available:false,installed:false,message:'Prepare o recorte de objetos local com python scripts/segment_objects.py --setup. É necessário Python, PyTorch, Transformers, Pillow e NumPy.'};
  }
}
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
  try{
    let metadata;
    try {metadata=await sharp(bytes,{limitInputPixels:40_000_000}).metadata();} catch {throw new AiError('A imagem de análise não pôde ser lida.',400);}
    if(metadata.width!==input.width||metadata.height!==input.height)throw new AiError('As dimensões da imagem de análise não correspondem ao arquivo.',400);
    const status=await getObjectSegmentationStatus();
    if(!status.available)throw new AiError(status.message,503);
    const result=responseSchema.parse(await runPython({...input,boxes},{signal}));
    for(const mask of result.masks)validatedRasterDataUri(mask.mask);
    return result;
  }finally{active=false;}
}
