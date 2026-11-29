import {test} from 'node:test';
import assert from 'node:assert/strict';
import {segmentReconstruction} from './objectSegmentation.mjs';

test('segmentation rejects invalid image boxes and remote image sources before invoking Python',async()=>{
 await assert.rejects(()=>segmentReconstruction({image:'https://example.com/image.png',width:100,height:100},[{kind:'image',x:0,y:0,width:1000,height:1000}]),error=>error.status===400);
 await assert.rejects(()=>segmentReconstruction({},[{kind:'image',x:-1,y:0,width:100,height:100}]),error=>error.status===400);
 await assert.rejects(()=>segmentReconstruction({},Array.from({length:17},()=>({kind:'image',x:0,y:0,width:100,height:100}))),error=>error.status===400);
 assert.deepEqual(await segmentReconstruction({},[{kind:'text'}]),{masks:[],notes:['Nenhuma camada de imagem foi indicada para segmentação.']});
 const controller=new AbortController();controller.abort();
 await assert.rejects(()=>segmentReconstruction({},[],{signal:controller.signal}),error=>error.status===499);
});
