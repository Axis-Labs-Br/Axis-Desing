import { spawn } from 'node:child_process';
import { access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const nativeExecutable = fileURLToPath(new URL(`../native/image-upload/target/release/axis-image-upload${process.platform === 'win32' ? '.exe' : ''}`, import.meta.url));
const failure = (message, status = 400) => Object.assign(new Error(message), { status });
const validMagic = b => (b.length >= 8 && b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) || (b.length >= 3 && b[0] === 255 && b[1] === 216 && b[2] === 255) || (b.length >= 10 && /^GIF8[79]a/.test(b.toString('ascii',0,6))) || (b.length >= 12 && b.toString('ascii',0,4) === 'RIFF' && b.toString('ascii',8,12) === 'WEBP');
export function createImagePreparationService({ executable = nativeExecutable, timeout = 15000, useNative = true } = {}) {
  let worker = null, pending = null, output = Buffer.alloc(0), unavailableUntil = 0, active = 0, queue = Promise.resolve();
  const cache = new Map();
  function stop(error = new Error('Processador encerrado.')) {
    const child = worker; worker = null; output = Buffer.alloc(0); child?.kill();
    pending?.finish(error); pending = null;
  }
  async function native(bytes) {
    if (!useNative || Date.now() < unavailableUntil) throw new Error('Native unavailable');
    if (!worker) {
      await access(executable);
      const child = spawn(executable, [], { windowsHide: true, stdio: ['pipe','pipe','pipe'] }); worker = child;
      child.unref(); child.stdin.unref?.(); child.stdout.unref?.(); child.stderr.unref?.();
      child.stdin.on('error', () => { if(worker===child)stop(); }); child.stderr.on('data',()=>{});
      child.on('error', () => {if(worker===child)stop();}); child.on('close',()=>{if(worker===child)stop();});
      child.stdout.on('data', chunk => {
        if(worker!==child)return;
        output=Buffer.concat([output,chunk]);
        if(output.length>2*1024*1024)return stop(new Error('Native response too large'));
        if(output.length<4)return;
        const size=output.readUInt32LE(0);
        if(size>2*1024*1024)return stop(new Error('Native response too large'));
        if(output.length<size+4)return;
        try { const reply=JSON.parse(output.subarray(4,4+size).toString('utf8'));output=output.subarray(4+size);pending?.finish(null,reply); }
        catch {stop(new Error('Invalid native response'));}
      });
    }
    return new Promise((resolve,reject)=>{
      let done=false;
      const finish=(error,result)=>{if(done)return;done=true;clearTimeout(timer);pending=null;error?reject(error):resolve(result);};
      const timer=setTimeout(()=>stop(new Error('Native timeout')),timeout);
      pending={finish};const header=Buffer.alloc(4);header.writeUInt32LE(bytes.length);
      worker.stdin.write(header);worker.stdin.write(bytes);
    });
  }
  async function fallback(bytes) {
    const instance=sharp(bytes,{limitInputPixels:40_000_000,animated:false,failOn:'error'}).timeout({seconds:10});
    const metadata=await instance.metadata();
    if(!metadata.width || !metadata.height || metadata.width>32767 || metadata.height>32767 || metadata.width*metadata.height>40_000_000)throw failure('Use uma imagem de até 40 megapixels e 32.767 pixels por lado.');
    if(!['png','jpeg','gif','webp'].includes(metadata.format))throw failure('Formato de imagem inválido.');
    const swapped=[5,6,7,8].includes(metadata.orientation);
    const thumbnail=await instance.rotate().resize(256,256,{fit:'inside',withoutEnlargement:true}).png().toBuffer();
    return {mime:`image/${metadata.format}`,width:swapped?metadata.height:metadata.width,height:swapped?metadata.width:metadata.height,thumbnail:`data:image/png;base64,${thumbnail.toString('base64')}`,engine:'sharp',bytes:bytes.length};
  }
  async function prepare(bytes) {
    if(!Buffer.isBuffer(bytes) || bytes.length<10 || bytes.length>MAX_IMAGE_BYTES)throw failure('Use uma imagem de até 15 MB.',413);
    if(!validMagic(bytes))throw failure('Use PNG, JPEG, WebP ou GIF válidos.');
    const sha256=createHash('sha256').update(bytes).digest('hex');
    if(cache.has(sha256)){const hit=cache.get(sha256);cache.delete(sha256);cache.set(sha256,hit);return {...hit,cached:true};}
    if(active>=2)throw failure('Aguarde a preparação da imagem anterior.',429);
    active++;
    const work=async()=>{
      try {
        let result;
        try {result=await native(bytes);} catch {unavailableUntil=Date.now()+30000;result=null;}
        if(result?.error==='pixels')throw failure('Use uma imagem de até 40 megapixels e 32.767 pixels por lado.');
        if(result?.error==='invalid')throw failure('Não foi possível abrir esta imagem.');
        if(!result || result.error)result=await fallback(bytes);
        result={...result,sha256};cache.set(sha256,result);if(cache.size>64)cache.delete(cache.keys().next().value);
        return result;
      } catch(error) {if(error.status)throw error;throw failure('Não foi possível preparar esta imagem.');}
      finally {active--;}
    };
    const next=queue.then(work,work);queue=next.catch(()=>{});return next;
  }
  return {prepare,close:()=>stop(),clear:()=>cache.clear()};
}
