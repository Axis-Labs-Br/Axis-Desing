import {test} from 'node:test';
import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {createImagePreparationService,MAX_IMAGE_BYTES} from './imagePreparation.mjs';
const executable=fileURLToPath(new URL(`../native/image-upload/target/release/axis-image-upload${process.platform==='win32'?'.exe':''}`,import.meta.url));
const image=await sharp({create:{width:900,height:600,channels:4,background:{r:30,g:90,b:240,alpha:.4}}}).png().withMetadata({density:600}).toBuffer();
for(const native of [false,true]){
 test(`image preparation keeps original DPI/alpha bytes and returns bounded preview (${native?'native if built':'fallback'})`,async()=>{
  const service=createImagePreparationService({useNative:native});
  try{
   const before=Buffer.from(image),result=await service.prepare(image);
   assert.deepEqual(image,before);assert.equal(result.width,900);assert.equal(result.height,600);
   const meta=await sharp(Buffer.from(result.thumbnail.split(',')[1],'base64')).metadata();assert(meta.width<=256&&meta.height<=256);assert.equal(meta.hasAlpha,true);
   assert.equal((await sharp(image).metadata()).density,600);
   assert.equal((await service.prepare(image)).cached,true);
   if(native){let available=false;try{await access(executable);available=true;}catch{} if(available){const plain=await sharp(image).png().toBuffer();assert.equal((await service.prepare(plain)).engine,'rust');}}
  }finally{service.close();}
 });
}
test('rejects bad magic, malformed headers and excessive byte/pixel inputs',async()=>{
 const service=createImagePreparationService({useNative:false});
 try{
  await assert.rejects(service.prepare(Buffer.alloc(20)),/PNG/);
  await assert.rejects(service.prepare(Buffer.alloc(MAX_IMAGE_BYTES+1)),/15 MB/);
  const huge=Buffer.from(image);huge.writeUInt32BE(100000,16);
  await assert.rejects(service.prepare(huge));
 }finally{service.close();}
});
test('missing native binary uses safe fallback without hanging',async()=>{
 const service=createImagePreparationService({executable:'does-not-exist-axis.exe',timeout:100});
 try{assert.equal((await service.prepare(image)).engine,'sharp');}finally{service.close();}
});

test('EXIF orientation falls back and matches browser-oriented dimensions',async()=>{
 const oriented=await sharp({create:{width:900,height:600,channels:3,background:'blue'}}).jpeg().withMetadata({orientation:6,density:600}).toBuffer();
 const service=createImagePreparationService();
 try{const result=await service.prepare(oriented);assert.equal(result.width,600);assert.equal(result.height,900);assert.equal(result.engine,'sharp');const meta=await sharp(Buffer.from(result.thumbnail.split(',')[1],'base64')).metadata();assert(meta.height>meta.width);}finally{service.close();}
});
