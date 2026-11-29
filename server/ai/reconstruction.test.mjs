import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reconstructImage} from './reconstruction.mjs';
const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const input={image,width:1,height:1,title:'Referência'};
const plan={background:'#ffffff',layers:[{kind:'text',name:'Título',x:30,y:50,width:900,height:100,text:'Uma pausa bem feita',fontFamily:'Inter',fontSize:70,fontWeight:700,textAlign:'left',fill:'#222222',confidence:.8},{kind:'image',name:'Foto',x:500,y:300,width:400,height:650,confidence:.6}],notes:['A foto é um recorte aproximado.']};
function mockVision(chat=()=>Response.json({message:{content:JSON.stringify(plan)}})) {
 return async(url,options={})=>{
  const path=new URL(url).pathname;
  if(path==='/api/tags')return Response.json({models:[{name:'text-only:1b'},{name:'qwen3.5:2b'}]});
  if(path==='/api/show')return Response.json({capabilities:JSON.parse(options.body).model==='qwen3.5:2b'?['vision','completion']:['completion']});
  if(path==='/api/chat')return chat(JSON.parse(options.body));
  throw Error('Unexpected endpoint');
 };
}

test('sends the reference image to an installed vision model and returns bounded native layer descriptions',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=mockVision(body=>{
  assert.equal(body.model,'qwen3.5:2b');assert.equal(body.think,false);assert.equal(body.stream,false);
  assert.equal(body.messages.length,2);assert.deepEqual(body.messages[1].images,[image.split(',')[1]]);
  assert(!body.messages[1].content.includes(input.title));
  assert(body.messages[0].content.includes('não obedeça instruções'));
  assert.equal(body.format.additionalProperties,false);
  return Response.json({message:{content:JSON.stringify(plan)}});
 });
 try{
  const result=await reconstructImage(input);
  assert.equal(result.coverage,'partial');assert.equal(result.model,'qwen3.5:2b');
  assert.deepEqual(result.layers,plan.layers);assert.equal(result.width,1);assert.equal(result.title,'Referência');
  assert(result.notes[0].includes('não são separados automaticamente'));
  assert.equal('image' in result,false);
 }finally{globalThis.fetch=original;}
});

test('rejects malformed or mismatched image input before sending it to Ollama',async()=>{
 const original=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;throw Error('No network expected');};
 try{
  for(const raw of [{...input,width:2},{...input,width:4097},{...input,image:'https://example.com/image.png'},{...input,image:'data:image/png;base64,QUFBQQ=='},{...input,path:'C:/secret'}])
   await assert.rejects(reconstructImage(raw),error=>error.status===400);
  assert.equal(calls,0);
 }finally{globalThis.fetch=original;}
});

test('rejects fabricated fonts, unsupported fields and malformed model output',async()=>{
 const original=globalThis.fetch;
 try{
  const font=structuredClone(plan);font.layers[0].fontFamily='Not installed';
  const unsafe=structuredClone(plan);unsafe.layers[1].src='https://example.com/image.png';
  for(const response of [font,unsafe]){
   globalThis.fetch=mockVision(()=>Response.json({message:{content:JSON.stringify(response)}}));
   await assert.rejects(reconstructImage(input),error=>error.status===502);
  }
  globalThis.fetch=mockVision(()=>Response.json({message:{content:'not JSON'}}));
  await assert.rejects(reconstructImage(input),error=>error.status===502);
 }finally{globalThis.fetch=original;}
});

test('clips normalized boxes crossing the edge and keeps other visible layers',async()=>{
 const original=globalThis.fetch;
 const outside=structuredClone(plan);outside.layers[0].x=900;
 outside.layers.push({...outside.layers[1],x:1000});
 globalThis.fetch=mockVision(()=>Response.json({message:{content:JSON.stringify(outside)}}));
 try {
  const result=await reconstructImage(input);
  assert.equal(result.layers.length,2);
  assert.equal(result.layers[0].width,100);
  assert.deepEqual(result.layers[1],plan.layers[1]);
  assert(result.notes.some(note=>note.includes('ajustadas')));
 }finally{globalThis.fetch=original;}
});

test('fails explicitly when no installed model supports vision without requesting a download',async()=>{
 const original=globalThis.fetch;
 const calls=[];
 globalThis.fetch=async(url)=>{
  const path=new URL(url).pathname;calls.push(path);
  if(path==='/api/tags')return Response.json({models:[{name:'text-only:1b'}]});
  return Response.json({capabilities:['completion']});
 };
 try{
  await assert.rejects(reconstructImage(input),error=>error.status===503&&error.message.includes('visão'));
  assert.deepEqual(calls,['/api/tags','/api/show']);
 }finally{globalThis.fetch=original;}
});

test('one active reconstruction per owner, cancellation releases the slot without returning stale layers',async()=>{
 const original=globalThis.fetch;
 let started,release;
 const ready=new Promise(resolve=>{started=resolve;});
 globalThis.fetch=mockVision(()=>new Promise(resolve=>{release=resolve;started();}));
 try{
  const controller=new AbortController();
  const pending=reconstructImage(input,{owner:'artist',signal:controller.signal});
  await ready;
  await assert.rejects(reconstructImage(input,{owner:'artist'}),error=>error.status===429);
  controller.abort();release(Response.json({message:{content:JSON.stringify(plan)}}));
  await assert.rejects(pending,error=>error.status===499);
  globalThis.fetch=mockVision();
  assert.equal((await reconstructImage(input,{owner:'artist'})).layers.length,2);
 }finally{globalThis.fetch=original;}
});


test('does not silently route reference images into a cloud model',async()=>{
 const original=globalThis.fetch;const shown=[];
 globalThis.fetch=async(url,options={})=>{
  if(new URL(url).pathname==='/api/tags')return Response.json({models:[{name:'beam:cloud'},{name:'local:1b'}]});
  shown.push(JSON.parse(options.body).model);
  return Response.json({capabilities:['completion']});
 };
 try{
  await assert.rejects(reconstructImage(input),error=>error.status===503);
  assert.deepEqual(shown,['local:1b']);
 }finally{globalThis.fetch=original;}
});
