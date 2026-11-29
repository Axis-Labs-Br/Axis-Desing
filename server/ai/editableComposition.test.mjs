import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {readFile,unlink} from 'node:fs/promises';
import path from 'node:path';
import {getCatalog,projectRoot} from './catalog.mjs';
import {composeEditableDesign,validatedRasterDataUri} from './editableComposition.mjs';
import {renderPreview} from './preview.mjs';
const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const request={title:'Café em camadas',width:1080,height:1080,pages:[{background:'#F5EDE0',layers:[
  {kind:'image',name:'Foto gerada',x:540,y:0,width:540,height:1080,src:image},
  {kind:'rect',name:'Etiqueta',x:70,y:70,width:250,height:60,fill:'#9B432C'},
  {kind:'text',name:'Título editável',x:70,y:200,width:400,height:300,text:'Uma pausa bem feita',fontFamily:'Inter',fontSize:64,fontWeight:'700',fill:'#32231F'},
]}]};
test('composes positioned independent layers and previews an embedded generated image',async()=>{
 const catalog=await getCatalog(),doc=composeEditableDesign(request,catalog);
 assert.equal(doc.pages[0].elements.length,3);assert.equal(doc.pages[0].elements[0].src,image);
 assert.equal(doc.pages[0].elements[2].kind,'text');assert.equal(doc.pages[0].elements[2].fontWeight,700);
 assert.equal(new Set(doc.pages[0].elements.map(e=>e.id)).size,3);
 const preview=await renderPreview(doc);assert(preview.includes(image));assert(preview.includes('Uma pausa'));assert(preview.includes('font/woff2'));
 assert.equal(doc.visibility,'private');
});
test('rejects unsafe remote images, embedded scripts, invalid rasters, fonts and out-of-page layers',async()=>{
 const catalog=await getCatalog();
 for(const src of ['https://example.com/image.png','file:///etc/passwd','data:image/svg+xml;base64,PHN2Zz4=','data:image/png;base64,QUFBQQ==']){
   const raw=structuredClone(request);raw.pages[0].layers[0].src=src;
   assert.throws(()=>composeEditableDesign(raw,catalog));
 }
 const outside=structuredClone(request);outside.pages[0].layers[0].x=1070;assert.throws(()=>composeEditableDesign(outside,catalog));
 const font=structuredClone(request);font.pages[0].layers[2].fontFamily='missing';assert.throws(()=>composeEditableDesign(font,catalog));
 assert.throws(()=>composeEditableDesign({...request,path:'C:/overwrite.axis'},catalog));
 assert.throws(()=>composeEditableDesign({...request,printFormat:'a4'},catalog));
 const oversized=Buffer.from(image.split(',')[1],'base64');oversized.writeUInt32BE(100000,16);assert.throws(()=>validatedRasterDataUri(`data:image/png;base64,${oversized.toString('base64')}`));
});
test('stdio MCP exports an editable project and all page previews without Ollama',async()=>{
 const client=new Client({name:'axis-layers-test',version:'1.0.0'});
 const transport=new StdioClientTransport({command:process.execPath,args:[path.join(projectRoot,'server/ai/mcp.mjs')],stderr:'pipe'});
 const cleanup=[];
 try{
  await client.connect(transport);
  const tools=await client.listTools();assert(tools.tools.some(t=>t.name==='axis_create_editable_design'));
  for(const removed of ['axis_ai_status','axis_generate_designs','axis_reconstruct_image'])assert(!tools.tools.some(t=>t.name===removed),`${removed} must stay removed`);
  const reply=await client.callTool({name:'axis_create_editable_design',arguments:{...request,pages:[request.pages[0],request.pages[0]]}});
  assert(!reply.isError,JSON.stringify(reply));
  const output=JSON.parse(reply.content[0].text);cleanup.push(output.files[0].file,...output.previews);
  assert.equal(output.previews.length,2);assert.deepEqual(output.layers,[3,3]);
  for(const file of cleanup)assert(path.resolve(file).startsWith(path.join(projectRoot,'.axis-data','ai-exports')+path.sep));
  const doc=JSON.parse(await readFile(output.files[0].file,'utf8'));assert.equal(doc.pages.length,2);
  assert.equal(doc.pages[0].elements[0].src,image);assert.equal(doc.pages[0].elements[2].kind,'text');
  assert.notEqual(doc.pages[0].elements[2].id,doc.pages[1].elements[2].id);
  assert((await readFile(output.previews[1],'utf8')).includes(image));
  const invalid=await client.callTool({name:'axis_create_editable_design',arguments:{...request,pages:[{layers:[{...request.pages[0].layers[0],src:'https://example.com/image.png'}]}]}});
  assert(invalid.isError);
 }finally{await client.close();await Promise.all(cleanup.map(file=>unlink(file)));}
});
