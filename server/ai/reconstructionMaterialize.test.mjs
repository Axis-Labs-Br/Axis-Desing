import {test} from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {createServer} from 'node:http';
import {readFile,unlink} from 'node:fs/promises';
import path from 'node:path';
import {getCatalog,projectRoot} from './catalog.mjs';
import {prepareReconstructionSource,materializeReconstruction} from './reconstructionMaterialize.mjs';
const plan={title:'Teste',model:'vision-test',coverage:'partial',background:'#ffffff',notes:['Fonte aproximada.'],layers:[
 {kind:'rect',name:'Forma',x:0,y:0,width:500,height:500,fill:'#224466',radius:0,confidence:1},
 {kind:'image',name:'Objeto em imagem',x:500,y:0,width:500,height:1000,confidence:.8},
 {kind:'text',name:'Título',x:40,y:600,width:400,height:200,text:'Olá',fontFamily:'Inter',fontSize:50,fontWeight:700,textAlign:'left',fill:'#112233',confidence:.9},
]};
async function sourceImage(){
 const pixels=Buffer.alloc(200*100*4);
 for(let y=0;y<100;y++)for(let x=0;x<200;x++){const i=(y*200+x)*4;pixels[i]=x<100?230:20;pixels[i+1]=x<100?20:220;pixels[i+2]=30;pixels[i+3]=x<100?255:128;}
 const png=await sharp(pixels,{raw:{width:200,height:100,channels:4}}).png().toBuffer();
 return `data:image/png;base64,${png.toString('base64')}`;
}
test('materializes independent native layers and exact raster crop from the original image',async()=>{
 const source=await prepareReconstructionSource(await sourceImage(),'Teste');
 const {document,report}=await materializeReconstruction(source,plan,await getCatalog());
 assert.equal(document.width,200);assert.equal(document.height,100);assert.deepEqual(document.pages[0].elements.map(e=>e.kind),['rect','image','text']);
 const image=document.pages[0].elements[1];assert.deepEqual([image.x,image.y,image.width,image.height],[100,0,100,100]);
 const crop=await sharp(Buffer.from(image.src.split(',')[1],'base64')).raw().toBuffer({resolveWithObject:true});
 assert.equal(crop.info.width,100);assert.equal(crop.info.height,100);assert.deepEqual([...crop.data.subarray(0,4)],[20,220,30,128]);
 assert.equal(document.pages[0].elements[2].fontFamily,'Inter');assert.equal(report.coverage,'partial');assert(report.notes.some(n=>n.includes('retangulares')));
 await assert.rejects(()=>prepareReconstructionSource('https://example.com/image.png'));
});
test('stdio reconstruction exports native text, shapes and raster crops with an explicit partial report',async()=>{
 let called=false;
 const http=createServer(async(req,res)=>{
  res.setHeader('Content-Type','application/json');
  if(req.url==='/api/tags')return res.end(JSON.stringify({models:[{name:'vision-test'}]}));
  if(req.url==='/api/show')return res.end(JSON.stringify({capabilities:['vision']}));
  if(req.url==='/api/chat'){
   let body='';for await(const chunk of req)body+=chunk;
   const input=JSON.parse(body);assert(input.messages[1].images[0].length>0);called=true;
   const {title,model,coverage,...response}=plan;return res.end(JSON.stringify({message:{content:JSON.stringify(response)}}));
  }
  res.statusCode=404;res.end('{}');
 });
 await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve));
 const client=new Client({name:'reconstruction-test',version:'1.0.0'});
 const cleanup=[];
 try{
  const transport=new StdioClientTransport({command:process.execPath,args:[path.join(projectRoot,'server/ai/mcp.mjs')],stderr:'pipe',env:{...process.env,AXIS_OLLAMA_URL:`http://127.0.0.1:${http.address().port}`,AXIS_VISION_MODEL:'vision-test'}});
  await client.connect(transport);
  const tools=await client.listTools();assert(tools.tools.some(t=>t.name==='axis_reconstruct_image'));
  const reply=await client.callTool({name:'axis_reconstruct_image',arguments:{image:await sourceImage(),title:'Reconstrução'}});
  assert(!reply.isError,JSON.stringify(reply));assert(called);
  const output=JSON.parse(reply.content[0].text);cleanup.push(output.files[0].file,output.preview,output.report);
  assert.equal(output.coverage,'partial');assert.equal(output.layers.length,3);
  const doc=JSON.parse(await readFile(output.files[0].file,'utf8'));
  assert.equal(doc.pages[0].elements[2].kind,'text');assert.equal(doc.pages[0].elements[2].text,'Olá');
  assert((await readFile(output.preview,'utf8')).includes('data:image/png;base64,'));
  assert.equal(JSON.parse(await readFile(output.report,'utf8')).coverage,'partial');
  for(const file of cleanup)assert(path.resolve(file).startsWith(path.join(projectRoot,'.axis-data','ai-exports')+path.sep));
  const invalid=await client.callTool({name:'axis_reconstruct_image',arguments:{image:'file:///private/image.png'}});assert(invalid.isError);
 }finally{await client.close();await new Promise(resolve=>http.close(resolve));await Promise.all(cleanup.map(file=>unlink(file)));}
});


test('applies a segmented alpha mask to the original crop without flattening original transparency',async()=>{
 const source=await prepareReconstructionSource(await sourceImage(),'Teste');
 const local=structuredClone(plan);
 const pixels=Buffer.alloc(100*100*4,255);
 for(let y=0;y<100;y++)for(let x=0;x<50;x++)pixels[(y*100+x)*4+3]=0;
 const mask=await sharp(pixels,{raw:{width:100,height:100,channels:4}}).png().toBuffer();
 local.layers[1].alphaMask=`data:image/png;base64,${mask.toString('base64')}`;
 const {document}=await materializeReconstruction(source,local,await getCatalog());
 const image=document.pages[0].elements[1];
 const result=await sharp(Buffer.from(image.src.split(',')[1],'base64')).ensureAlpha().raw().toBuffer();
 assert.equal(result[3],0);
 assert.equal(result[(99*4)+3],128);
});
