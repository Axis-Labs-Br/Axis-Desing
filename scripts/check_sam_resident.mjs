import sharp from 'sharp';
import assert from 'node:assert/strict';
import {initializeObjectSegmentation,getObjectSegmentationStatus,segmentReconstruction,shutdownObjectSegmentation} from '../server/ai/objectSegmentation.mjs';
const image='data:image/png;base64,'+(await sharp(Buffer.from('<svg width="320" height="240"><rect width="320" height="240" fill="white"/><circle cx="160" cy="120" r="70" fill="red"/></svg>')).png().toBuffer()).toString('base64');
const input={image,width:320,height:240};
const layers=[{kind:'image',x:250,y:150,width:500,height:700}];
try{
 const started=performance.now();const status=await initializeObjectSegmentation();
 console.log(JSON.stringify({phase:'warmup',ms:Math.round(performance.now()-started),...status}));
 assert.equal(status.ready,true);
 for(let iteration=1;iteration<=2;iteration++){
  const start=performance.now();const result=await segmentReconstruction(input,layers);
  assert.equal(result.masks.length,1);
  const {data,info}=await sharp(Buffer.from(result.masks[0].mask.split(',')[1],'base64')).raw().toBuffer({resolveWithObject:true});
  const alpha=[];for(let i=3;i<data.length;i+=info.channels)alpha.push(data[i]);
  assert(alpha.includes(0));assert(alpha.includes(255));
  assert.equal((await getObjectSegmentationStatus()).pid,status.pid);
  console.log(JSON.stringify({phase:'infer',iteration,ms:Math.round(performance.now()-start),pid:status.pid,alphaMin:Math.min(...alpha),alphaMax:Math.max(...alpha)}));
 }
 const controller=new AbortController();const job=segmentReconstruction(input,layers,{signal:controller.signal});
 setTimeout(()=>controller.abort(),100);
 await assert.rejects(job,error=>error.status===499);
 const restarted=await initializeObjectSegmentation();
 assert.equal(restarted.ready,true);assert.notEqual(restarted.pid,status.pid);
 console.log(JSON.stringify({phase:'cancel-restart',oldPid:status.pid,newPid:restarted.pid,ready:restarted.ready}));
}finally{shutdownObjectSegmentation();}
